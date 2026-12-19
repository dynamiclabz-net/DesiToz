import json
import re
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.db.models import Count, Q
from django.utils.text import slugify
from rest_framework import status, viewsets

from utils.activity import log_activity
from utils.decorators import check_authentication, handle_exceptions
from utils.pagination import paginate
from utils.responses import body, fail, not_found, ok

from .models import (
    Category, Ingredient, Product, ProductImage, ProductIngredient, ProductInside, ProductNutrition, StockMovement,
)
from .serializers import category_payload, ingredient_payload, product_admin, product_public

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
IMAGE_EXT = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif")
MAX_IMAGE_MB = 8


def _json(value, default):
    if value in (None, ""):
        return default
    if isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


def _dec(value, name, required=True, minimum=Decimal("0")):
    if value in (None, ""):
        if required:
            raise ValueError(f"{name} is required.")
        return None
    try:
        d = Decimal(str(value))
    except InvalidOperation:
        raise ValueError(f"{name} must be a number.")
    if d < minimum:
        raise ValueError(f"{name} can not be negative.")
    return d


def _check_image(file, label):
    if file is None:
        return
    if not str(file.name).lower().endswith(IMAGE_EXT):
        raise ValueError(f"{label} must be an image (png, jpg, webp).")
    if file.size > MAX_IMAGE_MB * 1024 * 1024:
        raise ValueError(f"{label} is larger than {MAX_IMAGE_MB} MB.")


def _prefetched():
    return Product.objects.select_related("category").prefetch_related(
        "floating_ingredients__ingredient", "inside_items__ingredient", "nutrition", "gallery"
    )


