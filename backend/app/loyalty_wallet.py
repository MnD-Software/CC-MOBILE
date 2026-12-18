"""Signed membership passes. Issuer keys stay on the backend."""
import base64
import hashlib
import hmac
import io
import json
import time
import zipfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID

import httpx
import jwt
from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import String, Integer, BigInteger, select
from sqlalchemy.orm import Mapped, mapped_column, Session

from .db import Base, get_db
from .config import get_settings
from .models import Customer
from .routes_club import member, account

router = APIRouter(tags=["loyalty-wallet"])


class WalletPass(Base):
    __tablename__ = "loyalty_wallet_passes"
    customer_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    version: Mapped[int] = mapped_column(BigInteger, default=1)
    digest: Mapped[str] = mapped_column(String(64), default="")
    google_issued: Mapped[int] = mapped_column(Integer, default=0)


class PassDevice(Base):
    __tablename__ = "loyalty_wallet_devices"
    device: Mapped[str] = mapped_column(String(160), primary_key=True)
    serial: Mapped[str] = mapped_column(String(36), primary_key=True)
    push_token: Mapped[str] = mapped_column(String(250))


def capabilities():
    s = get_settings()
    return {"apple": bool(s.wallet_public_url.startswith("https://") and s.apple_wallet_pass_type and
        s.apple_wallet_team_id and all(Path(p).is_file() for p in [s.apple_wallet_certificate_path,
        s.apple_wallet_key_path, s.apple_wallet_wwdr_path, s.apple_wallet_icon_path] if p) and
        all([s.apple_wallet_certificate_path, s.apple_wallet_key_path, s.apple_wallet_wwdr_path, s.apple_wallet_icon_path])),
        "google": bool(s.google_wallet_class_id and s.google_wallet_service_account_path and Path(s.google_wallet_service_account_path).is_file())}


def barcode(identity):
    return "CC1:" + base64.urlsafe_b64encode(UUID(identity).bytes).decode().rstrip("=")


def pass_token(identity):
    return hmac.new(get_settings().jwt_secret.encode(), ("apple-pass:"+identity).encode(), hashlib.sha256).hexdigest()


def authorize(serial, authorization):
    if not authorization or not hmac.compare_digest(authorization, "ApplePass " + pass_token(serial)):
        raise HTTPException(401, "Invalid pass authorization")


def data(db, identity):
    person = db.get(Customer, identity)
    from .customer_lifecycle import ClosedAccount
    if not person or db.get(ClosedAccount, identity):
        raise HTTPException(404, "Membership not found")
    from .odoo_loyalty import authoritative
    if authoritative():
        raise HTTPException(409, "Odoo wallet balance integration must be configured before issuing passes")
    value = account(db, identity)
    return {"id": identity, "name": f"{person.first_name} {person.last_name}".strip(), "points": value.points}


def apple_package(value):
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.serialization import pkcs7
    s = get_settings()
    payload = {"formatVersion": 1, "passTypeIdentifier": s.apple_wallet_pass_type, "teamIdentifier": s.apple_wallet_team_id,
        "serialNumber": value["id"], "organizationName": "Cake City", "description": "Cake City Club membership",
        "logoText": "Cake City Club", "foregroundColor": "rgb(255,255,255)", "backgroundColor": "rgb(126,24,64)",
        "webServiceURL": s.wallet_public_url.rstrip("/")+"/v1/club/wallet/apple",
        "authenticationToken": pass_token(value["id"]),
        "barcodes": [{"format": "PKBarcodeFormatCode128", "message": barcode(value["id"]), "messageEncoding": "iso-8859-1"}],
        "storeCard": {"primaryFields": [{"key": "points", "label": "CLUB POINTS", "value": value["points"], "changeMessage": "Your Cake City balance is now %@ points."}],
                      "secondaryFields": [{"key": "member", "label": "MEMBER", "value": value["name"]}]}}
    files = {"pass.json": json.dumps(payload).encode(), "icon.png": Path(s.apple_wallet_icon_path).read_bytes()}
    manifest = json.dumps({name: hashlib.sha1(content).hexdigest() for name, content in files.items()}).encode()
    cert = x509.load_pem_x509_certificate(Path(s.apple_wallet_certificate_path).read_bytes())
    chain = x509.load_pem_x509_certificate(Path(s.apple_wallet_wwdr_path).read_bytes())
    key = serialization.load_pem_private_key(Path(s.apple_wallet_key_path).read_bytes(), password=None)
    signature = pkcs7.PKCS7SignatureBuilder().set_data(manifest).add_signer(cert, key, hashes.SHA256()).add_certificate(chain).sign(
        serialization.Encoding.DER, [pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.Binary])
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, content in {**files, "manifest.json": manifest, "signature": signature}.items():
            archive.writestr(name, content)
    return output.getvalue()


