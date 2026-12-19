"""Loads the five Desitoz flavours, every ingredient picture, the game pictures, the packets, the category,
the starter coupons and the store settings into the database.

    python manage.py seed_products                       # images come from backend/static/img/
    python manage.py seed_products --img-dir /path/img   # any folder with packets/ games/ ing/ inside
    python manage.py seed_products --reset               # wipe products + ingredients first, then load again

Image paths it reads (relative to the image folder):
    packets/<slug>.webp     the pack shot            -> Product.packet_image
    games/<slug>.webp       the childhood-game art   -> Product.game_image
    ing/<name>.webp         every ingredient picture -> Ingredient.image (shared library)
The files are copied into MEDIA_ROOT (local for now; switch the storage to S3 later and re-run)."""
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from Config.models import StoreSetting
from Order.models import Coupon
from Product.models import (
    Category, Ingredient, Product, ProductIngredient, ProductInside, ProductImage, ProductNutrition,
)

GENERIC = ["makhana-1", "makhana-2", "chip", "chilli-flakes", "coriander-leaf", "lemon", "garlic", "red-chilli",
           "millet-1", "millet-2", "millet-3", "millet-4", "millet-5", "millet-6"]

NAMES = {  # nicer names than the file names
    "chip": "Chip", "makhana-1": "Makhana (a)", "makhana-2": "Makhana (b)", "pickle-jar": "Pickle jar",
    "raw-mango": "Raw mango", "red-chilli": "Red chilli", "green-chilli": "Green chilli", "dried-chilli": "Dried chilli",
    "chilli-powder": "Chilli powder", "chilli-flakes": "Chilli flakes", "chilli-long": "Long chilli",
    "star-anise": "Star anise", "onion-rings": "Onion rings", "onion-half": "Onion half", "cream-swirl": "Cream swirl",
    "cream-bowl": "Cream bowl", "spring-onion": "Spring onion", "dahi-bowl": "Dahi bowl", "cheese-wedge": "Cheese wedge",
    "cheese-cubes": "Cheese cubes", "cheese-shred": "Cheese shreds", "tomato-half": "Tomato half",
    "coriander-leaf": "Coriander leaf",
}