class ProductViewSet(viewsets.ViewSet):
    """Storefront reads (public) and admin writes."""

    @handle_exceptions
    def list(self, request):
        is_admin = request.user.is_authenticated and request.user.role == "admin" and request.query_params.get("admin") == "1"
        if is_admin:
            qs = _prefetched().filter(is_deleted=False)
            q = (request.query_params.get("q") or "").strip()
            if q:
                qs = qs.filter(Q(name__icontains=q) | Q(slug__icontains=q) | Q(sku__icontains=q))
            if request.query_params.get("active") in ("0", "1"):
                qs = qs.filter(active=request.query_params["active"] == "1")
            if request.query_params.get("category"):
                qs = qs.filter(category_id=request.query_params["category"])
            items, meta = paginate(qs, request, default_size=50)
            return ok({"products": [product_admin(p) for p in items], "meta": meta})
        qs = _prefetched().filter(active=True, is_deleted=False)
        return ok({"products": [product_public(p) for p in qs]})

    @handle_exceptions
    def retrieve(self, request, pk):
        lookup = Q(slug=pk) | (Q(pk=pk) if str(pk).isdigit() else Q())
        p = _prefetched().filter(lookup, is_deleted=False).first()
        if not p:
            return not_found("Product")
        is_admin = request.user.is_authenticated and request.user.role == "admin"
        if not p.active and not is_admin:
            return not_found("Product")
        return ok({"product": product_admin(p) if is_admin and request.query_params.get("admin") == "1" else product_public(p)})

    # ---------------------------------------------------------- admin writes
    def _apply(self, product, request, creating):
        data, files = body(request), request.FILES
        if creating or "name" in data:
            name = str(data.get("name") or "").strip()
            if not name:
                raise ValueError("Product name is required.")
            product.name = name[:140]
        if creating or "category_id" in data:
            category = Category.objects.filter(pk=data.get("category_id"), active=True).first() or (Category.default() if creating else product.category)
            if not category:
                raise ValueError("Create a category first.")
            product.category = category
        if creating or "price" in data:
            price = _dec(data.get("price"), "Price")
            if price <= 0:
                raise ValueError("Price must be more than zero.")
            product.price = price
        if "mrp" in data:
            product.mrp = _dec(data.get("mrp"), "MRP", required=False)
        if "gst_rate" in data and data.get("gst_rate") != "":
            rate = _dec(data.get("gst_rate"), "GST rate")
            if rate > 40:
                raise ValueError("GST rate looks too high.")
            product.gst_rate = rate

        slug_in = str(data.get("slug") or "").strip() if "slug" in data else ""
        if creating or slug_in:
            slug = slugify(slug_in or product.name)[:140]
            if not slug:
                raise ValueError("Could not make a URL name (slug) from that name.")
            if Product.objects.filter(slug=slug).exclude(pk=product.pk).exists():
                raise ValueError(f"A product with the URL name '{slug}' already exists.")
            product.slug = slug

        for field in ("net_weight", "hsn_code", "tagline", "hint", "game_name", "game_en"):
            if field in data:
                setattr(product, field, str(data.get(field) or "").strip()[:200])
        for field in ("description", "game_line"):
            if field in data:
                setattr(product, field, str(data.get(field) or "").strip()[:2000])
        if "net_weight" in data and not product.net_weight:
            product.net_weight = "80 g"
        if "sku" in data and str(data.get("sku") or "").strip():
            sku = str(data["sku"]).strip()[:40]
            if Product.objects.filter(sku=sku).exclude(pk=product.pk).exists():
                raise ValueError("That SKU is already used.")
            product.sku = sku

        for field in ("theme_bg", "theme_bg2", "theme_ink", "theme_on", "theme_accent"):
            if field in data and data.get(field):
                if not HEX.match(str(data[field])):
                    raise ValueError(f"{field.replace('theme_', 'Theme ')} must be a colour like #FFC72C.")
                setattr(product, field, str(data[field]).upper())
        if data.get("theme_tone") in ("light", "dark"):
            product.theme_tone = data["theme_tone"]

        if "tags" in data:
            raw = _json(data.get("tags"), None)
            tags = raw if isinstance(raw, list) else [t for t in str(data.get("tags") or "").split(",")]
            product.tags = [str(t).strip()[:30] for t in tags if str(t).strip()][:8]

        truthy = (True, "true", "1", 1, "on")
        if "track_stock" in data:
            product.track_stock = data["track_stock"] in truthy
        if "active" in data:
            product.active = data["active"] in truthy
        if "sort_order" in data and str(data.get("sort_order")).lstrip("-").isdigit():
            product.sort_order = max(0, int(data["sort_order"]))
        new_stock = None
        if "stock_qty" in data and str(data.get("stock_qty")).lstrip("-").isdigit():
            new_stock = int(data["stock_qty"])

        packet, game = files.get("packet_image"), files.get("game_image")
        _check_image(packet, "Packet image")
        _check_image(game, "Game image")
        if packet:
            product.packet_image = packet
        elif creating and not product.packet_image:
            raise ValueError("Upload the packet image.")
        if game:
            product.game_image = game

        product.save()
        if new_stock is not None and new_stock != product.stock_qty:
            StockMovement.objects.create(
                product=product, change=new_stock - product.stock_qty, balance_after=new_stock,
                reason="manual", note="Edited in admin", created_by=request.user,
            )
            product.stock_qty = new_stock
            product.save(update_fields=["stock_qty"])

        # relations
        if "floating" in data:
            slugs = [s for s in _json(data.get("floating"), []) if s]
            ProductIngredient.objects.filter(product=product).delete()
            by_slug = {i.slug: i for i in Ingredient.objects.filter(slug__in=slugs)}
            for pos, s in enumerate(dict.fromkeys(slugs)):
                if s in by_slug:
                    ProductIngredient.objects.create(product=product, ingredient=by_slug[s], position=pos)
        if "inside" in data:
            rows = _json(data.get("inside"), [])
            by_slug = {i.slug: i for i in Ingredient.objects.filter(slug__in=[r.get("ingredient") for r in rows if isinstance(r, dict)])}
            ProductInside.objects.filter(product=product).delete()
            for pos, r in enumerate(rows):
                if isinstance(r, dict) and r.get("ingredient") in by_slug and str(r.get("label") or "").strip():
                    ProductInside.objects.create(product=product, ingredient=by_slug[r["ingredient"]], label=str(r["label"]).strip()[:80], position=pos)
        if "nutrition" in data:
            ProductNutrition.objects.filter(product=product).delete()
            for pos, r in enumerate(_json(data.get("nutrition"), [])):
                if isinstance(r, dict) and str(r.get("label") or "").strip():
                    ProductNutrition.objects.create(product=product, label=str(r["label"]).strip()[:80], value=str(r.get("value") or "").strip()[:80], position=pos)
        remove = [int(i) for i in _json(data.get("remove_gallery"), []) if str(i).isdigit()]
        if remove:
            ProductImage.objects.filter(product=product, pk__in=remove).delete()
        start = product.gallery.count()
        for pos, f in enumerate(request.FILES.getlist("gallery_files")):
            _check_image(f, "Gallery image")
            ProductImage.objects.create(product=product, image=f, position=start + pos)

    @handle_exceptions
    @check_authentication(required_role="admin")
    def create(self, request):
        product = Product()
        try:
            with transaction.atomic():
                self._apply(product, request, creating=True)
        except ValueError as exc:
            return fail(str(exc))
        log_activity(request, "create", "product", f"Created product {product.name}", obj=product)
        return ok({"product": product_admin(_prefetched().get(pk=product.pk))}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication(required_role="admin")
    def update(self, request, pk):
        product = Product.objects.filter(pk=pk, is_deleted=False).first()
        if not product:
            return not_found("Product")
        try:
            with transaction.atomic():
                self._apply(product, request, creating=False)
        except ValueError as exc:
            return fail(str(exc))
        log_activity(request, "update", "product", f"Updated product {product.name}", obj=product)
        return ok({"product": product_admin(_prefetched().get(pk=product.pk))})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def delete(self, request, pk):
        product = Product.objects.filter(pk=pk, is_deleted=False).first()
        if not product:
            return not_found("Product")
        product.is_deleted, product.active = True, False  # soft delete: old orders still point to it
        product.save(update_fields=["is_deleted", "active"])
        log_activity(request, "delete", "product", f"Deleted product {product.name}", obj=product)
        return ok({"id": pk, "deleted": True})


class CategoryViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role="admin")
    def list(self, request):
        qs = Category.objects.annotate(n=Count("products", filter=Q(products__is_deleted=False)))
        return ok({"categories": [category_payload(c, c.n) for c in qs]})

    def _fill(self, category, request, creating):
        data = body(request)
        name = str(data.get("name") or "").strip()
        if creating or "name" in data:
            if not name:
                raise ValueError("Category name is required.")
            if Category.objects.filter(name__iexact=name).exclude(pk=category.pk).exists():
                raise ValueError("A category with this name already exists.")
            category.name = name[:120]
            if creating:
                category.slug = slugify(name)[:140]
        if "description" in data:
            category.description = str(data.get("description") or "")[:1000]
        if "sort_order" in data and str(data.get("sort_order")).isdigit():
            category.sort_order = int(data["sort_order"])
        truthy = (True, "true", "1", 1, "on")
        if "active" in data:
            category.active = data["active"] in truthy
        if "is_default" in data:
            category.is_default = data["is_default"] in truthy
        image = request.FILES.get("image")
        _check_image(image, "Image")
        if image:
            category.image = image
        if category.is_default and not category.active:
            raise ValueError("The default category must stay active.")
        category.save()

    @handle_exceptions
    @check_authentication(required_role="admin")
    def create(self, request):
        category = Category()
        try:
            self._fill(category, request, True)
        except ValueError as exc:
            return fail(str(exc))
        log_activity(request, "create", "category", f"Created category {category.name}", obj=category)
        return ok({"category": category_payload(category)}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication(required_role="admin")
    def update(self, request, pk):
        category = Category.objects.filter(pk=pk).first()
        if not category:
            return not_found("Category")
        try:
            self._fill(category, request, False)
        except ValueError as exc:
            return fail(str(exc))
        log_activity(request, "update", "category", f"Updated category {category.name}", obj=category)
        return ok({"category": category_payload(category)})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def delete(self, request, pk):
        category = Category.objects.filter(pk=pk).first()
        if not category:
            return not_found("Category")
        if category.is_default:
            return fail("The default category can not be deleted.")
        if category.products.filter(is_deleted=False).exists():
            return fail("Move or delete this category's products first.")
        category.delete()
        log_activity(request, "delete", "category", f"Deleted category {category.name}", obj=category)
        return ok({"id": pk, "deleted": True})


class IngredientViewSet(viewsets.ViewSet):
    @handle_exceptions
    @check_authentication(required_role="admin")
    def list(self, request):
        qs = Ingredient.objects.all()
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(slug__icontains=q))
        return ok({"ingredients": [ingredient_payload(i) for i in qs]})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def create(self, request):
        data = body(request)
        name = str(data.get("name") or "").strip()
        slug = slugify(data.get("slug") or name)[:80]
        image = request.FILES.get("image")
        if not name or not slug:
            return fail("Ingredient name is required.")
        if not image:
            return fail("Upload an image.")
        try:
            _check_image(image, "Image")
        except ValueError as exc:
            return fail(str(exc))
        if Ingredient.objects.filter(slug=slug).exists():
            return fail("An ingredient with this URL name already exists.")
        ing = Ingredient.objects.create(name=name[:120], slug=slug, image=image, is_generic=data.get("is_generic") in (True, "true", "1", "on"))
        log_activity(request, "create", "ingredient", f"Added ingredient {ing.name}", obj=ing)
        return ok({"ingredient": ingredient_payload(ing)}, status.HTTP_201_CREATED)

    @handle_exceptions
    @check_authentication(required_role="admin")
    def update(self, request, pk):
        ing = Ingredient.objects.filter(pk=pk).first()
        if not ing:
            return not_found("Ingredient")
        data = body(request)
        if data.get("name"):
            ing.name = str(data["name"]).strip()[:120]
        if "is_generic" in data:
            ing.is_generic = data["is_generic"] in (True, "true", "1", "on")
        if "active" in data:
            ing.active = data["active"] in (True, "true", "1", "on")
        image = request.FILES.get("image")
        if image:
            try:
                _check_image(image, "Image")
            except ValueError as exc:
                return fail(str(exc))
            ing.image = image
        ing.save()
        log_activity(request, "update", "ingredient", f"Updated ingredient {ing.name}", obj=ing)
        return ok({"ingredient": ingredient_payload(ing)})

    @handle_exceptions
    @check_authentication(required_role="admin")
    def delete(self, request, pk):
        ing = Ingredient.objects.filter(pk=pk).first()
        if not ing:
            return not_found("Ingredient")
        if ProductIngredient.objects.filter(ingredient=ing).exists() or ProductInside.objects.filter(ingredient=ing).exists():
            return fail("This ingredient is used by a product. Remove it from the product first, or just deactivate it.")
        ing.delete()
        log_activity(request, "delete", "ingredient", f"Deleted ingredient {ing.name}", obj=ing)
        return ok({"id": pk, "deleted": True})
