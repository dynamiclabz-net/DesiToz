"""Placing an order and turning it into the JSON the storefront expects."""
import random
import string
import uuid
from decimal import Decimal

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from Config.models import StoreSetting
from Order.models import Cart, CouponRedemption, Order, OrderItem, OrderStatusHistory, Payment
from Order.services.cart import cart_items
from Order.services.pricing import compute_totals, has_previous_order, tax_included
from Product.models import Product, StockMovement
from utils.responses import num


class OrderError(Exception):
    """A problem the customer can understand and fix."""


# ------------------------------------------------------------------ stages shown to the customer
STAGES = [
    {"k": "placed", "t": "Order placed", "d": "We have your order and the kitchen has been told."},
    {"k": "confirmed", "t": "Confirmed", "d": "Order confirmed. Time to pack your crunch."},
    {"k": "packed", "t": "Packed", "d": "Sealed, boxed and ready for pickup."},
    {"k": "shipped", "t": "Shipped", "d": "Handed to the courier and on the move."},
    {"k": "out", "t": "Out for delivery", "d": "Your delivery partner is heading to you."},
    {"k": "delivered", "t": "Delivered", "d": "Delivered. Enjoy the crunch!"},
]
STATUS_TO_STAGE = {
    "placed": 0, "confirmed": 1, "packed": 2, "shipped": 3, "out_for_delivery": 4, "delivered": 5,
}
STATUS_LABEL = dict(Order._meta.get_field("status").choices)


def generate_order_number():
    alphabet = string.ascii_uppercase + string.digits
    for _ in range(20):
        number = "DT-" + "".join(random.choices(alphabet.replace("O", "").replace("0", "").replace("I", "").replace("1", ""), k=6))
        if not Order.objects.filter(order_number=number).exists():
            return number
    return "DT-" + uuid.uuid4().hex[:8].upper()


def add_history(order, status, note="", by=None):
    return OrderStatusHistory.objects.create(order=order, status=status, note=note[:300], changed_by=by)


# ------------------------------------------------------------------ stock + coupon bookkeeping
def _reserve_stock(order, products_qty):
    for product, qty in products_qty:
        if not product.track_stock:
            continue
        locked = Product.objects.select_for_update().get(pk=product.pk)
        if locked.stock_qty < qty:
            raise OrderError(f"Sorry, only {max(locked.stock_qty, 0)} packet(s) of {locked.name} are left.")
        locked.stock_qty -= qty
        locked.save(update_fields=["stock_qty"])
        StockMovement.objects.create(product=locked, change=-qty, balance_after=locked.stock_qty, reason="order", order_number=order.order_number)
    order.stock_reserved = True


def release_stock(order, reason="cancel"):
    if not order.stock_reserved:
        return
    for item in order.items.select_related("product"):
        product = item.product
        if product is None or not product.track_stock:
            continue
        locked = Product.objects.select_for_update().get(pk=product.pk)
        locked.stock_qty += item.quantity
        locked.save(update_fields=["stock_qty"])
        StockMovement.objects.create(product=locked, change=item.quantity, balance_after=locked.stock_qty, reason=reason, order_number=order.order_number)
    order.stock_reserved = False


def release_coupon(order):
    redemption = CouponRedemption.objects.filter(order=order).select_related("coupon").first()
    if redemption:
        coupon = redemption.coupon
        coupon.used_count = max(0, coupon.used_count - 1)
        coupon.save(update_fields=["used_count"])
        redemption.delete()


# ------------------------------------------------------------------ placing
def expire_pending_orders(user):
    """A customer who left an online payment half way and tries again must not hold stock twice."""
    for old in Order.objects.filter(user=user, status="pending_payment"):
        from Order.services.fulfilment import cancel_order
        cancel_order(old, by=None, reason="Replaced by a new checkout", notify=False)


@transaction.atomic
def place_order(*, user, cart, payment_method, name, email, phone, address, note=""):
    """Creates the order from the cart. COD orders are placed immediately, online orders wait for payment.

    `address` keys: name, phone, line1, line2, city, state, pincode."""
    cfg = StoreSetting.get()
    if payment_method not in ("online", "cod"):
        raise OrderError("Choose a payment method.")
    if payment_method == "online" and not cfg.online_payment_enabled:
        raise OrderError("Online payment is not available right now.")
    if payment_method == "cod" and not cfg.cod_enabled:
        raise OrderError("Cash on delivery is not available right now.")

    items = cart_items(cart)
    if not items:
        raise OrderError("Your cart is empty.")
    for product, qty in items:
        if qty > cfg.max_qty_per_item:
            raise OrderError(f"You can order at most {cfg.max_qty_per_item} packets of one flavour.")

    expire_pending_orders(user)

    totals = compute_totals(items, cart.coupon, user, cfg)
    if cart.coupon_id and totals["coupon_error"]:
        raise OrderError(totals["coupon_error"])

    online = payment_method == "online"
    online_discount = totals["online_discount"] if online else Decimal("0")
    total = totals["total_online"] if online else totals["total_cod"]

    tax = tax_included(
        [(l["line_total"], l["product"].gst_rate) for l in totals["lines"]],
        totals["coupon_discount"] + online_discount,
    )

    order = Order.objects.create(
        order_number=generate_order_number(),
        user=user,
        status="pending_payment",
        payment_method=payment_method,
        payment_status="pending",
        customer_name=name,
        customer_email=email,
        customer_phone=phone,
        ship_name=address["name"], ship_phone=address["phone"],
        ship_line1=address["line1"], ship_line2=address.get("line2", ""),
        ship_city=address["city"], ship_state=address["state"], ship_pincode=address["pincode"],
        subtotal=totals["subtotal"],
        coupon_code=totals["coupon"].code if totals["coupon"] else "",
        coupon_discount=totals["coupon_discount"],
        online_discount=online_discount,
        shipping_fee=totals["shipping_fee"],
        tax_total=tax,
        total=total,
        customer_note=note[:300],
    )
    for line in totals["lines"]:
        p = line["product"]
        OrderItem.objects.create(
            order=order, product=p, name=p.name, slug=p.slug, net_weight=p.net_weight,
            quantity=line["qty"], unit_price=line["unit_price"], line_total=line["line_total"],
            gst_rate=p.gst_rate, hsn_code=p.hsn_code,
        )
    _reserve_stock(order, items)
    order.save()

    if totals["coupon"]:
        coupon = totals["coupon"]
        CouponRedemption.objects.create(coupon=coupon, user=user, order=order, amount=totals["coupon_discount"])
        type(coupon).objects.filter(pk=coupon.pk).update(used_count=F("used_count") + 1)

    add_history(order, "pending_payment", "Order created", by=user)
    Payment.objects.create(
        order=order, method=payment_method, gateway="cod" if not online else cfg_gateway(),
        status="pending", amount=total, payment_ref="PAY-" + uuid.uuid4().hex[:14].upper(),
    )

    if not online:
        finalize_placement(order, cart)
    return order


