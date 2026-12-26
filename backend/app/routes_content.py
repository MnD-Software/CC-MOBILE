"""Staff-managed merchandising, independent of WooCommerce price/stock authority."""
import base64
import binascii
import hashlib
from datetime import UTC, datetime
from typing import Literal
from uuid import uuid4
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import get_db
from .models import Customer, EditorialAsset, EditorialContent, EditorialRevision
from .permissions import require, audit
from .campaign_themes import THEMES, creative

staff = require("content.write")
SIMBA_SLIDE = "home-pink-simba"

router = APIRouter(tags=["editorial"])


def media_url(value: str) -> str:
    if not value:
        return value
    if value.startswith("/v1/content/assets/") and len(value.rsplit("/", 1)[-1]) == 64:
        if all(c in "0123456789abcdef" for c in value.rsplit("/", 1)[-1]):
            return value
    parsed = urlsplit(value)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("Use an HTTPS media URL or an uploaded editorial asset")
    return value


class CampaignInput(BaseModel):
    revision: int = Field(default=0, ge=0)
    title: str = Field(min_length=3, max_length=100)
    description: str = Field(default="", max_length=600)
    image_url: str = Field(max_length=1500)
    video_url: str = Field(default="", max_length=1500)
    starts_at: datetime
    ends_at: datetime
    product_slugs: list[str] = Field(default_factory=list, max_length=8)
    category_id: int | None = Field(default=None, gt=0)
    branch_names: list[str] = Field(default_factory=list, max_length=20)
    segment: Literal['all','new','first_time','repeat','high_spenders','inactive','checkout_pending'] = 'all'
    member_only: bool = False
    published: bool = False
    template: Literal["spotlight", "celebration", "offer"] = "spotlight"
    occasion: str = Field(default="", max_length=40)
    variation: int = Field(default=0, ge=0, le=2)
    placement: Literal["story", "carousel", "invitation"] = "story"

    @field_validator("image_url", "video_url")
    @classmethod
    def urls(cls, value):
        return media_url(value)

    @field_validator("product_slugs", "branch_names")
    @classmethod
    def labels(cls, values):
        if any(not v.strip() or len(v) > 160 for v in values) or len(set(values)) != len(values):
            raise ValueError("Use unique, nonempty values up to 160 characters")
        return values

    @model_validator(mode="after")
    def schedule(self):
        if self.occasion and self.occasion not in THEMES:
            raise ValueError("Choose a campaign theme from Marketing")
        if not self.occasion and (self.variation or self.placement != "story"):
            raise ValueError("Choose a theme for this campaign placement")
        if self.placement != "story" and (self.branch_names or self.member_only or self.segment != "all"):
            raise ValueError("Use a story for a branch, member or audience-specific campaign")
        if not self.starts_at.tzinfo or not self.ends_at.tzinfo or self.starts_at >= self.ends_at:
            raise ValueError("Start and end must include a timezone; end must follow start")
        if self.occasion and not self.published:
            return self
        if not self.product_slugs and not self.category_id:
            raise ValueError("Link at least one real product slug or catalogue category")
        if not self.image_url:
            raise ValueError("Campaign artwork is required")
        return self


class SimbaSlideInput(BaseModel):
    revision: int = Field(ge=0)
    published: bool = Field(strict=True)
    title: Literal["Pink Simba package"] = "Pink Simba package"


class ProductEditorialInput(BaseModel):
    revision: int = Field(default=0, ge=0)
    product_id: int = Field(gt=0)
    published: bool = False
    image_urls: list[str] = Field(default_factory=list, max_length=6)
    video_url: str = Field(default="", max_length=1500)
    flavour: str = Field(default="", max_length=160)
    servings: str = Field(default="", max_length=100)
    preparation_hours: int | None = Field(default=None, ge=0, le=336)
    photography_notes: str = Field(default="", max_length=500)

    @field_validator("video_url")
    @classmethod
    def video(cls, value):
        return media_url(value)

    @field_validator("image_urls")
    @classmethod
    def images(cls, values):
        if any(not value or len(value) > 1500 for value in values):
            raise ValueError("Invalid image URL")
        return [media_url(value) for value in values]


