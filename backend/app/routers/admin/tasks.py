from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, delete
from sqlalchemy.orm import Session
from pydantic import BaseModel

from ...deps import get_current_admin
from ...models import Lesson, Task, Submission, User
from ...achievements import recompute_user_progress
from ...schemas import TaskOut

from .common import get_db

router = APIRouter()


@router.get("/tasks", response_model=list[TaskOut])
def list_all_tasks(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return db.execute(select(Task).order_by(Task.id)).scalars().all()


@router.get("/tasks/{task_id}", response_model=TaskOut)
def get_task(task_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.put("/tasks/{task_id}", response_model=TaskOut)
def update_task(task_id: int, data: TaskOut, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.title = data.title
    task.description = data.description
    task.kind = data.kind
    task.test_spec = data.test_spec
    # Rating must be an integer between 1 and 5.
    if data.rating is not None:
        task.rating = max(1, min(5, int(data.rating)))
    db.flush()
    # Recompute the rating of every user who has submitted this task, since the
    # awarded points for solving it may have changed.
    affected = db.execute(
        select(func.distinct(Submission.user_id)).where(Submission.task_id == task.id)
    ).scalars().all()
    for uid in affected:
        recompute_user_progress(db, uid, mark_notified=False)
    return task


@router.post("/lessons/{lesson_id}/tasks", response_model=TaskOut)
def create_task(lesson_id: int, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    title = str(data.get("title", "Task"))
    description = str(data.get("description", ""))
    kind = str(data.get("kind", "quiz"))
    test_spec = data.get("test_spec")
    raw_rating = data.get("rating", 1)
    try:
        rating = max(1, min(5, int(raw_rating)))
    except (TypeError, ValueError):
        rating = 1

    last_task = db.execute(
        select(Task).where(Task.lesson_id == lesson_id).order_by(Task.order_index.desc())
    ).scalars().first()
    order_index = (last_task.order_index + 1) if last_task else 1

    task = Task(lesson_id=lesson_id, title=title, description=description, kind=kind, test_spec=json.dumps(test_spec) if isinstance(test_spec, (dict, list)) else test_spec, order_index=order_index, rating=rating)
    db.add(task)
    db.flush()
    return task


@router.post("/tasks", response_model=TaskOut)
def create_task_auto(data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson_id = data.get("lesson_id")
    lesson = db.get(Lesson, int(lesson_id)) if lesson_id else None
    language = str(data.get("language", "")).lower()
    if not lesson and not language:
        raise HTTPException(status_code=400, detail="lesson_id or language is required")
    if not lesson:
        lesson = db.execute(select(Lesson).where(Lesson.language == language).order_by(Lesson.order_index)).scalars().first()
    if not lesson:
        lesson = Lesson(language=language, title=f"{language.title()} Auto Lesson", order_index=1)
        db.add(lesson)
        db.flush()
    title = str(data.get("title", "Task"))
    description = str(data.get("description", ""))
    kind = str(data.get("kind", "quiz"))
    test_spec = data.get("test_spec")
    raw_rating = data.get("rating", 1)
    try:
        rating = max(1, min(5, int(raw_rating)))
    except (TypeError, ValueError):
        rating = 1

    last_task = db.execute(
        select(Task).where(Task.lesson_id == lesson.id).order_by(Task.order_index.desc())
    ).scalars().first()
    order_index = (last_task.order_index + 1) if last_task else 1

    task = Task(lesson_id=lesson.id, title=title, description=description, kind=kind, test_spec=json.dumps(test_spec) if isinstance(test_spec, (dict, list)) else test_spec, order_index=order_index, rating=rating)
    db.add(task)
    db.flush()
    return task


@router.delete("/tasks/{task_id}")
def delete_task(task_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    affected = db.execute(
        select(func.distinct(Submission.user_id)).where(Submission.task_id == task_id)
    ).scalars().all()
    db.execute(delete(Submission).where(Submission.task_id == task_id))
    db.delete(task)
    db.flush()
    for uid in affected:
        recompute_user_progress(db, uid, mark_notified=True)
    return {"status": "deleted"}


@router.post("/tasks/{task_id}/move")
def move_task(task_id: int, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    direction = data.get("direction")
    if direction not in ["up", "down"]:
        raise HTTPException(status_code=400, detail="Direction must be 'up' or 'down'")

    if direction == "up":
        adjacent = db.execute(
            select(Task)
            .where(Task.lesson_id == task.lesson_id)
            .where(Task.order_index < task.order_index)
            .order_by(Task.order_index.desc())
        ).scalars().first()
    else:
        adjacent = db.execute(
            select(Task)
            .where(Task.lesson_id == task.lesson_id)
            .where(Task.order_index > task.order_index)
            .order_by(Task.order_index.asc())
        ).scalars().first()

    if adjacent:
        temp = task.order_index
        task.order_index = adjacent.order_index
        adjacent.order_index = temp
        db.flush()

    return {"status": "moved", "direction": direction}


class TaskOrderItem(BaseModel):
    id: int
    order_index: int


@router.post("/tasks/reorder")
def reorder_tasks(
    data: list[TaskOrderItem],
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Persist a full reordering of tasks in a single transaction.

    Accepts a list of {id, order_index} and reassigns each task's order_index.
    This is the single source of truth for drag-and-drop reordering, so the
    frontend only needs to fire ONE request per drop instead of one per swap.
    """
    if not data:
        return {"status": "ok", "updated": 0}

    # Validate that every task exists and belongs to a single lesson.
    ids = [item.id for item in data]
    tasks = db.execute(
        select(Task).where(Task.id.in_(ids))
    ).scalars().all()
    found = {t.id: t for t in tasks}
    missing = [i for i in ids if i not in found]
    if missing:
        raise HTTPException(status_code=404, detail=f"Tasks not found: {missing}")

    lesson_ids = {t.lesson_id for t in tasks}
    if len(lesson_ids) > 1:
        raise HTTPException(status_code=400, detail="All reordered tasks must belong to the same lesson")

    for item in data:
        found[item.id].order_index = item.order_index

    db.commit()
    return {"status": "ok", "updated": len(data)}
