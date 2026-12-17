from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select, func, or_, asc, desc, cast, String
from sqlalchemy.orm import Session

from ...access import get_user_language_ids, visible_lessons_condition
from ...deps import get_current_admin, get_current_user
from ...models import Language, Lesson, Task, Submission, User
from ...rating import apply_rating, compute_rating, effective_rating
from ...models import UserAchievement

from .common import get_db

router = APIRouter()


@router.get("/submissions/filter-options")
def submissions_filter_options(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Filter dropdown options for the submissions table.

    Only values that actually have at least one submission are returned.  The
    previous implementation derived these lists from the loaded rows; the
    server-side rewrite initially pulled them from every user/lesson, which made
    the dropdowns offer values that always produced an empty table (e.g. a class
    with no submissions) and looked like the filters were broken.
    """
    is_admin = current_user.role == "admin"

    classes_stmt = (
        select(User.user_class)
        .select_from(Submission)
        .join(User, User.id == Submission.user_id)
        .where(User.user_class.isnot(None), User.user_class != "")
        .group_by(User.user_class)
        .order_by(User.user_class)
    )
    lessons_stmt = (
        select(Lesson.id, Lesson.title, Language.name)
        .select_from(Submission)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .join(Language, Language.id == Lesson.language_id)
        .group_by(Lesson.id, Lesson.title, Language.name)
        .order_by(Language.name, Lesson.title)
    )
    if not is_admin:
        classes_stmt = classes_stmt.where(Submission.user_id == current_user.id)
        lessons_stmt = lessons_stmt.where(Submission.user_id == current_user.id)

    classes = db.execute(classes_stmt).scalars().all()
    lesson_rows = db.execute(lessons_stmt).all()

    return {
        "classes": [c for c in classes if c],
        # Lesson titles repeat across languages, so include the language to keep
        # the entries distinguishable.
        "lessons": [
            {"id": int(lid), "title": ltitle, "language": lname}
            for lid, ltitle, lname in lesson_rows
        ],
    }


@router.get("/submissions")
def list_submissions(
    user_name: str = "",
    status: str = "",
    user_class: str = "",
    lesson_id: str = "",
    search: str = "",
    sort_by: str = "created_at",
    order: str = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List submissions with server-side filtering, sorting and pagination.

    Previously the UI requested ``page_size=100000`` and filtered/sorted in the
    browser.  That forced SQLite to read and join every submission row (with
    their code/result blobs) on each keystroke, which spiked disk IOPS into the
    tens of thousands.  Filtering is now pushed into SQL and the page size is
    hard-capped, so a filter click costs a single indexed page read.
    """
    # Non-admin users may only view their own submissions.
    if current_user.role != "admin":
        user_name = current_user.username
        user_class = ""
        search = ""

    # Clamp instead of rejecting.  An older cached frontend build asks for
    # page_size=100000 as soon as any filter is touched; returning 422 there
    # made the whole filter row look dead (the client swallows the error).
    # Capping the page keeps the IOPS win while staying backward compatible.
    MAX_PAGE_SIZE = 200
    requested_page_size = page_size
    page_size = max(1, min(page_size, MAX_PAGE_SIZE))

    visible_lesson = visible_lessons_condition(current_user, get_user_language_ids(db, current_user))

    def _apply_filters(stmt):
        if visible_lesson is not None:
            stmt = stmt.where(visible_lesson)
        if current_user.role != "admin":
            stmt = stmt.where(Submission.user_id == current_user.id)
        if user_name:
            stmt = stmt.where(User.username == user_name)
        if status:
            stmt = stmt.where(Submission.status == status)
        if user_class:
            stmt = stmt.where(User.user_class == user_class)
        if lesson_id:
            try:
                stmt = stmt.where(Task.lesson_id == int(lesson_id))
            except ValueError:
                # Allow matching by lesson title as a fallback.
                stmt = stmt.where(Lesson.title == lesson_id)
        if search.strip():
            like = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    User.username.ilike(like),
                    User.full_name.ilike(like),
                    cast(Submission.id, String).ilike(like),
                )
            )
        return stmt

    # --- Total count ---------------------------------------------------
    # Count only the ids of the *filtered* set instead of wrapping the full
    # 4-table select (with code/result blobs) in a subquery.  This keeps the
    # count cheap and lets the engine use covering indexes.
    count_stmt = _apply_filters(
        select(func.count(func.distinct(Submission.id)))
        .select_from(Submission)
        .join(User, User.id == Submission.user_id)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
    )
    total = db.execute(count_stmt).scalar() or 0

    # --- Page of rows --------------------------------------------------
    sort_columns = {
        "id": Submission.id,
        "created_at": Submission.created_at,
        "status": Submission.status,
        "is_correct": Submission.is_correct,
        "user_name": User.username,
        "user_class": User.user_class,
        "lesson_title": Lesson.title,
        "task_title": Task.title,
    }
    sort_col = sort_columns.get(sort_by, Submission.created_at)
    # Always build a list: unpacking a bare expression with *order_by raises
    # "Operator 'getitem' is not supported" and returned HTTP 500.
    order_by = [asc(sort_col) if order == "asc" else desc(sort_col)]
    # Stable tie-breaker so pagination never skips/duplicates rows.
    if sort_col is not Submission.id:
        order_by.append(desc(Submission.id))

    data_stmt = _apply_filters(
        select(
            Submission.id.label("id"),
            User.username.label("user_name"),
            User.user_class.label("user_class"),
            Task.lesson_id.label("lesson_id"),
            Task.title.label("task_title"),
            Lesson.title.label("lesson_title"),
            Language.name.label("language"),
            Submission.task_id.label("task_id"),
            Submission.is_correct.label("is_correct"),
            Submission.result.label("result"),
            Submission.status.label("status"),
            Submission.code.label("code"),
            Submission.created_at.label("created_at"),
        )
        .select_from(Submission)
        .join(User, User.id == Submission.user_id)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .join(Language, Language.id == Lesson.language_id)
    )
    data_stmt = data_stmt.order_by(*order_by).offset((page - 1) * page_size).limit(page_size)

    rows = db.execute(data_stmt).all()
    out = []
    for row in rows:
        r = row._mapping
        out.append({
            "id": r["id"],
            "user_name": r["user_name"],
            "user_class": r["user_class"],
            "lesson_id": int(r["lesson_id"]),
            "lesson_title": r["lesson_title"],
            "language": r["language"],
            "task_id": r["task_id"],
            "task_title": r["task_title"],
            "is_correct": r["is_correct"],
            "result": r["result"],
            "status": r["status"] or "completed",
            "code": r["code"],
            "created_at": r["created_at"],
        })
    return {"data": out, "total": total, "page": page, "page_size": page_size}


