from django.db import transaction
from django.http import HttpResponse
from django.middleware.csrf import get_token
from rest_framework import status, viewsets

from Config.models import StoreSetting
from Order.models import Order
from Order.services import fulfilment, payments
from Order.services.cart import cart_items, cart_payload, get_cart
from Order.services.invoice import build_invoice_pdf
from Order.services.orders import OrderError, order_to_frontend, place_order
from Order.services.pricing import coupon_error, compute_totals, find_coupon
from Product.models import Product
from UserDetail.models import Address
from UserDetail.serializers import (
    AddressInputSerializer, ProfileInputSerializer, address_payload, first_error, save_address, user_payload,
)
from utils.activity import log_activity
from utils.decorators import check_authentication, handle_exceptions
from utils.geo import STATES
from utils.responses import body, fail, not_found, ok


def _qty(value, cfg):
    try:
        qty = int(value)
    except (TypeError, ValueError):
        raise ValueError("Quantity must be a whole number.")
    if qty < 0 or qty > cfg.max_qty_per_item:
        raise ValueError(f"You can order up to {cfg.max_qty_per_item} packets of one flavour.")
    return qty


class CartViewSet(viewsets.ViewSet):
    """The cart lives on the server: per session while logged out, per user once logged in."""

    @handle_exceptions
    def list(self, request):
        return ok({"cart": cart_payload(request)})

    @handle_exceptions
    def create(self, request):
        """Add a packet (quantities add up)."""
        data, cfg = body(request), StoreSetting.get()
        product = Product.objects.filter(slug=data.get("slug"), active=True, is_deleted=False).first()
        if not product:
            return not_found("Product")
        try:
            qty = _qty(data.get("qty", 1), cfg)
        except ValueError as exc:
            return fail(str(exc))
        if qty < 1:
            return fail("Add at least one packet.")
        cart = get_cart(request, create=True)
        with transaction.atomic():
            item, _ = cart.items.get_or_create(product=product, defaults={"quantity": 0})
            item.quantity = min(cfg.max_qty_per_item, item.quantity + qty)
            if product.track_stock and item.quantity > product.stock_qty:
                item.quantity = max(product.stock_qty, 0)
                if item.quantity == 0:
                    item.delete()
                    return fail(f"{product.name} is out of stock.")
            item.save()
            cart.save()
        return ok({"cart": cart_payload(request, cart)}, status.HTTP_201_CREATED)

    @handle_exceptions
    def update(self, request, pk):
        """Set the quantity of one flavour (0 removes it). `pk` is the flavour slug."""
        cfg = StoreSetting.get()
        cart = get_cart(request)
        if cart is None:
            return not_found("Cart")
        item = cart.items.filter(product__slug=pk).select_related("product").first()
        try:
            qty = _qty(body(request).get("qty"), cfg)
        except ValueError as exc:
            return fail(str(exc))
        if item is None:
            if qty == 0:
                return ok({"cart": cart_payload(request, cart)})
            product = Product.objects.filter(slug=pk, active=True, is_deleted=False).first()
            if not product:
                return not_found("Product")
            item = cart.items.create(product=product, quantity=qty)
        elif qty == 0:
            item.delete()
        else:
            if item.product.track_stock and qty > item.product.stock_qty:
                return fail(f"Only {item.product.stock_qty} packet(s) of {item.product.name} are left.")
            item.quantity = qty
            item.save()
        cart.save()
        return ok({"cart": cart_payload(request, cart)})

    @handle_exceptions
    def delete(self, request, pk):
        cart = get_cart(request)
        if cart is None:
            return ok({"cart": cart_payload(request, None)})
        if pk == "all":
            cart.items.all().delete()
            cart.coupon = None
        else:
            cart.items.filter(product__slug=pk).delete()
        cart.save()
        return ok({"cart": cart_payload(request, cart)})


class CartCouponViewSet(viewsets.ViewSet):
    @handle_exceptions
    def create(self, request):
        code = str(body(request).get("code") or "").strip()
        if not code:
            return fail("Enter a promo code.")
        cart = get_cart(request)
        items = cart_items(cart)
        if not items:
            return fail("Add something to your cart first.")
        coupon = find_coupon(code)
        if coupon is None:
            return fail("Oye, yeh code galat hai. Please check and try again.")
        subtotal = compute_totals(items)["subtotal"]
        problem = coupon_error(coupon, subtotal, request.user)
        if problem:
            return fail(problem)
        cart.coupon = coupon
        cart.save()
        return ok({"cart": cart_payload(request, cart)})

    @handle_exceptions
    def delete(self, request, pk=None):
        cart = get_cart(request)
        if cart is not None:
            cart.coupon = None
            cart.save()
        return ok({"cart": cart_payload(request, cart)})


def _checkout_settings(cfg):
    return {
        "onlinePct": float(cfg.online_discount_percent), "onlineEnabled": cfg.online_payment_enabled,
        "codEnabled": cfg.cod_enabled, "freeShipAt": float(cfg.free_shipping_above), "shipFee": float(cfg.shipping_fee),
    }


