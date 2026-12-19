from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

MONEY = dict(max_digits=10, decimal_places=2)


class Coupon(models.Model):
    TYPE_CHOICES = (("percent", "Percent off"), ("flat", "Flat amount off"))

    code = models.CharField(max_length=30, unique=True)
    description = models.CharField(max_length=200, blank=True, default="")
    discount_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default="percent")
    value = models.DecimalField(**MONEY)
    max_discount = models.DecimalField(null=True, blank=True, **MONEY)
    min_order_value = models.DecimalField(default=Decimal("0"), **MONEY)

    usage_limit = models.PositiveIntegerField(null=True, blank=True, help_text="Total redemptions allowed. Empty = unlimited.")
    per_user_limit = models.PositiveIntegerField(null=True, blank=True, help_text="Per customer. Empty = unlimited.")
    first_order_only = models.BooleanField(default=False)
    used_count = models.PositiveIntegerField(default=0)

    valid_from = models.DateTimeField(null=True, blank=True)
    valid_to = models.DateTimeField(null=True, blank=True)
    active = models.BooleanField(default=True)

    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "order_coupon"
        ordering = ["-created_at"]

    def __str__(self):
        return self.code

    def save(self, *args, **kwargs):
        self.code = (self.code or "").strip().upper()
        super().save(*args, **kwargs)


