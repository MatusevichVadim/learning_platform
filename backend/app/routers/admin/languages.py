from __future__ import annotations

import os
import shutil

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...deps import get_current_admin
from ...models import Language, User

from .common import get_db, _is_safe_image, UPLOAD_DIR

router = APIRouter()


@router.post("/languages")
def create_language(data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lang_id = str(data.get("id", "")).lower().replace(" ", "_")
    name = str(data.get("name", "")).strip()
    image_url = data.get("image_url")

    if not lang_id or not name:
        raise HTTPException(status_code=400, detail="id and name are required")

    existing = db.get(Language, lang_id)
    if existing:
        raise HTTPException(status_code=400, detail="Language with this id already exists")

    language = Language(id=lang_id, name=name, is_custom=True, image_url=image_url)
    db.add(language)
    db.flush()
    return {"id": language.id, "name": language.name, "is_custom": language.is_custom, "image_url": language.image_url}


@router.get("/languages")
def list_languages_admin(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    result = db.execute(
        select(Language.id, Language.name, Language.is_custom, Language.image_url)
        .order_by(Language.created_at)
    ).all()
    output = []
    for row in result:
        lang_id, name, is_custom, image_url = row
        output.append({
            "id": lang_id,
            "name": name,
            "is_custom": is_custom,
            "image_url": image_url or ""
        })
    return output


@router.put("/languages/{lang_id}")
def update_language(lang_id: str, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    language = db.get(Language, lang_id)
    if not language:
        raise HTTPException(status_code=404, detail="Language not found")

    if "name" in data:
        language.name = str(data["name"]).strip()
    if "image_url" in data:
        if data["image_url"]:
            language.image_url = data["image_url"]

    db.flush()
    return {"id": language.id, "name": language.name, "is_custom": language.is_custom, "image_url": language.image_url}


@router.delete("/languages/{lang_id}")
def delete_language(lang_id: str, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    language = db.get(Language, lang_id)
    if not language:
        raise HTTPException(status_code=404, detail="Language not found")

    if language.image_url and language.image_url.startswith("/uploads/"):
        try:
            file_path = os.path.join(UPLOAD_DIR, os.path.basename(language.image_url))
            if os.path.exists(file_path):
                os.remove(file_path)
        except Exception:
            pass

    db.delete(language)
    db.flush()
    return {"status": "deleted"}


@router.post("/languages/{lang_id}/upload-image")
def upload_language_image(
    lang_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    language = db.get(Language, lang_id)
    if not language:
        raise HTTPException(status_code=404, detail="Language not found")

    allowed_types = ["image/jpeg", "image/png", "image/gif", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed: {', '.join(allowed_types)}")

    # content_type is client-controlled; validate the actual file bytes.
    head = file.file.read(512)
    file.file.seek(0)
    if not _is_safe_image(head):
        raise HTTPException(status_code=400, detail="File content is not a supported image")

    file_ext = os.path.splitext(file.filename)[1].lower()
    if not file_ext:
        ext_map = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/gif": ".gif",
            "image/webp": ".webp",
        }
        file_ext = ext_map.get(file.content_type, ".png")

    filename = f"lang_{lang_id}_{os.urandom(4).hex()}{file_ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")
    finally:
        file.file.close()

    if language.image_url and language.image_url.startswith("/uploads/"):
        try:
            old_file_path = os.path.join(UPLOAD_DIR, os.path.basename(language.image_url))
            if os.path.exists(old_file_path) and old_file_path != file_path:
                os.remove(old_file_path)
        except Exception:
            pass

    image_url = f"/uploads/{filename}"
    language.image_url = image_url
    db.flush()

    return {"id": language.id, "name": language.name, "image_url": image_url}
