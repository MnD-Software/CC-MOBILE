import base64
from datetime import date, datetime, UTC, timedelta
from io import BytesIO
from types import SimpleNamespace

from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.celebration_plans import occurrence, reminders, local_today
from app.commerce_models import AppOrder, AppProduct, AppCoupon
from app.config import get_settings
from app.main import app
from app.marketing_crm import MarketingConsent
from app.models import Celebration
from app.notification_models import AccountNotification
from app.odoo_client import OdooClient
from app.routes_club import member
from test_pesapal import system, place, quote


def login(identity="buyer", role="customer"):
    app.dependency_overrides[member] = lambda: SimpleNamespace(id=identity, role=role)


def complete(system):
    reference = place(system).json()["reference"]
    with Session(system["engine"]) as db:
        row = db.scalar(select(AppOrder).where(AppOrder.reference == reference))
        row.state = row.payment_state = "completed"
        row.paid_at = datetime.now(UTC)
        db.commit()
    return reference


def test_private_surprise(system):
    s = system
    s["payload"].update(gift_message="Hello <script>bad</script>", recipient_name="Secret",
                        recipient_phone="+254712345678", hide_gift_prices=True)
    ref = complete(s)
    url = f"/v1/experience/orders/{ref}/surprise"
    client = s["client"]
    link = client.post(url).json()["path"]
    response = client.get(link)
    assert response.status_code == 200 and "no-store" in response.headers["cache-control"]
    assert "&lt;script&gt;" in response.text
    for item in ["<script>", ref, "Secret", "254712345678", "2500", "buyer@example"]:
        assert item not in response.text
    login("other")
    assert client.post(url).status_code == client.delete(url).status_code == 404
    login()
    second = client.post(url).json()["path"]
    assert client.get(link).status_code == 404
    assert client.delete(url).status_code == 204
    assert client.get(second).status_code == 404


def test_schedule_and_reminders(system):
    client = system["client"]
    ref = complete(system)
    url = f"/v1/experience/orders/{ref}/plan"
    today = local_today()
    tomorrow = today + timedelta(days=1)
    request = {"start":tomorrow.isoformat(), "frequency":"monthly"}
    assert client.put(url, json={**request, "start":today.isoformat()}).status_code == 422
    assert client.put(url, json=request).status_code == 200
    assert client.get("/v1/experience/plans").json()[0]["next"] == tomorrow.isoformat()
    login("other")
    assert client.get("/v1/experience/plans").json() == []
    assert client.delete(url).status_code == 404
    login()
    with Session(system["engine"]) as db:
        from app.celebration_plans import RepeatPlan
        db.scalar(select(RepeatPlan)).start = today
        target = today + timedelta(days=7)
        db.add(Celebration(id="a", customer_id="buyer", name="Sam", occasion="anniversary",
                           month=target.month, day=target.day))
        db.commit()
        reminders(db)
        assert list(db.scalars(select(AccountNotification.kind))).count("occasion_reminder") == 0
        db.add(MarketingConsent(customer_id="buyer", enabled=True))
        db.commit()
        assert client.post("/v1/experience/plans/check").status_code == 204
        reminders(db)
        reminders(db)
        kinds = list(db.scalars(select(AccountNotification.kind)))
        assert kinds.count("repeat_reminder") == kinds.count("occasion_reminder") == 1
        assert len(list(db.scalars(select(AppOrder)))) == 1
    assert client.delete(url).status_code == 204
    assert client.get("/v1/experience/plans").json() == []


def test_anchor_dates():
    monthly = SimpleNamespace(start=date(2028,1,31),frequency="monthly")
    assert occurrence(monthly,date(2028,2,5)) == date(2028,2,29)
    assert occurrence(monthly,date(2028,3,1)) == date(2028,3,31)
    yearly = SimpleNamespace(start=date(2028,2,29),frequency="yearly")
    assert occurrence(yearly,date(2029,1,1)) == date(2029,2,28)


def test_bag_reminders_need_consent_and_do_not_replay(system):
    from app.marketing_crm import CheckoutActivity
    client = system["client"]
    url = "/v1/account/bag-activity"
    assert client.put(url, json={"has_items": True}).status_code == 204
    with Session(system["engine"]) as db:
        assert db.get(CheckoutActivity, "buyer") is None
    assert client.put("/v1/account/marketing-consent", json={"enabled":True}).is_success
    for full in [False, True]:
        assert client.put(url, json={"has_items":full}).status_code == 204
        with Session(system["engine"]) as db:
            row = db.get(CheckoutActivity, "buyer")
            assert row.payload == {"has_items":full, "converted":False}
            row.updated_at = datetime.now(UTC) - timedelta(hours=1)
            db.commit()
        for _ in range(2):
            assert client.post("/v1/experience/plans/check").status_code == 204
        items = client.get("/v1/account/notifications").json()
        assert len([item for item in items if item["kind"] == "checkout_reminder"]) == int(full)
    assert not system["calls"]


