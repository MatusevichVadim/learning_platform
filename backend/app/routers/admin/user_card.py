from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ...access import get_user_language_ids
from ...deps import get_current_admin
from ...models import User
from ...stats import build_user_card

from .common import get_db

router = APIRouter()


@router.get("/users/{user_id}/card")
def get_user_card(
    user_id: int,
    search: str = "",
    sort_by: str = "created_at",
    order: str = "desc",
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Один расчёт на все роли: см. app/stats.py. Карточка показывает те же
    # языки, что доступны ученику, — иначе «начато уроков» занижается.
    language_ids = get_user_language_ids(db, user)
    return build_user_card(
        db,
        user,
        language_ids=language_ids,
        search=search,
        sort_by=sort_by,
        order=order,
    )
