import json
from functools import wraps

from django.shortcuts import redirect, render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from rest_framework import viewsets
from rest_framework.response import Response
from rest_framework import status

from Config.models import StoreSetting
from utils.decorators import handle_exceptions

from .boot import storefront_boot


def check_authentication(required_role=None):
    '''Page version of the API decorator: logged-out visitors are sent to the login page instead of getting JSON.'''
    def decorator(view_func):
        @wraps(view_func)
        def _wrapped_view(self, request, *args, **kwargs):
            user = request.user
            if not user.is_authenticated:
                return redirect('admin-login-list')
            if required_role:
                allowed = required_role if isinstance(required_role, (list, tuple, set)) else [required_role]
                if getattr(user, "role", None) not in allowed:
                    return redirect('admin-login-list')
            return view_func(self, request, *args, **kwargs)
        return _wrapped_view
    return decorator


# ============================================================ storefront pages (same design as the static site)
def _store(request, template, extra=None):
    context = {"boot": storefront_boot(request)}
    context.update(extra or {})
    response = render(request, template, context)
    response["Cache-Control"] = "no-store"  # cart / login state is in the HTML
    return response


class HomeViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/home.html')


class ProductPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/product.html')


class CartPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/cart.html')


class CheckoutPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/checkout.html')


class AccountPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/account.html')


class PaymentCallbackViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/payment-callback.html')


class UnsubscribePageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        return _store(request, 'frontend/unsubscribe.html', {"token": request.GET.get("t", "")})


# ============================================================ admin pages
def _admin(request, template, extra=None):
    context = {
        "admin_user": request.user,
        "settings_obj": StoreSetting.get(),
        "active": (request.resolver_match.url_name or "").rsplit("-", 1)[0] if request.resolver_match else "",
    }
    context.update(extra or {})
    response = render(request, template, context)
    response["Cache-Control"] = "no-store"
    return response


class AppViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role='admin')
    def list(self, request):
        return redirect("admin-dashboard-list")


class AdminLoginPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    def list(self, request):
        if request.user.is_authenticated and request.user.role == "admin":
            return redirect("admin-dashboard-list")
        return render(request, 'frontend/admin/login.html')


def _simple_admin_page(name, template):
    class _Page(viewsets.ViewSet):
        @method_decorator(ensure_csrf_cookie)
        @handle_exceptions
        @check_authentication(required_role='admin')
        def list(self, request):
            return _admin(request, template)
    _Page.__name__ = name
    return _Page


AdminDashboardPageViewSet = _simple_admin_page("AdminDashboardPageViewSet", 'frontend/admin/dashboard.html')
AdminOrdersPageViewSet = _simple_admin_page("AdminOrdersPageViewSet", 'frontend/admin/orders.html')
AdminAbandonedPageViewSet = _simple_admin_page("AdminAbandonedPageViewSet", 'frontend/admin/abandoned-carts.html')
AdminCategoriesPageViewSet = _simple_admin_page("AdminCategoriesPageViewSet", 'frontend/admin/categories.html')
AdminProductsPageViewSet = _simple_admin_page("AdminProductsPageViewSet", 'frontend/admin/products.html')
AdminIngredientsPageViewSet = _simple_admin_page("AdminIngredientsPageViewSet", 'frontend/admin/ingredients.html')
AdminCouponsPageViewSet = _simple_admin_page("AdminCouponsPageViewSet", 'frontend/admin/coupons.html')
AdminMarketingPageViewSet = _simple_admin_page("AdminMarketingPageViewSet", 'frontend/admin/email-marketing.html')
AdminUsersPageViewSet = _simple_admin_page("AdminUsersPageViewSet", 'frontend/admin/users.html')
AdminActivityPageViewSet = _simple_admin_page("AdminActivityPageViewSet", 'frontend/admin/activity.html')
AdminSettingsPageViewSet = _simple_admin_page("AdminSettingsPageViewSet", 'frontend/admin/settings.html')


class AdminOrderDetailPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    @check_authentication(required_role='admin')
    def retrieve(self, request, pk):
        return _admin(request, 'frontend/admin/order-detail.html', {"order_ref": pk})


class AdminProductFormPageViewSet(viewsets.ViewSet):
    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    @check_authentication(required_role='admin')
    def list(self, request):
        return _admin(request, 'frontend/admin/product-form.html', {"product_id": ""})

    @method_decorator(ensure_csrf_cookie)
    @handle_exceptions
    @check_authentication(required_role='admin')
    def retrieve(self, request, pk):
        return _admin(request, 'frontend/admin/product-form.html', {"product_id": pk})


