from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...models import User, teacher_classes


def _get_teacher_class_list(current_user: User, db: Session) -> list[str]:
    """Return the list of class names assigned to the teacher."""
    rows = db.execute(
        select(teacher_classes.c.user_class).where(teacher_classes.c.teacher_id == current_user.id)
    ).scalars().all()
    return list(rows)


def _get_managed_student(current_user: User, student_id: int, db: Session) -> User:
    classes = _get_teacher_class_list(current_user, db)
    student = db.get(User, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    if student.role != "user" or student.user_class not in classes:
        raise HTTPException(status_code=403, detail="Access denied to this student")
    return student