def google_credentials():
    return json.loads(Path(get_settings().google_wallet_service_account_path).read_text())


def google_object(value):
    s = get_settings()
    return {"id": s.google_wallet_class_id.split(".")[0]+"."+value["id"].replace("-", ""),
        "classId": s.google_wallet_class_id, "state": "ACTIVE", "accountName": value["name"], "accountId": value["id"],
        "barcode": {"type": "CODE_128", "value": barcode(value["id"])},
        "loyaltyPoints": {"label": "Club points", "balance": {"int": value["points"]}}}


@router.get("/v1/club/wallet")
def available(actor=Depends(member)):
    from .odoo_loyalty import authoritative
    return {key: enabled and not authoritative() for key, enabled in capabilities().items()}


@router.post("/v1/club/wallet/{provider}")
def issue(provider: str, actor=Depends(member), db: Session = Depends(get_db)):
    if provider not in {"apple", "google"} or not capabilities()[provider]:
        raise HTTPException(503, "This wallet issuer is not configured yet")
    value = data(db, actor.id)
    record = db.get(WalletPass, actor.id)
    if not record:
        record = WalletPass(customer_id=actor.id)
        db.add(record)
    if provider == "apple":
        ticket = jwt.encode({"sub": actor.id, "aud": "apple-wallet-download", "exp": datetime.now(UTC)+timedelta(minutes=5)}, get_settings().jwt_secret, algorithm="HS256")
        url = get_settings().wallet_public_url.rstrip("/")+"/v1/club/wallet/apple/download?ticket="+ticket
    else:
        credentials = google_credentials()
        token = jwt.encode({"iss": credentials["client_email"], "aud": "google", "typ": "savetowallet", "iat": int(time.time()),
            "payload": {"loyaltyObjects": [google_object(value)]}}, credentials["private_key"], algorithm="RS256")
        record.google_issued = 1
        url = "https://pay.google.com/gp/v/save/" + token
    db.commit()
    return {"url": url}


@router.get("/v1/club/wallet/apple/download")
def download(ticket: str, db: Session = Depends(get_db)):
    try:
        identity = jwt.decode(ticket, get_settings().jwt_secret, algorithms=["HS256"], audience="apple-wallet-download")["sub"]
    except (jwt.PyJWTError, KeyError):
        raise HTTPException(401, "Pass link expired; open Club to request a new one") from None
    if not capabilities()["apple"]:
        raise HTTPException(503, "Apple Wallet is not configured")
    return Response(apple_package(data(db, identity)), media_type="application/vnd.apple.pkpass",
                    headers={"Content-Disposition": 'attachment; filename="CakeCity.pkpass"'})


class Registration(BaseModel):
    pushToken: str = Field(min_length=1, max_length=250)


