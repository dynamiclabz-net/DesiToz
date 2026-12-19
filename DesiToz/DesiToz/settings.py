import os
from pathlib import Path

IS_LOCAL = True
LOCAL_DB = True

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

def env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")

SECRET_KEY = 'django-insecure-2*8*6ft8pbnqebp88b#o74x=t15bxx7owa!%6=#&y!_!jzdedg'

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = IS_LOCAL

if IS_LOCAL:
    ALLOWED_HOSTS = ["*"]
    CSRF_TRUSTED_ORIGINS = [o.strip() for o in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",") if o.strip()]
    CSRF_TRUSTED_ORIGINS += ["https://*.pythonanywhere.com"]
    SITE_URL = os.getenv("SITE_URL", "http://localhost:8000").rstrip("/")
else: 
    ALLOWED_HOSTS = ["desitoz.pythonanywhere.com"]
    CSRF_TRUSTED_ORIGINS = ["https://desitoz.pythonanywhere.com"]
    SITE_URL = os.getenv("SITE_URL", "https://desitoz.pythonanywhere.com/").rstrip("/")


# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    "rest_framework",
    # DesiToz apps
    "UserDetail",
    "Config",
    "Product",
    "Order",
    "Mailer",
    "Logs",
    "FrontEnd",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = 'DesiToz.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        "DIRS": [BASE_DIR / "templates"],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'DesiToz.wsgi.application'
ASGI_APPLICATION = "DesiToz.asgi.application"

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}


AUTH_USER_MODEL = "UserDetail.User"
AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.ModelBackend"]
LOGIN_URL = "/admin-login/"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]


LANGUAGE_CODE = "en-in"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

# ---- static & media (media stays local for now; move to S3 later) ----
STATIC_URL = "/static/"
STATICFILES_DIRS = [BASE_DIR / "static"]
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 20 * 1024 * 1024

# ---- sessions / cookies ----
SESSION_COOKIE_AGE = 60 * 60 * 24 * 60  # logged-out carts and logins live 60 days
SESSION_SAVE_EVERY_REQUEST = False
CSRF_COOKIE_HTTPONLY = False
if env_bool("COOKIE_CROSS_SITE", False):
    SESSION_COOKIE_SAMESITE = "None"
    CSRF_COOKIE_SAMESITE = "None"
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    X_FRAME_OPTIONS = "ALLOWALL"
else:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    X_FRAME_OPTIONS = "SAMEORIGIN"
USE_X_FORWARDED_HOST = True

# ---- DRF ----
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
        "rest_framework.parsers.MultiPartParser",
        "rest_framework.parsers.FormParser",
    ],
    "COERCE_DECIMAL_TO_STRING": False,
}

# ---- OTP ----
OTP_LENGTH = 6
OTP_EXPIRY_MINUTES = 5
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 30
OTP_DEV_MODE = env_bool("OTP_DEV_MODE", True)

# ---- payments ----
PAYMENT_GATEWAY = os.getenv("PAYMENT_GATEWAY", "mock")

# ---- emails (Resend) ----
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
# The sender lives in code, as requested. The domain must be verified inside Resend.
RESEND_FROM_EMAIL = os.getenv("RESEND_FROM_EMAIL", "Desitoz <orders@desitoz.com>")
RESEND_REPLY_TO = os.getenv("RESEND_REPLY_TO", "")
RESEND_ENABLED = env_bool("RESEND_ENABLED", True)
RESEND_SEND_ASYNC = env_bool("RESEND_SEND_ASYNC", True)
EMAIL_LOGO_URL = os.getenv("EMAIL_LOGO_URL", "")  # optional absolute override for the logo in emails

# ---- shipping ----
SHIPPING_PROVIDERS_ENABLED = {"manual": True, "shiprocket": True, "delhivery": True}
SHIPROCKET_EMAIL = os.getenv("SHIPROCKET_EMAIL", "")
SHIPROCKET_PASSWORD = os.getenv("SHIPROCKET_PASSWORD", "")
SHIPROCKET_PICKUP_LOCATION = os.getenv("SHIPROCKET_PICKUP_LOCATION", "Primary")
STORE_PICKUP_ADDRESS = {
    "name": "Univora / Desitoz",
    "phone": "",
    "address": "",
    "city": "",
    "state": "",
    "pincode": "",
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
