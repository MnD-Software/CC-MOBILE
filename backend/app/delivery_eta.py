"""Optional, short-lived road estimates from an assigned rider's latest GPS fix."""
import asyncio
from datetime import UTC, datetime, timedelta
from fastapi import HTTPException
from sqlalchemy import DateTime, ForeignKey, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column
from sqlalchemy.exc import IntegrityError

from .app_commerce import utc
from .app_delivery import Point, google_request
from .commerce_models import AppOrder
from .config import get_settings
from .db import Base
from .logistics_models import LogisticsTask, RiderPosition


class Estimate(Base):
    __tablename__ = "delivery_estimates"
    task_id: Mapped[str] = mapped_column(ForeignKey("logistics_tasks.id", ondelete="CASCADE"), primary_key=True)
    rider_id: Mapped[str] = mapped_column(String(64))
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    arrival: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


def eligible(db, order, task, now):
    route = order.snapshot.get("route") or {}
    if (order.state != "out_for_delivery" or order.payment_state != "completed"
            or order.snapshot.get("checkout", {}).get("fulfilment") != "delivery"
            or task.status not in ("collected", "in_transit") or not task.rider_id
            or not task.destination or task.destination != route.get("destination_address")
            or not route.get("destination")):
        return None
    fix = db.get(RiderPosition, task.id)
    if (fix and fix.rider_id == task.rider_id and fix.accuracy <= 50
            and -15 <= (now - utc(fix.recorded_at)).total_seconds() < 90):
        return fix


def arrival_fields(db, order):
    if not get_settings().live_eta_enabled or order.state != "out_for_delivery":
        return {}
    now = datetime.now(UTC)
    matches = db.execute(select(Estimate, LogisticsTask).join(LogisticsTask, Estimate.task_id == LogisticsTask.id)
        .where(LogisticsTask.order_id == order.id, Estimate.expires > now, Estimate.arrival > now)).all()
    if len(matches) != 1:
        return {}
    estimate, task = matches[0]
    if estimate.rider_id != task.rider_id or not eligible(db, order, task, now):
        return {}
    return {"estimated_arrival_at": utc(estimate.arrival).isoformat(),
            "eta_valid_until": utc(estimate.expires).isoformat()}


def refresh_estimate(engine, identity):
    settings = get_settings()
    if not settings.live_eta_enabled or not settings.google_maps_api_key:
        return
    now = datetime.now(UTC)
    with Session(engine) as db:
        task = db.get(LogisticsTask, identity)
        if not task:
            return
        order = db.get(AppOrder, task.order_id)
        fix = eligible(db, order, task, now)
        if not fix:
            return
        entry = db.get(Estimate, identity, with_for_update=True)
        if entry and now - utc(entry.requested_at) < timedelta(seconds=75):
            return
        try:
            destination = Point.model_validate(order.snapshot["route"]["destination"])
            origin = Point(latitude=fix.latitude, longitude=fix.longitude)
        except ValueError:
            return
        if not entry:
            entry = Estimate(task_id=identity)
            db.add(entry)
        captured = utc(fix.recorded_at)
        entry.rider_id, entry.requested_at = task.rider_id, now
        try:
            db.commit()
        except IntegrityError:
            return  # A concurrent GPS update already claimed the request.
    # No open database transaction during a provider call. Never change the delivery fee.
    try:
        result = asyncio.run(google_request("POST", "https://routes.googleapis.com/directions/v2:computeRoutes",
            headers={"X-Goog-Api-Key": settings.google_maps_api_key, "X-Goog-FieldMask": "routes.duration"},
            json={"origin": {"location": {"latLng": origin.model_dump()}},
                  "destination": {"location": {"latLng": destination.model_dump()}},
                  "travelMode": "DRIVE", "routingPreference": "TRAFFIC_AWARE"}))
        value = result["routes"][0]["duration"]
        if not isinstance(value, str) or not value.endswith("s"):
            return
        seconds = float(value[:-1])
        if not 0 < seconds < 8 * 3600:
            return
    except (HTTPException, KeyError, IndexError, TypeError, ValueError):
        return
    with Session(engine) as db:
        entry = db.get(Estimate, identity, with_for_update=True)
        if entry and utc(entry.requested_at) == now:
            entry.arrival = captured + timedelta(seconds=seconds)
            entry.expires = min(entry.arrival, captured + timedelta(seconds=90))
            db.commit()
