from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.core.cache import cache
from django.db.models import Q
from django.middleware.csrf import get_token
from django.utils import timezone
from rest_framework import status, viewsets

from Order.services.cart import cart_payload, guest_cart_for_key, merge_guest_cart
from utils.activity import log_activity
from utils.decorators import check_authentication, handle_exceptions
from utils.otp import deliver_otp, generate_otp
from utils.pagination import paginate
from utils.phone import normalize_mobile
from utils.responses import body, fail, not_found, ok

from .models import Address, OTPVerification, User
from .serializers import (
    AddressInputSerializer, ProfileInputSerializer, address_payload, first_error, save_address, user_payload,
)


def _welcome(user):
    if user.email and not user.welcome_email_sent:
        from Mailer.emails import send_welcome

        send_welcome(user)


class OtpAuthViewSet(viewsets.ViewSet):
    """Customer sign in: create = send OTP, update = verify OTP (creates the account on first use)."""

    @handle_exceptions
    def create(self, request):
        mobile = normalize_mobile(body(request).get("mobile"))
        if not mobile:
            return fail("Enter a 10-digit Indian mobile number.")

        last = OTPVerification.objects.filter(mobile=mobile).order_by("-created_at").first()
        cooldown = getattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 30)
        if last and (timezone.now() - last.created_at).total_seconds() < cooldown:
            wait = int(cooldown - (timezone.now() - last.created_at).total_seconds()) + 1
            return fail(f"Please wait {wait} seconds before asking for another OTP.", status.HTTP_429_TOO_MANY_REQUESTS)
        if OTPVerification.objects.filter(mobile=mobile, created_at__gte=timezone.now() - timedelta(hours=1)).count() >= 8:
            return fail("Too many OTP requests. Please try again in an hour.", status.HTTP_429_TOO_MANY_REQUESTS)

        otp = generate_otp()
        otp_obj = OTPVerification.objects.create(mobile=mobile, otp=otp)
        deliver_otp(mobile, otp)
        data = {"otp_id": otp_obj.id, "mobile": mobile, "expires_in": settings.OTP_EXPIRY_MINUTES * 60, "resend_in": cooldown}
        if settings.OTP_DEV_MODE:
            data["dev_otp"] = otp  # development only, see OTP_DEV_MODE in settings
        return ok(data, status.HTTP_201_CREATED)

    @handle_exceptions
    def update(self, request, pk):
        otp = str(body(request).get("otp") or "").strip()
        if not otp:
            return fail("Enter the 6-digit code.")
        otp_obj = OTPVerification.objects.filter(id=pk).first()
        if not otp_obj:
            return not_found("OTP request")
        if otp_obj.is_verified or otp_obj.is_expired:
            return ok({"otp_verified": False, "message": "This code has expired. Please request a new one."})
        if otp_obj.attempt_count >= settings.OTP_MAX_ATTEMPTS:
            return ok({"otp_verified": False, "message": "Too many wrong attempts. Please request a new code."})

        otp_obj.attempt_count += 1
        if otp_obj.otp != otp:
            otp_obj.save(update_fields=["attempt_count"])
            left = max(0, settings.OTP_MAX_ATTEMPTS - otp_obj.attempt_count)
            return ok({"otp_verified": False, "message": f"That code is not right. {left} attempt(s) left."})
        otp_obj.is_verified = True
        otp_obj.save(update_fields=["attempt_count", "is_verified"])

        guest_cart = guest_cart_for_key(request.session.session_key)  # find it before the session key rotates
        user, created = User.objects.get_or_create(contact_number=otp_obj.mobile, defaults={"role": "customer"})
        if not user.is_active:
            return fail("This account has been disabled. Please contact support.", status.HTTP_403_FORBIDDEN)

        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        user.last_login_at = timezone.now()
        user.save(update_fields=["last_login_at"])
        merge_guest_cart(guest_cart, user)
        log_activity(request, "login", "auth", f"{user.contact_number} signed in with OTP" + (" (new account)" if created else ""), obj=user, user=user)
        _welcome(user)

        return ok({
            "otp_verified": True,
            "new_user": created,
            "user": user_payload(user),
            "csrf_token": get_token(request),
            "cart": cart_payload(request),
        })


