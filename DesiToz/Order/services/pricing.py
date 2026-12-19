"""All money rules live here, so the cart, the checkout and the order use the same maths.

Prices already include GST. Discounts are rounded to whole rupees (same as the storefront)."""
from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Count, Q
from django.utils import timezone

from Config.models import StoreSetting
from Order.models import Coupon, CouponRedemption, Order

ZERO = Decimal("0")
CENTS = Decimal("0.01")
RUPEE = Decimal("1")


def rupees(value):
    return Decimal(value).quantize(RUPEE, rounding=ROUND_HALF_UP)


def money(value):
    return Decimal(value).quantize(CENTS, rounding=ROUND_HALF_UP)


# ---------------------------------------------------------------- coupons
def coupon_discount(coupon, base):
    """Discount a coupon gives on `base` (already validated)."""
    base = Decimal(base)
    if coupon.discount_type == "percent":
        amount = rupees(base * coupon.value / Decimal("100"))
        if coupon.max_discount:
            amount = min(amount, coupon.max_discount)
    else:
        amount = coupon.value
    return max(ZERO, min(rupees(amount), rupees(base)))


def coupon_error(coupon, subtotal, user=None):
    """Returns an error string, or None when the coupon can be used."""
    now = timezone.now()
    if not coupon.active:
        return "That code is not active."
    if coupon.valid_from and now < coupon.valid_from:
        return "That code is not live yet."
    if coupon.valid_to and now > coupon.valid_to:
        return "That code has expired."
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return "That code has been fully claimed."
    if Decimal(subtotal) < coupon.min_order_value:
        return f"Add items worth Rs. {int(coupon.min_order_value)} or more to use this code."
    if user is not None and getattr(user, "is_authenticated", False):
        if coupon.per_user_limit is not None:
            used = CouponRedemption.objects.filter(coupon=coupon, user=user).count()
            if used >= coupon.per_user_limit:
                return "You have already used this code the maximum number of times."
        if coupon.first_order_only and has_previous_order(user):
            return "This code is only for your first order."
    return None


def has_previous_order(user):
    return Order.objects.filter(user=user).exclude(status__in=("pending_payment", "cancelled")).exists()


def find_coupon(code):
    code = (code or "").strip().upper()
    return Coupon.objects.filter(code=code).first() if code else None


def coupon_label(coupon):
    if coupon.discount_type == "percent":
        return f"{coupon.value.normalize():f}% off"
    return f"Rs. {int(coupon.value)} off"


# ---------------------------------------------------------------- totals
def compute_totals(items, coupon=None, user=None, settings_obj=None):
    """`items` is a list of (product, quantity). Returns plain numbers/Decimals for every step.

    The online-payment discount is returned separately because it depends on the payment method."""
    cfg = settings_obj or StoreSetting.get()
    lines = []
    subtotal = ZERO
    for product, qty in items:
        unit = Decimal(product.price)
        line_total = unit * qty
        subtotal += line_total
        lines.append({"product": product, "qty": qty, "unit_price": unit, "line_total": line_total})

    discount = ZERO
    coupon_msg = None
    applied = None
    if coupon is not None and subtotal > 0:
        coupon_msg = coupon_error(coupon, subtotal, user)
        if coupon_msg is None:
            discount = coupon_discount(coupon, subtotal)
            applied = coupon

    after_coupon = subtotal - discount
    shipping = ZERO
    if subtotal > 0 and after_coupon < cfg.free_shipping_above:
        shipping = Decimal(cfg.shipping_fee)

    online_pct = Decimal(cfg.online_discount_percent) if cfg.online_payment_enabled else ZERO
    online_discount = rupees(after_coupon * online_pct / Decimal("100")) if subtotal > 0 else ZERO

    return {
        "lines": lines,
        "subtotal": subtotal,
        "coupon": applied,
        "coupon_error": coupon_msg,
        "coupon_discount": discount,
        "shipping_fee": shipping,
        "online_pct": online_pct,
        "online_discount": online_discount,
        "total_cod": after_coupon + shipping,
        "total_online": after_coupon + shipping - online_discount,
        "free_ship_at": Decimal(cfg.free_shipping_above),
        "to_free_shipping": max(ZERO, Decimal(cfg.free_shipping_above) - after_coupon) if subtotal > 0 else Decimal(cfg.free_shipping_above),
    }


def tax_included(lines_with_totals, total_discount):
    """GST that is already inside the prices, after spreading discounts across the lines.

    `lines_with_totals`: iterable of (line_total, gst_rate)."""
    lines = [(Decimal(t), Decimal(r)) for t, r in lines_with_totals]
    gross = sum((t for t, _ in lines), ZERO)
    if gross <= 0:
        return ZERO
    tax = ZERO
    for line_total, rate in lines:
        share = line_total - (Decimal(total_discount) * line_total / gross)
        tax += share - share / (Decimal("1") + rate / Decimal("100"))
    return money(tax)
