"""Admin-only APIs for orders, shipping, coupons, abandoned carts, the dashboard and store settings."""
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import status, viewsets

from Config.models import StoreSetting
from Order.couriers import provider_catalog
from Order.models import Cart, Coupon, Order, OrderItem
from Order.serializers import admin_order_detail, admin_order_row, coupon_payload
from Order.services import fulfilment
from Order.services.orders import STATUS_LABEL, OrderError
from Order.services.pricing import money
from Product.models import Product
from UserDetail.models import User
from utils.activity import log_activity
from utils.decorators import check_authentication, handle_exceptions
from utils.pagination import paginate
from utils.responses import body, fail, not_found, num, ok

ADMIN = "admin"
SALE_STATUSES = ["placed", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"]


def _full(qs):
    return qs.prefetch_related("items", "payments", "shipments", "history__changed_by").select_related("user", "approved_by")


class AdminOrderViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        p = request.query_params
        qs = Order.objects.prefetch_related("items").all()
        q = (p.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(order_number__icontains=q) | Q(customer_name__icontains=q) | Q(customer_phone__icontains=q)
                | Q(customer_email__icontains=q) | Q(ship_pincode__icontains=q)
            )
        counts = dict(qs.values_list("status").annotate(n=Count("id")).values_list("status", "n"))
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("payment_method") in ("online", "cod"):
            qs = qs.filter(payment_method=p["payment_method"])
        if p.get("payment_status"):
            qs = qs.filter(payment_status=p["payment_status"])
        if p.get("state"):
            qs = qs.filter(ship_state=p["state"])
        d_from, d_to = parse_date(p.get("date_from") or ""), parse_date(p.get("date_to") or "")
        if d_from:
            qs = qs.filter(created_at__date__gte=d_from)
        if d_to:
            qs = qs.filter(created_at__date__lte=d_to)
        sort = {"total": "total", "-total": "-total", "oldest": "created_at"}.get(p.get("sort"), "-created_at")
        items, meta = paginate(qs.order_by(sort, "-id"), request, default_size=25)
        return ok({
            "orders": [admin_order_row(o) for o in items],
            "meta": meta,
            "counts": {**{k: counts.get(k, 0) for k, _ in Order._meta.get_field("status").choices}, "all": sum(counts.values())},
            "states": sorted(Order.objects.values_list("ship_state", flat=True).distinct()),
            "autoApprove": StoreSetting.get().auto_approve_orders,
        })

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def retrieve(self, request, pk):
        lookup = Q(order_number=pk) | (Q(pk=pk) if str(pk).isdigit() else Q())
        order = _full(Order.objects).filter(lookup).first()
        if not order:
            return not_found("Order")
        return ok({
            "order": admin_order_detail(order),
            "providers": provider_catalog(),
            "statuses": [{"key": k, "label": v} for k, v in Order._meta.get_field("status").choices],
        })

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def create(self, request):
        """Bulk actions: approve selected orders, or approve every order that is waiting."""
        data = body(request)
        action = data.get("action")
        if action == "bulk_approve":
            ids = [i for i in (data.get("ids") or []) if str(i).isdigit()]
            done, skipped = fulfilment.bulk_approve(ids, by=request.user)
        elif action == "approve_all_pending":
            ids = list(Order.objects.filter(status="placed").values_list("pk", flat=True))
            done, skipped = fulfilment.bulk_approve(ids, by=request.user)
        else:
            return fail("Unknown action.")
        log_activity(request, "bulk_approve", "order", f"Approved {done} order(s)", metadata={"approved": done, "skipped": skipped})
        return ok({"approved": done, "skipped": skipped})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def update(self, request, pk):
        order = Order.objects.filter(pk=pk).first()
        if not order:
            return not_found("Order")
        data = body(request)
        action = data.get("action")
        try:
            if action == "approve":
                fulfilment.approve_order(order, by=request.user)
            elif action == "set_status":
                fulfilment.set_status(order, data.get("status"), by=request.user, note=str(data.get("note") or ""))
            elif action == "cancel":
                fulfilment.cancel_order(order, by=request.user, reason=str(data.get("reason") or "Cancelled by admin"))
            elif action == "mark_paid":
                fulfilment.mark_payment_paid(order, by=request.user, reference=str(data.get("reference") or ""))
            elif action == "note":
                order.admin_note = str(data.get("admin_note") or "")[:2000]
                order.save(update_fields=["admin_note", "updated_at"])
            elif action == "ship":
                eta = parse_date(str(data.get("estimated_delivery") or "")) if data.get("estimated_delivery") else None
                fulfilment.ship_order(order, str(data.get("provider") or "manual"), {**data, "estimated_delivery": eta}, by=request.user)
            elif action == "sync_tracking":
                fulfilment.sync_tracking(order)
            elif action == "update_shipment":
                shipment = order.shipments.filter(is_active=True).first()
                if not shipment:
                    raise OrderError("This order has no active shipment.")
                for field in ("courier_name", "awb", "tracking_url", "notes"):
                    if field in data:
                        setattr(shipment, field, str(data.get(field) or "")[:300])
                shipment.events = (shipment.events or []) + [{"at": timezone.now().isoformat(), "text": "Shipment details edited"}]
                shipment.save()
            else:
                return fail("Unknown action.")
        except OrderError as exc:
            return fail(str(exc))
        log_activity(request, action, "order", f"{action} on {order.order_number}", obj=order, metadata={"status": data.get("status", "")})
        return ok({"order": admin_order_detail(_full(Order.objects).get(pk=order.pk))})


class AdminShippingViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        return ok({"providers": provider_catalog()})


class AdminDashboardViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        now = timezone.now()
        today = timezone.localdate()
        sales = Order.objects.filter(status__in=SALE_STATUSES)

        def agg(qs):
            r = qs.aggregate(n=Count("id"), revenue=Sum("total"))
            return {"orders": r["n"] or 0, "revenue": num(money(r["revenue"] or 0))}

        since_30 = now - timedelta(days=30)
        daily_qs = (
            sales.filter(created_at__date__gte=today - timedelta(days=13))
            .annotate(day=TruncDate("created_at")).values("day").annotate(n=Count("id"), revenue=Sum("total"))
        )
        by_day = {r["day"]: r for r in daily_qs}
        daily = []
        for i in range(13, -1, -1):
            d = today - timedelta(days=i)
            r = by_day.get(d)
            daily.append({"date": d.isoformat(), "orders": r["n"] if r else 0, "revenue": num(money(r["revenue"])) if r else 0})

        cfg = StoreSetting.get()
        cutoff = now - timedelta(hours=cfg.abandoned_cart_after_hours)
        abandoned = Cart.objects.filter(converted=False, updated_at__lt=cutoff, items__isnull=False).distinct()
        abandoned_value = Decimal("0")
        for cart in abandoned.prefetch_related("items__product")[:500]:
            abandoned_value += sum((i.product.price * i.quantity for i in cart.items.all()), Decimal("0"))

        top = (
            OrderItem.objects.filter(order__status__in=SALE_STATUSES)
            .values("name").annotate(qty=Sum("quantity"), revenue=Sum("line_total")).order_by("-qty")[:5]
        )
        status_counts = dict(Order.objects.values_list("status").annotate(n=Count("id")).values_list("status", "n"))
        return ok({
            "today": agg(sales.filter(created_at__date=today)),
            "last30": agg(sales.filter(created_at__gte=since_30)),
            "allTime": agg(sales),
            "awaitingApproval": Order.objects.filter(status="placed").count(),
            "toShip": Order.objects.filter(status__in=("confirmed", "packed")).count(),
            "inTransit": Order.objects.filter(status__in=("shipped", "out_for_delivery")).count(),
            "awaitingPayment": Order.objects.filter(status="pending_payment").count(),
            "abandonedCarts": {"count": abandoned.count(), "value": num(money(abandoned_value))},
            "customers": {
                "total": User.objects.filter(role="customer").count(),
                "new30": User.objects.filter(role="customer", date_joined__gte=since_30).count(),
            },
            "daily": daily,
            "statusBreakdown": [{"key": k, "label": STATUS_LABEL[k], "count": status_counts.get(k, 0)} for k in STATUS_LABEL],
            "topProducts": [{"name": t["name"], "qty": t["qty"], "revenue": num(t["revenue"])} for t in top],
            "recentOrders": [admin_order_row(o) for o in Order.objects.prefetch_related("items")[:8]],
            "lowStock": [
                {"id": p.pk, "name": p.name, "stock": p.stock_qty}
                for p in Product.objects.filter(track_stock=True, stock_qty__lte=10, is_deleted=False, active=True)[:6]
            ],
            "autoApprove": cfg.auto_approve_orders,
        })


class AdminAbandonedCartViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        cfg = StoreSetting.get()
        hours = request.query_params.get("hours")
        hours = int(hours) if str(hours).isdigit() else cfg.abandoned_cart_after_hours
        cutoff = timezone.now() - timedelta(hours=hours)
        qs = (
            Cart.objects.filter(converted=False, updated_at__lt=cutoff, items__isnull=False).distinct()
            .select_related("user", "coupon").prefetch_related("items__product").order_by("-updated_at")
        )
        who = request.query_params.get("who")
        if who == "user":
            qs = qs.filter(user__isnull=False)
        elif who == "guest":
            qs = qs.filter(user__isnull=True)
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(user__contact_number__icontains=q) | Q(user__first_name__icontains=q) | Q(user__email__icontains=q))
        from utils.pagination import paginate

        rows, meta = paginate(qs, request, default_size=25)
        out = []
        for cart in rows:
            items = [{"name": i.product.name, "slug": i.product.slug, "qty": i.quantity, "price": num(i.product.price)} for i in cart.items.all()]
            value = sum((i.product.price * i.quantity for i in cart.items.all()), Decimal("0"))
            out.append({
                "id": cart.pk,
                "customer": (cart.user.full_name or "") if cart.user else "Guest visitor",
                "phone": cart.user.contact_number if cart.user else "",
                "email": (cart.user.email or "") if cart.user else "",
                "isGuest": cart.user_id is None,
                "items": items, "itemCount": sum(i["qty"] for i in items), "value": num(value),
                "coupon": cart.coupon.code if cart.coupon else "",
                "createdAt": cart.created_at.isoformat(), "updatedAt": cart.updated_at.isoformat(),
            })
        return ok({"carts": out, "meta": meta, "afterHours": hours})


