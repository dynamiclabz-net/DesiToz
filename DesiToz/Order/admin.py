from django.contrib import admin

from .models import (
    Cart, CartItem, Coupon, CouponRedemption, Order, OrderItem, OrderStatusHistory, Payment, Shipment,
)


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = ("code", "discount_type", "value", "min_order_value", "used_count", "usage_limit", "active", "valid_to")
    list_filter = ("discount_type", "active", "first_order_only")
    search_fields = ("code", "description")


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "session_key", "coupon", "converted", "updated_at")
    list_filter = ("converted",)
    search_fields = ("user__contact_number", "session_key")
    inlines = [CartItemInline]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("line_total",)


class HistoryInline(admin.TabularInline):
    model = OrderStatusHistory
    extra = 0


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = ("payload",)


class ShipmentInline(admin.TabularInline):
    model = Shipment
    extra = 0
    readonly_fields = ("events",)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("order_number", "customer_name", "customer_phone", "status", "payment_method", "payment_status", "total", "created_at")
    list_filter = ("status", "payment_method", "payment_status", "ship_state")
    search_fields = ("order_number", "customer_name", "customer_phone", "customer_email")
    date_hierarchy = "created_at"
    inlines = [OrderItemInline, PaymentInline, ShipmentInline, HistoryInline]


@admin.register(CouponRedemption)
class CouponRedemptionAdmin(admin.ModelAdmin):
    list_display = ("coupon", "user", "order", "amount", "created_at")