PRODUCTS = [
    {
        "slug": "achari", "name": "Achari", "price": 59,
        "game": ("Patang Baazi", "Kite flying", "Rooftop, manjha and one big cry: wo kaata! Tangy, spicy and sky-high."),
        "theme": ("#F28A1E", "#D9610B", "#3A0805", "#3A0805", "#FFD23F", "light"),
        "tags": ["Tangy", "Spicy", "Pickle-y"], "tagline": "Dadi ke achar wali tang.",
        "desc": "Tangy mango-pickle masala with a mustard and fennel kick \u2014 the taste of dadi's achar jar, crunched into a roasted makhana & millet chip.",
        "ing": ["pickle-jar", "raw-mango", "red-chilli", "green-chilli", "mustard", "fennel"],
        "inside": [("Achar masala", "pickle-jar"), ("Raw mango tang", "raw-mango"), ("Red chilli", "red-chilli"), ("Mustard seeds", "mustard"), ("Fennel", "fennel")],
        "hint": "Achari? Dadi ka pickle, chip ke andar!",
    },
    {
        "slug": "creamonion", "name": "Cream & Onion", "price": 59,
        "game": ("Pitthu", "Seven stones", "Stack the stones, dodge the ball, then cool down with something creamy."),
        "theme": ("#8DC63F", "#5FA52A", "#1E3A08", "#1E3A08", "#FFF6E3", "light"),
        "tags": ["Creamy", "Mellow", "Classic"], "tagline": "Classic hai boss, kabhi fail nahi hota.",
        "desc": "Creamy, mellow and oniony \u2014 the all-time party favourite, rebuilt on a roasted makhana & millet crunch.",
        "ing": ["onion-rings", "onion-half", "cream-swirl", "cream-bowl", "spring-onion", "herb"],
        "inside": [("Cream", "cream-swirl"), ("Onion", "onion-half"), ("Spring onion", "spring-onion"), ("Fresh herbs", "herb")],
        "hint": "Cream & Onion \u2014 classic hai, kabhi fail nahi hota!",
    },
    {
        "slug": "masala", "name": "Masala Magic", "price": 59,
        "game": ("Rassa Kashi", "Tug of war", "Pull harder! Masala Magic brings all the heat to the rope."),
        "theme": ("#1B4268", "#0C2542", "#07182C", "#FFF6E3", "#FFC72C", "dark"),
        "tags": ["Bold", "Teekha", "Desi masala"], "tagline": "Teekha pasand hai? Yeh tumhara hai.",
        "desc": "A bold blast of Indian masala and chilli heat, for people who like their snack with swagger.",
        "ing": ["chilli-powder", "dried-chilli", "star-anise", "cardamom", "peppercorn", "cinnamon"],
        "inside": [("Chilli", "chilli-powder"), ("Whole spices", "star-anise"), ("Pepper", "peppercorn"), ("Elaichi", "cardamom")],
        "hint": "Masala Magic \u2014 teekha pasand hai? Yeh tumhara hai!",
    },
    {
        "slug": "dahipapdi", "name": "Dahi Papdi Chaat", "price": 59,
        "game": ("Daud", "The sprint", "On your marks! Chatpata, cool and quick off the line."),
        "theme": ("#12877F", "#0A5F5A", "#04302D", "#FFF6E3", "#FFC72C", "dark"),
        "tags": ["Chatpata", "Cool & tangy", "Sweet-spicy"], "tagline": "Chaat ki craving? Bina plate ke!",
        "desc": "All the joy of dahi papdi chaat \u2014 cool, tangy, sweet and spicy \u2014 in a crunchy chip you can eat straight from the pouch.",
        "ing": ["dahi-bowl", "sev", "pomegranate", "mint", "papdi", "coriander"],
        "inside": [("Dahi", "dahi-bowl"), ("Sev", "sev"), ("Anaar", "pomegranate"), ("Pudina", "mint"), ("Papdi crunch", "papdi")],
        "hint": "Chaat ki craving? Yeh lo, bina plate ke!",
    },
    {
        "slug": "cheesetomato", "name": "Cheese & Tomato", "price": 59,
        "game": ("Pakdam Pakdai", "Chain tag", "Big laughs, bigger chases. Cheesy fun that is hard to catch."),
        "theme": ("#FFC928", "#FFAA0B", "#4B0A07", "#4B0A07", "#E5302A", "light"),
        "tags": ["Cheesy", "Tangy", "Kids-approved"], "tagline": "Cheesy aur tangy, double dhamaka!",
        "desc": "Sunny, cheesy and tangy \u2014 a cheese and tomato combo that disappears faster than you planned.",
        "ing": ["cheese-wedge", "tomato", "tomato-half", "cheese-cubes", "basil", "cheese-shred"],
        "inside": [("Cheese", "cheese-wedge"), ("Tomato", "tomato"), ("Basil", "basil"), ("Cheese shreds", "cheese-shred")],
        "hint": "Cheesy aur tangy \u2014 double dhamaka!",
    },    
]


