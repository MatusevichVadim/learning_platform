from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, asc, desc
from sqlalchemy.orm import Session

from ..access import ensure_lesson_access, get_user_language_ids, visible_lessons_condition
from ..achievements import ack_achievements, get_streak_summary, pending_achievements
from ..models import Submission, Task, Lesson, User
from ..schemas import ProfileSummary, SubmissionDetail
from ..stats import build_user_card
from ..deps import get_current_user, get_db

router = APIRouter(tags=["profile"])


@router.get("/card")
def get_card(
    search: str = "",
    sort_by: str = "created_at",
    order: str = "desc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Один расчёт на все роли: см. app/stats.py.
    language_ids = get_user_language_ids(db, current_user)
    return build_user_card(
        db,
        current_user,
        language_ids=language_ids,
        search=search,
        sort_by=sort_by,
        order=order,
    )


@router.get("/summary", response_model=ProfileSummary)
def get_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Та же статистика, что и в карточке, — чтобы цифры не расходились.
    language_ids = get_user_language_ids(db, current_user)
    card = build_user_card(db, current_user, language_ids=language_ids)
    stats = card["stats"]

    return ProfileSummary(
        total_solved=stats["solved_tasks"],
        total_submissions=stats["total_submissions"],
        first_try_rate=stats["first_try_rate"],
        sessions_count=stats["sessions_count"],
        streak_weeks=stats["streak_weeks"],
        lessons_started=stats["lessons_started"],
        lessons_total=stats["lessons_total"],
        languages_progress=card["languages_progress"],
    )


@router.get("/achievements/pending")
def get_pending_achievements(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Новые достижения, которые ученик ещё не видел в тосте."""
    return pending_achievements(db, current_user.id)


@router.post("/achievements/ack")
def ack_pending_achievements(
    data: dict | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Отметить показанные тосты (идемпотентно, только свои строки)."""
    raw_codes = (data or {}).get("codes")
    codes = [str(code) for code in raw_codes] if isinstance(raw_codes, list) else None
    count = ack_achievements(db, current_user.id, codes)
    return {"status": "ok", "acked": count}


@router.get("/streak")
def get_streak(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Текущая и лучшая серия + шкала рубежей для виджета."""
    return get_streak_summary(db, current_user.id)


@router.get("/submissions")
def get_submissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    status: str | None = Query(None, description="Filter by status: accepted, wrong_answer, pending"),
    language: str | None = Query(None, description="Filter by language"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    language_ids = get_user_language_ids(db, current_user)
    visible_lesson = visible_lessons_condition(current_user, language_ids)
    base_stmt = (
        select(Submission, Task, Lesson)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .where(Submission.user_id == current_user.id, visible_lesson)
        .order_by(Submission.created_at.desc())
    )

    if status:
        if status == "accepted":
            base_stmt = base_stmt.where(Submission.is_correct == True)
        elif status == "wrong_answer":
            base_stmt = base_stmt.where(Submission.is_correct == False)
        elif status == "pending":
            base_stmt = base_stmt.where(Submission.status == "pending")

    if language:
        base_stmt = base_stmt.where(Lesson.language == language)

    # Count total
    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total = db.execute(count_stmt).scalar() or 0

    # Paginate
    stmt = base_stmt.offset((page - 1) * page_size).limit(page_size)
    rows = db.execute(stmt).all()

    out = []
    for s, task, lesson in rows:
        out.append({
            "id": s.id,
            "task_id": s.task_id,
            "task_title": task.title,
            "lesson_title": lesson.title,
            "language": lesson.language,
            "code": s.code,
            "answer": s.answer,
            "is_correct": s.is_correct,
            "result": s.result,
            "status": s.status,
            "created_at": s.created_at,
        })

    return {"data": out, "total": total, "page": page, "page_size": page_size}


@router.get("/submissions/{submission_id}", response_model=SubmissionDetail)
def get_submission_detail(
    submission_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = (
        select(Submission, Task, Lesson)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .where(Submission.id == submission_id)
        .where(Submission.user_id == current_user.id)
    )
    row = db.execute(stmt).first()
    if not row:
        raise HTTPException(status_code=404, detail="Submission not found")

    s, task, lesson = row
    ensure_lesson_access(db, current_user, lesson)
    return SubmissionDetail(
        id=s.id,
        task_id=s.task_id,
        task_title=task.title,
        lesson_title=lesson.title,
        language=lesson.language,
        code=s.code,
        answer=s.answer,
        is_correct=s.is_correct,
        result=s.result,
        status=s.status,
        created_at=s.created_at,
    )
