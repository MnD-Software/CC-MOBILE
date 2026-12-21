"""Account roles, staff dashboard controls and checkout share one benefit ledger."""
from sqlalchemy.orm import Session

from app.models import Customer
from app.staff_benefits import balance
from test_logistics import actor
from test_pesapal import system, quote, place


def role_for(system, identity, role):
    with Session(system["engine"]) as db:
        db.get(Customer, identity).role = role
        db.commit()


def test_internal_roles_inherit_benefit_admin_controls_and_usage_survives_pause(system):
    role_for(system, "buyer", "production")
    role_for(system, "other", "admin")
    actor("buyer", "production")
    client = system["client"]
    endpoint = "/v1/admin/staff-benefits/buyer"
    assert client.put(endpoint, json={"active": False}).status_code == 403
    assert client.get("/v1/staff/overview").json()["staff_benefit"]["remaining_25"] == 5
    system["payload"]["items"][0]["quantity"] = 3
    assert quote(system)["discount_minor"] == 187500
    assert place(system).status_code == 200
    actor("other", "admin")
    people = {p["id"]: p["staff_benefit"] for p in client.get("/v1/staff/team").json()}
    assert people["buyer"]["remaining_25"] == 2
    assert people["other"]["remaining_25"] == 5
    assert client.put(endpoint, json={"active": False}).json()["eligible"] is False
    actor("buyer", "production")
    assert quote(system)["staff_benefit"] is None
    actor("other", "admin")
    assert client.put(endpoint, json={"active": True}).json()["remaining_25"] == 2
    actor("buyer", "production")
    assert quote(system)["discount_minor"] == 150000
    role_for(system, "buyer", "customer")
    with Session(system["engine"]) as db:
        assert not balance(db, "buyer")["eligible"]


def test_contractor_needs_verified_id_and_ids_cannot_be_reused(system):
    role_for(system, "buyer", "rider")
    actor("other", "admin")
    client = system["client"]
    path = "/v1/admin/staff-benefits/"
    assert client.put(path+"buyer", json={"active": True}).status_code == 422
    assert client.put(path+"buyer", json={"employee_id": "CC-200"}).json()["eligible"]
    assert client.put(path+"other", json={"employee_id": "CC-200"}).status_code == 409
    assert client.put(path+"buyer", json={"active": False}).json()["employee_id"] == "CC-200"
    assert client.put(path+"buyer", json={}).status_code == 422
