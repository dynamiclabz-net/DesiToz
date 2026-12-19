"""Audience filters for email marketing.

`filters` (all optional, all combined with AND):
  orders_min / orders_max   number of valid orders (0 and 0 = never ordered, 1 and 1 = first order only,
                            6 and empty = more than 5 orders ...)
  states                    list of states (shipping state of any order, or a saved address)
  ordered_from / ordered_to dates: has an order inside this window
  inactive_days             last order is at least N days old
  products + product_mode   list of product ids, mode "bought" (default) or "not_bought"
  spent_min / spent_max     lifetime spend in rupees
  joined_from / joined_to   sign-up dates
  coupon_used               "yes" / "no"
  role                      customer (default) / admin / all
Customers without an email address, inactive users and people who opted out are always excluded."""
from datetime import timedelta

from django.db.models import Count, Exists, Max, OuterRef, Q, Sum
from django.utils import timezone
from django.utils.dateparse import parse_date

from Order.models import CouponRedemption, Order, OrderItem
from UserDetail.models import Address, User

VALID = ["placed", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"]


def _num(value):
    try:
        return None if value in (None, "") else float(value)
    except (TypeError, ValueError):
        return None


def build_segment(filters):
    f = filters or {}
    qs = User.objects.filter(is_active=True, marketing_opt_in=True).exclude(email__isnull=True).exclude(email="")
    role = f.get("role") or "customer"
    if role in ("customer", "admin"):
        qs = qs.filter(role=role)

    valid_orders = Q(orders__status__in=VALID)
    qs = qs.annotate(
        orders_count=Count("orders", filter=valid_orders, distinct=True),
        spent=Sum("orders__total", filter=valid_orders),
        last_order=Max("orders__created_at", filter=valid_orders),
    )

    lo, hi = _num(f.get("orders_min")), _num(f.get("orders_max"))
    if lo is not None:
        qs = qs.filter(orders_count__gte=lo)
    if hi is not None:
        qs = qs.filter(orders_count__lte=hi)

    states = [s for s in (f.get("states") or []) if s]
    if states:
        qs = qs.filter(
            Q(Exists(Order.objects.filter(user=OuterRef("pk"), status__in=VALID, ship_state__in=states)))
            | Q(Exists(Address.objects.filter(user=OuterRef("pk"), is_deleted=False, state__in=states)))
        )

    d_from, d_to = parse_date(str(f.get("ordered_from") or "")), parse_date(str(f.get("ordered_to") or ""))
    if d_from or d_to:
        window = Order.objects.filter(user=OuterRef("pk"), status__in=VALID)
        if d_from:
            window = window.filter(created_at__date__gte=d_from)
        if d_to:
            window = window.filter(created_at__date__lte=d_to)
        qs = qs.filter(Exists(window))

    days = _num(f.get("inactive_days"))
    if days:
        qs = qs.filter(last_order__isnull=False, last_order__lte=timezone.now() - timedelta(days=int(days)))

    product_ids = [int(p) for p in (f.get("products") or []) if str(p).isdigit()]
    if product_ids:
        bought = Exists(OrderItem.objects.filter(order__user=OuterRef("pk"), order__status__in=VALID, product_id__in=product_ids))
        qs = qs.filter(~bought) if f.get("product_mode") == "not_bought" else qs.filter(bought)

    smin, smax = _num(f.get("spent_min")), _num(f.get("spent_max"))
    if smin is not None:
        qs = qs.filter(spent__gte=smin)
    if smax is not None:
        qs = qs.filter(Q(spent__lte=smax) | Q(spent__isnull=True))

    j_from, j_to = parse_date(str(f.get("joined_from") or "")), parse_date(str(f.get("joined_to") or ""))
    if j_from:
        qs = qs.filter(date_joined__date__gte=j_from)
    if j_to:
        qs = qs.filter(date_joined__date__lte=j_to)

    if f.get("coupon_used") in ("yes", "no"):
        used = Exists(CouponRedemption.objects.filter(user=OuterRef("pk")))
        qs = qs.filter(used) if f["coupon_used"] == "yes" else qs.filter(~used)

    return qs.order_by("-date_joined")
