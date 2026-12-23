"""One private, metadata-free photograph per verified order review."""
import base64
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Response
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, LargeBinary
from sqlalchemy.orm import Mapped, Session, mapped_column

from .db import Base, get_db
from .experience import owned, permit
from .notification_models import OrderReview
from .routes_club import member

router = APIRouter(tags=["reviews"])
REVIEWERS = {"admin", "staff", "ecommerce_manager", "customer_service"}


class ReviewPhoto(Base):
    __tablename__ = "cake_review_photos"
    order_id: Mapped[int] = mapped_column(ForeignKey("app_order_reviews.order_id"), primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    jpeg: Mapped[bytes] = mapped_column(LargeBinary)


class PhotoInput(BaseModel):
    image: str = Field(min_length=4, max_length=2700000)


def clean_image(value):
    try:
        with Image.open(BytesIO(base64.b64decode(value, validate=True)), formats=["JPEG", "PNG"]) as image:
            if image.width * image.height > 16000000 or getattr(image, "is_animated", False):
                raise ValueError()
            image.thumbnail((1024, 1024))
            result = ImageOps.exif_transpose(image).convert("RGB")
            result.info.clear()
            output = BytesIO()
            result.save(output, "JPEG", quality=82)
            return output.getvalue()
    except (ValueError, UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError):
        raise HTTPException(422, "Choose a smaller JPEG or PNG cake photo.") from None


@router.put("/v1/app-orders/{reference}/review/photo")
def attach(reference: str, data: PhotoInput, actor=Depends(member), db: Session = Depends(get_db)):
    order = owned(db, actor, reference)
    review = db.get(OrderReview, order.id)
    if not review or review.customer_id != actor.id or order.state != "completed" or order.payment_state != "completed":
        raise HTTPException(409, "Send your review first.")
    db.merge(ReviewPhoto(order_id=order.id, customer_id=actor.id, jpeg=clean_image(data.image)))
    db.commit()
    return {"saved": True}


@router.delete("/v1/app-orders/{reference}/review/photo", status_code=204)
def remove(reference: str, actor=Depends(member), db: Session = Depends(get_db)):
    photo = db.get(ReviewPhoto, owned(db, actor, reference).id)
    if photo:
        db.delete(photo)
        db.commit()


@router.get("/v1/admin/order-reviews/{order_id}/photo")
def view(order_id: int, response: Response, actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, REVIEWERS)
    photo = db.get(ReviewPhoto, order_id)
    if not photo:
        raise HTTPException(404, "Photo unavailable.")
    response.headers["Cache-Control"] = "private, no-store"
    return {"jpeg": base64.b64encode(photo.jpeg).decode("ascii")}
