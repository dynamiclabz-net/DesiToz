import json
from types import SimpleNamespace

from django.db.models import Q
from rest_framework import status, viewsets

from Product.models import Product as _Product
from utils.activity import log_activity
from utils.geo import STATES
from utils.decorators import check_authentication, handle_exceptions
from utils.pagination import paginate
from utils.responses import body, fail, not_found, num, ok

from .campaigns import preview_html, send_test, start_campaign
from .models import Campaign, EmailLog
from .segments import VALID, build_segment

ADMIN = "admin"


def _filters(raw):
    if isinstance(raw, dict):
        return raw
    try:
        value = json.loads(raw or "{}")
        return value if isinstance(value, dict) else {}
    except (TypeError, ValueError):
        return {}


def campaign_payload(c, full=False):
    data = {
        "id": c.pk, "name": c.name, "subject": c.subject, "status": c.status,
        "recipients": c.recipient_count, "sent": c.sent_count, "failed": c.failed_count,
        "createdAt": c.created_at.isoformat(), "sentAt": c.sent_at.isoformat() if c.sent_at else None,
    }
    if full:
        data.update({"previewText": c.preview_text, "bodyHtml": c.body_html, "filters": c.filters})
    return data


class AdminSegmentViewSet(viewsets.ViewSet):
    """Who would receive an email with these filters? (live count + a sample)"""

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        qs = build_segment(_filters(request.query_params.get("filters")))
        items, meta = paginate(qs, request, default_size=15)
        return ok({
            "total": meta["total"],
            "meta": meta,
            "people": [
                {"id": u.pk, "name": u.full_name or "-", "email": u.email, "phone": u.contact_number,
                 "orders": u.orders_count, "spent": num(u.spent or 0),
                 "lastOrder": u.last_order.isoformat() if u.last_order else None}
                for u in items
            ],
            "products": [{"id": p.pk, "name": p.name} for p in _Product.objects.filter(is_deleted=False)],
            "states": STATES,
        })


class AdminCampaignViewSet(viewsets.ViewSet):
    def _fill(self, c, data):
        c.name = str(data.get("name") or "").strip()[:160] or "Untitled campaign"
        c.subject = str(data.get("subject") or "").strip()[:200]
        c.preview_text = str(data.get("previewText") or "").strip()[:200]
        c.body_html = str(data.get("bodyHtml") or "")[:200000]
        c.filters = _filters(data.get("filters"))

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        items, meta = paginate(Campaign.objects.all(), request, default_size=20)
        return ok({"campaigns": [campaign_payload(c) for c in items], "meta": meta})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def retrieve(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c:
            return not_found("Campaign")
        logs = EmailLog.objects.filter(campaign=c).order_by("-created_at")[:50]
        return ok({"campaign": campaign_payload(c, full=True), "emails": [
            {"to": l.recipient, "status": l.status, "error": l.error[:120], "at": l.created_at.isoformat()} for l in logs
        ]})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def create(self, request):
        """action: preview | test | draft | send"""
        data = body(request)
        action = data.get("action") or "draft"
        draft = Campaign(created_by=request.user)
        self._fill(draft, data)

        if action == "preview":
            return ok({"html": preview_html(draft, request.user)})
        if not draft.subject:
            return fail("Add a subject line.")
        if not draft.body_html.strip():
            return fail("Write something in the email first.")

        if action == "test":
            to = str(data.get("testEmail") or request.user.email or "").strip()
            if not to:
                return fail("Enter an email address for the test.")
            log = send_test(draft, to, request.user)
            if log is None or log.status not in ("sent", "queued"):
                return fail((log.error if log else "") or "The test email could not be sent.")
            log_activity(request, "test", "marketing", f"Sent a test of '{draft.subject}' to {to}")
            return ok({"status": log.status, "to": to})

        draft.save()
        if action == "send":
            return self._send(request, draft)
        log_activity(request, "create", "marketing", f"Saved campaign {draft.name}", obj=draft)
        return ok({"campaign": campaign_payload(draft, True)}, status.HTTP_201_CREATED)

    def _send(self, request, campaign):
        count = build_segment(campaign.filters).count()
        if count == 0:
            return fail("No customers match these filters.")
        campaign.recipient_count = count
        campaign.save(update_fields=["recipient_count"])
        start_campaign(campaign)
        log_activity(request, "send", "marketing", f"Started campaign '{campaign.name}' to {count} people", obj=campaign)
        return ok({"campaign": campaign_payload(Campaign.objects.get(pk=campaign.pk), True), "recipients": count}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def update(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c:
            return not_found("Campaign")
        if c.status != "draft":
            return fail("Only drafts can be edited. Duplicate it to send again.")
        data = body(request)
        self._fill(c, data)
        c.save()
        if data.get("action") == "send":
            if not c.subject or not c.body_html.strip():
                return fail("Add a subject and some content first.")
            return self._send(request, c)
        return ok({"campaign": campaign_payload(c, True)})

    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def delete(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c:
            return not_found("Campaign")
        if c.status == "sending":
            return fail("This campaign is sending right now.")
        c.delete()
        log_activity(request, "delete", "marketing", f"Deleted campaign {c.name}")
        return ok({"id": pk, "deleted": True})


class AdminEmailLogViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role=ADMIN)
    def list(self, request):
        p = request.query_params
        qs = EmailLog.objects.all()
        if p.get("event"):
            qs = qs.filter(event=p["event"])
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        q = (p.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(recipient__icontains=q) | Q(subject__icontains=q))
        items, meta = paginate(qs, request, default_size=30)
        return ok({"emails": [
            {"id": l.pk, "event": l.event, "to": l.recipient, "subject": l.subject, "status": l.status,
             "error": l.error[:200], "at": l.created_at.isoformat()} for l in items
        ], "meta": meta})
