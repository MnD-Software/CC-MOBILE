import hashlib
import io
import json
import zipfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

import jwt
import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import NameOID

from app.config import get_settings
from app import loyalty_wallet


@pytest.fixture
def issuer_directory():
    # Do not rely on a shared pytest root being writable on Windows.
    with TemporaryDirectory(prefix="cakecity-test-issuer-") as directory:
        yield Path(directory)


@pytest.fixture
def issuer(issuer_directory, monkeypatch):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Synthetic test issuer")])
    now = datetime.now(UTC)
    certificate = x509.CertificateBuilder().subject_name(subject).issuer_name(subject).public_key(key.public_key()).serial_number(
        x509.random_serial_number()).not_valid_before(now-timedelta(days=1)).not_valid_after(now+timedelta(days=1)).sign(key, hashes.SHA256())
    paths = {}
    for name, value in {"key": key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()),
                        "cert": certificate.public_bytes(serialization.Encoding.PEM), "icon": b"synthetic-icon"}.items():
        path = issuer_directory/name
        path.write_bytes(value)
        paths[name] = str(path)
    settings = get_settings()
    for name, value in {"wallet_public_url": "https://api.example.invalid", "apple_wallet_pass_type": "pass.example.club",
                        "apple_wallet_team_id": "TESTTEAM", "apple_wallet_certificate_path": paths["cert"],
                        "apple_wallet_wwdr_path": paths["cert"], "apple_wallet_key_path": paths["key"], "apple_wallet_icon_path": paths["icon"]}.items():
        monkeypatch.setattr(settings, name, value)
    return key


def test_apple_pass_manifest_signature_and_barcode_match_member(issuer):
    identity = str(uuid4())
    package = loyalty_wallet.apple_package({"id": identity, "name": "Test Member", "points": 125})
    with zipfile.ZipFile(io.BytesIO(package)) as archive:
        manifest = json.loads(archive.read("manifest.json"))
        for name, expected in manifest.items():
            assert hashlib.sha1(archive.read(name)).hexdigest() == expected
        assert pkcs7.load_der_pkcs7_certificates(archive.read("signature"))
        payload = json.loads(archive.read("pass.json"))
        assert payload["serialNumber"] == identity
        assert payload["barcodes"][0]["message"] == loyalty_wallet.barcode(identity)
        assert payload["storeCard"]["primaryFields"][0]["value"] == 125
        assert payload["authenticationToken"] == loyalty_wallet.pass_token(identity)
    assert loyalty_wallet.capabilities()["apple"] is True


def test_apple_pass_tokens_are_member_specific(issuer):
    a, b = str(uuid4()), str(uuid4())
    loyalty_wallet.authorize(a, "ApplePass "+loyalty_wallet.pass_token(a))
    with pytest.raises(Exception) as error:
        loyalty_wallet.authorize(b, "ApplePass "+loyalty_wallet.pass_token(a))
    assert error.value.status_code == 401


def test_google_object_uses_issuer_class_and_shared_barcode(issuer, monkeypatch):
    monkeypatch.setattr(get_settings(), "google_wallet_class_id", "123456.club")
    identity = str(uuid4())
    obj = loyalty_wallet.google_object({"id": identity, "name": "Member", "points": 90})
    assert obj["classId"] == "123456.club"
    assert obj["barcode"]["value"] == loyalty_wallet.barcode(identity)
    token = jwt.encode({"aud": "google", "payload": {"loyaltyObjects": [obj]}}, issuer, algorithm="RS256")
    assert jwt.decode(token, issuer.public_key(), algorithms=["RS256"], audience="google")["payload"]["loyaltyObjects"][0]["loyaltyPoints"]["balance"]["int"] == 90
