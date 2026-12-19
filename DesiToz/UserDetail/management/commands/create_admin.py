"""Create (or promote) an admin who signs in at /admin-login/ with mobile number + password.

    python manage.py create_admin --mobile 9876543210 --name "Your Name" --password "a-strong-password"
"""
import getpass

from django.core.management.base import BaseCommand, CommandError

from UserDetail.models import User
from utils.phone import normalize_mobile


class Command(BaseCommand):
    help = "Creates an admin user (or makes an existing customer an admin)."

    def add_arguments(self, parser):
        parser.add_argument("--mobile", required=True)
        parser.add_argument("--name", default="")
        parser.add_argument("--email", default="")
        parser.add_argument("--password", default="")

    def handle(self, *args, **opts):
        mobile = normalize_mobile(opts["mobile"])
        if not mobile:
            raise CommandError("Enter a valid 10-digit Indian mobile number.")
        password = opts["password"] or getpass.getpass("Password (min 8 characters): ")
        if len(password) < 8:
            raise CommandError("The password needs at least 8 characters.")
        user, created = User.objects.get_or_create(contact_number=mobile, defaults={"role": "admin"})
        user.role, user.is_staff, user.is_superuser, user.is_active = "admin", True, True, True
        if opts["name"]:
            user.set_full_name(opts["name"])
        if opts["email"]:
            user.email = opts["email"].strip().lower()
        user.set_password(password)
        user.save()
        self.stdout.write(self.style.SUCCESS(f"{'Created' if created else 'Updated'} admin {mobile}. Sign in at /admin-login/"))
