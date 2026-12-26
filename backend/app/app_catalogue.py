"""Persistent app catalogue and media; browsing performs zero website HTTP calls."""
from urllib.parse import urlsplit
from html import unescape
import re
import unicodedata

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from .commerce_models import AppPage, AppProduct
from .public_catalogue_cache import browse_rows, public_image
from .config import get_settings
from .db import get_db

router = APIRouter(tags=["independent-catalogue"])


def search_text(value):
    value = re.sub(r"([a-z])([A-Z])", r"\1 \2", str(value))
    value = unicodedata.normalize("NFKD", unescape(value)).casefold()
    return " ".join(re.findall(r"[a-z0-9]+", value))


def search_matches(row, query):
    name = search_text(row.payload.get("name", ""))
    slug = search_text(row.slug)
    categories = " ".join(search_text(c.get("name", "")) for c in row.payload.get("categories", []))
    def labels(values):
        for item in values if isinstance(values, list) else [values]:
            if isinstance(item, dict):
                yield search_text(item.get("name") or item.get("slug") or "")
            elif isinstance(item, str):
                yield search_text(item)

    metadata = list(labels(row.payload.get("tags"))) + list(labels(row.payload.get("keywords")))
    for attribute in row.payload.get("attributes") or []:
        metadata.extend(labels(attribute.get("options")))
        metadata.extend(labels(attribute.get("terms")))
    compact = " ".join(part.replace(" ", "") for part in [name, slug, categories, *metadata])
    aliases = {"bday": "birthday", "bdays": "birthday", "birthdays": "birthday",
               "grad": "graduation", "anniv": "anniversary", "choc": "chocolate",
               "choco": "chocolate", "kids": "kid", "customised": "custom", "customized": "custom"}
    words = [aliases.get(word, word) for word in search_text(query).split()]
    # Cake is implicit for named cakes such as Black Forest. Don't promote
    # candles with birthday tags ahead of a request for a birthday cake.
    occasion = {"birthday", "wedding", "graduation", "anniversary", "babyshower", "bridal", "valentine", "christmas"}
    if (set(words) & occasion or "cake" in words or "cakes" in words) and not any(
            word.startswith(("candle", "balloon", "topper", "cookie", "sparkler", "accessor", "plate", "knife", "hat", "banner")) for word in words):
        if is_accessory(row) or is_cookie(row):
            return False
        words = [w for w in words if w not in ("cake", "cakes")] or ["cake"]
    return bool(words) and all(
        word in compact or (word.endswith("s") and not word.endswith("ss") and len(word) > 3 and word[:-1] in compact)
        for word in words)


def origin():
    s = get_settings()
    return (s.app_public_url or s.render_external_url or "https://cc-mobile-1.onrender.com").rstrip("/")


def own_media(value):
    if isinstance(value, list):
        return [own_media(item) for item in value]
    if isinstance(value, dict):
        return {key: own_media(item) for key, item in value.items()}
    if isinstance(value, str):
        if value.startswith(("/v1/app-media/", "/v1/content/assets/")):
            return origin() + value
        if urlsplit(value).hostname in ("cakecity.co.ke", "www.cakecity.co.ke", "i0.wp.com", "i1.wp.com", "i2.wp.com"):
            from urllib.parse import quote
            return origin() + "/v1/app-media/source?url=" + quote(value, safe="")
    return value


def product_view(row, copied=None):
    from .category_visibility import catalogue_categories
    from .product_rules import image_available
    payload = {**row.payload, 'categories': catalogue_categories(row)}
    preview = payload.get("woo_preview")
    if copied is not None and not preview:
        payload = {**payload, 'images': [image for image in (payload.get('images') or []) if image_available(image, copied)]}
    value = dict(payload) if preview else own_media(payload)
    if preview:
        value["prices"] = dict(payload["prices"])
        value.pop("woo_preview", None)
    if row.parent_id is not None:
        value["parent"] = row.parent_id
    # Imported product availability is not permission to spend shared website stock.
    made_to_order = row.payload.get("order_mode") == "made_to_order"
    available = row.enabled and (made_to_order or row.allocation - row.reserved - row.sold > 0)
    if value.get("type") == "variable":
        # Variations carry their own allocations; the selector resolves them locally.
        available = row.enabled
    value["is_in_stock"] = available
    value["order_mode"] = "made_to_order" if made_to_order else "stocked"
    value["is_purchasable"] = row.enabled and (value.get("type") == "variable" or row.price_minor is not None)
    if row.price_minor is not None:
        value.setdefault("prices", {}).update(price=str(row.price_minor), currency_code="KES", currency_minor_unit=2)
    return value


