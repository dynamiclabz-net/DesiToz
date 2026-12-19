"""One call to record who did what. Never raises, so logging can not break a request."""
import logging

logger = logging.getLogger(__name__)


def _ip(request):
    if request is None:
        return None
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    return (forwarded.split(",")[0].strip() if forwarded else request.META.get("REMOTE_ADDR")) or None


def log_activity(request, action, module, description="", obj=None, user=None, metadata=None):
    try:
        from Logs.models import ActivityLog

        actor = user or (getattr(request, "user", None) if request is not None else None)
        if actor is not None and not getattr(actor, "is_authenticated", False):
            actor = None
        ActivityLog.objects.create(
            user=actor,
            actor_label=(actor.full_name or actor.contact_number) if actor else "Guest",
            actor_role=getattr(actor, "role", "") if actor else "",
            action=action,
            module=module,
            description=str(description)[:500],
            object_type=obj.__class__.__name__ if obj is not None else "",
            object_id=str(getattr(obj, "pk", "") or "") if obj is not None else "",
            ip_address=_ip(request),
            user_agent=(request.META.get("HTTP_USER_AGENT", "")[:300] if request is not None else ""),
            metadata=metadata or {},
        )
    except Exception:  # noqa: BLE001
        logger.exception("Could not write activity log")