def cfg_gateway():
    from django.conf import settings
    return settings.PAYMENT_GATEWAY


@transaction.atomic
def finalize_placement(order, cart=None):
    """The order is real now: COD placed, or online payment confirmed. Runs once."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status != "pending_payment":
        return order
    order.status = "placed"
    order.placed_at = timezone.now()
    order.save(update_fields=["status", "placed_at", "updated_at"])
    add_history(order, "placed", "Order placed" + (" (cash on delivery)" if order.payment_method == "cod" else " (paid online)"))

    if cart is None and order.user_id:
        cart = Cart.objects.filter(user=order.user, converted=False).order_by("-updated_at").first()
    if cart is not None:
        cart.converted = True
        cart.save(update_fields=["converted", "updated_at"])

    cfg = StoreSetting.get()
    transaction.on_commit(lambda: _after_placed(order.pk, cfg.auto_approve_orders))
    return order


def _after_placed(order_pk, auto_approve):
    from Mailer import emails
    from Order.services.fulfilment import approve_order

    order = Order.objects.get(pk=order_pk)
    emails.send_order_placed(order)
    if auto_approve:
        approve_order(order, by=None, auto=True)


# ------------------------------------------------------------------ JSON for the storefront
def stage_times(order):
    """When each customer-facing stage was reached (None when not yet)."""
    reached = {}
    for h in order.history.all():
        idx = STATUS_TO_STAGE.get(h.status)
        if idx is not None and idx not in reached:
            reached[idx] = h.created_at
    current = STATUS_TO_STAGE.get(order.status, -1)
    times, later = [None] * len(STAGES), None
    for idx in range(len(STAGES) - 1, -1, -1):  # a skipped stage shares the time of the next one reached
        if idx in reached:
            later = reached[idx]
        times[idx] = later if idx <= current else None
    return times


def order_to_frontend(order, with_stages=True):
    shipment = next((s for s in order.shipments.all() if s.is_active), None)
    current = STATUS_TO_STAGE.get(order.status, -1)
    stage_key = "cancelled" if order.status == "cancelled" else ("pending" if order.status == "pending_payment" else STAGES[current]["k"])
    paid = order.payment_status == "paid"
    data = {
        "id": order.order_number,
        "at": order.created_at.isoformat(),
        "status": order.status,
        "statusLabel": STATUS_LABEL.get(order.status, order.status),
        "stageKey": stage_key,
        "stageIndex": current,
        "lines": [
            {"slug": i.slug, "name": i.name, "qty": i.quantity, "price": num(i.unit_price)}
            for i in order.items.all()
        ],
        "subtotal": num(order.subtotal),
        "discount": num(order.coupon_discount),
        "promo": order.coupon_code,
        "shipping": num(order.shipping_fee),
        "onlineSaving": num(order.online_discount),
        "total": num(order.total),
        "pay": order.payment_method,
        "method": "Online payment" if order.payment_method == "online" else "Cash on delivery",
        "paymentStatus": order.payment_status,
        "paid": paid,
        "paymentId": next((p.gateway_payment_id for p in order.payments.all() if p.status == "paid" and p.gateway_payment_id), ""),
        "tracking": shipment.awb if shipment else "",
        "trackingUrl": shipment.tracking_url if shipment else "",
        "courier": shipment.courier_name if shipment else "",
        "eta": shipment.estimated_delivery.isoformat() if shipment and shipment.estimated_delivery else None,
        "customer": {"name": order.customer_name, "email": order.customer_email, "phone": order.customer_phone},
        "address": {
            "name": order.ship_name, "phone": order.ship_phone, "line1": order.ship_line1, "line2": order.ship_line2,
            "pin": order.ship_pincode, "city": order.ship_city, "state": order.ship_state,
        },
        "canCancel": order.status in ("pending_payment", "placed"),
        "canPay": order.status == "pending_payment" and order.payment_method == "online",
        "hasInvoice": order.status not in ("pending_payment", "cancelled"),
    }
    if with_stages:
        times = stage_times(order)
        data["stages"] = [
            {**s, "at": times[i].isoformat() if times[i] else None} for i, s in enumerate(STAGES)
        ]
    return data


def is_first_order(user):
    return not has_previous_order(user)