def is_accessory(row):
    categories = row.payload.get("categories", [])
    if any(c.get("id") == 109 or re.search(r"accessor|party item|tableware", str(c.get("name", "")), re.I) for c in categories):
        return True
    name = str(row.payload.get("name", ""))
    if re.search(r"\bcake (?:toppers?|candles?)\b", name, re.I):
        return True
    if re.search(r"\bcakes?\b|cupcakes?|cheesecakes?|gateau", name, re.I) or any(re.search(r"cakes?|gateau", str(c.get("name", "")), re.I) for c in categories):
        return False
    return bool(re.search(r"candle|candel|sparkler|balloon|ballon|topper|napkin|paper plate|party (?:banner|popper|hat|plate|whistle|mask)|face mask|confetti|cutlery", name, re.I))


def is_cupcake(row):
    return bool(re.search(r"cupcakes?", str(row.payload.get("name", "")), re.I) or any(c.get("id") == 110 or re.search(r"cupcakes?", str(c.get("name", "")), re.I) for c in row.payload.get("categories", [])))


def is_cookie(row):
    if is_accessory(row): return False
    categories = row.payload.get("categories", [])
    if any(c.get("id") == 111 or re.fullmatch(r"cookies?|biscuits?", str(c.get("name", "")), re.I) for c in categories):
        return True
    name = str(row.payload.get("name", ""))
    if re.search(r"\bcakes?\b|cupcakes?|cheesecakes?|gateau", name, re.I) or any(re.search(r"cakes?|gateau", str(c.get("name", "")), re.I) for c in categories):
        return False
    return bool(re.search(r"\bcookies?\b|\bbiscuits?\b", name, re.I))


def products(db, params):
    from .category_visibility import catalogue_categories, product_visible, visibility_policies
    from .product_rules import has_image, media_index, whole_cake
    copied = media_index(db)
    policies = visibility_policies(db)
    from .catalogue_source import active_query
    searching = bool((params.get("search") or "").strip())
    include_unpictured = (
        params.get("include_unpictured") == "true"
        and searching
        and not params.get("pairing_for")
    )
    exact_lookup = bool(params.get("include") or params.get("slug"))
    query = active_query(db, policies)
    if params.get("slug"):
        query = query.where(AppProduct.slug == params["slug"])
    if params.get("include"):
        ids = {int(i) for i in str(params["include"]).split(",") if i.isdigit()}
        query = query.where(AppProduct.id.in_(ids))
    query = query.where(AppProduct.parent_id.is_not(None) if params.get("type") == "variation" else AppProduct.parent_id.is_(None))
    rows = [
        r for r in browse_rows(db, query.where(AppProduct.enabled.is_(True)))
        if r.enabled
        and not r.payload.get("payment_test")
        and str(r.payload.get("name", "")).strip().casefold() != "test celebration cake"
        and r.slug != "test-celebration-cake"
        and product_visible(db, r, policies)
        and (has_image(db.get(AppProduct, r.parent_id) if r.parent_id else r, copied)
             or (is_accessory(r) and (exact_lookup or (searching and not params.get("pairing_for"))))
             or (include_unpictured and not r.parent_id))
    ]
    if params.get("pairing_for"):
        source = next((row for row in rows if row.id == params["pairing_for"]), None)
        if source is None:
            return [], 0
        curated = set(params.get("curated_ids", []))
        suggest_cakes = is_accessory(source) or is_cupcake(source) or is_cookie(source)
        candidates = []
        for row in rows:
            if row.id == source.id:
                continue
            if not (row.id in curated or is_accessory(row) or is_cupcake(row) or is_cookie(row)
                    or (suggest_cakes and whole_cake(row))):
                continue
            item = product_view(row, copied)
            if item["is_in_stock"] and item["is_purchasable"]:
                candidates.append(item)
        return candidates, 1
    if str(params.get("exclude_accessories", "")).lower() == "true":
        rows = [row for row in rows if not is_accessory(row)]
    if str(params.get("accessories_only", "")).lower() == "true":
        rows = [row for row in rows if is_accessory(row)]
    if str(params.get("exclude_cupcakes", "")).lower() == "true":
        rows = [row for row in rows if not is_cupcake(row)]
    if str(params.get("exclude_cookies", "")).lower() == "true":
        rows = [row for row in rows if not is_cookie(row)]
    if str(params.get("cookies_only", "")).lower() == "true":
        rows = [row for row in rows if is_cookie(row)]
    if params.get("type") == "variation":
        rows = [r for r in rows if r.parent_id is not None]
    else:
        rows = [r for r in rows if r.parent_id is None]
    if params.get("include"):
        ids = {int(i) for i in str(params["include"]).split(",") if i.isdigit()}
        rows = [r for r in rows if r.id in ids]
    if params.get("category"):
        ids = {int(i) for i in str(params["category"]).split(",") if i.isdigit()}
        rows = [r for r in rows if any(c.get("id") in ids for c in catalogue_categories(r))]
    if params.get("search"):
        rows = [r for r in rows if search_matches(r, params["search"])]
    if str(params.get("on_sale", "")).lower() == "true":
        rows = [r for r in rows if r.payload.get("on_sale")]
    for name, predicate in (("min_price", lambda price, bound: price >= bound), ("max_price", lambda price, bound: price <= bound)):
        if params.get(name) is not None:
            rows = [r for r in rows if r.price_minor is not None and predicate(r.price_minor, int(params[name]))]
    orderby = params.get("orderby", "id")
    if orderby == "price":
        child_prices = dict(db.execute(select(AppProduct.parent_id, func.min(AppProduct.price_minor)).where(
            AppProduct.parent_id.is_not(None), AppProduct.enabled.is_(True), AppProduct.price_minor.is_not(None)).group_by(AppProduct.parent_id)).all())
        key = lambda r: (r.price_minor if r.price_minor is not None else child_prices.get(r.id, 2_000_000_000), r.id)
    elif orderby == "title":
        key = lambda r: (str(r.payload.get("name", "")).casefold(), r.id)
    elif orderby == "popularity":
        key = lambda r: (r.sold, r.id)  # Only app sales, not an invented shared count.
    elif orderby == "rating":
        key = lambda r: (float(r.payload.get("average_rating", 0)), r.id)
    else:
        key = lambda r: r.id
    rows.sort(key=key, reverse=str(params.get("order", "asc")).lower() == "desc")
    page, per_page = int(params.get("page", 1)), int(params.get("per_page", 24))
    items = []
    for row in rows[(page-1)*per_page:page*per_page]:
        item = product_view(row, copied)
        if searching and not row.parent_id and not has_image(row, copied):
            # Browsing must never bypass checkout or expose an unverified source.
            item.update(images=[], is_purchasable=False, is_in_stock=False)
        items.append(item)
    return items, (len(rows)+per_page-1)//per_page


