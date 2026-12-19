"""Shared types for delivery-partner integrations (adapted from the Elegance project)."""
from dataclasses import dataclass, field
from typing import Optional


class CourierError(Exception):
    """A delivery partner rejected a request or could not be reached. Safe to show to the admin."""


class CourierConfigError(CourierError):
    """Credentials for the partner are missing."""


class CourierNotAvailable(CourierError):
    """The partner is not integrated yet."""


@dataclass
class TrackResult:
    events: list = field(default_factory=list)
    status_text: str = ""
    status: Optional[str] = None  # out_for_delivery | delivered | None


class BaseCourier:
    """Every partner implements this. `book` fills and saves the passed Shipment."""

    key = ""
    label = ""
    available = True
    api_based = True

    def is_configured(self):
        return True

    def configuration_hint(self):
        return ""

    def book(self, shipment):
        raise NotImplementedError

    def track(self, shipment):
        return TrackResult()

    def cancel(self, shipment):
        return None
