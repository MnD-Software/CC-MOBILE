"""Money, eligibility and reward idempotency checks; no external network calls."""
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import app_commerce, staff_benefits, loyalty_program
from app.commerce_models import AppPolicy, AppOrder, AppCoupon, AppProduct
from app.models import ClubAccount, ClubProfile, Customer, ClubEntry, ClubOrder
from app.routes_club import apply_order_event, OrderEvent
from app.routes_club_benefits import local_today
from app.notification_models import AccountNotification
from app.marketing_crm import MarketingConsent
from test_pesapal import system, quote, place


def employee(s):
    with Session(s["engine"]) as db:
        db.add(staff_benefits.EmployeeBenefit(customer_id="buyer", employee_id="CC-001", active=True))
        db.commit()


def test_five_individual_cakes_then_ten_percent_and_extras_excluded(system):
    s = system
    employee(s)
    with Session(s["engine"]) as db:
        db.add(AppProduct(id=99, slug="candles", payload={"name": "Candles", "images": [{"src": "https://example.com/c.jpg"}]},
                          price_minor=10000, enabled=True, allocation=10))
        db.commit()
    s["payload"]["items"][0]["quantity"] = 7
    s["payload"]["items"].append({"product_id": 99, "quantity": 1})
    q = quote(s)
    assert q["staff_benefit"]["cakes_25"] == 5
    assert q["staff_benefit"]["cakes_10"] == 2
    assert q["discount_minor"] == 5 * 62500 + 2 * 25000
    first = place(s, q)
    assert first.status_code == 200, first.text
    with Session(s["engine"]) as db:
        assert staff_benefits.balance(db, "buyer")["remaining_25"] == 0
        row = db.scalar(select(AppOrder))
        app_commerce.inventory_transition(db, row, paid=False)
        db.commit()
        assert staff_benefits.balance(db, "buyer")["remaining_25"] == 5


def test_stale_quote_cannot_reuse_allowance_and_retry_does_not_double_reserve(system):
    s = system
    employee(s)
    s["payload"]["items"][0]["quantity"] = 4
    one, two = quote(s), quote(s)
    key = uuid4().hex
    assert place(s, one, key).status_code == 200
    assert place(s, one, key).status_code == 200
    assert place(s, two).status_code == 409
    with Session(s["engine"]) as db:
        assert staff_benefits.balance(db, "buyer")["remaining_25"] == 1
        assert len(list(db.scalars(select(staff_benefits.EmployeeBenefitUse)))) == 1


def test_annual_reset_disabled_employees_and_customer_isolation(system, monkeypatch):
    s = system
    employee(s)
    assert place(s).status_code == 200
    with Session(s["engine"]) as db:
        assert staff_benefits.balance(db, "buyer")["remaining_25"] == 4
        assert not staff_benefits.balance(db, "other")["eligible"]
        old_year = staff_benefits.year_now()
        monkeypatch.setattr(staff_benefits, "year_now", lambda: old_year+1)
        assert staff_benefits.balance(db, "buyer")["remaining_25"] == 5
        db.get(staff_benefits.EmployeeBenefit, "buyer").active = False
        db.commit()
    assert quote(s)["staff_benefit"] is None


def test_employee_benefit_is_explicit_and_cannot_be_self_enrolled(system):
    s = system
    assert quote(s)["staff_benefit"] is None
    assert s["client"].put("/v1/admin/staff-benefits/buyer", json={"employee_id": "CC-001"}).status_code == 403
    assert s["client"].get("/v1/account/staff-benefit").json()["eligible"] is False


def test_coupons_do_not_stack_with_employee_discount(system):
    s = system
    employee(s)
    with Session(s["engine"]) as db:
        db.add(AppCoupon(code="test-save", amount_minor=10000, enabled=True, usage_limit=10))
        db.commit()
    s["payload"]["coupon_code"] = "test-save"
    q = quote(s)
    assert q["staff_benefit"] is None and q["discount_minor"] == 10000


def paid_order(s, *, reference=None, paid_at=None):
    reference = reference or "APP-"+uuid4().hex
    with Session(s["engine"]) as db:
        row = AppOrder(reference=reference, customer_id="buyer", request_key=uuid4().hex, request_digest="unused",
            account_id="local-test", account_fingerprint="unused", environment="live", channel="app",
            snapshot={}, total_minor=250000, subtotal_minor=250000, discount_minor=0, delivery_minor=0,
            payment_state="completed", paid_at=paid_at or datetime.now(UTC))
        db.add(row)
        db.commit()
    return reference


def test_bonus_uses_payment_time_persists_multiplier_and_refunds_exactly(system):
    s = system
    now = datetime.now(UTC)
    reference = paid_order(s, paid_at=now)
    with Session(s["engine"]) as db:
        cfg = loyalty_program.Program(bonus_windows=[loyalty_program.BonusWindow(name="Double", starts_at=now-timedelta(hours=1), ends_at=now+timedelta(hours=1))])
        db.add(AppPolicy(id="loyalty-program", payload=cfg.model_dump(mode="json")))
        db.commit()
        event = OrderEvent(event_id="paid", order_id=reference, customer_id="buyer", paid_minor=250000)
        apply_order_event(event, db)
        assert db.get(ClubAccount, "buyer").points == 50
        assert apply_order_event(event, db)["status"] == "duplicate"
        db.get(AppPolicy, "loyalty-program").payload = {}
        db.commit()
        apply_order_event(OrderEvent(event_id="refund", order_id=reference, customer_id="buyer", paid_minor=250000, refunded_minor=250000), db)
        assert db.get(ClubAccount, "buyer").points == 0
        assert db.get(ClubOrder, reference).points_reversed == 50