class Cart(models.Model):
    """One active cart per logged-in user, or per anonymous browser session."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, related_name="carts", on_delete=models.CASCADE)
    session_key = models.CharField(max_length=64, null=True, blank=True, db_index=True)
    coupon = models.ForeignKey(Coupon, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    converted = models.BooleanField(default=False, db_index=True)  # became an order
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        db_table = "order_cart"
        ordering = ["-updated_at"]

    def __str__(self):
        return f"Cart #{self.pk} ({self.user or self.session_key})"


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, related_name="items", on_delete=models.CASCADE)
    product = models.ForeignKey("Product.Product", related_name="+", on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField(default=1)
    added_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "order_cart_item"
        unique_together = ("cart", "product")
        ordering = ["added_at", "id"]


ORDER_STATUS = (
    ("pending_payment", "Awaiting payment"),
    ("placed", "Placed"),
    ("confirmed", "Confirmed"),
    ("packed", "Packed"),
    ("shipped", "Shipped"),
    ("out_for_delivery", "Out for delivery"),
    ("delivered", "Delivered"),
    ("cancelled", "Cancelled"),
)
PAYMENT_STATUS = (
    ("pending", "Pending"),
    ("processing", "Processing"),
    ("paid", "Paid"),
    ("failed", "Failed"),
    ("refund_pending", "Refund pending"),
    ("refunded", "Refunded"),
)


class Order(models.Model):
    order_number = models.CharField(max_length=20, unique=True, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="orders")

    status = models.CharField(max_length=20, choices=ORDER_STATUS, default="pending_payment", db_index=True)
    payment_method = models.CharField(max_length=10, choices=(("online", "Online"), ("cod", "Cash on delivery")))
    payment_status = models.CharField(max_length=16, choices=PAYMENT_STATUS, default="pending", db_index=True)

    # customer + delivery snapshot (never changes when the user edits their profile later)
    customer_name = models.CharField(max_length=150)
    customer_email = models.EmailField(blank=True, default="")
    customer_phone = models.CharField(max_length=15)
    ship_name = models.CharField(max_length=150)
    ship_phone = models.CharField(max_length=15)
    ship_line1 = models.CharField(max_length=255)
    ship_line2 = models.CharField(max_length=255, blank=True, default="")
    ship_city = models.CharField(max_length=100)
    ship_state = models.CharField(max_length=100, db_index=True)
    ship_pincode = models.CharField(max_length=10)
    ship_country = models.CharField(max_length=60, default="India")

    # money
    subtotal = models.DecimalField(**MONEY)
    coupon_code = models.CharField(max_length=30, blank=True, default="")
    coupon_discount = models.DecimalField(default=Decimal("0"), **MONEY)
    online_discount = models.DecimalField(default=Decimal("0"), **MONEY)
    shipping_fee = models.DecimalField(default=Decimal("0"), **MONEY)
    tax_total = models.DecimalField(default=Decimal("0"), **MONEY)  # GST already included in the prices
    total = models.DecimalField(**MONEY)

    customer_note = models.CharField(max_length=300, blank=True, default="")
    admin_note = models.TextField(blank=True, default="")
    invoice_number = models.CharField(max_length=30, blank=True, default="")

    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    stock_reserved = models.BooleanField(default=False)

    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    placed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "order_order"
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.order_number

    @property
    def is_valid_sale(self):
        return self.status not in ("pending_payment", "cancelled")


class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name="items", on_delete=models.CASCADE)
    product = models.ForeignKey("Product.Product", null=True, on_delete=models.SET_NULL, related_name="+")
    name = models.CharField(max_length=140)
    slug = models.CharField(max_length=140)
    net_weight = models.CharField(max_length=30, blank=True, default="")
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(**MONEY)
    line_total = models.DecimalField(**MONEY)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("12.00"))
    hsn_code = models.CharField(max_length=12, blank=True, default="")

    class Meta:
        db_table = "order_order_item"
        ordering = ["id"]


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, related_name="history", on_delete=models.CASCADE)
    status = models.CharField(max_length=20)
    note = models.CharField(max_length=300, blank=True, default="")
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "order_status_history"
        ordering = ["created_at", "id"]


class CouponRedemption(models.Model):
    coupon = models.ForeignKey(Coupon, related_name="redemptions", on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    order = models.OneToOneField(Order, related_name="coupon_redemption", on_delete=models.CASCADE)
    amount = models.DecimalField(**MONEY)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "order_coupon_redemption"
        ordering = ["-created_at"]


class Payment(models.Model):
    """One row per payment attempt. A failed online payment can be retried with a new row."""

    order = models.ForeignKey(Order, related_name="payments", on_delete=models.CASCADE)
    method = models.CharField(max_length=10)
    gateway = models.CharField(max_length=20, default="mock")
    status = models.CharField(max_length=16, choices=PAYMENT_STATUS, default="pending", db_index=True)
    amount = models.DecimalField(**MONEY)
    payment_ref = models.CharField(max_length=40, unique=True, db_index=True)
    gateway_order_id = models.CharField(max_length=80, blank=True, default="")
    gateway_payment_id = models.CharField(max_length=80, blank=True, default="")
    payload = models.JSONField(default=dict, blank=True)
    failure_reason = models.CharField(max_length=200, blank=True, default="")
    created_at = models.DateTimeField(default=timezone.now)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "order_payment"
        ordering = ["-created_at", "-id"]


class Shipment(models.Model):
    PROVIDER_CHOICES = (("manual", "Manual / own delivery"), ("shiprocket", "Shiprocket"), ("delhivery", "Delhivery"))

    order = models.ForeignKey(Order, related_name="shipments", on_delete=models.CASCADE)
    provider = models.CharField(max_length=20, choices=PROVIDER_CHOICES, default="manual")
    status = models.CharField(max_length=30, default="booked")
    courier_name = models.CharField(max_length=80, blank=True, default="")
    awb = models.CharField(max_length=60, blank=True, default="", help_text="Tracking / AWB number")
    tracking_url = models.URLField(blank=True, default="")
    label_url = models.URLField(blank=True, default="")
    provider_order_id = models.CharField(max_length=60, blank=True, default="")
    estimated_delivery = models.DateField(null=True, blank=True)
    weight_grams = models.PositiveIntegerField(default=0)
    notes = models.CharField(max_length=300, blank=True, default="")
    events = models.JSONField(default=list, blank=True)
    error = models.CharField(max_length=300, blank=True, default="")
    is_active = models.BooleanField(default=True)  # the latest booking for the order
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "order_shipment"
        ordering = ["-created_at", "-id"]
