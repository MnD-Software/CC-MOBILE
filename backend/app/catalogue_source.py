"""Read-only WooCommerce snapshots for the no-charge storefront."""
import asyncio
from datetime import UTC, datetime
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from .commerce_models import AppPolicy, AppProduct
from .config import get_settings
from .permissions import audit

POLICY = "storefront-source"
OFFSET = 2_000_000_000
IMAGE_HOSTS = {"cakecity.co.ke", "www.cakecity.co.ke", "i0.wp.com", "i1.wp.com", "i2.wp.com"}


def allowed():
    settings = get_settings()
    return bool(settings.hosted_test_checkout_enabled and not settings.odoo_enabled
                and not settings.odoo_loyalty_authority)


def state(db):
    entry = db.get(AppPolicy, POLICY)
    data = entry.payload if entry else {}
    return {"woocommerce": bool(data.get("woocommerce") and allowed()),
            "available": allowed(), "revision": data.get("revision", 0),
            "count": data.get("count", 0), "updated_at": data.get("updated_at")}


def in_preview(db, policies=None):
    if policies is not None and POLICY in policies:
        return policies[POLICY]["woocommerce"]
    return state(db)["woocommerce"]


def active_query(db, policies=None):
    preview = AppProduct.payload["woo_preview"].as_boolean()
    return select(AppProduct).where(preview.is_(True) if in_preview(db, policies) else preview.is_not(True))


def matches(db, product, policies=None):
    if product.payload.get("payment_test"):
        return True
    return bool(product.payload.get("woo_preview")) == in_preview(db, policies)


def safe_image(url):
    try:
        parsed = urlsplit(url)
        prefix = "/cakecity.co.ke/" if (parsed.hostname or "").endswith(".wp.com") else "/"
        return (parsed.scheme == "https" and parsed.netloc in IMAGE_HOSTS
                and parsed.path.startswith(prefix + "wp-content/uploads/")
                and ".." not in parsed.path and "\\" not in url
                and parsed.path.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".avif")))
    except (ValueError, TypeError, AttributeError):
        return False


def local_id(value):
    if type(value) is not int or not 0 < value < 100_000_000:
        raise ValueError("Invalid store identifier")
    return OFFSET + value


async def download():
    base = get_settings().woocommerce_store_url.rstrip("/")
    if base not in {"https://cakecity.co.ke/wp-json/wc/store/v1",
                    "https://www.cakecity.co.ke/wp-json/wc/store/v1"}:
        raise HTTPException(409, "Configure the Cake City Store API on the server.")
    async with httpx.AsyncClient(timeout=20, follow_redirects=False) as client:
        limit = asyncio.Semaphore(3)

        async def batch(**params):
            async with limit:
                response = await client.get(base + "/products", params={"per_page": 100, **params})
                response.raise_for_status()
                items = response.json()
                if not isinstance(items, list) or len(items) > 100:
                    raise ValueError("Invalid product batch")
                return items, response.headers

        rows, headers = await batch(page=1)
        pages = int(headers.get("X-WP-TotalPages", "1" if len(rows) < 100 else "0"))
        if not 1 <= pages <= 60:
            raise ValueError("Incomplete catalogue")
        more = await asyncio.gather(*(batch(page=page) for page in range(2, pages + 1)))
        for page, _ in more:
            rows.extend(page)
        if len(rows) != int(headers.get("X-WP-Total", len(rows))):
            raise ValueError("Incomplete catalogue")
        ids = sorted({local_id(v["id"])-OFFSET for r in rows for v in r.get("variations", [])})
        if len(ids) > 12000:
            raise ValueError("Too many variations")
        children = await asyncio.gather(*(batch(type="variation", include=",".join(map(str, ids[i:i+100])))
                                          for i in range(0, len(ids), 100)))
        variants = {v["id"]: v for page, _ in children for v in page}
        if (ids and not variants) or variants.keys() - set(ids):
            raise ValueError("Unexpected variation batch")
        return rows, variants