@router.get("/submissions/pending")
def list_pending_submissions(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """List submissions awaiting review, oldest first.

    Served by the ``(status, created_at)`` composite index so the engine walks
    the pending rows directly instead of scanning the whole submissions table.
    """
    page_size = max(1, min(page_size, 200))
    stmt = (
        select(Submission, User.username, Task.title.label('task_title'), Task.description.label('task_description'), Lesson.title.label('lesson_title'))
        .join(User, User.id == Submission.user_id)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .where(Submission.status == "pending")
        .order_by(Submission.created_at.asc(), Submission.id.asc())
    )
    rows = db.execute(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    out = []
    for s, user_name_val, task_title, task_description, lesson_title in rows:
        out.append({
            "id": s.id,
            "user_name": user_name_val,
            "lesson_title": lesson_title,
            "task_title": task_title,
            "task_description": task_description,
            "code": s.code,
            "created_at": s.created_at,
        })
    return out


@router.post("/submissions/{submission_id}/review")
def review_submission(submission_id: int, data: dict, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    submission = db.get(Submission, submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    is_correct = data.get("is_correct", False)
    comment = data.get("comment", "")

    author = db.get(User, submission.user_id)
    # Baseline is recomputed with the same algorithm as the "after" value, so
    # the delta describes this review only. Reading the stored ``user.rating``
    # would leak any pre-existing drift (e.g. task ratings edited without a
    # recompute) into the admin's toast.
    rating_before = compute_rating(db, submission.user_id).rating if author else 0

    submission.is_correct = is_correct
    submission.status = "completed"
    submission.result = comment if comment else ("Правильно" if is_correct else "Неправильно")

    db.flush()
    # A manual review changes correctness, so the author's rating must be recomputed.
    # Achievements unlocked by an offline review are queued for the student's next
    # visit (notified_at = NULL) instead of being swallowed.
    computation = apply_rating(
        db,
        submission.user_id,
        mark_notified=False,
        rating_before=rating_before,
    )
    return {
        "status": "reviewed",
        "is_correct": is_correct,
        "rating": effective_rating(author) if author else 0,
        "rating_delta": computation.rating_delta,
        "streak": computation.streak,
        "best_streak": computation.best_streak,
        "next_streak": computation.next_streak,
        "achievements_unlocked": [
            item.to_dict() for item in computation.achievements_unlocked
        ],
    }


@router.delete("/submissions/{submission_id}")
def delete_submission(submission_id: int, current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    submission = db.get(Submission, submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    user_id = submission.user_id
    db.delete(submission)
    db.flush()
    apply_rating(db, user_id, mark_notified=True)
    return {"status": "deleted"}


@router.get("/export/submissions.csv")
def export_submissions_csv(current_user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    import io, csv

    def generate():
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["id", "user_id", "task_id", "is_correct", "result", "created_at"])
        yield buf.getvalue()
        buf.seek(0)
        buf.truncate(0)
        stmt = select(Submission).order_by(Submission.created_at)
        for r in db.execute(stmt).scalars().all():
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow([r.id, r.user_id, r.task_id, int(r.is_correct), r.result or "", r.created_at.isoformat()])
            yield buf.getvalue()

    return StreamingResponse(
        generate(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=submissions.csv"},
    )
