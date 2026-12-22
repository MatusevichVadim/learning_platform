from __future__ import annotations

import os

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ...deps import get_current_admin
from ...models import User
from .common import UPLOAD_DIR, _is_safe_image

router = APIRouter()

MAX_IMAGE_BYTES = 5 * 1024 * 1024
EXT_BY_CONTENT_TYPE = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}


@router.post("/markdown/upload-image")
def upload_markdown_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_admin),
):
    """Загрузка картинки для Markdown (описания заданий, доп. информация уроков)."""
    ext = EXT_BY_CONTENT_TYPE.get(file.content_type or "")
    if not ext:
        allowed = ", ".join(EXT_BY_CONTENT_TYPE)
        raise HTTPException(status_code=400, detail=f"Неподдерживаемый тип файла. Разрешены: {allowed}")

    content = file.file.read(MAX_IMAGE_BYTES + 1)
    file.file.close()
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Файл слишком большой. Максимум 5 МБ")
    if not _is_safe_image(content[:512]):
        raise HTTPException(status_code=400, detail="Файл не является поддерживаемым изображением")

    filename = f"md_{os.urandom(12).hex()}{ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)
    try:
        with open(file_path, "wb") as buffer:
            buffer.write(content)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Не удалось сохранить файл: {exc}")

    return {"url": f"/uploads/{filename}", "filename": filename}