@router.post("/v1/club/wallet/apple/v1/devices/{device}/registrations/{pass_type}/{serial}", status_code=201)
def register(device: str, pass_type: str, serial: str, body: Registration, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    authorize(serial, authorization)
    if pass_type != get_settings().apple_wallet_pass_type or not db.get(WalletPass, serial):
        raise HTTPException(404, "Pass not found")
    row = db.get(PassDevice, (device, serial))
    if not row:
        row = PassDevice(device=device, serial=serial)
        db.add(row)
    row.push_token = body.pushToken
    db.commit()
    return {}


@router.delete("/v1/club/wallet/apple/v1/devices/{device}/registrations/{pass_type}/{serial}")
def unregister(device: str, pass_type: str, serial: str, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    authorize(serial, authorization)
    row = db.get(PassDevice, (device, serial))
    if row:
        db.delete(row)
        db.commit()
    return {}


@router.get("/v1/club/wallet/apple/v1/devices/{device}/registrations/{pass_type}")
def serials(device: str, pass_type: str, passesUpdatedSince: str = "0", db: Session = Depends(get_db)):
    if pass_type != get_settings().apple_wallet_pass_type:
        return Response(status_code=204)
    rows = db.scalars(select(WalletPass).join(PassDevice, PassDevice.serial == WalletPass.customer_id).where(PassDevice.device == device)).all()
    try:
        since = int(passesUpdatedSince)
    except ValueError:
        raise HTTPException(422, "Invalid update tag") from None
    changed = [r for r in rows if r.version > since]
    if not changed:
        return Response(status_code=204)
    return {"serialNumbers": [r.customer_id for r in changed], "lastUpdated": str(max(r.version for r in rows))}


@router.get("/v1/club/wallet/apple/v1/passes/{pass_type}/{serial}")
def updated_pass(pass_type: str, serial: str, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    authorize(serial, authorization)
    if pass_type != get_settings().apple_wallet_pass_type or not capabilities()["apple"]:
        raise HTTPException(404, "Pass not found")
    return Response(apple_package(data(db, serial)), media_type="application/vnd.apple.pkpass")


async def refresh(db):
    """Retry changed passes on the worker; never mark a failed delivery synchronized."""
    caps = capabilities()
    if not any(caps.values()):
        return
    for row in db.scalars(select(WalletPass)):
        try:
            value = data(db, row.customer_id)
            current = hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()
            if current == row.digest:
                continue
            # Make the new update tag visible before waking registered Apple devices.
            row.version = max(row.version+1, int(time.time()*1000))
            db.commit()
            if caps["google"] and row.google_issued:
                credentials = google_credentials()
                assertion = jwt.encode({"iss": credentials["client_email"], "scope": "https://www.googleapis.com/auth/wallet_object.issuer",
                    "aud": "https://oauth2.googleapis.com/token", "iat": int(time.time()), "exp": int(time.time())+3600}, credentials["private_key"], algorithm="RS256")
                async with httpx.AsyncClient(timeout=20) as client:
                    auth = await client.post("https://oauth2.googleapis.com/token", data={"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": assertion})
                    auth.raise_for_status()
                    obj = google_object(value)
                    response = await client.patch("https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject/"+obj["id"],
                        json=obj, headers={"Authorization": "Bearer "+auth.json()["access_token"]})
                    response.raise_for_status()
            devices = db.scalars(select(PassDevice).where(PassDevice.serial == row.customer_id)).all()
            if caps["apple"] and devices:
                s = get_settings()
                async with httpx.AsyncClient(http2=True, cert=(s.apple_wallet_certificate_path, s.apple_wallet_key_path), timeout=20) as client:
                    for device in devices:
                        response = await client.post("https://api.push.apple.com/3/device/"+device.push_token,
                            json={}, headers={"apns-topic": s.apple_wallet_pass_type})
                        if response.status_code == 410:
                            db.delete(device)
                        else:
                            response.raise_for_status()
            row.digest = current
            db.commit()
        except (HTTPException, httpx.HTTPError, jwt.PyJWTError, ValueError, KeyError, OSError):
            db.rollback()
