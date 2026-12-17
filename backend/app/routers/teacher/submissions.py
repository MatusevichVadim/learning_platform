from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, asc, desc
from sqlalchemy.orm import Session

from ...deps import get_current_teacher, get_db
from ...models import User, Language, Lesson, Task, Submission
from ...rating import apply_rating, compute_rating, effective_rating

from .common import _get_teacher_class_list

router = APIRouter()


@router.get("/results")
def get_results(
    class_filter: str = "",
    sort_by: str = "user_class",
    order: str = "asc",
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    """Return aggregated results for all students in the teacher's assigned classes.
    Supports sorting by class."""
    classes = _get_teacher_class_list(current_user, db)
    if not classes:
        return {"students": [], "classes": []}

    stmt = select(User).where(User.user_class.in_(classes), User.role == "user")

    if class_filter:
        stmt = stmt.where(User.user_class == class_filter)

    sort_columns = {
        "user_class": User.user_class,
        "username": User.username,
        "full_name": User.full_name,
        "rating": (User.rating + User.rating_bonus),
        "id": User.id,
    }
    column = sort_columns.get(sort_by, User.user_class)
    if order == "desc":
        stmt = stmt.order_by(desc(column))
    else:
        stmt = stmt.order_by(asc(column))

    users = db.execute(stmt).scalars().all()

    results = []
    for u in users:
        total_submissions = db.execute(
            select(func.count(Submission.id)).where(Submission.user_id == u.id)
        ).scalar() or 0
        correct_submissions = db.execute(
            select(func.count(Submission.id)).where(Submission.user_id == u.id, Submission.is_correct == True)
        ).scalar() or 0
        solved_tasks = db.execute(
            select(func.count(func.distinct(Submission.task_id))).where(Submission.user_id == u.id, Submission.is_correct == True)
        ).scalar() or 0
        success_rate = round((correct_submissions / total_submissions * 100), 1) if total_submissions else 0.0

        results.append({
            "id": u.id,
            "username": u.username,
            "full_name": u.full_name,
            "user_class": u.user_class,
            "is_active": u.is_active,
            "created_at": u.created_at,
            "rating": effective_rating(u),
            "total_submissions": total_submissions,
            "correct_submissions": correct_submissions,
            "solved_tasks": solved_tasks,
            "success_rate": success_rate,
        })

    return {
        "students": results,
        "classes": classes,
    }


@router.get("/submissions")
def list_submissions(
    class_filter: str = "",
    student_filter: str = "",
    lesson_filter: str = "",
    task_filter: str = "",
    status_filter: str = "",
    page: int = 1,
    page_size: int = 50,
    sort_by: str = "created_at",
    order: str = "desc",
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    """Return paginated submissions for all students in the teacher's assigned classes.
    Supports filtering by class, student, lesson, task, and status."""
    classes = _get_teacher_class_list(current_user, db)
    if not classes:
        return {"data": [], "total": 0, "page": page, "page_size": page_size}

    # Get student IDs in teacher's classes
    student_stmt = select(User.id).where(User.user_class.in_(classes), User.role == "user")
    if class_filter:
        student_stmt = student_stmt.where(User.user_class == class_filter)
    if student_filter:
        needle = student_filter.casefold()
        all_students = db.execute(student_stmt).scalars().all()
        filtered_ids = [u.id for u in all_students if needle in (u.username or "").casefold() or needle in (u.full_name or "").casefold()]
        student_stmt = select(User.id).where(User.id.in_(filtered_ids)) if filtered_ids else select(User.id).where(False)
    student_ids = db.execute(student_stmt).scalars().all()

    if not student_ids:
        return {"data": [], "total": 0, "page": page, "page_size": page_size}

    base_stmt = (
        select(
            Submission,
            User.username,
            User.full_name,
            User.user_class,
            Task.lesson_id,
            Task.title.label('task_title'),
            Lesson.title.label('lesson_title'),
            Language.name.label('language'),
        )
        .join(User, User.id == Submission.user_id)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .join(Language, Language.id == Lesson.language_id)
        .where(Submission.user_id.in_(student_ids))
    )

    if lesson_filter:
        like = f"%{lesson_filter}%"
        base_stmt = base_stmt.where(Lesson.title.ilike(like))
    if task_filter:
        like = f"%{task_filter}%"
        base_stmt = base_stmt.where(Task.title.ilike(like))
    if status_filter:
        base_stmt = base_stmt.where(Submission.status == status_filter)

    sort_columns = {
        "created_at": Submission.created_at,
        "username": User.username,
        "full_name": User.full_name,
        "user_class": User.user_class,
        "lesson_title": Lesson.title,
        "task_title": Task.title,
        "language": Language.name,
        "status": Submission.status,
        "is_correct": Submission.is_correct,
    }
    column = sort_columns.get(sort_by, Submission.created_at)
    if order == "desc":
        base_stmt = base_stmt.order_by(desc(column))
    else:
        base_stmt = base_stmt.order_by(asc(column))

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total = db.execute(count_stmt).scalar() or 0

    stmt = base_stmt.offset((page - 1) * page_size).limit(page_size)
    rows = db.execute(stmt).all()

    submissions = []
    for s, username, full_name, user_class, lesson_id, task_title, lesson_title, language in rows:
        status_val = getattr(s, 'status', 'completed')
        submissions.append({
            "id": s.id,
            "username": username,
            "full_name": full_name,
            "user_class": user_class,
            "lesson_id": int(lesson_id),
            "lesson_title": lesson_title,
            "language": language,
            "task_id": s.task_id,
            "task_title": task_title,
            "is_correct": s.is_correct,
            "result": s.result,
            "status": status_val,
            "code": s.code,
            "created_at": s.created_at,
        })

    return {
        "data": submissions,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/submissions/{submission_id}/review")
def review_submission(
    submission_id: int,
    data: dict,
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    """Allow teacher to review a submission (mark as correct/incorrect) for students in their classes."""
    classes = _get_teacher_class_list(current_user, db)
    if not classes:
        raise HTTPException(status_code=403, detail="No classes assigned")

    submission = db.get(Submission, submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    # Check if the submission belongs to a student in teacher's classes
    student = db.get(User, submission.user_id)
    if not student or student.role != "user" or student.user_class not in classes:
        raise HTTPException(status_code=403, detail="Access denied to this submission")

    is_correct = data.get("is_correct")
    if is_correct is None:
        raise HTTPException(status_code=400, detail="is_correct is required")

    comment = data.get("comment", "")
    # Same algorithm before and after the review, so the delta shows only what
    # this check changed (see the admin review endpoint for the rationale).
    rating_before = compute_rating(db, student.id).rating

    submission.is_correct = is_correct
    submission.status = "completed"
    if comment:
        # Store comment in result field if it's a dict, or append to existing result
        try:
            import json
            result_data = json.loads(submission.result) if submission.result else {}
            if isinstance(result_data, dict):
                result_data["teacher_comment"] = comment
                submission.result = json.dumps(result_data, ensure_ascii=False)
            else:
                submission.result = json.dumps({"result": submission.result, "teacher_comment": comment}, ensure_ascii=False)
        except:
            submission.result = json.dumps({"result": submission.result, "teacher_comment": comment}, ensure_ascii=False)

    # Recompute user rating: the review can change correctness, which changes the
    # rating and may unlock achievements. Queue student toasts for their next visit.
    computation = apply_rating(
        db,
        student.id,
        mark_notified=False,
        rating_before=rating_before,
    )

    db.flush()
    return {
        "status": "reviewed",
        "submission_id": submission_id,
        "is_correct": is_correct,
        "rating": effective_rating(student),
        "rating_delta": computation.rating_delta,
        "streak": computation.streak,
        "best_streak": computation.best_streak,
        "next_streak": computation.next_streak,
        "achievements_unlocked": [
            item.to_dict() for item in computation.achievements_unlocked
        ],
    }
