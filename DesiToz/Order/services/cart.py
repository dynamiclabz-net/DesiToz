"""Cart lookup, merging a guest cart into a user's cart, and the JSON the storefront reads."""
from django.db import transaction

from Order.models import Cart, CartItem
from Order.services.pricing import compute_totals, coupon_label
from utils.responses import num


def ensure_session_key(request):
    if not request.session.session_key:
        request.session.create()
    return request.session.session_key


def get_cart(request, create=False):
    """The active cart for this visitor: the user's cart when logged in, else the session cart."""
    user = request.user
    if user.is_authenticated:
        cart = Cart.objects.filter(user=user, converted=False).order_by("-updated_at").first()
        if cart is None and create:
            cart = Cart.objects.create(user=user)
        return cart
    key = request.session.session_key
    if not key and create:
        key = ensure_session_key(request)
    if not key:
        return None
    cart = Cart.objects.filter(session_key=key, user__isnull=True, converted=False).first()
    if cart is None and create:
        cart = Cart.objects.create(session_key=key)
    return cart


def guest_cart_for_key(session_key):
    if not session_key:
        return None
    return Cart.objects.filter(session_key=session_key, user__isnull=True, converted=False).first()


@transaction.atomic
def merge_guest_cart(guest_cart, user, max_qty=20):
    """After login: move the guest cart into the user's cart (quantities add up, capped)."""
    if guest_cart is None or not guest_cart.items.exists():
        if guest_cart is not None:
            guest_cart.delete()
        return
    cart = Cart.objects.filter(user=user, converted=False).order_by("-updated_at").first()
    if cart is None:
        guest_cart.user = user
        guest_cart.session_key = None
        guest_cart.save()
        return
    for item in guest_cart.items.all():
        mine, created = CartItem.objects.get_or_create(cart=cart, product=item.product, defaults={"quantity": 0})
        mine.quantity = min(max_qty, mine.quantity + item.quantity)
        mine.save()
    if guest_cart.coupon_id and not cart.coupon_id:
        cart.coupon = guest_cart.coupon
        cart.save()
    guest_cart.delete()


def cart_items(cart):
    if cart is None:
        return []
    return [
        (i.product, i.quantity)
        for i in cart.items.select_related("product").all()
        if i.product.active and not i.product.is_deleted
    ]


def totals_payload(totals):
    """Totals dict -> JSON-safe dict (numbers, no Decimals or model objects)."""
    coupon = totals["coupon"]
    lines = [
        {
            "slug": l["product"].slug,
            "name": l["product"].name,
            "qty": l["qty"],
            "price": num(l["unit_price"]),
            "lineTotal": num(l["line_total"]),
        }
        for l in totals["lines"]
    ]
    return {
        "lines": lines,
        "count": sum(l["qty"] for l in totals["lines"]),
        "subtotal": num(totals["subtotal"]),
        "discount": num(totals["coupon_discount"]),
        "shipping": num(totals["shipping_fee"]),
        "onlinePct": num(totals["online_pct"]),
        "onlineDiscount": num(totals["online_discount"]),
        "totalCod": num(totals["total_cod"]),
        "totalOnline": num(totals["total_online"]),
        "freeShipAt": num(totals["free_ship_at"]),
        "toFree": num(totals["to_free_shipping"]),
        "coupon": ({
            "code": coupon.code,
            "label": coupon_label(coupon),
            "type": coupon.discount_type,
            "value": num(coupon.value),
            "maxDiscount": num(coupon.max_discount),
            "minOrder": num(coupon.min_order_value),
        } if coupon else None),
        "couponError": totals["coupon_error"],
    }


def cart_payload(request, cart=None):
    cart = cart if cart is not None else get_cart(request)
    items = cart_items(cart)
    totals = compute_totals(items, cart.coupon if cart else None, request.user)
    # A coupon that stopped being valid is dropped so the cart never shows a phantom discount.
    if cart and cart.coupon_id and totals["coupon"] is None and items:
        pass  # keep it attached so the message can be shown; discount is already 0
    return totals_payload(totals)
