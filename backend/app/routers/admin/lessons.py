from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...deps import get_current_admin
from ...models import Language, Lesson, User
from ...schemas import LessonOut

from .common import get_db

router = APIRouter()


@router.post("/lessons", response_model=LessonOut)
def create_lesson(data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    language = str(data.get("language", "")).lower()
    title = str(data.get("title", "").strip())
    if not language or not title:
        raise HTTPException(status_code=400, detail="language and title are required")

    lang_obj = db.get(Language, language)
    if not lang_obj:
        raise HTTPException(status_code=400, detail="Language does not exist")

    provided_order = data.get("order_index")
    if provided_order is not None:
        order_index = int(provided_order)
    else:
        last = db.execute(select(Lesson).where(Lesson.language == language).order_by(Lesson.order_index.desc())).scalars().first()
        order_index = (last.order_index + 1) if last else 1
    lesson = Lesson(language=language, language_id=language, title=title, order_index=order_index)
    db.add(lesson)
    db.flush()
    return lesson


@router.get("/lessons", response_model=list[LessonOut])
def list_lessons_admin(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return db.execute(select(Lesson).order_by(Lesson.language, Lesson.order_index)).scalars().all()


@router.get("/lessons/{lesson_id}/additional-info")
def get_lesson_additional_info(lesson_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return {"additional_info": lesson.additional_info or ""}


@router.put("/lessons/{lesson_id}/additional-info")
def update_lesson_additional_info(lesson_id: int, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    lesson.additional_info = data.get("additional_info", "")
    db.flush()
    return {"status": "updated"}


@router.put("/lessons/{lesson_id}")
def update_lesson(lesson_id: int, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    if "title" in data:
        lesson.title = str(data["title"]).strip()

    db.flush()
    return {"id": lesson.id, "title": lesson.title}


@router.post("/lessons/{lesson_id}/move")
def move_lesson(lesson_id: int, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    direction = data.get("direction")
    if direction not in ["up", "down"]:
        raise HTTPException(status_code=400, detail="Direction must be 'up' or 'down'")

    if direction == "up":
        adjacent = db.execute(
            select(Lesson)
            .where(Lesson.language == lesson.language)
            .where(Lesson.order_index < lesson.order_index)
            .order_by(Lesson.order_index.desc())
        ).scalars().first()
    else:
        adjacent = db.execute(
            select(Lesson)
            .where(Lesson.language == lesson.language)
            .where(Lesson.order_index > lesson.order_index)
            .order_by(Lesson.order_index.asc())
        ).scalars().first()

    if adjacent:
        temp = lesson.order_index
        lesson.order_index = adjacent.order_index
        adjacent.order_index = temp
        db.flush()

    return {"status": "moved", "direction": direction}


@router.delete("/lessons/{lesson_id}")
def delete_lesson(lesson_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    db.delete(lesson)
    db.flush()
    return {"status": "deleted"}