@router.get("/v1/app-media/source")
def source_media(url: str = Query(max_length=3000), db: Session = Depends(get_db)):
    media = public_image(db, source=url)
    if not media:
        from .catalogue_source import safe_image, state
        if safe_image(url) and state(db)["woocommerce"]:
            from fastapi.responses import RedirectResponse
            return RedirectResponse(url, headers={"Cache-Control": "no-store"})
        raise HTTPException(404, "This app image has not been imported.")
    return Response(media[1], media_type=media[0], headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"})


@router.get("/v1/app-media/{identity}")
def media(identity: str, db: Session = Depends(get_db)):
    row = public_image(db, identity=identity)
    if not row:
        raise HTTPException(404, "Image not found")
    return Response(row[1], media_type=row[0], headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"})


@router.get("/v1/catalogue/categories")
def categories(db: Session = Depends(get_db)):
    from .category_visibility import catalogue_categories, product_visible, category_enabled, visibility_policies
    from .product_rules import has_image, media_index
    copied = media_index(db)
    policies = visibility_policies(db)
    found = {}
    from .catalogue_source import active_query
    for row in browse_rows(db, active_query(db, policies).where(AppProduct.parent_id.is_(None), AppProduct.enabled.is_(True))):
        if not row.enabled or not has_image(row, copied) or not product_visible(db, row, policies): continue
        for category in catalogue_categories(row):
            if not category_enabled(db, category, policies): continue
            found[category["id"]] = {**category, "count": found.get(category["id"], {}).get("count", 0) + 1}
    return sorted(found.values(), key=lambda item: item.get("name", ""))


@router.get("/v1/pages")
def pages(db: Session = Depends(get_db)):
    return [{"slug": r.slug, "title": r.title, "revision": r.revision} for r in db.scalars(select(AppPage).where(AppPage.published.is_(True)))]


@router.get("/v1/pages/{slug}")
def page(slug: str, db: Session = Depends(get_db)):
    row = db.get(AppPage, slug)
    if not row or not row.published:
        raise HTTPException(404, "This page has not been published in the app. Please contact app support.")
    return {"slug": row.slug, "title": row.title, "body": row.body, "revision": row.revision}
