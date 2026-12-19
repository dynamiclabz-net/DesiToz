"""Sending through Resend. `send_email` never raises: every attempt, success or failure, lives in EmailLog."""
import base64
import logging
import re
import threading
from datetime import timedelta
from html import unescape

from django.conf import settings
from django.db import connection, transaction
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import strip_tags

from .models import EmailLog

logger = logging.getLogger(__name__)
_IN_FLIGHT_WINDOW = timedelta(minutes=5)


def is_configured():
    return bool(settings.RESEND_ENABLED and settings.RESEND_API_KEY and settings.RESEND_FROM_EMAIL)


def html_to_text(html):
    """Plain-text alternative (better deliverability, readable in text-only clients)."""
    html = re.sub(r"(?is)<(style|head|script).*?</\1>", "", html)

    def link(match):
        label = unescape(strip_tags(match.group(2))).strip()
        return f"{label}: {match.group(1)}" if label else ""

    html = re.sub(r'(?is)<a\s[^>]*href="([^"]+)"[^>]*>(.*?)</a>', link, html)
    html = re.sub(r"(?i)<br\s*/?>|</(p|tr|h\d|div|li)>", "\n", html)
    text = unescape(strip_tags(html))
    lines = [re.sub(r"[ \t\u00a0]+", " ", line).strip() for line in text.splitlines()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def _deliver(log_id, payload, threaded):
    import resend

    try:
        resend.api_key = settings.RESEND_API_KEY
        response = resend.Emails.send(payload)
        provider_id = (response or {}).get("id", "") if isinstance(response, dict) else ""
        EmailLog.objects.filter(pk=log_id).update(status="sent", provider_id=provider_id, error="", sent_at=timezone.now())
    except Exception as exc:  # noqa: BLE001
        logger.warning("Resend failed for email log %s: %s", log_id, exc)
        EmailLog.objects.filter(pk=log_id).update(status="failed", error=str(exc)[:1000])
    finally:
        if threaded:
            connection.close()


def render_html(template, context, subject=""):
    return render_to_string(template, {**context, "subject": subject})


def send_email(*, event, dedupe_key, to, subject, template, context, user=None, order=None, campaign=None,
               attachments=None, force_sync=False):
    """Render `template` and send it. Returns the EmailLog row (or None on an unexpected error).

    `attachments`: list of (filename, bytes)."""
    try:
        log, created = EmailLog.objects.get_or_create(
            dedupe_key=dedupe_key,
            defaults={"event": event, "recipient": to or "", "subject": subject, "user": user, "order": order, "campaign": campaign},
        )
        if not created:
            already_sent = log.status == "sent"
            in_flight = log.status == "queued" and timezone.now() - log.created_at < _IN_FLIGHT_WINDOW
            if already_sent or in_flight:
                return log
            log.recipient, log.subject = to or "", subject

        if not to:
            log.status, log.error = "skipped", "The customer has no email address on file."
            log.save()
            return log
        if not is_configured():
            log.status = "skipped"
            log.error = "Resend is not configured. Set RESEND_API_KEY (and check RESEND_FROM_EMAIL)."
            log.save()
            return log

        html = render_html(template, {**context, "recipient": to}, subject)
        payload = {
            "from": settings.RESEND_FROM_EMAIL,
            "to": [to],
            "subject": subject,
            "html": html,
            "text": html_to_text(html),
        }
        if settings.RESEND_REPLY_TO:
            payload["reply_to"] = settings.RESEND_REPLY_TO
        if attachments:
            payload["attachments"] = [
                {"filename": name, "content": base64.b64encode(content).decode("ascii")} for name, content in attachments
            ]

        log.status, log.error = "queued", ""
        log.save()

        if settings.RESEND_SEND_ASYNC and not force_sync:
            transaction.on_commit(
                lambda: threading.Thread(target=_deliver, args=(log.pk, payload, True), daemon=True).start()
            )
        else:
            _deliver(log.pk, payload, False)
            log.refresh_from_db()
        return log
    except Exception:  # noqa: BLE001
        logger.exception("Could not send %s email (%s)", event, dedupe_key)
        return None
