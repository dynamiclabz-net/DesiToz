"""Shiprocket (API based). Needs SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD in the environment.

Flow: login -> create ad-hoc order -> generate AWB -> (later) track. Kept compact on purpose: extend
`book` / `track` when you start using it in production."""
import logging
from datetime import date, timedelta

import requests
from django.conf import settings

from .base import BaseCourier, CourierConfigError, CourierError, TrackResult

logger = logging.getLogger(__name__)
BASE = "https://apiv2.shiprocket.in/v1/external"


class ShiprocketCourier(BaseCourier):
    key = "shiprocket"
    label = "Shiprocket"
    api_based = True

    def is_configured(self):
        return bool(settings.SHIPROCKET_EMAIL and settings.SHIPROCKET_PASSWORD)

    def configuration_hint(self):
        return "Set SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in the environment."

    # -- http helpers
    def _token(self):
        if not self.is_configured():
            raise CourierConfigError(self.configuration_hint())
        try:
            r = requests.post(f"{BASE}/auth/login", json={"email": settings.SHIPROCKET_EMAIL, "password": settings.SHIPROCKET_PASSWORD}, timeout=20)
            r.raise_for_status()
            return r.json()["token"]
        except Exception as exc:  # noqa: BLE001
            raise CourierError(f"Could not sign in to Shiprocket: {exc}")

    def _call(self, method, path, token, **kwargs):
        try:
            r = requests.request(method, f"{BASE}{path}", headers={"Authorization": f"Bearer {token}"}, timeout=30, **kwargs)
        except requests.RequestException as exc:
            raise CourierError(f"Shiprocket is not reachable: {exc}")
        if r.status_code >= 400:
            try:
                message = r.json().get("message") or r.text[:200]
            except ValueError:
                message = r.text[:200]
            raise CourierError(f"Shiprocket said: {message}")
        return r.json()

    # -- interface
    def book(self, shipment):
        order = shipment.order
        token = self._token()
        weight_kg = max(0.1, (shipment.weight_grams or sum(i.quantity for i in order.items.all()) * 100) / 1000)
        payload = {
            "order_id": order.order_number,
            "order_date": order.created_at.strftime("%Y-%m-%d %H:%M"),
            "pickup_location": settings.SHIPROCKET_PICKUP_LOCATION,
            "billing_customer_name": order.ship_name,
            "billing_last_name": "",
            "billing_address": order.ship_line1,
            "billing_address_2": order.ship_line2,
            "billing_city": order.ship_city,
            "billing_pincode": order.ship_pincode,
            "billing_state": order.ship_state,
            "billing_country": "India",
            "billing_email": order.customer_email or "noreply@desitoz.com",
            "billing_phone": order.ship_phone,
            "shipping_is_billing": True,
            "order_items": [
                {"name": i.name, "sku": i.slug, "units": i.quantity, "selling_price": float(i.unit_price), "hsn": i.hsn_code}
                for i in order.items.all()
            ],
            "payment_method": "COD" if order.payment_method == "cod" and order.payment_status != "paid" else "Prepaid",
            "sub_total": float(order.total),
            "length": 20, "breadth": 15, "height": 5, "weight": weight_kg,
        }
        created = self._call("POST", "/orders/create/adhoc", token, json=payload)
        shipment.provider_order_id = str(created.get("shipment_id") or created.get("order_id") or "")
        awb = self._call("POST", "/courier/assign/awb", token, json={"shipment_id": created.get("shipment_id")})
        data = (awb.get("response") or {}).get("data") or {}
        shipment.awb = str(data.get("awb_code") or "")
        shipment.courier_name = data.get("courier_name") or "Shiprocket"
        shipment.tracking_url = f"https://shiprocket.co/tracking/{shipment.awb}" if shipment.awb else ""
        shipment.estimated_delivery = date.today() + timedelta(days=5)
        shipment.status = "booked"
        shipment.error = ""
        shipment.save()

    def track(self, shipment):
        if not shipment.awb:
            return TrackResult()
        token = self._token()
        data = self._call("GET", f"/courier/track/awb/{shipment.awb}", token)
        tracking = (data.get("tracking_data") or {})
        events = [
            {"at": a.get("date"), "text": f"{a.get('activity', '')} {a.get('location', '')}".strip()}
            for a in tracking.get("shipment_track_activities", [])
        ]
        text = ((tracking.get("shipment_track") or [{}])[0].get("current_status")) or ""
        status = None
        low = text.lower()
        if "out for delivery" in low:
            status = "out_for_delivery"
        elif "delivered" in low and "un" not in low[:3]:
            status = "delivered"
        return TrackResult(events=events, status_text=text, status=status)
