"""Create fixture customers through the real verification flow with a local outbox."""
import re
from unittest.mock import patch

from app import access_codes


def request_email(client, email, purpose="register"):
    settings = access_codes.get_settings().model_copy(update={
        "password_recovery_enabled": True, "smtp_sender_email": "cake@example.com",
    })
    outbox = []
    with patch.object(access_codes, "get_settings", return_value=settings), \
            patch.object(access_codes, "deliver_email", side_effect=outbox.append):
        response = client.post("/v1/auth/mobile/code", json={"destination": email, "purpose": purpose})
    assert response.status_code == 202, response.text
    if not outbox:
        return None
    assert str(outbox[0]["To"]) == email.strip().lower()
    code = re.search(r"\b[0-9]{6}\b", outbox[0].get_content())[0]
    assert code not in response.text
    return code


def verified_signup(client, json):
    code = request_email(client, json["email"])
    return client.post("/v1/auth/mobile/register", json={"phone": "0700000001", **json, "code": code})
