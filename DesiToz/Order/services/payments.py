"""Payment flow: initiate -> (customer pays at the gateway) -> callback -> verify -> order placed.

Only the `mock` gateway exists today. It lets the whole flow (processing screen, success and failure
callbacks, verification) run end to end. To go live, add a gateway class below (Razorpay, Cashfree...)
that implements `create` and `verify`, and set PAYMENT_GATEWAY. The views do not change."""
import uuid

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from Order.models import Order, Payment
from Order.services.orders import OrderError, add_history, finalize_placement


class MockGateway:
    key = "mock"

    def create(self, payment):
        payment.gateway_order_id = "mock_order_" + uuid.uuid4().hex[:10]
        payment.save(update_fields=["gateway_order_id"])
        return {"gateway": "mock", "gatewayOrderId": payment.gateway_order_id, "simulate": True, "redirectUrl": None}

    def verify(self, payment, payload):
        """Returns (ok, gateway_payment_id, failure_reason). A real gateway must verify a signature here."""
        status = str(payload.get("status", "")).lower()
        if status == "success":
            return True, "mock_pay_" + uuid.uuid4().hex[:10], ""
        return False, "", str(payload.get("reason") or "The payment was cancelled or declined.")[:200]


_GATEWAYS = {"mock": MockGateway}


def get_gateway(key=None):
    key = key or settings.PAYMENT_GATEWAY
    try:
        return _GATEWAYS[key]()
    except KeyError:
        raise OrderError("Online payment is not configured.")


@transaction.atomic
def initiate_payment(order):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.payment_method != "online":
        raise OrderError("This order is cash on delivery.")
    if order.status != "pending_payment":
        raise OrderError("This order does not need a payment.")

    payment = order.payments.order_by("-id").first()
    if payment is None or payment.status in ("failed", "paid"):
        payment = Payment.objects.create(
            order=order, method="online", gateway=settings.PAYMENT_GATEWAY, amount=order.total,
            payment_ref="PAY-" + uuid.uuid4().hex[:14].upper(),
        )
    payment.status = "processing"
    payment.save(update_fields=["status"])
    order.payment_status = "processing"
    order.save(update_fields=["payment_status", "updated_at"])

    info = get_gateway(payment.gateway).create(payment)
    return payment, {**info, "paymentRef": payment.payment_ref, "amount": float(payment.amount), "orderNumber": order.order_number}


@transaction.atomic
def confirm_payment(payment_ref, payload, user=None):
    """Called when the customer returns from the gateway (or its webhook). Safe to call more than once."""
    payment = Payment.objects.select_for_update().select_related("order").filter(payment_ref=payment_ref).first()
    if payment is None:
        raise OrderError("We could not find that payment.")
    order = payment.order
    if user is not None and order.user_id != user.pk:
        raise OrderError("We could not find that payment.")

    if payment.status == "paid":
        return payment, True, ""

    ok, gateway_payment_id, reason = get_gateway(payment.gateway).verify(payment, payload or {})
    payment.payload = payload or {}
    if ok:
        payment.status = "paid"
        payment.gateway_payment_id = gateway_payment_id
        payment.paid_at = timezone.now()
        payment.save()
        order.payment_status = "paid"
        order.save(update_fields=["payment_status", "updated_at"])
        add_history(order, order.status, f"Payment received ({gateway_payment_id})")
        finalize_placement(order)
        return payment, True, ""

    payment.status = "failed"
    payment.failure_reason = reason
    payment.save()
    order.payment_status = "failed"
    order.save(update_fields=["payment_status", "updated_at"])
    add_history(order, order.status, f"Payment failed: {reason}")
    return payment, False, reason
