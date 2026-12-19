"""The five transactional emails (welcome, placed, confirmed, out for delivery, delivered) + helpers.

Each `send_*` builds the context, picks the template and hands it to Mailer.service.send_email."""
import logging
import uuid

from django.conf import settings
from django.templatetags.static import static
from django.urls import reverse

from Config.models import StoreSetting

from .service import send_email

logger = logging.getLogger(__name__)

STAGES = [("placed", "Placed"), ("confirmed", "Confirmed"), ("packed", "Packed"), ("shipped", "Shipped"),
          ("out_for_delivery", "On the way"), ("delivered", "Delivered")]


def abs_url(path):
    return settings.SITE_URL + path


def asset(name):
    if settings.EMAIL_LOGO_URL and name == "wordmark.png":
        return settings.EMAIL_LOGO_URL
    return abs_url(static(f"img/email/{name}"))


def base_context():
    cfg = StoreSetting.get()
    return {
        "brand": cfg.brand_name,
        "company": cfg.company_name,
        "support_email": cfg.support_email,
        "whatsapp": cfg.support_whatsapp,
        "hashtag": cfg.hashtag,
        "wordmark_url": asset("wordmark.png"),
        "mascot_url": asset("mascot.png"),
        "site_url": settings.SITE_URL,
        "shop_url": abs_url(reverse("product-list")),
        "account_url": abs_url(reverse("account-list")),
    }


def first_name(user_or_name):
    name = getattr(user_or_name, "full_name", user_or_name) or ""
    return (str(name).split() or ["friend"])[0].title()


def order_context(order):
    from Order.services.orders import STATUS_TO_STAGE

    shipment = next((s for s in order.shipments.all() if s.is_active), None)
    current = STATUS_TO_STAGE.get(order.status, 0)
    tracker = [
        {"key": k, "label": label, "done": i < current, "current": i == current, "todo": i > current}
        for i, (k, label) in enumerate(STAGES)
    ]
    ctx = base_context()
    ctx.update({
        "name": first_name(order.customer_name),
        "order": order,
        "items": list(order.items.all()),
        "tracker": tracker,
        "shipment": shipment,
        "pay_label": "Paid online" if order.payment_method == "online" and order.payment_status == "paid" else (
            "Pay on delivery" if order.payment_method == "cod" else "Online payment"
        ),
        "track_url": abs_url(reverse("account-list")) + f"?track={order.order_number}#orders",
        "address_lines": [
            order.ship_name,
            ", ".join(p for p in [order.ship_line1, order.ship_line2] if p),
            f"{order.ship_city}, {order.ship_state} {order.ship_pincode}",
        ],
    })
    return ctx


def _send_order(order, event, subject, template, attachments=None):
    return send_email(
        event=event, dedupe_key=f"{event}:{order.pk}", to=order.customer_email, subject=subject,
        template=template, context=order_context(order), user=order.user, order=order, attachments=attachments,
    )


# ------------------------------------------------------------------ the five emails
def send_welcome(user):
    """Sent once, the first time we know the customer's email address."""
    if user.welcome_email_sent or not user.email:
        return None
    ctx = {**base_context(), "name": first_name(user)}
    log = send_email(
        event="welcome", dedupe_key=f"welcome:{user.pk}", to=user.email,
        subject="Namaste! Welcome to the Desitoz family", template="emails/welcome.html", context=ctx, user=user,
    )
    if log is not None:
        from UserDetail.models import User

        User.objects.filter(pk=user.pk).update(welcome_email_sent=True)
        user.welcome_email_sent = True
    return log


def send_order_placed(order):
    return _send_order(order, "order_placed", f"Order {order.order_number} placed. Your crunch is on its way!", "emails/order_placed.html")


def send_order_confirmed(order):
    attachments = None
    try:
        from Order.services.invoice import build_invoice_pdf

        attachments = [(f"Desitoz-Invoice-{order.order_number}.pdf", build_invoice_pdf(order))]
    except Exception:  # noqa: BLE001
        logger.exception("Invoice attachment failed for %s", order.order_number)
    return _send_order(order, "order_confirmed", f"Order {order.order_number} confirmed. Packing begins!", "emails/order_confirmed.html", attachments)


def send_out_for_delivery(order):
    return _send_order(order, "order_out_for_delivery", f"Out for delivery: order {order.order_number}", "emails/order_out_for_delivery.html")


def send_delivered(order):
    return _send_order(order, "order_delivered", f"Delivered! Enjoy your crunch ({order.order_number})", "emails/order_delivered.html")


# ------------------------------------------------------------------ sample data for `send_test_emails`
def sample_order():
    """An unsaved-looking order built in memory so the test command needs no real data."""
    from decimal import Decimal
    from types import SimpleNamespace

    from django.utils import timezone

    items = [
        SimpleNamespace(name="Masala Magic", slug="masala", quantity=2, unit_price=Decimal("59"), line_total=Decimal("118"), net_weight="80 g"),
        SimpleNamespace(name="Cheese & Tomato", slug="cheesetomato", quantity=1, unit_price=Decimal("59"), line_total=Decimal("59"), net_weight="80 g"),
    ]
    shipment = SimpleNamespace(is_active=True, courier_name="Delhivery", awb="DTX1234567890", tracking_url=abs_url("/account/"), estimated_delivery=timezone.now().date())

    class _Rel:
        def __init__(self, rows):
            self.rows = rows

        def all(self):
            return self.rows

    return SimpleNamespace(
        pk=0, order_number="DT-TEST42", status="placed", payment_method="online", payment_status="paid",
        customer_name="Aarav Sharma", customer_email="", user=None,
        ship_name="Aarav Sharma", ship_line1="12, Crunch Lane", ship_line2="Near Chai Point", ship_city="Ahmedabad",
        ship_state="Gujarat", ship_pincode="380001", created_at=timezone.now(),
        subtotal=Decimal("177"), coupon_code="DESI10", coupon_discount=Decimal("18"), online_discount=Decimal("8"),
        shipping_fee=Decimal("49"), total=Decimal("200"), tax_total=Decimal("21"),
        items=_Rel(items), shipments=_Rel([shipment]),
    )


def send_all_test_emails(to):
    """Used by the management command: sends every email once to `to` using sample data."""
    from copy import copy

    run = uuid.uuid4().hex[:8]
    results = []
    order = sample_order()
    order.customer_email = to
    base = base_context()
    results.append(("welcome", send_email(
        event="test", dedupe_key=f"test-welcome:{run}", to=to, subject="[Test] Namaste! Welcome to the Desitoz family",
        template="emails/welcome.html", context={**base, "name": "Aarav"}, force_sync=True)))
    plan = [
        ("order_placed", "placed", "[Test] Order DT-TEST42 placed. Your crunch is on its way!", "emails/order_placed.html"),
        ("order_confirmed", "confirmed", "[Test] Order DT-TEST42 confirmed. Packing begins!", "emails/order_confirmed.html"),
        ("order_out_for_delivery", "out_for_delivery", "[Test] Out for delivery: order DT-TEST42", "emails/order_out_for_delivery.html"),
        ("order_delivered", "delivered", "[Test] Delivered! Enjoy your crunch (DT-TEST42)", "emails/order_delivered.html"),
    ]
    for name, status, subject, template in plan:
        o = copy(order)
        o.status = status
        results.append((name, send_email(
            event="test", dedupe_key=f"test-{name}:{run}", to=to, subject=subject, template=template,
            context=order_context(o), force_sync=True)))
    return results