class AdminCouponViewSet(viewsets.ViewSet):
    def _fill(self, coupon, data, creating):
        if creating or "code" in data:
            code = str(data.get("code") or "").strip().upper()
            if not (3 <= len(code) <= 30) or not code.replace("-", "").replace("_", "").isalnum():
                raise ValueError("Code must be 3 to 30 letters or numbers.")
            if Coupon.objects.filter(code=code).exclude(pk=coupon.pk).exists():
                raise ValueError("A coupon with this code already exists.")
            coupon.code = code
        if creating or "type" in data:
            if data.get("type") not in ("percent", "flat"):
                raise ValueError("Choose percent or flat discount.")
            coupon.discount_type = data["type"]
        if creating or "value" in data:
            try:
                value = Decimal(str(data.get("value")))
            except (InvalidOperation, TypeError):
                raise ValueError("Enter the discount value.")
            if value <= 0:
                raise ValueError("The discount must be more than zero.")
            if coupon.discount_type == "percent" and value > 100:
                raise ValueError("A percent discount can not be more than 100.")
            coupon.value = value

        def opt_dec(key, attr):
            if key in data:
                raw = data.get(key)
                if raw in (None, ""):
                    setattr(coupon, attr, None if attr == "max_discount" else Decimal("0"))
                else:
                    try:
                        v = Decimal(str(raw))
                    except InvalidOperation:
                        raise ValueError(f"{key} must be a number.")
                    if v < 0:
                        raise ValueError(f"{key} can not be negative.")
                    setattr(coupon, attr, v)

        opt_dec("maxDiscount", "max_discount")
        opt_dec("minOrder", "min_order_value")
        for key, attr in (("usageLimit", "usage_limit"), ("perUserLimit", "per_user_limit")):
            if key in data:
                raw = data.get(key)
                if raw in (None, ""):
                    setattr(coupon, attr, None)
                elif str(raw).isdigit() and int(raw) > 0:
                    setattr(coupon, attr, int(raw))
                else:
                    raise ValueError("Limits must be whole numbers.")
        if "description" in data:
            coupon.description = str(data.get("description") or "")[:200]
        if "firstOrderOnly" in data:
            coupon.first_order_only = data["firstOrderOnly"] in (True, "true", "1")
        if "active" in data:
            coupon.active = data["active"] in (True, "true", "1")
        for key, attr in (("validFrom", "valid_from"), ("validTo", "valid_to")):
            if key in data:
                raw = data.get(key)
                if not raw:
                    setattr(coupon, attr, None)
                else:
                    parsed = parse_datetime(str(raw)) or (parse_date(str(raw)) and timezone.make_aware(
                        timezone.datetime.combine(parse_date(str(raw)), timezone.datetime.min.time())))
                    if parsed is None:
                        raise ValueError("Enter valid dates.")
                    if timezone.is_naive(parsed):
                        parsed = timezone.make_aware(parsed)
                    setattr(coupon, attr, parsed)
        if coupon.valid_from and coupon.valid_to and coupon.valid_to <= coupon.valid_from:
            raise ValueError("The end date must be after the start date.")
        coupon.save()

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        qs = Coupon.objects.all()
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(code__icontains=q) | Q(description__icontains=q))
        state = request.query_params.get("state")
        now = timezone.now()
        if state == "active":
            qs = qs.filter(active=True).filter(Q(valid_to__isnull=True) | Q(valid_to__gte=now))
        elif state == "expired":
            qs = qs.filter(valid_to__lt=now)
        elif state == "inactive":
            qs = qs.filter(active=False)
        items, meta = paginate(qs, request, default_size=25)
        return ok({"coupons": [coupon_payload(c) for c in items], "meta": meta})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def retrieve(self, request, pk):
        coupon = Coupon.objects.filter(pk=pk).first()
        if not coupon:
            return not_found("Coupon")
        redemptions = [
            {"order": r.order.order_number, "customer": r.order.customer_name, "phone": r.order.customer_phone,
             "amount": num(r.amount), "at": r.created_at.isoformat()}
            for r in coupon.redemptions.select_related("order")[:50]
        ]
        return ok({"coupon": coupon_payload(coupon), "redemptions": redemptions})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def create(self, request):
        coupon = Coupon(created_by=request.user)
        try:
            self._fill(coupon, body(request), True)
        except ValueError as exc:
            return fail(str(exc))
        log_activity(request, "create", "coupon", f"Created coupon {coupon.code}", obj=coupon)
        return ok({"coupon": coupon_payload(coupon)}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def update(self, request, pk):
        coupon = Coupon.objects.filter(pk=pk).first()
        if not coupon:
            return not_found("Coupon")
        try:
            self._fill(coupon, body(request), False)
        except ValueError as exc:
            return fail(str(exc))
        log_activity(request, "update", "coupon", f"Updated coupon {coupon.code}", obj=coupon)
        return ok({"coupon": coupon_payload(coupon)})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def delete(self, request, pk):
        coupon = Coupon.objects.filter(pk=pk).first()
        if not coupon:
            return not_found("Coupon")
        if coupon.redemptions.exists():
            coupon.active = False  # keep the history of orders that used it
            coupon.save(update_fields=["active"])
            log_activity(request, "deactivate", "coupon", f"Deactivated coupon {coupon.code}", obj=coupon)
            return ok({"id": pk, "deleted": False, "deactivated": True})
        code = coupon.code
        coupon.delete()
        log_activity(request, "delete", "coupon", f"Deleted coupon {code}")
        return ok({"id": pk, "deleted": True})
