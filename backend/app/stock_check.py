"""Read free quantities for explicitly mapped, stock-limited Odoo products."""
from collections import Counter
from math import isfinite

from fastapi import HTTPException
from sqlalchemy import select

from .commerce_models import AppProduct
from .config import get_settings
from .odoo_client import OdooClient


async def check_stock(db, items):
    settings = get_settings()
    if not settings.odoo_enabled:
        return
    quantities = Counter()
    for item in items:
        quantities[item.variation_id or item.product_id] += item.quantity
    mapped = Counter()
    for product in db.scalars(select(AppProduct).where(AppProduct.id.in_(quantities), AppProduct.enabled.is_(True))):
        if product.payload.get("odoo_source") == settings.odoo_source_id and product.payload.get("stock_product_id"):
            mapped[product.payload["stock_product_id"]] += quantities[product.id]
    if not mapped:
        return
    result = await OdooClient().call("product.product", "search_read",
        domain=[["id", "in", sorted(mapped)]], fields=["id", "free_qty"], limit=len(mapped))
    if not isinstance(result, list) or any(not isinstance(row, dict) or type(row.get("id")) is not int for row in result):
        raise HTTPException(503, "Stock could not be confirmed. Please retry.")
    available = {row["id"]: row.get("free_qty") for row in result}
    for identity, quantity in mapped.items():
        count = available.get(identity)
        if type(count) not in (int, float) or not isfinite(count):
            raise HTTPException(503, "Stock could not be confirmed. Please retry.")
        if count < quantity:
            raise HTTPException(409, "Stock changed. Reduce the quantity or choose another item.")
