"""Product JSON. `product_public` mirrors the object the storefront's data.js has always used,
so every page (hero fan, flavour ring, playground, product page, cart) keeps working unchanged."""
from utils.responses import num

from .models import Category, Ingredient, Product


def media_url(field):
    try:
        return field.url if field else ""
    except ValueError:
        return ""


def ingredient_payload(i):
    return {
        "id": i.pk, "slug": i.slug, "name": i.name, "image": media_url(i.image),
        "isGeneric": i.is_generic, "sortOrder": i.sort_order, "active": i.active,
    }


def category_payload(c, count=None):
    return {
        "id": c.pk, "name": c.name, "slug": c.slug, "description": c.description, "image": media_url(c.image),
        "isDefault": c.is_default, "sortOrder": c.sort_order, "active": c.active,
        "productCount": count if count is not None else c.products.filter(is_deleted=False).count(),
    }


def product_public(p):
    """Exactly the shape of the old static data.js entries (+ id, stock and gallery)."""
    return {
        "id": p.pk,
        "slug": p.slug,
        "name": p.name,
        "price": num(p.price),
        "mrp": num(p.mrp),
        "netWt": p.net_weight,
        "packet": media_url(p.packet_image),
        "game": {"name": p.game_name, "en": p.game_en, "line": p.game_line, "image": media_url(p.game_image)},
        "theme": {"bg": p.theme_bg, "bg2": p.theme_bg2, "ink": p.theme_ink, "on": p.theme_on, "accent": p.theme_accent, "tone": p.theme_tone},
        "tags": list(p.tags or []),
        "tagline": p.tagline,
        "desc": p.description,
        "hint": p.hint,
        "ing": [pi.ingredient.slug for pi in p.floating_ingredients.all()],
        "inside": [[i.label, i.ingredient.slug] for i in p.inside_items.all()],
        "nutrition": [[n.label, n.value] for n in p.nutrition.all()],
        "gallery": [media_url(g.image) for g in p.gallery.all()],
        "inStock": p.in_stock,
        "stock": p.stock_qty if p.track_stock else None,
    }


def product_admin(p):
    data = product_public(p)
    data.update({
        "sku": p.sku,
        "categoryId": p.category_id,
        "categoryName": p.category.name,
        "gstRate": num(p.gst_rate),
        "hsn": p.hsn_code,
        "trackStock": p.track_stock,
        "stockQty": p.stock_qty,
        "sortOrder": p.sort_order,
        "active": p.active,
        "game": {**data["game"]},
        "insideItems": [{"ingredient": i.ingredient.slug, "label": i.label} for i in p.inside_items.all()],
        "nutritionRows": [{"label": n.label, "value": n.value} for n in p.nutrition.all()],
        "galleryItems": [{"id": g.pk, "url": media_url(g.image), "alt": g.alt} for g in p.gallery.all()],
        "updatedAt": p.updated_at.isoformat(),
    })
    return data


def storefront_products():
    qs = (
        Product.objects.filter(active=True, is_deleted=False)
        .select_related("category")
        .prefetch_related("floating_ingredients__ingredient", "inside_items__ingredient", "nutrition", "gallery")
    )
    return [product_public(p) for p in qs]


def ingredient_map():
    """{slug: image url} for every active ingredient (the storefront looks art up by slug)."""
    items = Ingredient.objects.filter(active=True)
    return {i.slug: media_url(i.image) for i in items}, [i.slug for i in items if i.is_generic]
