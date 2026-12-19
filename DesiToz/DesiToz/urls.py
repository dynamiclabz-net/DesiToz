#/# (this file is parallel to settings.py)
from django.contrib import admin
from django.conf import settings
from django.urls import path, include
from django.conf.urls.static import static

urlpatterns = [
    path('django-admin/', admin.site.urls),

    path('', include('FrontEnd.urls')),
    path('user-api/', include('UserDetail.urls')),
    path('product-api/', include('Product.urls')),
    path('order-api/', include('Order.urls')),
    path('mailer-api/', include('Mailer.urls')),
    path('config-api/', include('Config.urls')),
    path('log-api/', include('Logs.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