class SessionViewSet(viewsets.ViewSet):
    @handle_exceptions
    def list(self, request):
        logged_in = request.user.is_authenticated
        return ok({
            "logged_in": logged_in,
            "user": user_payload(request.user) if logged_in else None,
            "csrf_token": get_token(request),
        })

    @handle_exceptions
    def delete(self, request, pk=None):
        if request.user.is_authenticated:
            log_activity(request, "logout", "auth", "Signed out", obj=request.user)
        logout(request)
        return ok({"logged_out": True, "csrf_token": get_token(request)})


class AdminAuthViewSet(viewsets.ViewSet):
    """Admins sign in with mobile number + password (no OTP)."""

    @handle_exceptions
    def create(self, request):
        data = body(request)
        mobile = normalize_mobile(data.get("mobile"))
        password = str(data.get("password") or "")
        if not mobile or not password:
            return fail("Enter your mobile number and password.")

        key = f"admin-login-fail:{mobile}"
        if cache.get(key, 0) >= 5:
            return fail("Too many wrong attempts. Try again in 10 minutes.", status.HTTP_429_TOO_MANY_REQUESTS)

        user = authenticate(request, username=mobile, password=password)
        if user is None or user.role != "admin" or not user.is_active:
            cache.set(key, cache.get(key, 0) + 1, 600)
            log_activity(request, "login_failed", "auth", f"Failed admin sign in for {mobile}")
            return fail("Invalid mobile number or password.", status.HTTP_401_UNAUTHORIZED)

        cache.delete(key)
        guest_cart = guest_cart_for_key(request.session.session_key)
        login(request, user)
        merge_guest_cart(guest_cart, user)
        user.last_login_at = timezone.now()
        user.save(update_fields=["last_login_at"])
        log_activity(request, "login", "auth", "Admin signed in", obj=user, user=user)
        return ok({"user": user_payload(user), "csrf_token": get_token(request)})


class ProfileViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication()
    def list(self, request):
        addresses = Address.objects.filter(user=request.user, is_deleted=False)
        return ok({"user": user_payload(request.user), "addresses": [address_payload(a) for a in addresses]})

    @handle_exceptions
    @check_authentication()
    def update(self, request, pk=None):
        data = body(request)
        s = ProfileInputSerializer(data={"name": data.get("name"), "email": data.get("email"), "marketingOptIn": data.get("marketingOptIn", request.user.marketing_opt_in)})
        if not s.is_valid():
            return fail(first_error(s))
        user = request.user
        taken = User.objects.filter(email__iexact=s.validated_data["email"]).exclude(pk=user.pk).exists()
        if taken and user.role != "admin":
            pass  # emails are not unique (family members share one); only the phone number identifies an account
        user.set_full_name(s.validated_data["name"])
        user.email = s.validated_data["email"]
        user.marketing_opt_in = s.validated_data.get("marketingOptIn", user.marketing_opt_in)
        user.save(update_fields=["first_name", "last_name", "email", "marketing_opt_in"])
        log_activity(request, "update", "profile", "Updated profile details", obj=user)
        _welcome(user)
        return ok({"user": user_payload(user)})


