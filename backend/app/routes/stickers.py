from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import datetime
import uuid

from ..db.database import get_db
from .. import models, schemas
from ..services.auth_utils import get_current_user

router = APIRouter()

MAX_INLINE_STICKER_LENGTH = 450_000  # ~330 KB raw binary in base64


@router.get("/", response_model=List[schemas.StickerOut])
def list_my_stickers(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(models.UserSticker)
        .filter(models.UserSticker.user_id == current_user.id)
        .order_by(models.UserSticker.created_at.desc())
        .all()
    )


@router.post("/", response_model=schemas.StickerOut)
def create_or_save_sticker(
    payload: schemas.StickerCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    img_url = (payload.image_url or "").strip()
    if not img_url:
        raise HTTPException(status_code=400, detail="Image du sticker manquante.")

    is_valid_url = (
        img_url.startswith("data:image/")
        or img_url.startswith("/uploads/")
        or img_url.startswith("https://")
        or img_url.startswith("http://")
    )
    if not is_valid_url:
        raise HTTPException(status_code=400, detail="Format d'image de sticker invalide.")

    if len(img_url) > MAX_INLINE_STICKER_LENGTH:
        raise HTTPException(status_code=400, detail="Sticker trop volumineux (max 320 Ko).")

    existing = (
        db.query(models.UserSticker)
        .filter(
            models.UserSticker.user_id == current_user.id,
            models.UserSticker.image_url == img_url,
        )
        .first()
    )
    if existing:
        return existing

    clean_label = (payload.label or "").strip()[:40]
    sticker = models.UserSticker(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        image_url=img_url,
        label=clean_label,
        created_at=datetime.datetime.utcnow(),
    )
    db.add(sticker)
    db.commit()
    db.refresh(sticker)
    return sticker


@router.delete("/{sticker_id}")
def delete_my_sticker(
    sticker_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sticker = (
        db.query(models.UserSticker)
        .filter(
            models.UserSticker.id == sticker_id,
            models.UserSticker.user_id == current_user.id,
        )
        .first()
    )
    if not sticker:
        raise HTTPException(status_code=404, detail="Sticker introuvable.")

    db.delete(sticker)
    db.commit()
    return {"success": True}
