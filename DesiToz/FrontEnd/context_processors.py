from django.conf import settings


def site(request):
    """Tiny, cheap values every template can use. The storefront data lives in FrontEnd.boot."""
    return {"SITE_URL": settings.SITE_URL, "DEBUG": settings.DEBUG}
