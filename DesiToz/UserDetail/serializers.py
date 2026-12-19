import re

from rest_framework import serializers

from utils.geo import STATES
from utils.phone import normalize_mobile

from .models import Address, User

PIN = re.compile(r"^[1-9]\d{5}$")


# ---------------------------------------------------------------- output (explicit fields only)
def user_payload(user):
    return {
        "id": user.user_id,
        "name": user.full_name,
        "email": user.email or "",
        "phone": user.contact_number,
        "role": user.role,
        "isAdmin": user.role == "admin",
        "marketingOptIn": user.marketing_opt_in,
        "isActive": user.is_active,
        "joined": user.date_joined.isoformat(),
        "lastLogin": user.last_login_at.isoformat() if user.last_login_at else None,
    }


def address_payload(a):
    return {
        "id": a.pk, "label": a.label, "name": a.full_name, "phone": a.mobile, "line1": a.address_line1,
        "line2": a.address_line2 or "", "pin": a.pincode, "city": a.city, "state": a.state, "isDefault": a.is_default,
    }


# ---------------------------------------------------------------- input
class AddressInputSerializer(serializers.Serializer):
    label = serializers.ChoiceField(choices=["Home", "Work", "Other"], required=False, default="Home")
    name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=20)
    line1 = serializers.CharField(max_length=255)
    line2 = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    pin = serializers.CharField(max_length=10)
    city = serializers.CharField(max_length=100)
    state = serializers.CharField(max_length=100)
    isDefault = serializers.BooleanField(required=False, default=False)

    def validate_name(self, v):
        v = " ".join(v.split())
        if len(v) < 2:
            raise serializers.ValidationError("Please enter the full name.")
        return v

    def validate_phone(self, v):
        mobile = normalize_mobile(v)
        if not mobile:
            raise serializers.ValidationError("Enter a 10-digit Indian mobile number.")
        return mobile

    def validate_pin(self, v):
        if not PIN.match(v.strip()):
            raise serializers.ValidationError("Enter a 6-digit PIN code.")
        return v.strip()

    def validate_state(self, v):
        if v not in STATES:
            raise serializers.ValidationError("Pick a state from the list.")
        return v

    def validate_line1(self, v):
        v = " ".join(v.split())
        if len(v) < 3:
            raise serializers.ValidationError("Where should we deliver?")
        return v


class ProfileInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=254)
    marketingOptIn = serializers.BooleanField(required=False)

    def validate_name(self, v):
        v = " ".join(v.split())
        if len(v) < 2:
            raise serializers.ValidationError("Please tell us your name.")
        return v

    def validate_email(self, v):
        return v.strip().lower()


def first_error(serializer):
    """First readable message from a failed serializer."""
    for field, errors in serializer.errors.items():
        message = errors[0] if isinstance(errors, list) else str(errors)
        return str(message) if field == "non_field_errors" else f"{field}: {message}"
    return "Invalid data."


def save_address(user, data, address=None):
    """Create or update an Address from validated AddressInputSerializer data."""
    address = address or Address(user=user)
    address.label = data.get("label", "Home")
    address.full_name = data["name"]
    address.mobile = data["phone"]
    address.address_line1 = data["line1"]
    address.address_line2 = data.get("line2", "")
    address.city = data["city"].strip()
    address.state = data["state"]
    address.pincode = data["pin"]
    has_any = Address.objects.filter(user=user, is_deleted=False).exclude(pk=address.pk).exists()
    address.is_default = bool(data.get("isDefault")) or not has_any
    address.save()
    return address


def user_exists(contact_number):
    return User.objects.filter(contact_number=contact_number).exists()
