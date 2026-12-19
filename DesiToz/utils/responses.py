"""Small helpers so every API answers with the same envelope:
success, user_not_logged_in, user_unauthorized, data, error."""
from decimal import Decimal

from rest_framework import status
from rest_framework.response import Response


def ok(data=None, code=status.HTTP_200_OK):
    return Response({
        "success": True, "user_not_logged_in": False, "user_unauthorized": False,
        "data": data, "error": None,
    }, status=code)


def fail(error, code=status.HTTP_400_BAD_REQUEST, data=None):
    return Response({
        "success": False, "user_not_logged_in": False, "user_unauthorized": False,
        "data": data, "error": error,
    }, status=code)


def not_found(what="Record"):
    return fail(f"{what} not found.", status.HTTP_404_NOT_FOUND)


def num(value):
    """Decimal -> int when whole, else float (money must stay a JSON number for the storefront)."""
    if value is None:
        return None
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    return value


def body(request):
    """Request body as a plain dict for JSON and form posts alike."""
    data = request.data
    return data if hasattr(data, "get") else {}


def clean_str(value, max_len=255):
    return str(value).strip()[:max_len] if value is not None else ""
