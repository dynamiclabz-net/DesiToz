from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Address, OTPVerification, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-date_joined",)
    list_display = ("contact_number", "full_name", "email", "role", "is_active", "date_joined")
    list_filter = ("role", "is_active", "marketing_opt_in")
    search_fields = ("contact_number", "email", "first_name", "last_name")
    fieldsets = (
        (None, {"fields": ("contact_number", "password")}),
        ("Personal", {"fields": ("first_name", "last_name", "email", "marketing_opt_in", "welcome_email_sent")}),
        ("Access", {"fields": ("role", "is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("date_joined", "last_login_at")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("contact_number", "role", "password1", "password2")}),
    )


@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ("full_name", "user", "city", "state", "pincode", "is_default", "is_deleted")
    list_filter = ("state", "is_default", "is_deleted")
    search_fields = ("full_name", "mobile", "pincode", "user__contact_number")


@admin.register(OTPVerification)
class OTPVerificationAdmin(admin.ModelAdmin):
    list_display = ("mobile", "is_verified", "attempt_count", "created_at", "expires_at")
    list_filter = ("is_verified",)
    search_fields = ("mobile",)
    readonly_fields = ("otp",)