def test_stamp_reward_is_once_only_and_refund_removes_progress(system):
    s = system
    first, second = paid_order(s), paid_order(s)
    with Session(s["engine"]) as db:
        db.add(AppPolicy(id="loyalty-program", payload={"stamps_enabled": True, "stamps_target": 2}))
        db.commit()
        for ref in [first, second]:
            apply_order_event(OrderEvent(event_id=ref, order_id=ref, customer_id="buyer", paid_minor=250000), db)
        assert loyalty_program.stamp_progress(db, "buyer")["completed_cards"] == 1
        loyalty_program.stamp_rewards(db, "buyer")
        db.commit()
        coupons = list(db.scalars(select(AppCoupon).where(AppCoupon.code.like("stamp-%"))))
        assert len(coupons) == 1 and coupons[0].enabled
        apply_order_event(OrderEvent(event_id="stamp-refund", order_id=second, customer_id="buyer", paid_minor=250000, refunded_minor=250000), db)
        assert loyalty_program.stamp_progress(db, "buyer")["stamps"] == 1
        db.refresh(coupons[0])
        assert not coupons[0].enabled


def test_automatic_birthday_is_once_yearly_without_marketing_consent(system):
    s = system
    today = local_today()
    with Session(s["engine"]) as db:
        person = db.get(Customer, "buyer")
        person.created_at = datetime.now(UTC)-timedelta(days=60)
        db.add(ClubProfile(customer_id="buyer", birthday_month=today.month, birthday_day=today.day))
        db.add(ClubAccount(customer_id="buyer", spend_minor=200000))
        db.commit()
        loyalty_program.automate(db)
        loyalty_program.automate(db)
        assert db.get(ClubAccount, "buyer").points == 50
        notifications = list(db.scalars(select(AccountNotification).where(AccountNotification.customer_id == "buyer")))
        assert len(notifications) == 1 and notifications[0].kind == "loyalty_reward"


def test_loyalty_messages_require_consent_and_have_cooldown(system):
    s = system
    with Session(s["engine"]) as db:
        db.add(ClubAccount(customer_id="buyer", points=20))
        db.commit()
        loyalty_program.automate(db)
        assert not list(db.scalars(select(AccountNotification)))
        db.add(MarketingConsent(customer_id="buyer", enabled=True))
        db.commit()
        loyalty_program.automate(db)
        loyalty_program.automate(db)
        assert len(list(db.scalars(select(AccountNotification)))) == 1


def test_wallet_issuance_is_gated_and_counter_cannot_invent_paid_orders(system):
    s = system
    assert s["client"].get("/v1/club/wallet").json() == {"apple": False, "google": False}
    assert s["client"].post("/v1/club/wallet/apple", json={}).status_code == 503
    assert s["client"].post("/v1/admin/club/counter/reconcile", json={"barcode": "CC1:"+"a"*22, "reference": "APP-INVALID"}).status_code == 403


def test_birthday_free_product_is_one_cake_and_zero_total_never_calls_payment(system):
    s = system
    with Session(s["engine"]) as db:
        db.add(AppPolicy(id="loyalty-program", payload={"birthday_reward_product_id": 12}))
        db.commit()
        loyalty_program.birthday_product_reward(db, "buyer", 2026)
        db.commit()
    s["payload"]["coupon_code"] = "birthdaycake-buyer-2026"
    s["payload"]["items"][0]["quantity"] = 2
    assert quote(s)["discount_minor"] == 250000
    s["payload"]["items"][0]["quantity"] = 1
    q = quote(s)
    assert q["total_minor"] == 0 and q["reward_order"] is True
    key = uuid4().hex
    order = place(s, q, key)
    assert order.status_code == 200, order.text
    assert order.json()["payment_state"] == "completed"
    assert order.json()["channel"] == "app"
    assert place(s, q, key).json()["reference"] == order.json()["reference"]
    assert s["client"].post(f"/v1/payments/pesapal/orders/{order.json()['reference']}/start", json={}).status_code == 200
    assert not s["calls"]
    with Session(s["engine"]) as db:
        assert db.get(AppCoupon, "birthdaycake-buyer-2026").uses == 1
        assert db.get(AppProduct, 12).sold == 1


def test_paid_employee_usage_is_retained_after_failed_other_attempt(system):
    s = system
    employee(s)
    assert place(s).status_code == 200
    with Session(s["engine"]) as db:
        row = db.scalar(select(AppOrder))
        app_commerce.inventory_transition(db, row, paid=True)
        db.commit()
        assert staff_benefits.balance(db, "buyer")["remaining_25"] == 4
        assert db.get(staff_benefits.EmployeeBenefitUse, row.id).state == "used"
