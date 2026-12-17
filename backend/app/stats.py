"""Единый расчёт статистики личной карточки.

Карточку ученика показывают три места: личный кабинет, админка и кабинет
учителя. Раньше в каждом месте был свой почти одинаковый запрос, из-за чего
цифры расходились (например, «успешность» и знаменатель прогресса уроков).
Теперь все три ручки вызывают :func:`build_user_card`.

Главные правила:

* «Решено задач» — число разных задач с хотя бы одним правильным ответом.
* «С первой попытки» — задача, у которой первый же проверенный ответ был
  правильным. Задачи, ожидающие проверки, в знаменатель не попадают.
* «Занятие» — календарная неделя, в которую ученик присылал решения. У детей
  одно занятие в неделю, поэтому серия считается в занятиях, а не в днях.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy import false, func, or_, select
from sqlalchemy.orm import Session

from .achievements import build_user_achievements
from .models import Language, Lesson, Submission, Task, User
from .rating import effective_rating

# Часовой пояс отображения (Europe/Minsk, UTC+3). То же смещение задано
# во frontend/src/utils/date.ts; при изменении правьте оба места.
DISPLAY_OFFSET = timedelta(hours=3)


def _local_date(value: datetime) -> date:
    """Дата занятия в часовом поясе отображения."""
    return (value + DISPLAY_OFFSET).date()


def _week_start(day: date) -> date:
    """Понедельник недели, к которой относится день."""
    return day - timedelta(days=day.weekday())


def _rate(part: int, whole: int) -> float:
    return round(part / whole * 100, 1) if whole else 0.0


def _consecutive_weeks(days: set[date]) -> int:
    """Сколько недель подряд идут до последней активной недели."""
    weeks = sorted({_week_start(day) for day in days})
    if not weeks:
        return 0
    streak = 1
    for previous, current in zip(weeks, weeks[1:]):
        streak = streak + 1 if (current - previous).days == 7 else 1
    return streak


def _load_submission_rows(
    db: Session, user_id: int, language_ids: list[str] | None
) -> list:
    """Все отправки ученика в хронологическом порядке (старые → новые)."""
    stmt = (
        select(
            Submission.id,
            Submission.task_id,
            Submission.is_correct,
            Submission.result,
            Submission.status,
            Submission.code,
            Submission.created_at,
            Task.title.label("task_title"),
            Task.kind,
            Task.lesson_id,
            Lesson.title.label("lesson_title"),
            Language.name.label("language"),
        )
        .select_from(Submission)
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .join(Language, Language.id == Lesson.language_id)
        .where(Submission.user_id == user_id)
        .order_by(Submission.created_at.asc(), Submission.id.asc())
    )
    if language_ids is not None:
        stmt = stmt.where(
            Lesson.language_id.in_(language_ids) if language_ids else false()
        )
    return db.execute(stmt).all()


def _build_task_states(rows: list) -> dict[int, dict]:
    """Свернуть отправки в состояние «одна задача — одна строка»."""
    states: dict[int, dict] = {}
    for row in rows:
        state = states.get(row.task_id)
        if state is None:
            state = {
                "task_id": row.task_id,
                "task_title": row.task_title,
                "kind": row.kind,
                "lesson_id": int(row.lesson_id),
                "lesson_title": row.lesson_title,
                "language": row.language,
                "attempts": 0,
                "solved": False,
                "first_graded_correct": None,
                "has_pending": False,
                "latest": row,
                "days": set(),
            }
            states[row.task_id] = state

        state["attempts"] += 1
        if row.is_correct:
            state["solved"] = True
        # Первый именно проверенный ответ определяет «с первой попытки».
        if row.status != "pending" and state["first_graded_correct"] is None:
            state["first_graded_correct"] = bool(row.is_correct)
        if row.status == "pending":
            state["has_pending"] = True
        state["latest"] = row
        state["days"].add(_local_date(row.created_at))

    return states


def _task_metrics(states: list[dict]) -> dict:
    """Метрики по набору задач (за всё время или за одно занятие)."""
    attempted = len(states)
    solved = sum(1 for state in states if state["solved"])
    graded = sum(1 for state in states if state["first_graded_correct"] is not None)
    first_try = sum(1 for state in states if state["first_graded_correct"] is True)
    return {
        "attempted_tasks": attempted,
        "solved_tasks": solved,
        "graded_tasks": graded,
        "first_try_solved": first_try,
        "first_try_rate": _rate(first_try, graded),
    }


def _build_last_session(rows: list) -> dict | None:
    """Итоги последнего дня, когда ученик присылал решения."""
    if not rows:
        return None

    last_day = max(_local_date(row.created_at) for row in rows)
    day_rows = [row for row in rows if _local_date(row.created_at) == last_day]
    day_tasks: dict[int, dict] = {}
    for row in day_rows:
        state = day_tasks.get(row.task_id)
        if state is None:
            state = {
                "solved": False,
                "first_graded_correct": None,
            }
            day_tasks[row.task_id] = state
        if row.is_correct:
            state["solved"] = True
        if row.status != "pending" and state["first_graded_correct"] is None:
            state["first_graded_correct"] = bool(row.is_correct)

    metrics = _task_metrics(list(day_tasks.values()))
    lessons = sorted({row.lesson_title for row in day_rows})
    latest = day_rows[-1]

    return {
        "date": last_day.isoformat(),
        "lesson_title": latest.lesson_title,
        "lessons": lessons,
        "lessons_count": len(lessons),
        **metrics,
        "correct_answers": sum(1 for row in day_rows if row.is_correct),
        "total_answers": len(day_rows),
    }


def _build_lesson_progress(
    db: Session, states: dict[int, dict], language_ids: list[str] | None
) -> tuple[list[dict], int]:
    """Прогресс по урокам с честным знаменателем (все задачи урока)."""
    by_lesson: dict[int, list[dict]] = defaultdict(list)
    for state in states.values():
        by_lesson[state["lesson_id"]].append(state)

    lesson_ids = list(by_lesson)
    # Сколько задач каждого типа в уроке — знаменатель для «код/тесты».
    totals: dict[int, dict[str, int]] = {}
    order_index: dict[int, int] = {}
    if lesson_ids:
        rows = db.execute(
            select(
                Task.lesson_id,
                Task.kind,
                func.count(Task.id),
                Lesson.order_index,
            )
            .join(Lesson, Lesson.id == Task.lesson_id)
            .where(Task.lesson_id.in_(lesson_ids))
            .group_by(Task.lesson_id, Task.kind, Lesson.order_index)
        ).all()
        for lesson_id, kind, count, order in rows:
            bucket = totals.setdefault(int(lesson_id), {})
            bucket[kind] = bucket.get(kind, 0) + int(count)
            order_index[int(lesson_id)] = int(order)

    progress = []
    for lesson_id, lesson_states in by_lesson.items():
        metrics = _task_metrics(lesson_states)
        last_day = max(max(state["days"]) for state in lesson_states)
        kind_totals = totals.get(lesson_id, {})
        progress.append(
            {
                "lesson_id": lesson_id,
                "lesson_title": lesson_states[0]["lesson_title"],
                "language": lesson_states[0]["language"],
                "order_index": order_index.get(lesson_id, 0),
                "total_tasks": sum(kind_totals.values()) or metrics["attempted_tasks"],
                "total_code_tasks": kind_totals.get("code", 0),
                "total_quiz_tasks": kind_totals.get("quiz", 0),
                "solved_code_tasks": sum(
                    1
                    for state in lesson_states
                    if state["solved"] and state["kind"] == "code"
                ),
                "solved_quiz_tasks": sum(
                    1
                    for state in lesson_states
                    if state["solved"] and state["kind"] == "quiz"
                ),
                "last_activity": last_day.isoformat(),
                **metrics,
            }
        )

    # Сначала недавние уроки — так родителю понятнее, что происходит сейчас.
    progress.sort(key=lambda item: (item["last_activity"], item["lesson_title"]), reverse=True)

    lessons_total_stmt = (
        select(func.count(func.distinct(Lesson.id)))
        .select_from(Lesson)
        .join(Task, Task.lesson_id == Lesson.id)
    )
    if language_ids is not None:
        lessons_total_stmt = lessons_total_stmt.where(
            Lesson.language_id.in_(language_ids) if language_ids else false()
        )
    lessons_total = db.execute(lessons_total_stmt).scalar() or 0
    return progress, lessons_total


def _build_languages_progress(lesson_progress: list[dict]) -> dict[str, dict]:
    languages: dict[str, dict] = {}
    for item in lesson_progress:
        bucket = languages.setdefault(
            item["language"],
            {
                "solved": 0,
                "total": 0,
                "first_try": 0,
                "solved_code": 0,
                "solved_quiz": 0,
                "total_code": 0,
                "total_quiz": 0,
            },
        )
        bucket["solved"] += item["solved_tasks"]
        bucket["total"] += item["total_tasks"]
        bucket["first_try"] += item["first_try_solved"]
        bucket["solved_code"] += item["solved_code_tasks"]
        bucket["solved_quiz"] += item["solved_quiz_tasks"]
        bucket["total_code"] += item["total_code_tasks"]
        bucket["total_quiz"] += item["total_quiz_tasks"]
    return languages


def _build_submissions(states: dict[int, dict], search: str, sort_by: str, order: str) -> list[dict]:
    """Одна строка на задачу; повторные попытки показаны числом."""
    needle = search.casefold().strip()
    rows = []
    for state in states.values():
        latest = state["latest"]
        if needle and not any(
            needle in str(value).casefold()
            for value in (state["lesson_title"], state["task_title"], state["language"])
        ):
            continue
        pending_only = state["has_pending"] and not state["solved"]
        rows.append(
            {
                "id": latest.id,
                "lesson_id": state["lesson_id"],
                "lesson_title": state["lesson_title"],
                "language": state["language"],
                "task_id": state["task_id"],
                "task_title": state["task_title"],
                "kind": state["kind"],
                "is_correct": state["solved"],
                "first_try_correct": state["first_graded_correct"] is True,
                "attempts": state["attempts"],
                "result": latest.result,
                "status": "pending" if pending_only else "completed",
                "code": latest.code,
                "created_at": latest.created_at,
            }
        )

    keys = {
        "created_at": lambda item: item["created_at"],
        "lesson_title": lambda item: item["lesson_title"].casefold(),
        "task_title": lambda item: item["task_title"].casefold(),
        "status": lambda item: item["status"],
        "language": lambda item: (item["language"] or "").casefold(),
    }
    rows.sort(key=keys.get(sort_by, keys["created_at"]), reverse=order != "asc")
    return rows


def _build_user_block(db: Session, user: User) -> dict:
    rank = None
    if user.role == "user":
        rating = effective_rating(user)
        better = db.execute(
            select(func.count(User.id)).where(
                User.role == "user",
                User.is_active.is_(True),
                or_(
                    func.coalesce(User.rating, 0) + func.coalesce(User.rating_bonus, 0) > rating,
                    (
                        (func.coalesce(User.rating, 0) + func.coalesce(User.rating_bonus, 0) == rating)
                        & (User.id > user.id)
                    ),
                ),
            )
        ).scalar() or 0
        rank = better + 1

    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at,
        "rating": effective_rating(user),
        "rating_bonus": user.rating_bonus or 0,
        "user_class": user.user_class,
        "rank": rank,
    }


def build_user_card(
    db: Session,
    user: User,
    *,
    language_ids: list[str] | None = None,
    search: str = "",
    sort_by: str = "created_at",
    order: str = "desc",
) -> dict:
    """Собрать карточку ученика.

    ``language_ids=None`` — показать все языки (админ и учитель).
    Список языков — ограничить видимыми языками ученика (личный кабинет).
    """
    rows = _load_submission_rows(db, user.id, language_ids)
    states = _build_task_states(rows)

    all_states = list(states.values())
    metrics = _task_metrics(all_states)
    all_days = {_local_date(row.created_at) for row in rows}
    lesson_progress, lessons_total = _build_lesson_progress(db, states, language_ids)
    last_session = _build_last_session(rows)

    stats = {
        "total_submissions": len(rows),
        "correct_submissions": sum(1 for row in rows if row.is_correct),
        "pending_submissions": sum(1 for row in rows if row.status == "pending"),
        **metrics,
        "solved_code_tasks": sum(
            1 for state in all_states if state["solved"] and state["kind"] == "code"
        ),
        "solved_quiz_tasks": sum(
            1 for state in all_states if state["solved"] and state["kind"] == "quiz"
        ),
        "attempted_code_tasks": sum(1 for state in all_states if state["kind"] == "code"),
        "attempted_quiz_tasks": sum(1 for state in all_states if state["kind"] == "quiz"),
        "lessons_started": len(lesson_progress),
        "lessons_total": lessons_total,
        "sessions_count": len({_week_start(day) for day in all_days}),
        "streak_weeks": _consecutive_weeks(all_days),
    }

    achievement_data = build_user_achievements(db, user.id)

    return {
        "user": _build_user_block(db, user),
        "stats": stats,
        "last_session": last_session,
        "submissions": _build_submissions(states, search, sort_by, order),
        "lesson_progress": lesson_progress,
        "languages_progress": _build_languages_progress(lesson_progress),
        "achievements": achievement_data["achievements"],
        "streak": achievement_data["streak"],
    }
