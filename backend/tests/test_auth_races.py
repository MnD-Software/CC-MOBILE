from verified_signup import verified_signup
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db import engine
from app.main import app
from app.models import RefreshToken
from app.security import rotate_refresh_token, token_hash


def test_direct_registration_writes_customer_and_session_in_one_transaction():
    from sqlalchemy import event
    from app.routes_auth import register
    from app.schemas import RegisterRequest

    payload = RegisterRequest(email=f"{uuid4().hex}@example.com", password="correct-horse-battery-staple",
                              first_name="Cake", last_name="Buyer", phone="+254712345678")
    with TestClient(app), Session(engine, expire_on_commit=False) as db:
        commits, reads = [], []
        event.listen(db, "after_commit", lambda session: commits.append(True))
        event.listen(db, "do_orm_execute", lambda stmt: reads.append(True) if stmt.is_select else None)
        session = register(payload, db)
        assert commits == [True]
        assert not reads
        assert session.customer.role == "customer"
        assert db.get(RefreshToken, token_hash(session.refresh_token)).customer_id == session.customer.id
        with pytest.raises(HTTPException) as duplicate:
            register(payload, db)
        assert duplicate.value.status_code == 409


def test_failed_session_creation_does_not_leave_a_half_registered_customer(monkeypatch):
    from app import routes_auth
    from app.schemas import RegisterRequest

    payload = RegisterRequest(email=f"{uuid4().hex}@example.com", password="correct-horse-battery-staple",
                              first_name="Cake", last_name="Buyer", phone="+254712345678")

    def fail_session(*args):
        raise RuntimeError("Session unavailable")

    monkeypatch.setattr(routes_auth, "issue_session", fail_session)
    with TestClient(app):
        with Session(engine) as db, pytest.raises(RuntimeError, match="Session unavailable"):
            routes_auth.register(payload, db)
        with Session(engine) as db:
            assert routes_auth.get_by_email(db, str(payload.email)) is None


def test_refresh_token_cannot_be_rotated_from_a_stale_session():
    with TestClient(app) as client:
        session = verified_signup(client, json={
            'email': f'{uuid4().hex}@example.com', 'password': 'correct-horse-battery-staple',
            'first_name': 'Cake', 'last_name': 'Buyer',
        }).json()
        raw = session['refresh_token']
        with Session(engine) as first, Session(engine) as stale:
            # Both requests read the same unrevoked token before either rotates it.
            record = stale.get(RefreshToken, token_hash(raw))
            assert not record.revoked
            rotate_refresh_token(first, raw)
            with pytest.raises(HTTPException) as failure:
                rotate_refresh_token(stale, raw)
            assert failure.value.status_code == 401


def test_registration_race_returns_conflict_instead_of_server_error(monkeypatch):
    from app import routes_auth
    payload = {
        'email': f'{uuid4().hex}@example.com', 'password': 'correct-horse-battery-staple',
        'first_name': 'Cake', 'last_name': 'Buyer',
    }
    with TestClient(app) as client:
        assert verified_signup(client, json=payload).status_code == 201
        # The preflight email lookup can miss another transaction's new customer.
        monkeypatch.setattr(routes_auth, 'get_by_email', lambda *args: None)
        # The first challenge has been consumed. Simulate a second verified request.
        from app.models import CustomerCode
        from app.access_codes import subject_for
        with Session(engine) as db:
            db.delete(db.get(CustomerCode, subject_for("register", payload["email"])))
            db.commit()
        assert verified_signup(client, json=payload).status_code == 409
