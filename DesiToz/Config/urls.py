from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *

router = DefaultRouter()
router.register(r'admin-setting-api', AdminSettingViewSet, basename='admin-setting-api')

urlpatterns = [
    path('', include(router.urls)),
]
