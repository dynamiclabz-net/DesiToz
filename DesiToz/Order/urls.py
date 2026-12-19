from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *
from .admin_views import *

router = DefaultRouter()
# storefront
router.register(r'cart-api', CartViewSet, basename='cart-api')
router.register(r'cart-coupon-api', CartCouponViewSet, basename='cart-coupon-api')
router.register(r'checkout-api', CheckoutViewSet, basename='checkout-api')
router.register(r'payment-api', PaymentViewSet, basename='payment-api')
router.register(r'order-api', OrderViewSet, basename='order-api')
router.register(r'invoice-api', InvoiceViewSet, basename='invoice-api')
# admin
router.register(r'admin-order-api', AdminOrderViewSet, basename='admin-order-api')
router.register(r'admin-shipping-api', AdminShippingViewSet, basename='admin-shipping-api')
router.register(r'admin-dashboard-api', AdminDashboardViewSet, basename='admin-dashboard-api')
router.register(r'admin-abandoned-cart-api', AdminAbandonedCartViewSet, basename='admin-abandoned-cart-api')
router.register(r'admin-coupon-api', AdminCouponViewSet, basename='admin-coupon-api')

urlpatterns = [
    path('', include(router.urls)),
]
