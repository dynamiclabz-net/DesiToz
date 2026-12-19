"""Everything that moves an order forward: approve, pack, ship, deliver, cancel, mark paid.

The admin screens and any future shipping webhook call these same functions."""
from django.db import transaction
from django.utils import timezone

from Order.couriers import CourierError, get_courier
from Order.models import Order, Payment, Shipment
from Order.services.orders import OrderError, add_history, release_coupon, release_stock

FLOW = ["placed", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"]
CANCELLABLE = ("pending_payment", "placed", "confirmed", "packed")


def _notify(fn_name, order):
    from Mailer import emails

    transaction.on_commit(lambda: getattr(emails, fn_name)(Order.objects.get(pk=order.pk)))


@transaction.atomic
def set_status(order, new_status, by=None, note=""):
    """Move an order forward in the flow (skipping steps is allowed, going back is not)."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if new_status == "cancelled":
        return cancel_order(order, by=by, reason=note or "Cancelled by admin")
    if new_status not in FLOW:
        raise OrderError("Unknown status.")
    if order.status == "cancelled":
        raise OrderError("A cancelled order can not be moved forward.")
    if order.status == "pending_payment":
        raise OrderError("This order is still waiting for payment.")
    if FLOW.index(new_status) <= FLOW.index(order.status):
        raise OrderError(f"The order is already {order.get_status_display().lower()}.")

    previous = order.status
    order.status = new_status
    if new_status == "confirmed" and not order.approved_at:
        order.approved_at = timezone.now()
        order.approved_by = by
    order.save()
    add_history(order, new_status, note or f"Status changed from {previous} to {new_status}", by=by)

    if new_status == "delivered":
        _settle_cod(order, by)
    if new_status == "confirmed":
        _ensure_invoice_number(order)
        _notify("send_order_confirmed", order)
    elif new_status == "out_for_delivery":
        _notify("send_out_for_delivery", order)
    elif new_status == "delivered":
        _notify("send_delivered", order)
    return order


def approve_order(order, by=None, auto=False):
    order = Order.objects.get(pk=order.pk)
    if order.status != "placed":
        raise OrderError("Only placed orders can be approved.")
    return set_status(order, "confirmed", by=by, note="Auto-approved" if auto else "Approved")


def bulk_approve(order_ids, by=None):
    done, skipped = 0, 0
    for order in Order.objects.filter(pk__in=order_ids, status="placed"):
        try:
            approve_order(order, by=by)
            done += 1
        except OrderError:
            skipped += 1
    return done, skipped


def _ensure_invoice_number(order):
    if not order.invoice_number:
        from Config.models import StoreSetting

        order.invoice_number = f"{StoreSetting.get().invoice_prefix}/INV/{order.pk:05d}"
        order.save(update_fields=["invoice_number"])


def _settle_cod(order, by):
    if order.payment_method == "cod" and order.payment_status != "paid":
        order.payment_status = "paid"
        order.save(update_fields=["payment_status"])
        pay = order.payments.filter(method="cod").first()
        if pay:
            pay.status, pay.paid_at = "paid", timezone.now()
            pay.save(update_fields=["status", "paid_at"])
        add_history(order, order.status, "Cash collected on delivery", by=by)


@transaction.atomic
def cancel_order(order, by=None, reason="", notify=True):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == "cancelled":
        return order
    if order.status not in CANCELLABLE:
        raise OrderError("This order has already been shipped, so it can not be cancelled.")
    order.status = "cancelled"
    if order.payment_status == "paid":
        order.payment_status = "refund_pending"
    elif order.payment_status in ("pending", "processing"):
        order.payment_status = "failed" if order.payment_method == "online" else "pending"
    release_stock(order)
    release_coupon(order)
    order.save()
    order.shipments.filter(is_active=True).update(is_active=False, status="cancelled")
    add_history(order, "cancelled", reason or "Order cancelled", by=by)
    return order


@transaction.atomic
def mark_payment_paid(order, by=None, reference=""):
    """Admin confirms money arrived (bank transfer, UPI outside the gateway, COD collected early...)."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.payment_status == "paid":
        raise OrderError("This order is already marked as paid.")
    if order.status == "cancelled":
        raise OrderError("This order is cancelled.")
    order.payment_status = "paid"
    order.save(update_fields=["payment_status", "updated_at"])
    pay = order.payments.order_by("-id").first()
    if pay:
        pay.status, pay.paid_at = "paid", timezone.now()
        if reference:
            pay.gateway_payment_id = reference[:80]
        pay.save()
    add_history(order, order.status, "Payment marked as received" + (f" ({reference})" if reference else ""), by=by)
    if order.status == "pending_payment":
        from Order.services.orders import finalize_placement
        finalize_placement(order)
    return order


@transaction.atomic
def ship_order(order, provider, data, by=None):
    """Book a shipment. `provider` is manual / shiprocket / delhivery; `data` holds the form values."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == "placed":
        raise OrderError("Approve the order before shipping it.")
    if order.status not in ("confirmed", "packed"):
        raise OrderError(f"An order that is {order.get_status_display().lower()} can not be shipped.")

    courier = get_courier(provider)
    order.shipments.filter(is_active=True).update(is_active=False)
    shipment = Shipment.objects.create(
        order=order, provider=provider, created_by=by,
        courier_name=str(data.get("courier_name") or "").strip()[:80],
        awb=str(data.get("awb") or "").strip()[:60],
        tracking_url=str(data.get("tracking_url") or "").strip()[:200],
        estimated_delivery=data.get("estimated_delivery") or None,
        weight_grams=int(data.get("weight_grams") or 0),
        notes=str(data.get("notes") or "").strip()[:300],
    )
    if provider == "manual":
        if not shipment.courier_name:
            raise OrderError("Enter the courier or delivery person's name.")
    try:
        courier.book(shipment)
    except CourierError as exc:
        raise OrderError(str(exc))
    shipment.events = (shipment.events or []) + [{"at": timezone.now().isoformat(), "text": f"Booked with {courier.label}"}]
    shipment.save()

    order.status = "shipped"
    order.save()
    add_history(order, "shipped", f"Shipped via {shipment.courier_name or courier.label}" + (f" · {shipment.awb}" if shipment.awb else ""), by=by)
    _ensure_invoice_number(order)
    return order, shipment


def shipment_to_dict(s):
    return {
        "id": s.id, "provider": s.provider, "status": s.status, "courier": s.courier_name, "awb": s.awb,
        "trackingUrl": s.tracking_url, "labelUrl": s.label_url,
        "eta": s.estimated_delivery.isoformat() if s.estimated_delivery else None,
        "weight": s.weight_grams, "notes": s.notes, "error": s.error, "active": s.is_active,
        "createdAt": s.created_at.isoformat(), "events": s.events or [],
    }


def sync_tracking(order):
    """Ask the courier for fresh tracking and move the order along when the courier says so."""
    shipment = order.shipments.filter(is_active=True).first()
    if not shipment:
        raise OrderError("This order has no active shipment.")
    courier = get_courier(shipment.provider)
    if not courier.api_based:
        raise OrderError("Manual shipments are updated by hand.")
    try:
        result = courier.track(shipment)
    except CourierError as exc:
        raise OrderError(str(exc))
    shipment.events = result.events or shipment.events
    shipment.status = result.status_text or shipment.status
    shipment.save()
    if result.status in ("out_for_delivery", "delivered") and order.status != result.status:
        set_status(order, result.status, note="Updated from courier tracking")
    return shipment