def test_review_photo(system):
    client = system["client"]
    ref = complete(system)
    path = f"/v1/app-orders/{ref}"
    url = path + "/review/photo"
    image = BytesIO()
    Image.new("RGB",(15,15),"pink").save(image,"PNG")
    data = {"image":base64.b64encode(image.getvalue()).decode()}
    assert client.put(url,json=data).status_code == 409
    assert client.post(path+"/received",json={}).is_success
    assert client.post(path+"/review",json={"rating":5}).is_success
    assert client.put(url,json={"image":"abcd"}).status_code == 422
    assert client.put(url,json=data).is_success
    assert client.get(path+"/review").json()["has_photo"]
    login("other")
    assert client.delete(url).status_code == 404
    assert client.get("/v1/admin/order-reviews/1/photo").status_code == 403
    login("other","admin")
    item = client.get("/v1/admin/order-reviews?photos_only=true").json()[0]
    assert item["has_photo"]
    photo = client.get(f"/v1/admin/order-reviews/{item['order_id']}/photo")
    assert base64.b64decode(photo.json()["jpeg"]).startswith(b"\xff\xd8")
    login()
    assert client.delete(url).status_code == 204


def test_gift_card_is_bound_and_idempotent(system):
    client = system["client"]
    body = {"reference":"TEST-003", "kes":2500, "email":"buyer@example.com"}
    url = "/v1/admin/gift-cards"
    assert client.post(url,json=body).status_code == 403
    login("other","admin")
    for _ in range(2):
        assert client.post(url,json=body).is_success
    assert client.post(url,json={**body,"kes":100}).status_code == 409
    with Session(system["engine"]) as db:
        code = db.scalars(select(AppCoupon.code).where(AppCoupon.code.like("gift-%"))).one()
    system["payload"]["coupon_code"] = code
    login("other")
    wallet = "/v1/account/coupons/available"
    def gifts(subtotal):
        result = client.post(wallet, json={"subtotal_minor": subtotal})
        assert result.is_success
        return [offer for offer in result.json()["coupons"] if offer["code"] == code]
    assert not gifts(250000)
    assert client.post("/v1/app-checkout/quote",json=system["payload"]).status_code == 409
    login()
    assert gifts(0)[0]["title"] == "Cake City gift card"
    assert not gifts(249999)[0]["eligible"]
    assert gifts(250000)[0]["eligible"]
    q = quote(system)
    assert q["total_minor"] == 0
    assert place(system,q).is_success
    assert not gifts(250000)
    assert client.post("/v1/app-checkout/quote",json=system["payload"]).status_code == 409
    assert not system["calls"]


def test_stock_rechecked_before_placing(system, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings,"odoo_enabled",True)
    with Session(system["engine"]) as db:
        from app.odoo_models import OdooCursor
        db.add(OdooCursor(source=settings.odoo_source_id, last_success=datetime.now(UTC)))
        product = db.get(AppProduct,12)
        product.payload = {**product.payload, "odoo_source":settings.odoo_source_id,"stock_product_id":22}
        db.commit()
    free = [5,0]
    async def read(self,model,method,**values):
        assert (model, method) == ("product.product", "search_read")
        assert values["domain"] == [["id","in",[22]]]
        return [{"id":22,"free_qty":free.pop(0)}]
    monkeypatch.setattr(OdooClient,"call",read)
    q = quote(system)
    result = place(system,q)
    assert result.status_code == 409 and not free
    assert not system["calls"]


def test_design_assistant_has_no_shopping_tools(system, monkeypatch):
    from app import concierge
    monkeypatch.setattr(get_settings(), "concierge_enabled", True)
    monkeypatch.setattr(get_settings(), "openai_api_key", "test")
    async def fake(payload):
        assert not payload.get("tools") and not payload["store"]
        assert "Wedding" in str(payload["input"])
        return {"output":[{"type":"message","content":[{"type":"output_text","text":"Pearl borders"}]}]}
    monkeypatch.setattr(concierge, "provider", fake)
    response = system["client"].post("/v1/concierge/design", json={"occasion":"Wedding","budget":7400})
    assert response.json() == {"idea":"Pearl borders"}
    assert not system["calls"]
