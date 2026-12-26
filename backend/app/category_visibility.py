"""Reversible merchandising visibility; historical orders remain unchanged."""
import re
from sqlalchemy import select
from .commerce_models import AppPolicy, AppProduct

CUSTOM_CAKES = {"id": 123, "name": "Custom Cakes", "slug": "custom-cakes"}


def catalogue_categories(product):
    """Some imports only include the leaf category and its full Cake City path."""
    categories = [c for c in product.payload.get("categories", []) if isinstance(c, dict)]
    if (not any(str(c.get("id")) == "123" for c in categories)
            and any("/product-category/custom-cakes/" in str(c.get("link", "")).lower()
                    for c in categories)):
        categories.append(CUSTOM_CAKES)
    return categories


def custom_category(category):
    return bool(re.search(r'custom(?:ised|ized)?[\s_-]*cakes?', str(category.get('slug', ''))+' '+str(category.get('name', '')), re.I))

def visibility_policies(db):
    from .catalogue_source import POLICY, state
    categories = {row.id: row.payload for row in db.scalars(select(AppPolicy).where(AppPolicy.id.like('category:%')))}
    return {**categories, POLICY: state(db)}


def category_enabled(db, category, policies=None):
    if policies is not None:
        payload = policies.get('category:'+str(category.get('id')))
        return bool(payload.get("enabled")) if payload is not None else (str(category.get("id")) == "123" or not custom_category(category))
    row = db.get(AppPolicy, 'category:'+str(category.get('id')))
    return bool(row.payload.get('enabled')) if row else (str(category.get("id")) == "123" or not custom_category(category))

def product_visible(db, product, policies=None):
    parent = db.get(AppProduct, product.parent_id) if product.parent_id else product
    from .catalogue_source import matches
    return bool(parent) and matches(db, parent, policies) and parent.id != 36035 and parent.slug != "christmas-themed-log-cake" and all(category_enabled(db, c, policies) for c in catalogue_categories(parent))

def category_settings(db):
    found = {}
    policies = visibility_policies(db)
    from .catalogue_source import active_query
    for product in db.scalars(active_query(db).where(AppProduct.parent_id.is_(None))):
        for category in catalogue_categories(product):
            if isinstance(category, dict) and isinstance(category.get('id'), int):
                payload = policies.get('category:'+str(category['id']), {})
                found[category['id']] = {**category, 'enabled': category_enabled(db, category, policies), 'revision': payload.get('revision', 0)}
    return sorted(found.values(), key=lambda c: c.get('name', ''))