def active(payload, now):
    return payload.get("published") and datetime.fromisoformat(payload["starts_at"]) <= now < datetime.fromisoformat(payload["ends_at"])


def output(record):
    from .app_catalogue import own_media
    data = {**own_media(record.payload), "id": record.id, "revision": record.revision}
    if record.kind == "campaign" and record.payload.get("occasion"):
        data["creative"] = creative(record.payload)
    return data


@router.get("/v1/content/templates")
def campaign_templates():
    return list(THEMES.values())


@router.get("/v1/content")
def content(response: Response, db: Session = Depends(get_db), authorization: str | None = Header(default=None)):
    response.headers['Cache-Control']='private, no-store' if authorization else 'public, max-age=30'
    customer=None
    if authorization:
        from .security import customer_from_access_token
        customer=customer_from_access_token(db,authorization)
    from .marketing_crm import matches
    now = datetime.now(UTC)
    rows = db.scalars(select(EditorialContent).where(EditorialContent.kind == "campaign").order_by(EditorialContent.updated_at.desc())).all()
    slide = db.get(EditorialContent, SIMBA_SLIDE)
    published = slide and slide.kind == "home_slide" and slide.payload.get("published") is True
    return {"home_carousel": ["pink-simba"] if published else [],
            "pink_simba_hidden": slide is not None and not published,
            "campaigns": [output(row) for row in rows if active(row.payload, now) and (row.payload.get('segment','all')=='all' or (customer and matches(db,customer.id,row.payload['segment'])))][:30]}


