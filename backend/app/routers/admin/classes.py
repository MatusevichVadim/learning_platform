from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, delete, insert
from sqlalchemy.orm import Session

from ...deps import get_current_admin
from ...models import User, teacher_classes
from ...schemas import UserOut

from .common import get_db

router = APIRouter()


@router.get("/teachers", response_model=list[UserOut])
def list_teachers(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """List all users with the 'teacher' role."""
    return db.execute(select(User).where(User.role == "teacher").order_by(User.created_at.desc())).scalars().all()


@router.get("/classes")
def list_all_classes(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """List all distinct user_class values that exist in the system."""
    classes = db.execute(
        select(func.distinct(User.user_class)).where(User.user_class.isnot(None))
    ).scalars().all()
    return [{"user_class": c} for c in classes]


@router.get("/teachers/{teacher_id}/classes")
def get_teacher_classes(teacher_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Get the list of classes assigned to a teacher."""
    teacher = db.get(User, teacher_id)
    if not teacher or teacher.role != "teacher":
        raise HTTPException(status_code=404, detail="Teacher not found")
    rows = db.execute(
        select(teacher_classes.c.user_class).where(teacher_classes.c.teacher_id == teacher_id)
    ).scalars().all()
    return {"classes": list(rows)}


@router.post("/teachers/{teacher_id}/classes")
def assign_class_to_teacher(teacher_id: int, payload: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Assign a class to a teacher."""
    teacher = db.get(User, teacher_id)
    if not teacher or teacher.role != "teacher":
        raise HTTPException(status_code=404, detail="Teacher not found")

    user_class = payload.get("user_class", "")
    if not user_class:
        raise HTTPException(status_code=400, detail="user_class is required")

    existing = db.execute(
        select(teacher_classes).where(
            teacher_classes.c.teacher_id == teacher_id,
            teacher_classes.c.user_class == user_class,
        )
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Class already assigned to this teacher")

    db.execute(
        insert(teacher_classes).values(teacher_id=teacher_id, user_class=user_class)
    )
    db.flush()
    return {"status": "assigned", "teacher_id": teacher_id, "user_class": user_class}


@router.delete("/teachers/{teacher_id}/classes/{user_class}")
def unassign_class_from_teacher(teacher_id: int, user_class: str, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Remove a class assignment from a teacher."""
    teacher = db.get(User, teacher_id)
    if not teacher or teacher.role != "teacher":
        raise HTTPException(status_code=404, detail="Teacher not found")

    result = db.execute(
        delete(teacher_classes).where(
            teacher_classes.c.teacher_id == teacher_id,
            teacher_classes.c.user_class == user_class,
        )
    )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Class not assigned to this teacher")
    db.flush()
    return {"status": "unassigned", "teacher_id": teacher_id, "user_class": user_class}