def prepare(rows, variants):
    result = {}

    def payload(raw, kind, parent=None):
        identity = local_id(raw["id"])
        prices = raw["prices"]
        if prices["currency_code"] != "KES" or prices["currency_minor_unit"] != 2:
            raise ValueError("Unexpected currency")
        price = int(prices["price"] or 0)
        if not 0 < price <= 1_000_000_000:
            return None
        if raw.get("is_in_stock") is not True or raw.get("is_purchasable") is not True:
            return None
        if parent and raw.get("parent") and local_id(raw["parent"]) != parent:
            raise ValueError("Mismatched variation")
        photos = [{"id": int(i.get("id", 0)), "src": i["src"], "alt": str(i.get("alt") or "")}
                  for i in raw.get("images", []) if safe_image(i.get("src"))]
        categories = [{"id": int(c["id"]), "slug": str(c["slug"]), "name": str(c["name"])}
                      for c in raw.get("categories", [])]
        attributes = [] if parent else [
            {"id": int(a["id"]), "name": str(a["name"]), "taxonomy": str(a.get("taxonomy") or ""),
             "has_variations": a.get("has_variations") is True,
             "terms": [{"id": int(t["id"]), "name": str(t["name"]), "slug": str(t["slug"])}
                       for t in a.get("terms", [])]}
            for a in raw.get("attributes", [])
        ]
        return {"id": identity, "slug": f"woo-preview-{raw['id']}", "type": kind,
                "name": str(raw["name"]), "order_mode": "made_to_order", "woo_preview": True,
                "description": str(raw.get("description") or ""),
                "short_description": str(raw.get("short_description") or ""),
                "images": photos, "categories": categories, "on_sale": bool(raw.get("on_sale")),
                "prices": {"price": str(price), "regular_price": str(prices.get("regular_price") or price),
                           "currency_code": "KES", "currency_minor_unit": 2},
                "attributes": attributes,
                "variations": [], "parent": parent or 0}

    for row in rows:
        if (row.get("type") not in ("simple", "variable") or row["id"] == 36035
                or row.get("slug") in {"test-celebration-cake", "christmas-themed-log-cake"}
                or str(row.get("name", "")).strip().casefold() == "test celebration cake"):
            continue
        item = payload(row, row["type"])
        if not item or not item["images"]:
            continue
        if item["id"] in result:
            raise ValueError("Duplicate product")
        if row["type"] == "variable":
            for option in row.get("variations", []):
                raw = variants.get(option["id"])
                if not raw:
                    continue
                child = payload(raw, "variation", item["id"])
                if not child:
                    continue
                if child["id"] in result or child["id"] == item["id"]:
                    raise ValueError("Duplicate variation")
                attrs = [{"name": str(a["name"]), "value": str(a["value"]) if a.get("value") else None}
                         for a in option["attributes"]]
                child["variation_attributes"] = attrs
                result[child["id"]] = child
                item["variations"].append({"id": child["id"], "attributes": attrs})
            if not item["variations"]:
                continue
        result[item["id"]] = item
    if not result:
        raise ValueError("Empty store")
    return result


async def switch(db, actor, enabled, revision):
    if state(db)["revision"] != revision:
        raise HTTPException(409, "The catalogue has changed. Refresh and try again.")
    if enabled and not allowed():
        raise HTTPException(403, "WooCommerce preview requires zero-charge test checkout.")
    if enabled:
        try:
            snapshot = prepare(*await asyncio.wait_for(download(), timeout=95))
        except (httpx.HTTPError, TimeoutError, ValueError, TypeError, KeyError, AttributeError) as exc:
            raise HTTPException(502, "Could not refresh WooCommerce. Your previous catalogue is unchanged.") from exc
    else:
        snapshot = {}
    # Compare and swap the revision in the same transaction as every product.
    config = {"revision": revision + 1, "woocommerce": enabled,
              "count": sum(not p["parent"] for p in snapshot.values()),
              "updated_at": datetime.now(UTC).isoformat()}
    try:
        if revision:
            changed = db.execute(update(AppPolicy).where(AppPolicy.id == POLICY,
                AppPolicy.payload["revision"].as_integer() == revision).values(payload=config))
            if changed.rowcount != 1:
                raise HTTPException(409, "The catalogue changed during refresh. Try again.")
        else:
            db.add(AppPolicy(id=POLICY, payload=config))
        db.flush()
        if enabled:
            previous = {p.id: p for p in db.scalars(select(AppProduct).where(AppProduct.id >= OFFSET))}
            for identity, data in snapshot.items():
                product = previous.get(identity)
                if product and not product.payload.get("woo_preview"):
                    raise HTTPException(409, "A product ID is already in use. Catalogue unchanged.")
                if not product:
                    product = AppProduct(id=identity, slug=data["slug"], revision=0)
                    db.add(product)
                product.payload = data
                product.parent_id = data["parent"] or None
                product.price_minor = int(data["prices"]["price"])
                product.enabled = True
                product.revision += 1
            for identity, product in previous.items():
                if product.payload.get("woo_preview") and identity not in snapshot:
                    product.enabled = False
        audit(db, actor.id, "catalogue_source_changed", POLICY, **config)
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Catalogue conflict. Refresh and try again.") from None
    from .catalogue import catalogue
    catalogue.cache.clear()
    db.expire_all()
    return state(db)
