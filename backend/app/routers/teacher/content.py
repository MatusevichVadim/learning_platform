from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...deps import get_current_teacher, get_db
from ...models import User, Language, Lesson, Task, Submission
from ...schemas import LessonOut, TaskOut

from .common import _get_teacher_class_list

router = APIRouter()


@router.get("/languages", response_model=list[dict])
def list_languages_teacher(current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    languages = db.execute(select(Language).order_by(Language.created_at)).scalars().all()
    return [{"id": lang.id, "name": lang.name, "image_url": lang.image_url} for lang in languages]


@router.get("/lessons", response_model=list[LessonOut])
def list_lessons_teacher(language: str, page: int = 1, page_size: int = 50, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    offset = (page - 1) * page_size
    stmt = select(Lesson).where(Lesson.language_id == language).order_by(Lesson.order_index).offset(offset).limit(page_size)
    return db.execute(stmt).scalars().all()


@router.get("/lessons/{lesson_id}/tasks", response_model=list[TaskOut])
def list_tasks_teacher(lesson_id: int, page: int = 1, page_size: int = 50, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    offset = (page - 1) * page_size
    stmt = select(Task).where(Task.lesson_id == lesson_id).order_by(Task.order_index).offset(offset).limit(page_size)
    return db.execute(stmt).scalars().all()


@router.get("/tasks/{task_id}", response_model=TaskOut)
def get_task_teacher(task_id: int, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.get("/lessons/{lesson_id}", response_model=LessonOut)
def get_lesson_teacher(lesson_id: int, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson


@router.get("/lessons/{lesson_id}/status")
def lesson_status_teacher(lesson_id: int, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    """Teachers can view lesson status for any student in their classes."""
    classes = _get_teacher_class_list(current_user, db)
    if not classes:
        return {}

    tasks = db.execute(select(Task).where(Task.lesson_id == lesson_id).order_by(Task.order_index)).scalars().all()
    task_ids = [t.id for t in tasks]
    if not task_ids:
        return {}

    # Get all students in teacher's classes
    student_ids = db.execute(
        select(User.id).where(User.user_class.in_(classes), User.role == "user")
    ).scalars().all()

    if not student_ids:
        return {}

    # Fetch all submissions for all students in a single query (N+1 → 1).
    # Order by user_id, task_id, then created_at DESC so the first row for
    # each (user_id, task_id) pair is the latest submission.
    all_subs = db.execute(
        select(Submission)
        .where(
            Submission.user_id.in_(student_ids),
            Submission.task_id.in_(task_ids),
        )
        .order_by(Submission.user_id, Submission.task_id, Submission.created_at.desc(), Submission.id.desc())
    ).scalars().all()

    # Build latest submission per (user_id, task_id) in Python.
    latest_per_user: dict[int, dict[int, bool | None]] = {}
    for s in all_subs:
        user_latest = latest_per_user.setdefault(s.user_id, {})
        if s.task_id not in user_latest:
            if s.status == "pending":
                user_latest[s.task_id] = None
            else:
                user_latest[s.task_id] = s.is_correct

    result = {}
    for sid in student_ids:
        user_latest = latest_per_user.get(sid, {})
        result[str(sid)] = {str(k): user_latest.get(k, None) for k in task_ids}
    return result


@router.get("/lessons/{lesson_id}/additional-info")
def get_lesson_additional_info_teacher(lesson_id: int, current_user: User = Depends(get_current_teacher), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return {"additional_info": lesson.additional_info or ""}
