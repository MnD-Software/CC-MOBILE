"""DIY build sheets: tiers, shape and icing travel with the order to the kitchen."""
from datetime import UTC, datetime, timedelta

import pytest
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.app_commerce import Selection
from app.commerce_models import AppProduct, AppQuote
from app.diy_spec import DiySpec, tier_plan
from test_pesapal import system  # noqa: F401

SPEC = {"shape": "round", "icing": "soft", "border": "rosettes", "accent": "#FFFFFF",
        "tiers": [{"colour": "#F7B6D2"}, {"colour": "#FFF3D6"}]}


def test_tier_plan_splits_the_purchased_weight_into_realistic_tiers():
    assert tier_plan(2, 1, "round") == [{"kg": 2.0, "width_cm": 26, "height_cm": 10.0}]
    assert tier_plan(2, 2, "round") == [{"kg": 1.3, "width_cm": 22, "height_cm": 9.0},
                                        {"kg": 0.7, "width_cm": 16, "height_cm": 9.0}]
    three = tier_plan(3, 3, "round")
    assert [t["kg"] for t in three] == [1.5, 1.0, 0.5]
    assert [t["width_cm"] for t in three] == [23, 19, 14]
    # A square tier has the same area, so its sides are shorter than the round diameter.
    assert [t["width_cm"] for t in tier_plan(3, 3, "square")] == [21, 16, 12]
    assert tier_plan(10, 3, "round")[0] == {"kg": 5.0, "width_cm": 40, "height_cm": 11.0}


def test_spec_allows_up_to_three_tiers_and_borders_that_suit_the_icing():
    assert len(DiySpec(**{**SPEC, "tiers": [{"colour": "#FFFFFF"}] * 3}).tiers) == 3
    for bad in [{"tiers": [{"colour": "#FFFFFF"}] * 4}, {"tiers": []}, {"icing": "hard", "border": "rosettes"},
                {"shape": "heart"}, {"accent": "red"}, {"number": "1234"}, {"tiers": [{"colour": "<b>"}]},
                {"plan": []}]:
        with pytest.raises(ValidationError):
            DiySpec(**{**SPEC, **bad})
    assert DiySpec(**{**SPEC, "icing": "hard", "border": "pearls"}).border == "pearls"
    # A build sheet only belongs to a custom (coloured) cake line.
    with pytest.raises(ValidationError):
        Selection(product_id=1, quantity=1, design_spec=SPEC)


def diy_inventory(s):
    with Session(s["engine"]) as db:
        base = db.get(AppProduct, 12)
        base.payload = {**base.payload, "type": "variable", "order_mode": "made_to_order"}
        for identity, size, price in [(13, "2kg-serves-20", 350000), (15, "3kg-serves-30", 500000), (17, "4kg-serves-40", 650000)]:
            db.add(AppProduct(id=identity, parent_id=12, slug=f"cake-{size}", price_minor=price, enabled=True,
                              payload={"name": "Cake", "type": "variation", "order_mode": "made_to_order",
                                       "variation_attributes": [{"name": "Cake Size", "value": size}]}))
        db.add(AppProduct(id=14, slug="customized-topper", price_minor=100000, enabled=True,
                          payload={"name": "Customized Topper", "type": "simple", "order_mode": "made_to_order",
                                   "categories": [{"name": "Party Accessories"}]}))
        db.add(AppProduct(id=16, slug="number-candles", price_minor=10000, enabled=True,
                          payload={"name": "Number Candles", "type": "simple", "order_mode": "made_to_order",
                                   "categories": [{"name": "Party Accessories"}]}))
        db.commit()


def test_quote_checks_tiers_against_the_weight_and_returns_the_plan(system):  # noqa: F811
    s = system
    diy_inventory(s)
    data = {"product_id": 12, "variation_id": 15, "colour": "#F7B6D2", "extras": [14], "numbers": [16, 16],
            "spec": {**SPEC, "topper_text": "Happy 11th", "number": "11", "extras": [14, 16]}}
    quote = s["client"].post("/v1/diy/quote", json=data)
    assert quote.status_code == 200, quote.text
    body = quote.json()
    # Number candles repeat for a repeated digit; the spec itself never adds a charge.
    assert body["subtotal_minor"] == 500000 + 100000 + 2 * 10000
    assert body["plan"] == tier_plan(3, 2, "round")
    assert body["spec"]["topper_text"] == "Happy 11th"
    assert "confirm" not in body["preview_notice"].lower()
    three = {**data["spec"], "tiers": [{"colour": "#FFFFFF"}] * 3}
    for spec in [data["spec"], three]:
        rejected = s["client"].post("/v1/diy/quote", json={**data, "variation_id": 13, "spec": spec})
        assert rejected.status_code == 422
    below_four = s["client"].post("/v1/diy/quote", json={**data, "spec": three})
    assert below_four.status_code == 422 and "at least 4 kg" in below_four.json()["detail"]
    assert s["client"].post("/v1/diy/quote", json={**data, "variation_id": 17, "spec": three}).status_code == 200
    assert s["client"].post("/v1/diy/quote", json={**data, "numbers": [16]}).status_code == 422
    assert s["client"].post("/v1/diy/quote", json={**data, "numbers": [14, 14]}).status_code == 422
    assert s["client"].post("/v1/diy/quote", json={**data, "spec": {**data["spec"], "extras": [99]}}).status_code == 422