@router.get("/v1/content/products/{product_id}")
def product_content(product_id: int, response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "public, max-age=60"
    row = db.get(EditorialContent, f"product-{product_id}")
    return output(row) if row and row.payload.get("published") else None


@router.get("/v1/admin/content")
def queue(_: Customer = Depends(require("content.read")), db: Session = Depends(get_db)):
    items = [dict(output(row), kind=row.kind) for row in db.scalars(select(EditorialContent).order_by(EditorialContent.updated_at.desc()))]
    # Built-in artwork starts as a draft without writing on GET or seeding a staff identity.
    if not any(item["id"] == SIMBA_SLIDE for item in items):
        draft = SimbaSlideInput(revision=0, published=False)
        items.append(dict(draft.model_dump(), id=SIMBA_SLIDE, kind="home_slide"))
    return items


def save(db, identity, kind, payload, customer):
    row = db.scalar(select(EditorialContent).where(EditorialContent.id == identity).with_for_update())
    if row:
        if row.kind != kind or row.revision != payload.revision:
            raise HTTPException(409, "Content changed. Reload before saving.")
        previous = row.payload
        previous_actor = row.updated_by
        changed = db.execute(update(EditorialContent).where(EditorialContent.id == identity,
                             EditorialContent.revision == payload.revision).values(
                             revision=EditorialContent.revision + 1,
                             payload=payload.model_dump(mode="json", exclude={"revision"}), updated_by=customer.id)
                             .execution_options(synchronize_session=False))
        if changed.rowcount != 1:
            raise HTTPException(409, "Content changed. Reload before saving.")
        if not db.get(EditorialRevision, (identity, payload.revision)):
            db.add(EditorialRevision(content_id=identity, revision=payload.revision, payload=previous, actor_id=previous_actor))
        db.refresh(row)
    else:
        if payload.revision != 0:
            raise HTTPException(409, "Content no longer exists")
        row = EditorialContent(id=identity, kind=kind, payload=payload.model_dump(mode="json", exclude={"revision"}), revision=1, updated_by=customer.id)
        db.add(row)
    db.add(EditorialRevision(content_id=identity, revision=row.revision, payload=row.payload, actor_id=customer.id))
    audit(db, customer.id, "content.saved", identity, revision=row.revision, published=row.payload.get("published", False))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Content changed. Reload before saving.") from None
    return output(row)


@router.put("/v1/admin/content/home-carousel/pink-simba")
def update_simba_slide(payload: SimbaSlideInput, customer: Customer = Depends(staff), db: Session = Depends(get_db)):
    return save(db, SIMBA_SLIDE, "home_slide", payload, customer)


@router.post("/v1/admin/content/campaigns", status_code=201)
def create_campaign(payload: CampaignInput, customer: Customer = Depends(staff), db: Session = Depends(get_db)):
    return save(db, str(uuid4()), "campaign", payload, customer)


@router.put("/v1/admin/content/campaigns/{identity}")
def edit_campaign(identity: str, payload: CampaignInput, customer: Customer = Depends(staff), db: Session = Depends(get_db)):
    if not db.get(EditorialContent, identity):
        raise HTTPException(404, "Campaign not found")
    return save(db, identity, "campaign", payload, customer)


@router.put("/v1/admin/content/products/{product_id}")
def edit_product(product_id: int, payload: ProductEditorialInput, customer: Customer = Depends(staff), db: Session = Depends(get_db)):
    if product_id != payload.product_id:
        raise HTTPException(422, "Product ID does not match")
    return save(db, f"product-{product_id}", "product", payload, customer)


class AssetInput(BaseModel):
    mime: Literal["image/jpeg", "image/png", "image/webp", "video/mp4"]
    data: str = Field(min_length=4, max_length=14_000_000)


class RestoreContent(BaseModel):
    revision: int = Field(ge=1)
    restore_revision: int = Field(ge=1)


@router.get("/v1/admin/content/{identity}/history")
def history(identity: str, _: Customer = Depends(require("content.read")), db: Session = Depends(get_db)):
    if not db.get(EditorialContent, identity):
        raise HTTPException(404, "Content not found")
    return [{"revision": row.revision, "payload": row.payload, "created_at": row.created_at}
            for row in db.scalars(select(EditorialRevision).where(EditorialRevision.content_id == identity)
                                  .order_by(EditorialRevision.revision.desc()).limit(100))]


@router.post("/v1/admin/content/{identity}/restore")
def restore(identity: str, data: RestoreContent, actor: Customer = Depends(staff), db: Session = Depends(get_db)):
    row = db.get(EditorialContent, identity)
    version = db.get(EditorialRevision, (identity, data.restore_revision))
    if not row or not version:
        raise HTTPException(404, "Content revision not found")
    schema = {"campaign": CampaignInput, "home_slide": SimbaSlideInput, "product": ProductEditorialInput}[row.kind]
    # Restore as draft: an old version must not republish itself silently.
    payload = schema.model_validate({**version.payload, "revision": data.revision, "published": False})
    return {**save(db, identity, row.kind, payload, actor), "kind": row.kind}


@router.post("/v1/admin/content/assets", status_code=201)
def upload_asset(payload: AssetInput, customer: Customer = Depends(staff), db: Session = Depends(get_db)):
    try:
        data = base64.b64decode(payload.data, validate=True)
    except (ValueError, binascii.Error) as error:
        raise HTTPException(422, "Invalid media encoding") from error
    signatures = {
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": data.startswith(b"RIFF") and data[8:12] == b"WEBP",
        "video/mp4": data[4:8] == b"ftyp",
    }
    limit = 10_000_000 if payload.mime == "video/mp4" else 2_000_000
    if not signatures[payload.mime] or not 12 <= len(data) <= limit:
        raise HTTPException(422, "Use a valid image under 2 MB or MP4 under 10 MB")
    identity = hashlib.sha256(data).hexdigest()
    if not db.get(EditorialAsset, identity):
        db.add(EditorialAsset(id=identity, mime=payload.mime, data=data, uploaded_by=customer.id))
        db.commit()
    return {"url": f"/v1/content/assets/{identity}", "bytes": len(data), "mime": payload.mime}


@router.get("/v1/content/assets/{identity}")
def asset(identity: str, db: Session = Depends(get_db)):
    row = db.get(EditorialAsset, identity)
    if not row:
        raise HTTPException(404, "Artwork not found")
    return Response(row.data, media_type=row.mime, headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"})
