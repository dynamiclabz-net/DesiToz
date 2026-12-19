from django.conf import settings
from django.db import models
from django.utils import timezone


class ActivityLog(models.Model):
    """Append-only trail of what users and admins did."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="activity")
    actor_label = models.CharField(max_length=160, blank=True, default="")
    actor_role = models.CharField(max_length=20, blank=True, default="")

    module = models.CharField(max_length=40, db_index=True)   # auth, order, product, coupon, ...
    action = models.CharField(max_length=60, db_index=True)   # login, create, update, status_change, ...
    description = models.CharField(max_length=500, blank=True, default="")
    object_type = models.CharField(max_length=60, blank=True, default="")
    object_id = models.CharField(max_length=60, blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)

    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True, default="")
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        db_table = "logs_activity"
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.actor_label}: {self.module}.{self.action}"
