from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, delete, or_, asc, desc, insert, case
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from ...auth import get_password_hash
from ...deps import get_current_admin
from ...models import Language, Submission, User, UserAchievement, user_languages
from ...rating import recompute_all_ratings
from ...schemas import UserOut, UserCreate, UserUpdate, UserLanguageAssign, UserLanguageOut

from .common import get_db

router = APIRouter()


class PasswordReset(BaseModel):
    password: str = Field(min_length=4)


@router.get("/users", response_model=list[UserOut])
def list_users(
    search: str = "",
    sort_by: str = "created_at",
    order: str = "desc",
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    stmt = select(User)

    if search:
        needle = search.casefold()
        users_all = db.execute(stmt).scalars().all()
        filtered = [
            u for u in users_all
            if needle in (u.username or "").casefold()
            or needle in (u.full_name or "").casefold()
            or needle in (u.user_class or "").casefold()
        ]
        reverse = order != "asc"
        key_map = {
            "id": lambda u: u.id,
            "username": lambda u: (u.username or "").casefold(),
            "full_name": lambda u: (u.full_name or "").casefold(),
            "role": lambda u: u.role,
            "is_active": lambda u: u.is_active,
            "created_at": lambda u: u.created_at,
            "rating": lambda u: (u.rating or 0) + (u.rating_bonus or 0),
            "user_class": lambda u: (u.user_class or "").casefold(),
        }
        filtered.sort(key=key_map.get(sort_by, key_map["created_at"]), reverse=reverse)
        return filtered

    sort_columns = {
        "id": User.id,
        "username": User.username,
        "full_name": User.full_name,
        "role": User.role,
        "is_active": User.is_active,
        "created_at": User.created_at,
        "rating": (User.rating + User.rating_bonus),
        "user_class": User.user_class,
    }
    column = sort_columns.get(sort_by, User.created_at)
    if order == "asc":
        stmt = stmt.order_by(asc(column))
    else:
        stmt = stmt.order_by(desc(column))

    return db.execute(stmt).scalars().all()


@router.post("/users", response_model=UserOut)
def create_user(payload: UserCreate, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    # Check if username already exists
    existing = db.execute(select(User).where(User.username == payload.username)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    hashed_password = get_password_hash(payload.password)
    user = User(
        username=payload.username,
        hashed_password=hashed_password,
        full_name=payload.full_name,
        role=payload.role,
        user_class=payload.user_class,
    )
    db.add(user)
    db.flush()
    return user


@router.put("/users/{user_id}/reset-password")
def reset_user_password(user_id: int, payload: PasswordReset, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.hashed_password = get_password_hash(payload.password)
    db.flush()
    return {"status": "password_reset"}


@router.put("/users/{user_id}/status")
def toggle_user_status(user_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Guard against an admin deactivating their own account (self-lockout)
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own account")

    # Guard against deactivating the last active admin
    if user.role == "admin" and user.is_active:
        other_active_admins = db.execute(
            select(func.count())
            .select_from(User)
            .where(User.role == "admin", User.is_active == True, User.id != user.id)
        ).scalar()
        if not other_active_admins:
            raise HTTPException(status_code=400, detail="Cannot deactivate the last active admin")

    user.is_active = not user.is_active
    db.flush()
    return {"status": "activated" if user.is_active else "blocked", "is_active": user.is_active}


@router.delete("/users/{user_id}")
def delete_user(user_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Guard against an admin deleting their own account (self-lockout)
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")

    # Guard against deleting the last active admin
    if user.role == "admin":
        other_active_admins = db.execute(
            select(func.count())
            .select_from(User)
            .where(User.role == "admin", User.is_active == True, User.id != user.id)
        ).scalar()
        if not other_active_admins:
            raise HTTPException(status_code=400, detail="Cannot delete the last active admin")

    # Remove related submissions/achievements explicitly (the FK cascade should also handle this)
    db.execute(delete(Submission).where(Submission.user_id == user_id))
    db.execute(delete(UserAchievement).where(UserAchievement.user_id == user_id))
    db.delete(user)
    db.flush()
    return {"status": "deleted", "id": user_id}


@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, payload: UserUpdate, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Guard against an admin changing their own role or deactivating themselves.
    if user.id == current_user.id:
        if payload.role is not None and payload.role != user.role:
            raise HTTPException(status_code=400, detail="Cannot change your own role")
        if payload.is_active is False:
            raise HTTPException(status_code=400, detail="Cannot deactivate your own account")

    if payload.username is not None:
        existing = db.execute(select(User).where(User.username == payload.username, User.id != user_id)).scalar_one_or_none()
        if existing:
            raise HTTPException(status_code=400, detail="Username already exists")

    # Guard against removing the last active admin.
    if (payload.role == "user" or payload.is_active is False) and user.role == "admin" and user.is_active:
        other_active_admins = db.execute(
            select(func.count())
            .select_from(User)
            .where(User.role == "admin", User.is_active == True, User.id != user.id)
        ).scalar()
        if not other_active_admins:
            raise HTTPException(status_code=400, detail="Cannot remove the last active admin")

    if payload.full_name is not None:
        user.full_name = payload.full_name
    if payload.username is not None:
        user.username = payload.username
    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.rating_bonus is not None:
        user.rating_bonus = int(payload.rating_bonus)
    if payload.user_class is not None:
        user.user_class = payload.user_class

    db.flush()
    return user


@router.get("/users/{user_id}/languages", response_model=UserLanguageOut)
def get_user_languages(
    user_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    language_ids = list(
        db.execute(
            select(user_languages.c.language_id)
            .where(user_languages.c.user_id == user_id)
            .order_by(user_languages.c.language_id)
        )
        .scalars()
        .all()
    )
    return UserLanguageOut(user_id=user_id, language_ids=language_ids)


@router.put("/users/{user_id}/languages", response_model=UserLanguageOut)
def set_user_languages(
    user_id: int,
    payload: UserLanguageAssign,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role != "user":
        raise HTTPException(status_code=400, detail="Languages can only be assigned to students")

    language_ids = list(dict.fromkeys(payload.language_ids))
    if language_ids:
        existing = db.execute(select(Language.id).where(Language.id.in_(language_ids))).scalars().all()
        missing = set(language_ids) - set(existing)
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown language ids: {', '.join(sorted(missing))}",
            )

    db.execute(delete(user_languages).where(user_languages.c.user_id == user_id))
    for language_id in language_ids:
        db.execute(insert(user_languages).values(user_id=user_id, language_id=language_id))
    db.flush()
    return UserLanguageOut(user_id=user_id, language_ids=language_ids)


@router.post("/recompute-ratings")
def recompute_ratings(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Recompute achievements and rating for every user (e.g. after bulk task changes)."""
    summary = recompute_all_ratings(db, mark_notified=True)
    return {"status": "recomputed", **summary}
