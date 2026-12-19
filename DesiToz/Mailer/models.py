from django.conf import settings
from django.db import models
from django.utils import timezone


class Campaign(models.Model):
    STATUS_CHOICES = (("draft", "Draft"), ("sending", "Sending"), ("sent", "Sent"), ("failed", "Failed"))

    name = models.CharField(max_length=160)
    subject = models.CharField(max_length=200)
    preview_text = models.CharField(max_length=200, blank=True, default="")
    body_html = models.TextField(blank=True, default="")
    filters = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="draft", db_index=True)
    recipient_count = models.PositiveIntegerField(default=0)
    sent_count = models.PositiveIntegerField(default=0)
    failed_count = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now)
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "mailer_campaign"
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class EmailLog(models.Model):
    """Every email we try to send. `dedupe_key` stops the same email going out twice."""

    STATUS_CHOICES = (("queued", "Queued"), ("sent", "Sent"), ("failed", "Failed"), ("skipped", "Skipped"))

    event = models.CharField(max_length=40, db_index=True)  # welcome, order_placed, ..., campaign, test
    dedupe_key = models.CharField(max_length=120, unique=True)
    recipient = models.CharField(max_length=254, blank=True, default="")
    subject = models.CharField(max_length=200, blank=True, default="")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="queued", db_index=True)
    error = models.TextField(blank=True, default="")
    provider_id = models.CharField(max_length=80, blank=True, default="")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    order = models.ForeignKey("Order.Order", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    campaign = models.ForeignKey(Campaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="emails")
    created_at = models.DateTimeField(default=timezone.now)
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "mailer_email_log"
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.event} -> {self.recipient} ({self.status})"