class AddressViewSet(viewsets.ViewSet):
    def _mine(self, request, pk):
        return Address.objects.filter(pk=pk, user=request.user, is_deleted=False).first()

    @handle_exceptions
    @check_authentication()
    def list(self, request):
        addresses = Address.objects.filter(user=request.user, is_deleted=False)
        return ok({"addresses": [address_payload(a) for a in addresses]})

    @handle_exceptions
    @check_authentication()
    def create(self, request):
        s = AddressInputSerializer(data=body(request))
        if not s.is_valid():
            return fail(first_error(s))
        address = save_address(request.user, s.validated_data)
        log_activity(request, "create", "address", "Added an address", obj=address)
        return ok({"address": address_payload(address)}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication()
    def update(self, request, pk):
        address = self._mine(request, pk)
        if not address:
            return not_found("Address")
        data = body(request)
        if set(data.keys()) <= {"isDefault"}:  # "make default" shortcut
            address.is_default = bool(data.get("isDefault"))
            address.save()
            return ok({"address": address_payload(address)})
        s = AddressInputSerializer(data=data)
        if not s.is_valid():
            return fail(first_error(s))
        address = save_address(request.user, s.validated_data, address)
        log_activity(request, "update", "address", "Edited an address", obj=address)
        return ok({"address": address_payload(address)})

    @handle_exceptions
    @check_authentication()
    def delete(self, request, pk):
        address = self._mine(request, pk)
        if not address:
            return not_found("Address")
        was_default = address.is_default
        address.is_deleted, address.is_default = True, False
        address.save()
        if was_default:
            nxt = Address.objects.filter(user=request.user, is_deleted=False).first()
            if nxt:
                nxt.is_default = True
                nxt.save()
        log_activity(request, "delete", "address", "Removed an address", obj=address)
        return ok({"id": pk, "deleted": True})


class StaffViewSet(viewsets.ViewSet):
    """Admin: list people, create admins, change roles, deactivate."""

    def _payload(self, u):
        from Order.models import Order
        from django.db.models import Sum

        stats = Order.objects.filter(user=u).exclude(status__in=("pending_payment", "cancelled")).aggregate(n=Sum("total"))
        data = user_payload(u)
        data["ordersTotal"] = float(stats["n"] or 0)
        return data

    @handle_exceptions
    @check_authentication(required_role="admin")
    def list(self, request):
        qs = User.objects.all().order_by("-date_joined")
        q = (request.query_params.get("q") or "").strip()
        role = request.query_params.get("role")
        if q:
            qs = qs.filter(Q(contact_number__icontains=q) | Q(email__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q))
        if role in ("admin", "customer"):
            qs = qs.filter(role=role)
        if request.query_params.get("active") in ("0", "1"):
            qs = qs.filter(is_active=request.query_params["active"] == "1")
        items, meta = paginate(qs, request)
        return ok({"users": [self._payload(u) for u in items], "meta": meta})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def create(self, request):
        data = body(request)
        mobile = normalize_mobile(data.get("mobile"))
        role = data.get("role") if data.get("role") in ("admin", "customer") else "admin"
        password = str(data.get("password") or "")
        if not mobile:
            return fail("Enter a valid 10-digit mobile number.")
        if role == "admin" and len(password) < 8:
            return fail("Admins need a password of at least 8 characters.")
        if User.objects.filter(contact_number=mobile).exists():
            return fail("A user with this mobile number already exists. Edit that user instead.")
        user = User.objects.create_user(mobile, password=password or None, role=role, email=(data.get("email") or "").strip().lower() or None,
                                        is_staff=role == "admin")
        user.set_full_name(data.get("name") or "")
        user.save()
        log_activity(request, "create", "user", f"Created {role} {mobile}", obj=user)
        return ok({"user": self._payload(user)}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication(required_role="admin")
    def update(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if not user:
            return not_found("User")
        data = body(request)
        if "name" in data:
            user.set_full_name(data.get("name"))
        if "email" in data:
            user.email = (data.get("email") or "").strip().lower() or None
        if "role" in data and data["role"] in ("admin", "customer"):
            if user.pk == request.user.pk and data["role"] != "admin":
                return fail("You can not remove your own admin access.")
            user.role = data["role"]
            user.is_staff = data["role"] == "admin"
        if "is_active" in data:
            active = data["is_active"] in (True, "true", "1", 1)
            if user.pk == request.user.pk and not active:
                return fail("You can not deactivate your own account.")
            user.is_active = active
        if data.get("password"):
            if len(str(data["password"])) < 8:
                return fail("The password needs at least 8 characters.")
            user.set_password(str(data["password"]))
        if user.role == "admin" and not user.has_usable_password():
            return fail("Set a password for this admin so they can sign in.")
        if not User.objects.filter(role="admin", is_active=True).exclude(pk=user.pk).exists() and (user.role != "admin" or not user.is_active):
            return fail("There must be at least one active admin.")
        user.save()
        log_activity(request, "update", "user", f"Updated user {user.contact_number}", obj=user)
        return ok({"user": self._payload(user)})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def delete(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if not user:
            return not_found("User")
        if user.pk == request.user.pk:
            return fail("You can not deactivate your own account.")
        user.is_active = False
        user.save(update_fields=["is_active"])
        log_activity(request, "deactivate", "user", f"Deactivated {user.contact_number}", obj=user)
        return ok({"id": pk, "deactivated": True})


class UnsubscribeViewSet(viewsets.ViewSet):
    @handle_exceptions
    def create(self, request):
        from Mailer.campaigns import read_unsubscribe_token

        uid = read_unsubscribe_token(str(body(request).get("token") or ""))
        user = User.objects.filter(pk=uid).first() if uid else None
        if not user:
            return fail("This unsubscribe link is not valid any more.")
        user.marketing_opt_in = False
        user.save(update_fields=["marketing_opt_in"])
        log_activity(request, "unsubscribe", "marketing", "Opted out of marketing emails", obj=user, user=user)
        return ok({"unsubscribed": True})
