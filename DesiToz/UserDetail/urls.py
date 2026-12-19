from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *

router = DefaultRouter()
router.register(r'otp-api', OtpAuthViewSet, basename='otp-api')
router.register(r'session-api', SessionViewSet, basename='session-api')
router.register(r'admin-auth-api', AdminAuthViewSet, basename='admin-auth-api')
router.register(r'profile-api', ProfileViewSet, basename='profile-api')
router.register(r'address-api', AddressViewSet, basename='address-api')
router.register(r'staff-api', StaffViewSet, basename='staff-api')
router.register(r'unsubscribe-api', UnsubscribeViewSet, basename='unsubscribe-api')

urlpatterns = [
    path('', include(router.urls)),
]
