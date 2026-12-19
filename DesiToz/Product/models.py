from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


class Category(models.Model):
    """Only one category (Chips) exists today. It is built for future ranges and is hidden on the storefront."""

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    description = models.TextField(blank=True, default="")
    image = models.ImageField(upload_to="categories/", blank=True, null=True)
    is_default = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "product_category"
        verbose_name_plural = "Categories"
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)[:140]
        super().save(*args, **kwargs)
        if self.is_default:
            Category.objects.exclude(pk=self.pk).filter(is_default=True).update(is_default=False)

    @classmethod
    def default(cls):
        return cls.objects.filter(is_default=True, active=True).first() or cls.objects.filter(active=True).first()


class Ingredient(models.Model):
    """Shared image library. The same ingredient art floats around several packets and the homepage."""

    slug = models.SlugField(max_length=80, unique=True)
    name = models.CharField(max_length=120)
    image = models.ImageField(upload_to="ingredients/")
    is_generic = models.BooleanField(
        default=False, help_text="Generic art used in the homepage pile and floating decoration (chips, makhana, millet...)."
    )
    sort_order = models.PositiveIntegerField(default=0)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "product_ingredient"
        ordering = ["sort_order", "slug"]

    def __str__(self):
        return self.name


class Product(models.Model):
    THEME_TONES = (("light", "Light packet (dark text)"), ("dark", "Dark packet (light text)"))

    category = models.ForeignKey(Category, related_name="products", on_delete=models.PROTECT)
    name = models.CharField(max_length=140)
    slug = models.SlugField(max_length=140, unique=True)
    sku = models.CharField(max_length=40, unique=True, blank=True)

    price = models.DecimalField(max_digits=10, decimal_places=2)
    mrp = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    net_weight = models.CharField(max_length=30, default="80 g")
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("12.00"))
    hsn_code = models.CharField(max_length=12, default="2106")

    tagline = models.CharField(max_length=200, blank=True, default="")
    description = models.TextField(blank=True, default="")
    hint = models.CharField(max_length=200, blank=True, default="", help_text="The line the mascot says when you hover the pack.")
    tags = models.JSONField(default=list, blank=True)  # e.g. ["Tangy", "Spicy"]

    packet_image = models.ImageField(upload_to="products/packets/")
    game_name = models.CharField(max_length=80, blank=True, default="")
    game_en = models.CharField(max_length=80, blank=True, default="")
    game_line = models.CharField(max_length=300, blank=True, default="")
    game_image = models.ImageField(upload_to="products/games/", blank=True, null=True)

    theme_bg = models.CharField(max_length=9, default="#FFC72C")
    theme_bg2 = models.CharField(max_length=9, default="#F7A21B")
    theme_ink = models.CharField(max_length=9, default="#4A0A07")
    theme_on = models.CharField(max_length=9, default="#4A0A07")
    theme_accent = models.CharField(max_length=9, default="#E5302A")
    theme_tone = models.CharField(max_length=5, choices=THEME_TONES, default="light")

    track_stock = models.BooleanField(default=False)
    stock_qty = models.IntegerField(default=0)

    sort_order = models.PositiveIntegerField(default=0)
    active = models.BooleanField(default=True)
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "product_product"
        ordering = ["sort_order", "id"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)[:140]
        if not self.sku:
            self.sku = f"DT-{slugify(self.slug).upper()[:20]}"
        super().save(*args, **kwargs)

    @property
    def in_stock(self):
        return (not self.track_stock) or self.stock_qty > 0


class ProductIngredient(models.Model):
    """The ingredients that float around the pack on the storefront (ordered)."""

    product = models.ForeignKey(Product, related_name="floating_ingredients", on_delete=models.CASCADE)
    ingredient = models.ForeignKey(Ingredient, related_name="+", on_delete=models.PROTECT)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "product_product_ingredient"
        ordering = ["position", "id"]
        unique_together = ("product", "ingredient")


class ProductInside(models.Model):
    """The 'what is inside' circles on the product page: a label plus an ingredient picture."""

    product = models.ForeignKey(Product, related_name="inside_items", on_delete=models.CASCADE)
    ingredient = models.ForeignKey(Ingredient, related_name="+", on_delete=models.PROTECT)
    label = models.CharField(max_length=80)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "product_product_inside"
        ordering = ["position", "id"]


class ProductImage(models.Model):
    """Optional extra gallery pictures for a product."""

    product = models.ForeignKey(Product, related_name="gallery", on_delete=models.CASCADE)
    image = models.ImageField(upload_to="products/gallery/")
    alt = models.CharField(max_length=160, blank=True, default="")
    position = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "product_product_image"
        ordering = ["position", "id"]


class ProductNutrition(models.Model):
    product = models.ForeignKey(Product, related_name="nutrition", on_delete=models.CASCADE)
    label = models.CharField(max_length=80)
    value = models.CharField(max_length=80)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "product_product_nutrition"
        ordering = ["position", "id"]


class StockMovement(models.Model):
    """Every stock change is recorded so inventory stays traceable."""

    product = models.ForeignKey(Product, related_name="stock_movements", on_delete=models.CASCADE)
    change = models.IntegerField()
    balance_after = models.IntegerField(default=0)
    reason = models.CharField(max_length=60)  # order, cancel, manual, seed
    order_number = models.CharField(max_length=30, blank=True, default="")
    note = models.CharField(max_length=200, blank=True, default="")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "product_stock_movement"
        ordering = ["-created_at", "-id"]