class Command(BaseCommand):
    help = "Seeds the five flavours, ingredient library, images, category, coupons and store settings."

    def add_arguments(self, parser):
        parser.add_argument("--img-dir", default=str(Path(settings.BASE_DIR) / "static" / "img"),
                            help="Folder that contains packets/, games/ and ing/ (default: backend/static/img)")
        parser.add_argument("--reset", action="store_true", help="Delete existing products and ingredients first")

    def _open(self, path):
        if not path.exists():
            raise CommandError(f"Missing image: {path}")
        return File(open(path, "rb"), name=path.name)

    @transaction.atomic
    def handle(self, *args, **opts):
        img = Path(opts["img_dir"]).expanduser().resolve()
        for sub in ("packets", "games", "ing"):
            if not (img / sub).is_dir():
                raise CommandError(f"{img / sub} not found. Point --img-dir at a folder with packets/, games/ and ing/.")
        self.stdout.write(f"Reading images from {img}")

        if opts["reset"]:
            Product.objects.all().delete()
            Ingredient.objects.all().delete()
            self.stdout.write("Cleared products and ingredients.")

        StoreSetting.get()
        category, _ = Category.objects.get_or_create(
            slug="chips", defaults={"name": "Chips", "description": "Roasted makhana & millet chips.", "is_default": True})

        # ---- ingredient library: every file in ing/
        count = 0
        for f in sorted((img / "ing").glob("*.webp")):
            slug = f.stem
            ing, created = Ingredient.objects.get_or_create(
                slug=slug, defaults={"name": NAMES.get(slug, slug.replace("-", " ").capitalize()), "is_generic": slug in GENERIC, "sort_order": count})
            if created or not ing.image:
                ing.image.save(f.name, self._open(f), save=True)
            if ing.is_generic != (slug in GENERIC):
                ing.is_generic = slug in GENERIC
                ing.save(update_fields=["is_generic"])
            count += 1
        self.stdout.write(self.style.SUCCESS(f"Ingredients: {count} pictures"))

        # ---- products
        library = {i.slug: i for i in Ingredient.objects.all()}
        for order, spec in enumerate(PRODUCTS):
            for slug in spec["ing"] + [s for _, s in spec["inside"]]:
                if slug not in library:
                    raise CommandError(f"Ingredient picture '{slug}.webp' is missing from {img / 'ing'}")
            bg, bg2, ink, on, accent, tone = spec["theme"]
            product, created = Product.objects.get_or_create(
                slug=spec["slug"],
                defaults=dict(
                    category=category, name=spec["name"], price=Decimal(spec["price"]), tagline=spec["tagline"],
                    description=spec["desc"], hint=spec["hint"], tags=spec["tags"], sort_order=order,
                    game_name=spec["game"][0], game_en=spec["game"][1], game_line=spec["game"][2],
                    theme_bg=bg, theme_bg2=bg2, theme_ink=ink, theme_on=on, theme_accent=accent, theme_tone=tone,
                    sku=f"DT-{spec['slug'].upper()}-80",
                ),
            )
            if created or not product.packet_image:
                product.packet_image.save(f"{spec['slug']}.webp", self._open(img / "packets" / f"{spec['slug']}.webp"), save=False)
            if created or not product.game_image:
                product.game_image.save(f"{spec['slug']}.webp", self._open(img / "games" / f"{spec['slug']}.webp"), save=False)
            product.save()
            ProductIngredient.objects.filter(product=product).delete()
            ProductInside.objects.filter(product=product).delete()
            for pos, slug in enumerate(spec["ing"]):
                ProductIngredient.objects.create(product=product, ingredient=library[slug], position=pos)
            for pos, (label, slug) in enumerate(spec["inside"]):
                ProductInside.objects.create(product=product, ingredient=library[slug], label=label, position=pos)
            self.stdout.write(self.style.SUCCESS(f"  {'created' if created else 'updated'} {product.name}"))

        # ---- starter coupons (the two codes the old demo shipped with)
        for code, pct in (("DESI10", 10), ("CRUNCH5", 5)):
            Coupon.objects.get_or_create(code=code, defaults={"discount_type": "percent", "value": Decimal(pct), "description": f"{pct}% off your order"})
        self.stdout.write(self.style.SUCCESS("Coupons: DESI10, CRUNCH5"))
        self.stdout.write(self.style.SUCCESS("Done. Open the site, or create an admin with:  python manage.py create_admin --mobile 9876543210"))
