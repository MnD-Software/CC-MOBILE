"""Issue a reset code at the isolated Expo Go review computer only.

Run from backend with python -m app.preview_reset. No network route, no mail
and no access to the shared TestFlight/Android database.
"""
from pathlib import Path
import os
import sys


def review_database():
    root = Path(__file__).resolve().parents[2]
    path = root / "artifacts" / "local-preview" / "review.db"
    if not path.is_file() or path.resolve() != path:
        raise RuntimeError("Start the isolated local preview first.")
    return path


def issue_for_review(db, email):
    from sqlalchemy import select
    from .customer_lifecycle import ClosedAccount
    from .models import Customer
    from .password_recovery import issue_reset_token

    url = db.get_bind().url
    if url.get_backend_name() != "sqlite" or not url.database or Path(url.database).resolve() != review_database():
        raise RuntimeError("Only the isolated review database is supported.")
    customer = db.scalar(select(Customer).where(
        Customer.email == email.strip().lower(), Customer.role == "customer",
    ))
    if not customer or db.get(ClosedAccount, customer.id):
        raise ValueError("No active local customer matches that email.")
    result = issue_reset_token(db, customer)
    if not result:
        raise ValueError("Use the previous code or wait 15 minutes before trying again.")
    return result[0]


def main():
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        raise SystemExit("Use a private interactive terminal.")
    os.environ["ENVIRONMENT"] = "development"
    os.environ["DATABASE_URL"] = "sqlite:///" + review_database().as_posix()
    from .db import SessionLocal

    email = input("Local test customer email: ")
    with SessionLocal() as db:
        try:
            code = issue_for_review(db, email)
        except ValueError as error:
            raise SystemExit(str(error)) from None
    print("In the isolated preview, select Enter reset code on the sign-in screen.")
    print("Your single-use local code expires in 30 minutes.")
    print(code)


if __name__ == "__main__":
    main()
