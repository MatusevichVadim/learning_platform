from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, insert, delete
from sqlalchemy.orm import Session

from ...deps import get_current_teacher, get_db
from ...models import User, teacher_classes
from ...schemas import TeacherClassAssign

from .common import _get_teacher_class_list

router = APIRouter()


@router.get("/classes", response_model=list[str])
def get_assigned_classes(current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    return _get_teacher_class_list(current_user, db)


@router.post("/classes")
def assign_class(payload: TeacherClassAssign, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    existing = db.execute(
        select(teacher_classes).where(
            teacher_classes.c.teacher_id == current_user.id,
            teacher_classes.c.user_class == payload.user_class,
        )
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Class already assigned to this teacher")
    db.execute(
        insert(teacher_classes).values(teacher_id=current_user.id, user_class=payload.user_class)
    )
    db.flush()
    return {"status": "assigned", "user_class": payload.user_class}


@router.delete("/classes/{user_class}")
def unassign_class(user_class: str, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    result = db.execute(
        delete(teacher_classes).where(
            teacher_classes.c.teacher_id == current_user.id,
            teacher_classes.c.user_class == user_class,
        )
    )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Class not assigned to this teacher")
    db.flush()
    return {"status": "unassigned", "user_class": user_class}
