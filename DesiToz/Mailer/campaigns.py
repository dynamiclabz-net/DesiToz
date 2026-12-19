"""Rendering and sending marketing campaigns."""
import logging
import re
import threading

from django.conf import settings
from django.core import signing
from django.db import connection
from django.urls import reverse
from django.utils import timezone
from django.utils.html import escape

from .emails import base_context, first_name
from .models import Campaign, EmailLog
from .segments import build_segment
from .service import render_html, send_email

logger = logging.getLogger(__name__)
SALT = "desitoz-unsubscribe"
TAG = re.compile(r"\{\{\s*(first_name|name|email)\s*\}\}")


def unsubscribe_url(user):
    token = signing.dumps({"u": user.pk}, salt=SALT)
    return settings.SITE_URL + reverse("unsubscribe-list") + f"?t={token}"


def read_unsubscribe_token(token):
    try:
        return signing.loads(token, salt=SALT, max_age=60 * 60 * 24 * 365)["u"]
    except (signing.BadSignature, KeyError):
        return None


def merge_tags(html, user=None):
    values = {
        "first_name": first_name(user) if user else "friend",
        "name": (user.full_name or "friend") if user else "friend",
        "email": (user.email or "") if user else "",
    }
    return TAG.sub(lambda m: escape(values[m.group(1)]), html or "")


def campaign_context(campaign, user=None):
    ctx = base_context()
    ctx.update({
        "heading": campaign.subject,
        "preview_text": campaign.preview_text,
        "body_html": merge_tags(campaign.body_html, user),
        "unsubscribe_url": unsubscribe_url(user) if user else "",
    })
    return ctx


def preview_html(campaign_like, user=None):
    """HTML for the editor preview (campaign_like needs subject, preview_text, body_html)."""
    return render_html("emails/campaign.html", campaign_context(campaign_like, user), campaign_like.subject)


def send_test(campaign, to, admin_user=None):
    import uuid

    return send_email(
        event="campaign_test", dedupe_key=f"campaign-test:{uuid.uuid4().hex}", to=to,
        subject=f"[Test] {campaign.subject}", template="emails/campaign.html",
        context=campaign_context(campaign, admin_user), user=admin_user, force_sync=True,
    )


def _run(campaign_id):
    try:
        campaign = Campaign.objects.get(pk=campaign_id)
        users = list(build_segment(campaign.filters))
        campaign.recipient_count = len(users)
        campaign.status = "sending"
        campaign.save(update_fields=["recipient_count", "status"])
        sent = failed = 0
        for user in users:
            log = send_email(
                event="campaign", dedupe_key=f"campaign:{campaign.pk}:{user.pk}", to=user.email,
                subject=campaign.subject, template="emails/campaign.html",
                context=campaign_context(campaign, user), user=user, campaign=campaign, force_sync=True,
            )
            if log is not None and log.status == "sent":
                sent += 1
            else:
                failed += 1
        campaign.sent_count, campaign.failed_count = sent, failed
        campaign.status = "sent" if sent or not users else "failed"
        campaign.sent_at = timezone.now()
        campaign.save()
    except Exception:  # noqa: BLE001
        logger.exception("Campaign %s crashed", campaign_id)
        Campaign.objects.filter(pk=campaign_id).update(status="failed")
    finally:
        connection.close()


def start_campaign(campaign):
    """Sends in a background thread so the admin request returns straight away."""
    Campaign.objects.filter(pk=campaign.pk).update(status="sending")
    threading.Thread(target=_run, args=(campaign.pk,), daemon=True).start()