def test_large_design_prices_all_extras_through_checkout(system):  # noqa: F811
    diy_inventory(system)
    ids = list(range(400, 435))
    with Session(system["engine"]) as db:
        for identity in ids:
            db.add(AppProduct(id=identity, slug=f"topper-{identity}", price_minor=10000, enabled=True,
                              payload={"name": f"Cake Topper {identity}", "type": "simple", "order_mode": "made_to_order",
                                       "images": [{"src": f"https://example.test/{identity}.jpg"}],
                                       "categories": [{"name": "Party Accessories"}]}))
        db.commit()
    client = system["client"]
    design = {"product_id": 12, "variation_id": 15, "extras": ids, "spec": {**SPEC, "extras": ids}}
    priced = client.post("/v1/diy/quote", json=design)
    assert priced.status_code == 200, priced.text
    assert priced.json()["subtotal_minor"] == 500000 + 10000 * len(ids)
    items = [{"product_id": line["product_id"], "variation_id": line["variation_id"], "quantity": 1,
              "size": line["size"]} for line in priced.json()["lines"]]
    items[0].update(design_colour="#F7B6D2", design_spec=priced.json()["spec"])
    result = client.post("/v1/app-checkout/quote", json={**system["payload"], "requested_at": (datetime.now(UTC) + timedelta(days=2)).isoformat(), "items": items})
    assert result.status_code == 200, result.text
    with Session(system["engine"]) as db:
        lines = db.get(AppQuote, result.json()["id"]).snapshot["lines"]
        assert [line["product_id"] for line in lines] == [12, *ids]
        assert lines[0]["selection"]["design_spec"]["extras"] == ids
    assert client.post("/v1/app-checkout/quote", json={**system["payload"], "items": [items[0]] * 31}).status_code == 422
    assert not system["calls"]


def test_variable_accessories_use_the_actual_sku_and_parent(system):  # noqa: F811
    diy_inventory(system)
    with Session(system["engine"]) as db:
        parent = db.get(AppProduct, 14)
        parent.payload = {**parent.payload, "type": "variable"}
        db.add(AppProduct(id=450, parent_id=14, slug="gold-topper", price_minor=18000, enabled=True,
                          payload={"name": "Gold", "type": "variation", "order_mode": "made_to_order",
                                   "variation_attributes": [{"name": "Colour", "value": "Gold"}]}))
        db.commit()
    client = system["client"]
    extras = client.get("/v1/diy/inventory?group=decor").json()
    assert any(row["id"] == 450 and "Gold" in row["name"] for row in extras)
    result = client.post("/v1/diy/quote", json={"product_id": 12, "variation_id": 15, "extras": [450]})
    assert result.status_code == 200, result.text
    line = result.json()["lines"][1]
    assert (line["product_id"], line["variation_id"], line["unit_minor"]) == (14, 450, 18000)


def test_checkout_keeps_the_build_sheet_and_server_plan_for_the_kitchen(system):  # noqa: F811
    s = system
    diy_inventory(s)
    item = {"product_id": 12, "variation_id": 17, "quantity": 1, "size": "4kg", "message": "Amani", "add_ons": [],
            "variation_attributes": [{"attribute": "Cake Size", "value": "4kg-serves-40"}],
            "design_colour": "#F7B6D2",
            "design_spec": {**SPEC, "shape": "square", "icing": "hard", "border": "ribbon",
                            "tiers": [{"colour": "#F7B6D2"}, {"colour": "#FFFFFF"}, {"colour": "#CBB8E9"}]}}
    missing = s["client"].post("/v1/app-checkout/quote", json={**s["payload"], "requested_at": None, "items": [item]})
    assert missing.status_code == 422 and "24 hours" in missing.text
    response = s["client"].post("/v1/app-checkout/quote", json={**s["payload"], "requested_at": (datetime.now(UTC) + timedelta(days=2)).isoformat(), "items": [item]})
    assert response.status_code == 200, response.text
    with Session(s["engine"]) as db:
        selection = db.get(AppQuote, response.json()["id"]).snapshot["lines"][0]["selection"]
    assert selection["design_spec"]["shape"] == "square" and len(selection["design_spec"]["tiers"]) == 3
    assert selection["design_plan"] == tier_plan(4, 3, "square")
    too_small = {**item, "variation_id": 13, "size": "2kg",
                 "variation_attributes": [{"attribute": "Cake Size", "value": "2kg-serves-20"}]}
    rejected = s["client"].post("/v1/app-checkout/quote", json={**s["payload"], "items": [too_small]})
    assert rejected.status_code == 422 and "3 tiers" in rejected.json()["detail"]
    below_four = {**item, "variation_id": 15, "size": "3kg", "variation_attributes": [{"attribute": "Cake Size", "value": "3kg-serves-30"}]}
    rejected_three = s["client"].post("/v1/app-checkout/quote", json={**s["payload"], "items": [below_four]})
    assert rejected_three.status_code == 422 and "at least 4 kg" in rejected_three.json()["detail"]
    two_tier = {**too_small, "design_spec": {**too_small["design_spec"], "tiers": too_small["design_spec"]["tiers"][:2]}}
    rejected_two = s["client"].post("/v1/app-checkout/quote", json={**s["payload"], "items": [two_tier]})
    assert rejected_two.status_code == 422 and "at least 3 kg" in rejected_two.json()["detail"]
    # The plan is always calculated by the server, never accepted from the app.
    forged = {**item, "design_spec": {**item["design_spec"], "plan": [{"kg": 99}]}}
    assert s["client"].post("/v1/app-checkout/quote", json={**s["payload"], "items": [forged]}).status_code == 422
