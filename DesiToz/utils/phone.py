import re

INDIAN_MOBILE = re.compile(r"^[6-9]\d{9}$")


def normalize_mobile(value):
    """Returns a 10 digit Indian mobile number or None. Accepts +91 / 91 / 0 prefixes and spaces."""
    digits = re.sub(r"\D+", "", str(value or ""))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits if INDIAN_MOBILE.match(digits) else None


def pretty_mobile(value):
    value = str(value or "")
    return f"+91 {value[:5]} {value[5:]}" if len(value) == 10 else value
