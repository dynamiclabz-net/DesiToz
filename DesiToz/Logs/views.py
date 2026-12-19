from django.db.models import Q
from django.utils.dateparse import parse_date
from rest_framework import viewsets

from utils.decorators import check_authentication, handle_exceptions
from utils.pagination import paginate
from utils.responses import ok

from .models import ActivityLog


class AdminActivityViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role="admin")
    def list(self, request):
        p = request.query_params
        qs = ActivityLog.objects.all()
        if p.get("module"):
            qs = qs.filter(module=p["module"])
        if p.get("action"):
            qs = qs.filter(action=p["action"])
        if p.get("role") in ("admin", "customer"):
            qs = qs.filter(actor_role=p["role"])
        q = (p.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(actor_label__icontains=q) | Q(description__icontains=q) | Q(object_id__icontains=q))
        d_from, d_to = parse_date(p.get("date_from") or ""), parse_date(p.get("date_to") or "")
        if d_from:
            qs = qs.filter(created_at__date__gte=d_from)
        if d_to:
            qs = qs.filter(created_at__date__lte=d_to)
        items, meta = paginate(qs, request, default_size=40)
        return ok({
            "logs": [
                {"id": l.pk, "at": l.created_at.isoformat(), "actor": l.actor_label, "role": l.actor_role, "module": l.module,
                 "action": l.action, "description": l.description, "object": f"{l.object_type} {l.object_id}".strip(),
                 "ip": l.ip_address or ""}
                for l in items
            ],
            "meta": meta,
            "modules": sorted(ActivityLog.objects.values_list("module", flat=True).distinct()),
        })
