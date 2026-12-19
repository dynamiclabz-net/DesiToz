from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    """Mobile number based manager."""

    def create_user(self, contact_number, password=None, **extra_fields):
        if not contact_number:
            raise ValueError("Contact number is required.")
        extra_fields.setdefault("role", "customer")
        user = self.model(contact_number=contact_number, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, contact_number, password=None, **extra_fields):
        extra_fields.setdefault("role", "admin")
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        return self.create_user(contact_number, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Customers sign in with a mobile OTP. Admins sign in with mobile number + password.
    An admin can still shop on the storefront with the same number."""

    ROLE_CHOICES = (
        ("admin", "Admin"),
        ("customer", "Customer"),
    )

    user_id = models.AutoField(primary_key=True)
    contact_number = models.CharField(max_length=15, unique=True, db_index=True)
    email = models.EmailField(blank=True, null=True)
    first_name = models.CharField(max_length=100, blank=True)
    last_name = models.CharField(max_length=100, blank=True)

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="customer", db_index=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)

    marketing_opt_in = models.BooleanField(default=True)
    welcome_email_sent = models.BooleanField(default=False)

    date_joined = models.DateTimeField(default=timezone.now)
    last_login_at = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "contact_number"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "userdetail_user"
        verbose_name = "User"
        verbose_name_plural = "Users"
        ordering = ["-date_joined"]

    def __str__(self):
        return f"{self.full_name} ({self.contact_number})" if self.full_name else self.contact_number

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def is_admin(self):
        return self.role == "admin"

    def set_full_name(self, name):
        parts = " ".join(str(name or "").split()).split(" ", 1)
        self.first_name = parts[0][:100] if parts and parts[0] else ""
        self.last_name = parts[1][:100] if len(parts) > 1 else ""


class OTPVerification(models.Model):
    """One row per OTP that was sent."""

    mobile = models.CharField(max_length=15, db_index=True)
    otp = models.CharField(max_length=6)
    is_verified = models.BooleanField(default=False)
    attempt_count = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        db_table = "userdetail_otp_verification"
        verbose_name = "OTP Verification"
        verbose_name_plural = "OTP Verifications"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.mobile} - {'verified' if self.is_verified else 'pending'}"

    def save(self, *args, **kwargs):
        if not self.expires_at:
            self.expires_at = timezone.now() + timedelta(minutes=getattr(settings, "OTP_EXPIRY_MINUTES", 5))
        super().save(*args, **kwargs)

    @property
    def is_expired(self):
        return timezone.now() > self.expires_at


class Address(models.Model):
    """Saved delivery addresses. Exactly one is the default per user."""

    LABEL_CHOICES = (("Home", "Home"), ("Work", "Work"), ("Other", "Other"))

    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="addresses", on_delete=models.CASCADE)
    label = models.CharField(max_length=20, choices=LABEL_CHOICES, default="Home")
    full_name = models.CharField(max_length=150)
    mobile = models.CharField(max_length=15)
    address_line1 = models.CharField(max_length=255)
    address_line2 = models.CharField(max_length=255, blank=True, default="")
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)
    country = models.CharField(max_length=100, default="India")
    is_default = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False)  # soft delete: old orders keep their own snapshot

    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "userdetail_address"
        verbose_name = "Address"
        verbose_name_plural = "Addresses"
        ordering = ["-is_default", "-updated_at"]

    def __str__(self):
        return f"{self.full_name} - {self.address_line1}, {self.city} ({self.pincode})"

    def save(self, *args, **kwargs):
        if self.is_default and not self.is_deleted:
            Address.objects.filter(user=self.user, is_default=True).exclude(pk=self.pk).update(is_default=False)
        super().save(*args, **kwargs)

    @property
    def full_address(self):
        parts = [self.address_line1, self.address_line2, self.city, self.state, self.pincode]
        return ", ".join(p for p in parts if p)
