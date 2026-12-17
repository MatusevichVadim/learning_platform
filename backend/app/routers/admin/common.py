from __future__ import annotations

import os

from sqlalchemy.orm import Session

from ...db import get_session


# Upload directory for language images - save to backend/uploads
CURRENT_FILE = os.path.abspath(__file__)
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(CURRENT_FILE))))
UPLOAD_DIR = os.path.abspath(os.path.join(BACKEND_DIR, "uploads"))
os.makedirs(UPLOAD_DIR, exist_ok=True)
print(f"[ADMIN] Upload directory: {UPLOAD_DIR}")


def get_db() -> Session:
    with get_session() as session:
        yield session


def _is_safe_image(head: bytes) -> bool:
    """Reject SVG/XML (stored XSS risk) and only allow real raster image bytes."""
    if not head:
        return False
    stripped = head.lstrip()
    lowered = stripped[:9].lower()
    if lowered.startswith(b"<?xml") or lowered.startswith(b"<svg") or lowered.startswith(b"<!doctype"):
        return False
    if head[:3] == b"\xff\xd8\xff":  # JPEG
        return True
    if head[:8] == b"\x89PNG\r\n\x1a\n":  # PNG
        return True
    if head[:4] == b"GIF8":  # GIF
        return True
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":  # WEBP
        return True
    return False
