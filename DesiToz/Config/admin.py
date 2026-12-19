from django.contrib import admin

from .models import StoreSetting


@admin.register(StoreSetting)
class StoreSettingAdmin(admin.ModelAdmin):
    list_display = ("brand_name", "online_discount_percent", "free_shipping_above", "shipping_fee", "auto_approve_orders")

    def has_add_permission(self, request):
        return not StoreSetting.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
