"""OTP delivery.

No WhatsApp / SMS provider is wired up yet. `deliver_otp` prints the code to the server console.
When you pick a provider (WhatsApp Cloud API, Gupshup, MSG91, ...) call it from here and set
OTP_DEV_MODE=0 so the code is no longer returned in API responses."""
import logging
import secrets

from django.conf import settings

logger = logging.getLogger(__name__)


def generate_otp():
    length = getattr(settings, "OTP_LENGTH", 6)
    return "".join(secrets.choice("0123456789") for _ in range(length))


def deliver_otp(mobile, otp):
    logger.info("OTP for +91%s is %s", mobile, otp)
    print(f"[OTP] +91{mobile} -> {otp}")
    return True
