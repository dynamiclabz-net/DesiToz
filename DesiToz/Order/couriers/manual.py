"""Manual delivery: your own delivery person, Porter, or any courier booked outside the system.
Nothing is called remotely; the admin records the courier name, tracking number and link."""
from .base import BaseCourier, TrackResult


class ManualCourier(BaseCourier):
    key = "manual"
    label = "Manual / own delivery"
    api_based = False

    def book(self, shipment):
        shipment.status = "booked"
        shipment.error = ""
        shipment.save()

    def track(self, shipment):
        return TrackResult()
