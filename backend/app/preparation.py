"""Lead times apply to the whole basket, including its earliest reserved window."""
from datetime import UTC, datetime, timedelta, timezone

from fastapi import HTTPException

from .category_visibility import catalogue_categories, custom_category

NAIROBI = timezone(timedelta(hours=3))
CUSTOM_PREP = timedelta(hours=24)


def requested_time_label(snapshot):
    raw = snapshot.get("checkout", {}).get("requested_at")
    if not raw:
        return ""
    when = datetime.fromisoformat(raw).astimezone(NAIROBI)
    return when.strftime("Requested %d %b %Y, %H:%M EAT")


def custom_cake(parent):
    # The custom cake department is category 123 in the app catalogue.
    categories = catalogue_categories(parent)
    return any(str(c.get("id")) == "123" or custom_category(c) or
               str(c.get("slug") or c.get("name")).lower().replace("-", " ").strip()
               in {"inspiration cakes", "inspo cakes"}
               for c in categories if isinstance(c, dict))


def check_time(when, *, custom, now=None):
    if when is None:
        if custom:
            raise HTTPException(422, "Choose a date and time at least 24 hours ahead for your custom cake.")
        raise HTTPException(422, "Choose a pickup or delivery date and time.")
    if when.utcoffset() is None:
        raise HTTPException(422, "Choose a date and time with a time zone.")
    now = now or datetime.now(UTC)
    if custom and when < now + CUSTOM_PREP:
        raise HTTPException(422, "Custom, DIY and Inspiration cakes need at least 24 hours to prepare. Choose a later time.")
    if when <= now:
        raise HTTPException(422, "Choose a future pickup or delivery time.")
