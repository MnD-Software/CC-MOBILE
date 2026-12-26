"""Local review tools. Mounted only by the isolated SQLite preview factory."""
from collections import Counter, deque
from datetime import UTC, datetime, timedelta, timezone
from html import escape
from secrets import token_urlsafe
from time import monotonic
from typing import Literal
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import JSON, DateTime, Integer, String, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .app_catalogue import products
from .app_commerce import digest
from .app_delivery import delivery_fee
from .commerce_models import AppCoupon, AppOrder, AppProduct, AppPolicy
from .db import Base, get_db
from .experience import MARKETING, permit
from .journey import JourneySignal, consent
from .gift_purchases import DEFAULT_STYLE, GiftDesign, GiftPurchase, GiftStyle, view as gift_view
from .models import Celebration, Customer
from .notification_models import OrderReview
from .product_rules import has_image, media_index
from .promotions import PromotionRule
from .routes_club import member

router = APIRouter(prefix="/v1/preview", tags=["local review"])
EAT = timezone(timedelta(hours=3))
samples = deque(maxlen=1000)
started = monotonic()


class PreviewGift(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    # No email means the signed-in tester's own wallet.
    email: str | None = Field(default=None, min_length=3, max_length=320)
    kes: int = Field(strict=True, ge=1, le=100000)
    message: str = Field(default="", max_length=160)
    gift_style: GiftStyle = DEFAULT_STYLE
    request_id: UUID


@router.get("/gift-cards")
def gift_history(actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, {"customer", "admin"})
    rows = db.scalars(select(GiftPurchase).where(
        GiftPurchase.sender == actor.id, GiftPurchase.account_id == "isolated-preview"
    ).order_by(GiftPurchase.created.desc()).limit(30))
    return {"enabled": True, "preview": True, "purchases": [gift_view(g, False) for g in rows]}


@router.post("/gift-cards")
def send_test_gift(data: PreviewGift, actor=Depends(member), db: Session = Depends(get_db)):
    """Only the isolated preview factory mounts this router. No payment or remote delivery."""
    from .customer_lifecycle import ClosedAccount
    permit(actor, {"customer", "admin"})
    if db.get_bind().dialect.name != "sqlite":
        raise HTTPException(403, "Test cards require the isolated review database.")
    recipient = actor if data.email is None else db.scalar(select(Customer).where(
        Customer.email == data.email.casefold(), Customer.role == "customer"))
    if not recipient or db.get(ClosedAccount, recipient.id) or db.get(ClosedAccount, actor.id):
        raise HTTPException(422, "Choose a registered test customer.")
    key = digest([actor.id, str(data.request_id)])[:32]
    reference = "TEST-" + key
    code = "gift-test-" + key
    gift = db.get(GiftPurchase, reference)
    if not gift:
        gift = GiftPurchase(reference=reference, sender=actor.id, recipient=recipient.id,
                            recipient_hint="My wallet" if recipient.id == actor.id
                            else recipient.email[:1] + "***@" + recipient.email.split("@")[-1],
                            kes=data.kes, message=data.message, state="completed",
                            account_id="isolated-preview", fingerprint=key)
        gift.design = GiftDesign(style=data.gift_style)
        db.add(gift)
        db.add(AppCoupon(code=code, customer_id=recipient.id, amount_minor=data.kes * 100,
                         minimum_minor=data.kes * 100, usage_limit=1))
        try:
            db.flush()
            db.add(PromotionRule(code=code, payload={"title": "Cake City gift card",
                             "description": data.message or "A little joy for you"}))
            db.commit()
        except IntegrityError:
            db.rollback()
            gift = db.get(GiftPurchase, reference)
            if not gift:
                raise
    if (gift.sender, gift.recipient, gift.kes, gift.message, gift.gift_style) != (actor.id, recipient.id, data.kes, data.message, data.gift_style):
        raise HTTPException(409, "Check your previous test gift in Sent.")
    return {**gift_view(gift, False), "self": gift.recipient == actor.id}


async def measure(request, call_next):
    start = monotonic()
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        return response
    finally:
        if request.url.path.startswith("/v1/"):
            samples.append((round(1000 * (monotonic() - start)), status))


class Poll(Base):
    __tablename__ = "preview_polls"
    token: Mapped[str] = mapped_column(String(48), primary_key=True)
    choices: Mapped[list] = mapped_column(JSON)
    expires: Mapped[datetime] = mapped_column(DateTime)


class Vote(Base):
    __tablename__ = "preview_votes"
    poll: Mapped[str] = mapped_column(String(48), primary_key=True)
    browser: Mapped[str] = mapped_column(String(48), primary_key=True)
    choice: Mapped[int] = mapped_column(Integer)


class Pair(BaseModel):
    ids: list[int] = Field(min_length=2, max_length=2)


@router.post("/polls")
def poll(data: Pair, actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, {"customer", "admin"})
    rows, _ = products(db, {"include": ",".join(map(str, data.ids))})
    by_id = {p["id"]: p for p in rows if p.get("is_in_stock") and p.get("is_purchasable")
             and not p.get("payment_test") and p.get("images")}
    if len(set(data.ids)) != 2 or not set(data.ids).issubset(by_id):
        raise HTTPException(422, "Choose two available cakes with photos.")
    choices = []
    for product_id in data.ids:
        p = by_id[product_id]
        url = urlsplit(p["images"][0]["src"])
        if not url.path.startswith(("/v1/app-media/", "/v1/content/assets/")):
            raise HTTPException(422, "This photo isn’t available for sharing.")
        choices.append({"name": p["name"], "image": "../../" + url.path[4:] + ("?" + url.query if url.query else "")})
    now = datetime.now(UTC).replace(tzinfo=None)
    db.execute(delete(Vote).where(Vote.poll.in_(select(Poll.token).where(Poll.expires <= now))))
    db.execute(delete(Poll).where(Poll.expires <= now))
    token = token_urlsafe(24)
    db.add(Poll(token=token, choices=choices, expires=now + timedelta(hours=48)))
    db.commit()
    return {"path": "/v1/preview/polls/" + token}


@router.get("/polls/{token}", response_class=HTMLResponse)
@router.post("/polls/{token}", response_class=HTMLResponse)
def ballot(token: str, request: Request, choice: int | None = None, db: Session = Depends(get_db)):
    row = db.get(Poll, token)
    if not row or row.expires <= datetime.now(UTC).replace(tzinfo=None):
        raise HTTPException(404, "Voting has closed.")
    browser = request.cookies.get("cc_voter")
    if request.method == "POST":
        if choice not in (0, 1) or not browser or len(browser) != 32:
            raise HTTPException(400, "Open the invitation and enable cookies to vote.")
        db.add(Vote(poll=token, browser=browser, choice=choice))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    browser = browser or token_urlsafe(24)
    voted = db.get(Vote, (token, browser))
    totals = dict(db.execute(select(Vote.choice, func.count()).where(Vote.poll == token).group_by(Vote.choice)).all())
    html = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Choose our cake · Cake City</title><style>body{max-width:660px;margin:8vh auto;background:#fff8fb;color:#301626;font:16px system-ui;padding:16px}
    main{display:flex;gap:12px}form{flex:1;min-width:0;background:white;border-radius:24px;padding:10px;box-shadow:0 5px 28px #6f124015}
    img,button{width:100%;border-radius:16px}img{object-fit:cover;aspect-ratio:1}button{background:#aa005b;color:white;border:0;font:bold 16px system-ui;padding:12px}
    p{color:#97064d}h2{font-size:18px;min-height:48px}</style><body><p>CAKE CITY</p><h1>Which cake should we get?</h1><main>"""
    for i, item in enumerate(row.choices):
        action = "Your pick" if voted and voted.choice == i else "Vote"
        html += (f'<form method="post" action="?choice={i}"><img src="{escape(item["image"])}" alt="">'
                 f'<h2>{escape(item["name"])}</h2><p>{totals.get(i, 0)} votes</p>'
                 f'<button {"disabled" if voted else ""}>{action}</button></form>')
    response = HTMLResponse(html + "</main><p>One vote per browser · Local preview · 48 hours</p></body></html>",
                            headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
                                     "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"})
    response.set_cookie("cc_voter", browser, max_age=172800, httponly=True, samesite="lax")
    return response


def qualifying():
    return select(AppOrder).where(AppOrder.channel == "app_test", AppOrder.payment_state == "completed",
                                  AppOrder.state.notin_(["cancelled", "refunded", "payment_failed"]))


def best(orders):
    counter = Counter()
    for order in orders:
        for line in order.snapshot.get("lines", []):
            counter[line["name"]] += line["quantity"]
    return counter.most_common(3)


def club_data(db, owner):
    now = datetime.now(EAT)
    start = datetime(now.year, 1, 1, tzinfo=EAT).astimezone(UTC)
    orders = list(db.scalars(qualifying().where(AppOrder.customer_id == owner, AppOrder.created_at >= start)))
    events = list(db.scalars(select(Celebration).where(Celebration.customer_id == owner)))
    rewards = []
    for kind, label in [("birthday", "Birthday"), ("anniversary", "Anniversary"), ("surprise", "Three celebrations")]:
        if kind == "surprise":
            unlocked = len(orders) >= 3
        else:
            unlocked = any(e.month == now.month and e.occasion == kind for e in events)
        rewards.append(dict(kind=kind, label=label, unlocked=unlocked))
    return dict(year=now.year, orders=len(orders), favourites=best(orders), celebrations=len(events),
                discounts=sum(o.discount_minor for o in orders), rewards=rewards)


@router.get("/club")
def club(actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, {"customer", "admin"})
    result = club_data(db, actor.id)
    selection = db.get(AppPolicy, "review-first-look")
    result["early"] = []
    if selection and selection.payload.get("id"):
        rows, _ = products(db, {"include": str(selection.payload["id"])})
        result["early"] = [dict(id=p["id"], name=p["name"], slug=p["slug"], image=p["images"][0]["src"])
                           for p in rows if p.get("images") and p.get("is_purchasable")
                           and p.get("is_in_stock") and not p.get("payment_test")]
    return result


@router.put("/first-look/{product_id}")
def first_look(product_id: int, actor=Depends(member), db: Session = Depends(get_db)):
    """Preview a Club feature before any public marketing placement."""
    permit(actor, MARKETING)
    if product_id:
        rows, _ = products(db, {"include": str(product_id)})
        if not any(p["id"] == product_id and p.get("images") and p.get("is_in_stock")
                   and p.get("is_purchasable") and not p.get("payment_test") for p in rows):
            raise HTTPException(422, "Choose an available product with a verified photo.")
    db.merge(AppPolicy(id="review-first-look", payload={"id": product_id}))
    db.commit()
    return {"id": product_id}


@router.post("/club/{kind}")
def claim(kind: Literal["birthday", "anniversary", "surprise"], actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, {"customer"})
    data = club_data(db, actor.id)
    if not any(r["kind"] == kind and r["unlocked"] for r in data["rewards"]):
        raise HTTPException(409, "This reward isn’t unlocked yet.")
    from hashlib import sha256
    code = "DEMO" + sha256(f"{actor.id}:{data['year']}:{kind}".encode()).hexdigest()[:12].upper()
    if not db.get(AppCoupon, code):
        db.add(AppCoupon(code=code, customer_id=actor.id, amount_minor=10000, usage_limit=1,
                         expires_at=datetime(data["year"] + 1, 1, 1, tzinfo=EAT)))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    row = db.get(AppCoupon, code)
    if not row or row.customer_id != actor.id or row.uses or not row.enabled:
        raise HTTPException(409, "This reward has already been used.")
    return {"code": code}


TOPICS = ["Other", "Birthday", "Wedding", "Chocolate", "Vanilla", "Graduation",
          "Anniversary", "Cupcakes", "Cookies", "Accessories", "Baby shower"]


class Topic(BaseModel):
    index: int = Field(ge=0, lt=len(TOPICS))
    empty: bool


@router.post("/topic")
def topic(data: Topic, actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, {"customer"})
    if not consent(actor, db)["enabled"]:
        return {"recorded": False}
    now = datetime.now(UTC)
    db.execute(delete(JourneySignal).where(JourneySignal.created_at < now - timedelta(days=30)))
    count = db.scalar(select(func.count()).select_from(JourneySignal).where(
        JourneySignal.customer_id == actor.id, JourneySignal.created_at >= now - timedelta(days=1)))
    if count >= 500:
        return {"recorded": False}
    db.add(JourneySignal(id=str(uuid4()), customer_id=actor.id, event_id=str(uuid4()),
                         name="topic_empty" if data.empty else "topic_hit", value=data.index, environment="development"))
    db.commit()
    return {"recorded": True}


@router.get("/insights")
def insights(actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, MARKETING)
    orders = list(db.scalars(qualifying()))
    checkout_attempts = list(db.scalars(select(AppOrder).where(
        AppOrder.channel == "app_test", AppOrder.coupon_code.is_not(None))))
    customers = Counter(o.customer_id for o in orders)
    branches = Counter()
    deliveries = Counter()
    campaigns = set(db.scalars(select(PromotionRule.code)))
    redeemed = [o for o in orders if o.coupon_code in campaigns]
    for o in orders:
        checkout = o.snapshot.get("checkout", {})
        if checkout.get("fulfilment") == "pickup":
            branches[checkout.get("pickup_location_id") or "Unspecified"] += 1
        elif checkout.get("fulfilment") == "delivery":
            deliveries[o.state] += 1
    copied = media_index(db)
    missing = [p.payload.get("name", p.slug) for p in db.scalars(select(AppProduct).where(
        AppProduct.enabled.is_(True), AppProduct.parent_id.is_(None))) if not has_image(p, copied)]
    since = datetime.now(UTC) - timedelta(days=30)
    events = list(db.scalars(select(JourneySignal).where(JourneySignal.created_at >= since,
                                                          JourneySignal.environment == "development")))
    topics = Counter(TOPICS[s.value] for s in events if s.name in ("topic_empty", "topic_hit") and s.value in range(len(TOPICS)))
    empty = Counter(TOPICS[s.value] for s in events if s.name == "topic_empty" and s.value in range(len(TOPICS)))
    pending = set()
    for event in sorted(events, key=lambda e: e.created_at):
        if event.name == "checkout_started":
            pending.add(event.customer_id)
        if event.name == "payment_success":
            pending.discard(event.customer_id)
    timings = sorted(samples)
    options, _ = products(db, {"per_page": 100, "orderby": "popularity", "order": "desc"})
    choices = [dict(id=p["id"], name=p["name"]) for p in options
               if p.get("images") and p.get("is_purchasable") and p.get("is_in_stock")
               and not p.get("payment_test")][:12]
    selection = db.get(AppPolicy, "review-first-look")
    return dict(choices=choices, featured=selection.payload.get("id") if selection else 0,
                campaign_attempts=sum(o.coupon_code in campaigns for o in checkout_attempts),
                orders=len(orders), repeats=sum(n-1 for n in customers.values()),
                collected=0, value=sum(o.total_minor for o in orders), branches=branches.most_common(4),
                delivery=dict(deliveries), products=best(orders), missing=missing,
                rating=db.scalar(select(func.avg(OrderReview.rating))), campaigns=len(redeemed),
                campaign_value=sum(o.total_minor for o in redeemed), pending=len(pending),
                topics=topics.most_common(5), empty=empty.most_common(5),
                uptime=int(monotonic()-started), requests=len(timings), failures=sum(s >= 500 for _, s in timings),
                p95=timings[int((len(timings)-1)*.95)][0] if timings else None)


@router.get("/delivery-estimate")
def estimate(metres: int, actor=Depends(member)):
    if not 0 < metres <= 200000:
        raise HTTPException(422, "Enter a road distance up to 200 km.")
    return {"amount_minor": delivery_fee(metres)}


@router.get("/size-prices")
def size_prices(actor=Depends(member), db: Session = Depends(get_db)):
    """One compact response, using the same visibility and stock rules as the shop."""
    rows, _ = products(db, {"type": "variation", "per_page": 100000})
    return {str(p["id"]): int(p["prices"]["price"]) / 100 for p in rows
            if p.get("is_purchasable") and p.get("is_in_stock")
            and p.get("prices", {}).get("currency_code") == "KES"
            and p["prices"].get("currency_minor_unit") == 2
            and str(p["prices"].get("price", "")).isdigit()}
