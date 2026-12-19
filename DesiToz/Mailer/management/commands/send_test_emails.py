"""Send (or just render) every transactional email with sample data.

    python manage.py send_test_emails --to you@example.com      # really sends through Resend
    python manage.py send_test_emails --dry-run                  # writes the HTML files, sends nothing
"""
from copy import copy
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from Mailer import emails
from Mailer.service import is_configured, render_html


class Command(BaseCommand):
    help = "Sends all 5 customer emails (welcome, placed, confirmed, out for delivery, delivered) to one address."

    def add_arguments(self, parser):
        parser.add_argument("--to", help="Recipient email address")
        parser.add_argument("--dry-run", action="store_true", help="Render to ./email_previews/*.html instead of sending")

    def handle(self, *args, **opts):
        if opts["dry_run"]:
            return self._dry_run()
        to = opts.get("to")
        if not to:
            raise CommandError("Pass --to you@example.com (or use --dry-run).")
        if not is_configured():
            raise CommandError(
                "Resend is not configured. Set RESEND_API_KEY in backend/.env (sender: RESEND_FROM_EMAIL in "
                "DesiToz/settings.py, its domain must be verified in Resend)."
            )
        self.stdout.write(f"Sending from {settings.RESEND_FROM_EMAIL} to {to} ...")
        for name, log in emails.send_all_test_emails(to):
            status = log.status if log else "error"
            style = self.style.SUCCESS if status == "sent" else self.style.ERROR
            detail = f" ({log.error})" if log and log.error else ""
            self.stdout.write(style(f"  {name:<24} {status}{detail}"))

    def _dry_run(self):
        out = Path(settings.BASE_DIR) / "email_previews"
        out.mkdir(exist_ok=True)
        order = emails.sample_order()
        order.customer_email = "test@example.com"
        plan = [
            ("welcome", "emails/welcome.html", {**emails.base_context(), "name": "Aarav"}),
        ]
        for name, status in [("order_placed", "placed"), ("order_confirmed", "confirmed"),
                             ("order_out_for_delivery", "out_for_delivery"), ("order_delivered", "delivered")]:
            o = copy(order)
            o.status = status
            plan.append((name, f"emails/{name}.html", emails.order_context(o)))
        for name, template, ctx in plan:
            (out / f"{name}.html").write_text(render_html(template, ctx, name), encoding="utf-8")
            self.stdout.write(self.style.SUCCESS(f"  wrote email_previews/{name}.html"))
