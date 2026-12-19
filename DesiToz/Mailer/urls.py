from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *

router = DefaultRouter()
router.register(r'admin-segment-api', AdminSegmentViewSet, basename='admin-segment-api')
router.register(r'admin-campaign-api', AdminCampaignViewSet, basename='admin-campaign-api')
router.register(r'admin-email-log-api', AdminEmailLogViewSet, basename='admin-email-log-api')

urlpatterns = [
    path('', include(router.urls)),
]
