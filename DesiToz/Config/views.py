from decimal import Decimal, InvalidOperation

from rest_framework import viewsets

from utils.activity import log_activity
from utils.decorators import check_authentication, handle_exceptions
from utils.responses import body, fail, num, ok

from .models import StoreSetting

# api key -> (model field, kind)
FIELDS = {
    "brandName": ("brand_name", "str"), "companyName": ("company_name", "str"), "supportEmail": ("support_email", "email"),
    "supportWhatsapp": ("support_whatsapp", "digits"), "idea": ("idea", "str"), "packLine": ("pack_line", "str"),
    "hashtag": ("hashtag", "str"), "about": ("about", "text"),
    "onlineDiscountPercent": ("online_discount_percent", "pct"), "freeShippingAbove": ("free_shipping_above", "money"),
    "shippingFee": ("shipping_fee", "money"), "maxQtyPerItem": ("max_qty_per_item", "int"),
    "onlinePaymentEnabled": ("online_payment_enabled", "bool"), "codEnabled": ("cod_enabled", "bool"),
    "autoApproveOrders": ("auto_approve_orders", "bool"), "abandonedCartAfterHours": ("abandoned_cart_after_hours", "int"),
    "legalName": ("legal_name", "str"), "gstin": ("gstin", "str"), "fssaiNumber": ("fssai_number", "str"),
    "invoicePrefix": ("invoice_prefix", "str"), "businessAddress": ("business_address", "text"),
    "businessState": ("business_state", "str"), "defaultGstRate": ("default_gst_rate", "pct"),
}


def settings_payload(cfg):
    out = {}
    for key, (field, kind) in FIELDS.items():
        value = getattr(cfg, field)
        out[key] = num(value) if isinstance(value, Decimal) else value
    return out


class AdminSettingViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role="admin")
    def list(self, request):
        return ok({"settings": settings_payload(StoreSetting.get())})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def update(self, request, pk=None):
        cfg, data = StoreSetting.get(), body(request)
        for key, (field, kind) in FIELDS.items():
            if key not in data:
                continue
            raw = data[key]
            try:
                if kind == "bool":
                    value = raw in (True, "true", "1", 1)
                elif kind == "int":
                    value = int(raw)
                    if value < 1:
                        raise ValueError
                elif kind in ("money", "pct"):
                    value = Decimal(str(raw))
                    if value < 0 or (kind == "pct" and value > 100):
                        raise ValueError
                elif kind == "digits":
                    value = "".join(ch for ch in str(raw) if ch.isdigit())[-10:]
                else:
                    value = str(raw or "").strip()
                    if kind == "email" and "@" not in value:
                        raise ValueError
                    if kind == "str" and field in ("brand_name", "company_name", "legal_name") and not value:
                        raise ValueError
            except (ValueError, InvalidOperation):
                return fail(f"Please check the value for {key}.")
            setattr(cfg, field, value)
        if not cfg.online_payment_enabled and not cfg.cod_enabled:
            return fail("Keep at least one payment method turned on.")
        cfg.save()
        log_activity(request, "update", "settings", "Updated store settings", obj=cfg)
        return ok({"settings": settings_payload(cfg)})
