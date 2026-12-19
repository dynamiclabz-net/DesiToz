from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *

router = DefaultRouter()
# storefront pages (the design you approved)
router.register(r'product', ProductPageViewSet, basename='product')
router.register(r'cart', CartPageViewSet, basename='cart')
router.register(r'checkout', CheckoutPageViewSet, basename='checkout')
router.register(r'account', AccountPageViewSet, basename='account')
router.register(r'payment-callback', PaymentCallbackViewSet, basename='payment-callback')
router.register(r'unsubscribe', UnsubscribePageViewSet, basename='unsubscribe')
# admin pages
router.register(r'app', AppViewSet, basename='app')
router.register(r'admin-login', AdminLoginPageViewSet, basename='admin-login')
router.register(r'admin-dashboard', AdminDashboardPageViewSet, basename='admin-dashboard')
router.register(r'admin-orders', AdminOrdersPageViewSet, basename='admin-orders')
router.register(r'admin-order-detail', AdminOrderDetailPageViewSet, basename='admin-order-detail')
router.register(r'admin-abandoned-carts', AdminAbandonedPageViewSet, basename='admin-abandoned-carts')
router.register(r'admin-categories', AdminCategoriesPageViewSet, basename='admin-categories')
router.register(r'admin-products', AdminProductsPageViewSet, basename='admin-products')
router.register(r'admin-product-form', AdminProductFormPageViewSet, basename='admin-product-form')
router.register(r'admin-ingredients', AdminIngredientsPageViewSet, basename='admin-ingredients')
router.register(r'admin-coupons', AdminCouponsPageViewSet, basename='admin-coupons')
router.register(r'admin-email-marketing', AdminMarketingPageViewSet, basename='admin-email-marketing')
router.register(r'admin-users', AdminUsersPageViewSet, basename='admin-users')
router.register(r'admin-activity', AdminActivityPageViewSet, basename='admin-activity')
router.register(r'admin-settings', AdminSettingsPageViewSet, basename='admin-settings')

urlpatterns = [
    path('', HomeViewSet.as_view({'get': 'list'}), name='home-list'),
    path('', include(router.urls)),
]
