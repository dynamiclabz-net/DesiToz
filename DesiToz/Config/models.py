from decimal import Decimal

from django.db import models
from django.utils import timezone


class StoreSetting(models.Model):
    """Single row (pk=1) holding everything the admin can tune without a deploy."""

    # brand copy shown on the storefront
    brand_name = models.CharField(max_length=80, default="Desitoz")
    company_name = models.CharField(max_length=120, default="Univora")
    support_email = models.EmailField(default="hello@desitoz.com")
    support_whatsapp = models.CharField(max_length=15, blank=True, default="")
    idea = models.CharField(max_length=160, default="Loud, but still desi")
    pack_line = models.CharField(max_length=160, default="Made for the love of crunch")
    hashtag = models.CharField(max_length=60, default="#HarFlavourEkKhel")
    about = models.TextField(default=(
        "Desi Toz is a roasted makhana & millet chip with loud desi flavours, made for young Indians "
        "who want crunch without the fried-snack guilt."
    ))

    # money rules
    online_discount_percent = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("5.00"))
    free_shipping_above = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("289.00"))
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("49.00"))
    max_qty_per_item = models.PositiveSmallIntegerField(default=20)
    online_payment_enabled = models.BooleanField(default=True)
    cod_enabled = models.BooleanField(default=True)

    # orders
    auto_approve_orders = models.BooleanField(
        default=False, help_text="Skip manual approval: new orders go straight to Confirmed."
    )
    abandoned_cart_after_hours = models.PositiveSmallIntegerField(default=1)

    # invoice / legal
    legal_name = models.CharField(max_length=160, default="Univora")
    gstin = models.CharField(max_length=20, blank=True, default="")
    fssai_number = models.CharField(max_length=30, blank=True, default="")
    invoice_prefix = models.CharField(max_length=10, default="DT")
    business_address = models.TextField(blank=True, default="")
    business_state = models.CharField(max_length=60, default="Gujarat")
    default_gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("12.00"))

    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "config_store_setting"
        verbose_name = "Store setting"
        verbose_name_plural = "Store settings"

    def __str__(self):
        return "Store settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        self.updated_at = timezone.now()
        super().save(*args, **kwargs)

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
