from django.contrib import admin

from .models import (
    Category, Ingredient, Product, ProductImage, ProductIngredient, ProductInside, ProductNutrition, StockMovement,
)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "is_default", "active", "sort_order")
    list_filter = ("active", "is_default")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Ingredient)
class IngredientAdmin(admin.ModelAdmin):
    list_display = ("slug", "name", "is_generic", "active", "sort_order")
    list_filter = ("is_generic", "active")
    search_fields = ("slug", "name")


class FloatingInline(admin.TabularInline):
    model = ProductIngredient
    extra = 0


class InsideInline(admin.TabularInline):
    model = ProductInside
    extra = 0


class GalleryInline(admin.TabularInline):
    model = ProductImage
    extra = 0


class NutritionInline(admin.TabularInline):
    model = ProductNutrition
    extra = 0


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "category", "price", "stock_qty", "active", "is_deleted", "sort_order")
    list_filter = ("category", "active", "is_deleted")
    search_fields = ("name", "slug", "sku")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [FloatingInline, InsideInline, NutritionInline, GalleryInline]


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("created_at", "product", "change", "balance_after", "reason", "order_number")
    list_filter = ("reason",)
    search_fields = ("order_number", "product__name")
