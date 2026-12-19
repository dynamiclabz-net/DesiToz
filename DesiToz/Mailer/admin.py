from django.contrib import admin

from .models import Campaign, EmailLog


@admin.register(EmailLog)
class EmailLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "event", "recipient", "subject", "status")
    list_filter = ("event", "status")
    search_fields = ("recipient", "subject", "dedupe_key")
    readonly_fields = ("dedupe_key", "provider_id", "error")


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ("name", "subject", "status", "recipient_count", "sent_count", "failed_count", "created_at")
    list_filter = ("status",)
    search_fields = ("name", "subject")
