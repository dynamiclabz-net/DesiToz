from django.conf import settings

from .base import BaseCourier, CourierConfigError, CourierError, CourierNotAvailable
from .manual import ManualCourier
from .shiprocket import ShiprocketCourier


class DelhiveryCourier(BaseCourier):
    """Placeholder so the admin can already see the option. Integrate when you get an account."""

    key = "delhivery"
    label = "Delhivery"
    available = False

    def book(self, shipment):
        raise CourierNotAvailable("Delhivery is not integrated yet. Use Manual shipping for now.")


_REGISTRY = {
    "manual": ManualCourier,
    "shiprocket": ShiprocketCourier,
    "delhivery": DelhiveryCourier,
}


def get_courier(key):
    try:
        return _REGISTRY[key]()
    except KeyError:
        raise CourierError(f"Unknown delivery partner '{key}'.")


def provider_catalog():
    enabled = getattr(settings, "SHIPPING_PROVIDERS_ENABLED", {})
    catalog = []
    for key, cls in _REGISTRY.items():
        if not enabled.get(key, True):
            continue
        courier = cls()
        ready = courier.available and courier.is_configured()
        catalog.append({
            "key": key,
            "label": courier.label,
            "api_based": courier.api_based,
            "available": ready,
            "reason": "" if ready else ("Coming soon" if not courier.available else courier.configuration_hint()),
        })
    return catalog


__all__ = ["get_courier", "provider_catalog", "CourierError", "CourierConfigError", "CourierNotAvailable"]