class CheckoutViewSet(viewsets.ViewSet):
    @handle_exceptions
    def list(self, request):
        cfg = StoreSetting.get()
        logged_in = request.user.is_authenticated
        addresses = Address.objects.filter(user=request.user, is_deleted=False) if logged_in else []
        return ok({
            "logged_in": logged_in,
            "user": user_payload(request.user) if logged_in else None,
            "addresses": [address_payload(a) for a in addresses],
            "cart": cart_payload(request),
            "settings": _checkout_settings(cfg),
            "states": STATES,
            "csrf_token": get_token(request),
        })

    @handle_exceptions
    @check_authentication()
    def create(self, request):
        data = body(request)
        user = request.user

        profile = ProfileInputSerializer(data={"name": data.get("name"), "email": data.get("email")})
        if not profile.is_valid():
            return fail(first_error(profile))

        address_in = data.get("address") or {}
        address_in = {**address_in, "name": address_in.get("name") or profile.validated_data["name"], "phone": address_in.get("phone") or user.contact_number}
        s = AddressInputSerializer(data=address_in)
        if not s.is_valid():
            return fail(first_error(s))
        addr = s.validated_data

        cart = get_cart(request)
        if cart is None or not cart.items.exists():
            return fail("Your cart is empty.")

        try:
            with transaction.atomic():
                user.set_full_name(profile.validated_data["name"])
                user.email = profile.validated_data["email"]
                user.save(update_fields=["first_name", "last_name", "email"])

                existing = None
                if data.get("address_id"):
                    existing = Address.objects.filter(pk=data["address_id"], user=user, is_deleted=False).first()
                if existing is None:
                    existing = Address.objects.filter(
                        user=user, is_deleted=False, address_line1__iexact=addr["line1"], pincode=addr["pin"]
                    ).first()
                saved = save_address(user, {**addr, "isDefault": existing.is_default if existing else False}, existing)

                order = place_order(
                    user=user, cart=cart, payment_method=str(data.get("payment_method") or ""),
                    name=profile.validated_data["name"], email=profile.validated_data["email"], phone=user.contact_number,
                    address={"name": addr["name"], "phone": addr["phone"], "line1": addr["line1"], "line2": addr.get("line2", ""),
                             "city": addr["city"].strip(), "state": addr["state"], "pincode": addr["pin"]},
                    note=str(data.get("note") or ""),
                )
        except OrderError as exc:
            return fail(str(exc))

        from UserDetail.views import _welcome

        _welcome(user)
        log_activity(request, "create", "order", f"Placed order {order.order_number} ({order.payment_method})", obj=order)
        order = Order.objects.prefetch_related("items", "payments", "shipments", "history").get(pk=order.pk)
        return ok({
            "order": order_to_frontend(order),
            "needsPayment": order.status == "pending_payment",
            "address": address_payload(saved),
            "user": user_payload(user),
            "cart": cart_payload(request),
        }, status.HTTP_201_CREATED)


class PaymentViewSet(viewsets.ViewSet):
    """create = start paying, update = callback from the gateway, retrieve = check the result."""

    def _order(self, request, number):
        return Order.objects.filter(order_number=number, user=request.user).first()

    @handle_exceptions
    @check_authentication()
    def create(self, request):
        order = self._order(request, body(request).get("order_number"))
        if not order:
            return not_found("Order")
        try:
            payment, info = payments.initiate_payment(order)
        except OrderError as exc:
            return fail(str(exc))
        return ok({"payment": info}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication()
    def update(self, request, pk):
        data = body(request)
        payload = {"status": data.get("status"), "reason": data.get("reason")}
        try:
            payment, success, reason = payments.confirm_payment(pk, payload, user=request.user)
        except OrderError as exc:
            return fail(str(exc))
        order = Order.objects.prefetch_related("items", "payments", "shipments", "history").get(pk=payment.order_id)
        if success:
            log_activity(request, "payment", "order", f"Payment received for {order.order_number}", obj=order)
        return ok({"paid": success, "reason": reason, "order": order_to_frontend(order), "cart": cart_payload(request)})

    @handle_exceptions
    @check_authentication()
    def retrieve(self, request, pk):
        from Order.models import Payment

        payment = Payment.objects.select_related("order").filter(payment_ref=pk, order__user=request.user).first()
        if not payment:
            return not_found("Payment")
        order = payment.order
        return ok({"status": payment.status, "paid": payment.status == "paid", "orderNumber": order.order_number,
                   "amount": float(payment.amount), "reason": payment.failure_reason})


class OrderViewSet(viewsets.ViewSet):
    def _qs(self):
        return Order.objects.prefetch_related("items", "payments", "shipments", "history")

    @handle_exceptions
    @check_authentication()
    def list(self, request):
        orders = self._qs().filter(user=request.user).exclude(status="pending_payment", payment_method="cod")
        return ok({"orders": [order_to_frontend(o) for o in orders]})

    @handle_exceptions
    @check_authentication()
    def retrieve(self, request, pk):
        order = self._qs().filter(order_number=pk, user=request.user).first()
        if not order:
            return not_found("Order")
        return ok({"order": order_to_frontend(order)})

    @handle_exceptions
    @check_authentication()
    def update(self, request, pk):
        """Customers can only cancel an order that has not been approved yet."""
        order = self._qs().filter(order_number=pk, user=request.user).first()
        if not order:
            return not_found("Order")
        if body(request).get("action") != "cancel":
            return fail("Unknown action.")
        if order.status not in ("pending_payment", "placed"):
            return fail("This order has already been confirmed. Please contact support to cancel it.")
        try:
            fulfilment.cancel_order(order, by=request.user, reason="Cancelled by customer")
        except OrderError as exc:
            return fail(str(exc))
        log_activity(request, "cancel", "order", f"Customer cancelled {order.order_number}", obj=order)
        order = self._qs().get(pk=order.pk)
        return ok({"order": order_to_frontend(order)})


class InvoiceViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication()
    def retrieve(self, request, pk):
        order = Order.objects.filter(order_number=pk).first()
        if not order or (order.user_id != request.user.pk and request.user.role != "admin"):
            return not_found("Order")
        if order.status in ("pending_payment", "cancelled"):
            return fail("An invoice is only available for placed orders.")
        pdf = build_invoice_pdf(order)
        response = HttpResponse(pdf, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="Desitoz-Invoice-{order.order_number}.pdf"'
        return response
