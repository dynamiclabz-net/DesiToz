"""Everything the storefront JavaScript needs on first paint, rendered into the page as JSON.

This is what replaced the hard-coded data.js: products, ingredient art, brand copy, the cart, the signed-in
user and every URL (so no URL is ever written inside a JS file)."""
from django.conf import settings
from django.urls import reverse

from Config.models import StoreSetting
from Order.services.cart import cart_payload
from Product.serializers import ingredient_map, storefront_products
from UserDetail.serializers import user_payload
from utils.geo import STATES

ID = "__ID__"


def _detail(name):
    return reverse(name, args=[ID])


def page_urls():
    return {
        "home": reverse("home-list"),
        "product": reverse("product-list"),
        "cart": reverse("cart-list"),
        "checkout": reverse("checkout-list"),
        "account": reverse("account-list"),
        "paymentCallback": reverse("payment-callback-list"),
    }


def api_urls():
    return {
        "cart": reverse("cart-api-list"),
        "cartItem": _detail("cart-api-detail"),
        "coupon": reverse("cart-coupon-api-list"),
        "checkout": reverse("checkout-api-list"),
        "otp": reverse("otp-api-list"),
        "otpVerify": _detail("otp-api-detail"),
        "session": reverse("session-api-list"),
        "profile": reverse("profile-api-list"),
        "profileSave": reverse("profile-api-detail", args=["me"]),
        "address": reverse("address-api-list"),
        "addressItem": _detail("address-api-detail"),
        "payment": reverse("payment-api-list"),
        "paymentItem": _detail("payment-api-detail"),
        "orders": reverse("order-api-list"),
        "orderItem": _detail("order-api-detail"),
        "invoice": _detail("invoice-api-detail"),
    }


def storefront_boot(request):
    cfg = StoreSetting.get()
    ingredients, generic = ingredient_map()
    user = user_payload(request.user) if request.user.is_authenticated else None
    return {
        "static": settings.STATIC_URL,
        "brand": {
            "name": cfg.brand_name,
            "company": cfg.company_name,
            "netWt": "80 g",
            "email": cfg.support_email,
            "whatsapp": cfg.support_whatsapp,
            "freeShipAt": float(cfg.free_shipping_above),
            "shipFee": float(cfg.shipping_fee),
            "onlinePct": float(cfg.online_discount_percent),
            "idea": cfg.idea,
            "packLine": cfg.pack_line,
            "hashtag": cfg.hashtag,
            "about": cfg.about,
        },
        "flavours": storefront_products(),
        "ingredients": ingredients,
        "generic": generic,
        "cart": cart_payload(request),
        "user": user,
        "states": STATES,
        "urls": {"pages": page_urls(), "api": api_urls()},
    }
