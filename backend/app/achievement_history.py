"""History replay and condition evaluation for achievements."""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any, Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from .achievement_catalog import META_CODES
from .achievement_types import AchievementDef, Progress
from .models import Lesson, Submission, Task, UserAchievement

DISPLAY_OFFSET = timedelta(hours=3)


def _local_date(value: datetime) -> date:
    return (value + DISPLAY_OFFSET).date()


def _week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


@dataclass
class HistoryRow:
    submission_id: int
    task_id: int
    is_correct: bool
    status: str
    created_at: datetime
    task_rating: int
    lesson_id: int
    language_id: str
    task_kind: str


def load_history_rows(db: Session, user_id: int) -> list[HistoryRow]:
    rows = db.execute(
        select(
            Submission.id,
            Submission.task_id,
            Submission.is_correct,
            Submission.status,
            Submission.created_at,
            Task.rating,
            Task.lesson_id,
            Lesson.language_id,
            Task.kind,
        )
        .join(Task, Task.id == Submission.task_id)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .where(Submission.user_id == user_id)
        .order_by(Submission.created_at.asc(), Submission.id.asc())
    ).all()
    return [
        HistoryRow(
            submission_id=int(r[0]),
            task_id=int(r[1]),
            is_correct=bool(r[2]),
            status=str(r[3] or "completed"),
            created_at=r[4],
            task_rating=int(r[5] or 1),
            lesson_id=int(r[6]),
            language_id=str(r[7]),
            task_kind=str(r[8] or "quiz"),
        )
        for r in rows
    ]


@dataclass
class HistoryState:
    solved: dict[int, int] = field(default_factory=dict)  # task_id -> rating
    first_graded: dict[int, bool] = field(default_factory=dict)
    first_try_solved: set[int] = field(default_factory=set)
    solved_order: list[bool] = field(default_factory=list)
    streak: int = 0
    best_streak: int = 0
    error_count: int = 0
    last_error_at: datetime | None = None
    error_by_lesson: set[int] = field(default_factory=set)
    last_error_by_lesson: dict[int, datetime] = field(default_factory=dict)
    lesson_solved: Counter[int] = field(default_factory=Counter)
    lesson_first_try_solved: Counter[int] = field(default_factory=Counter)
    language_solved: Counter[str] = field(default_factory=Counter)
    rating_counts: Counter[int] = field(default_factory=Counter)
    quiz_solved: int = 0
    code_solved: int = 0
    weeks: set[date] = field(default_factory=set)
    max_week_streak: int = 0
    day_tasks: dict[date, set[int]] = field(default_factory=lambda: defaultdict(set))
    max_day_solved: int = 0
    week_tasks: dict[date, set[int]] = field(default_factory=lambda: defaultdict(set))
    week_bad: set[date] = field(default_factory=set)
    perfect_week_best: int = 0
    last_correct_day: date | None = None
    has_comeback: bool = False

    @property
    def solved_count(self) -> int:
        return len(self.solved)

    @property
    def hard_solved(self) -> int:
        return sum(1 for rating in self.solved.values() if rating >= 3)

    def add_week(self, week: date) -> None:
        if week in self.weeks:
            return
        self.weeks.add(week)
        ordered = sorted(self.weeks)
        best = 1
        run = 1
        for prev, cur in zip(ordered, ordered[1:]):
            if (cur - prev).days == 7:
                run += 1
            else:
                run = 1
            best = max(best, run)
        self.max_week_streak = max(self.max_week_streak, best)


# ---------------------------------------------------------------------------

def _lesson_id_of(defn: AchievementDef) -> int | None:
    raw = defn.condition_extra.get("lesson_id")
    try:
        return int(raw) if raw is not None else None
    except (TypeError, ValueError):
        return None


def _has_error_for(defn: AchievementDef, state: HistoryState) -> bool:
    if defn.condition_type in ("perfect_lesson", "lesson_solved"):
        lesson_id = _lesson_id_of(defn)
        if lesson_id is not None:
            return lesson_id in state.error_by_lesson
    return state.error_count > 0


def condition_status(
    defn: AchievementDef,
    state: HistoryState,
    lesson_totals: dict[int, int],
) -> tuple[bool, int, int]:
    """Вернуть (условие выполнено, текущий прогресс, цель)."""
    ctype = defn.condition_type
    target = max(1, int(defn.condition_target or 1))
    extra = defn.condition_extra or {}

    if ctype == "solved":
        current = min(state.solved_count, target)
        return state.solved_count >= target, current, target
    if ctype == "first_try":
        count = len(state.first_try_solved)
        return count >= target, min(count, target), target
    if ctype == "first_try_share":
        solved = state.solved_count
        pct = round(len(state.first_try_solved) / solved * 100) if solved else 0
        min_solved = int(extra.get("min_solved", 0) or 0)
        met = solved >= min_solved and solved > 0 and pct >= target
        return met, min(pct, target), target
    if ctype == "rating_at_least":
        min_rating = int(extra.get("min_rating", 3) or 3)
        count = sum(c for r, c in state.rating_counts.items() if r >= min_rating)
        return count >= target, min(count, target), target
    if ctype == "rating_exact":
        rating = int(extra.get("rating", 5) or 5)
        count = state.rating_counts.get(rating, 0)
        return count >= target, min(count, target), target
    if ctype == "streak_best":
        return state.best_streak >= target, min(state.best_streak, target), target
    if ctype == "solved_in_language":
        lang = str(extra.get("language_id", ""))
        count = state.language_solved.get(lang, 0)
        return count >= target, min(count, target), target
    if ctype == "languages_count":
        count = sum(1 for v in state.language_solved.values() if v > 0)
        return count >= target, min(count, target), target
    if ctype == "weeks_streak":
        return state.max_week_streak >= target, min(state.max_week_streak, target), target
    if ctype == "sessions":
        count = len(state.weeks)
        return count >= target, min(count, target), target
    if ctype == "solved_kind":
        kind = str(extra.get("kind", "quiz"))
        count = state.quiz_solved if kind == "quiz" else state.code_solved
        return count >= target, min(count, target), target
    if ctype == "kinds_both":
        a = state.quiz_solved if extra.get("kind_a", "quiz") == "quiz" else state.code_solved
        b = state.code_solved if extra.get("kind_b", "code") == "code" else state.quiz_solved
        return a >= target and b >= target, min(min(a, b), target), target
    if ctype == "perfect_week":
        return (
            state.perfect_week_best >= target,
            min(state.perfect_week_best, target),
            target,
        )
    if ctype == "max_per_day":
        return state.max_day_solved >= target, min(state.max_day_solved, target), target
    if ctype == "perfect_first":
        if state.error_count > 0:
            return False, min(len(state.first_try_solved), target), target
        met = len(state.solved) >= target and all(state.solved_order[:target])
        return met, min(len(state.first_try_solved), target), target
    if ctype == "zero_errors":
        met = state.error_count == 0 and state.solved_count >= target
        return met, min(state.solved_count, target), target
    if ctype == "perfect_lesson":
        lesson_id = _lesson_id_of(defn)
        total = lesson_totals.get(lesson_id or -1, int(extra.get("total") or target))
        target_value = max(1, total)
        if lesson_id is None or total <= 0:
            return False, 0, target_value
        error = lesson_id in state.error_by_lesson
        count = state.lesson_first_try_solved.get(lesson_id, 0)
        met = not error and count >= total
        return met, min(count, target_value), target_value
    if ctype == "comeback":
        return state.has_comeback, 1 if state.has_comeback else 0, 1
    if ctype == "lesson_solved":
        lesson_id = _lesson_id_of(defn)
        count = state.lesson_solved.get(lesson_id or -1, 0)
        return count >= target, min(count, target), target
    if ctype == "task_solved":
        task_id = extra.get("task_id")
        try:
            solved = int(task_id) in state.solved
        except (TypeError, ValueError):
            solved = False
        return solved, 1 if solved else 0, 1
    if ctype == "meta":
        return False, 0, target
    return False, 0, target


def _is_missed(defn: AchievementDef, state: HistoryState, earned: bool) -> bool:
    if earned or defn.mode != "missable":
        return False
    if defn.condition_type in ("perfect_first", "zero_errors"):
        return state.error_count > 0
    return _has_error_for(defn, state)


def _missed_at(defn: AchievementDef, state: HistoryState) -> datetime | None:
    if defn.condition_type in ("perfect_lesson", "lesson_solved"):
        lesson_id = _lesson_id_of(defn)
        if lesson_id is not None:
            return state.last_error_by_lesson.get(lesson_id)
    return state.last_error_at


def evaluate(
    state: HistoryState,
    catalog: list[AchievementDef],
    lesson_totals: dict[int, int],
    earned_rows: dict[str, UserAchievement],
) -> list[Progress]:
    """Оценить весь каталог. Возвращает Progress в порядке каталога."""
    results: dict[str, Progress] = {}

    def make_progress(
        defn: AchievementDef, earned: bool, missed: bool, current: int, target: int
    ) -> Progress:
        row = earned_rows.get(defn.code)
        stars_snapshot = int(row.stars) if row is not None else defn.stars
        return Progress(
            code=defn.code,
            category=defn.category,
            name=defn.name,
            description=defn.description,
            hint=defn.hint,
            icon=defn.icon,
            tier=defn.tier,
            stars=stars_snapshot,
            mode=defn.mode,
            is_secret=defn.is_secret,
            earned=earned,
            earned_at=row.earned_at if row is not None else None,
            missed=missed,
            missed_at=_missed_at(defn, state) if missed else None,
            current=current,
            target=target,
            condition_type=defn.condition_type,
        )

    non_meta = [d for d in catalog if d.code not in META_CODES]
    meta = [d for d in catalog if d.code in META_CODES]

    for defn in non_meta:
        row = earned_rows.get(defn.code)
        if row is not None:
            met, current, target = condition_status(defn, state, lesson_totals)
            results[defn.code] = make_progress(
                defn, True, False, target if not met else current, target
            )
            continue
        if defn.mode == "missable" and _is_missed(defn, state, False):
            _, current, target = condition_status(defn, state, lesson_totals)
            results[defn.code] = make_progress(defn, False, True, current, target)
            continue
        met, current, target = condition_status(defn, state, lesson_totals)
        results[defn.code] = make_progress(defn, met, False, current, target)

    earned_non_meta = sum(1 for item in results.values() if item.earned)
    for defn in meta:
        target = max(1, int(defn.condition_target or 1))
        row = earned_rows.get(defn.code)
        earned = row is not None or earned_non_meta >= target
        results[defn.code] = make_progress(
            defn, earned, False, min(earned_non_meta, target), target
        )

    return [results[d.code] for d in catalog if d.code in results]


def compute_trigger_times(
    rows: list[HistoryRow],
    catalog: list[AchievementDef],
    lesson_totals: dict[int, int],
    earned_rows: dict[str, UserAchievement],
) -> dict[str, datetime]:
    """Для backfill: момент, когда каждое достижение впервые закрыло критерий."""
    state = HistoryState()
    triggered: dict[str, datetime] = {}
    non_meta = [d for d in catalog if d.code not in META_CODES]
    meta = [d for d in catalog if d.code in META_CODES]
    preset_earned = {code for code in earned_rows}
    already_count = sum(
        1 for code in preset_earned if code not in META_CODES
    )

    for row in rows:
        if row.status == "pending":
            continue
        # Обновляем состояние одним шагом (дублируем логику replay для строки).
        _advance_state(state, row)
        if not row.is_correct:
            continue
        for defn in non_meta:
            if defn.code in triggered or defn.code in earned_rows:
                continue
            if defn.mode == "missable" and _is_missed(defn, state, False):
                continue
            met, _, _ = condition_status(defn, state, lesson_totals)
            if met:
                triggered[defn.code] = row.created_at

        earned_count = already_count + len(triggered)
        for defn in meta:
            if defn.code in triggered or defn.code in earned_rows:
                continue
            if earned_count >= int(defn.condition_target or 1):
                triggered[defn.code] = row.created_at
    return triggered


def _advance_state(state: HistoryState, row: HistoryRow) -> None:
    """Один шаг replay (без создания нового объекта состояния)."""
    if row.status == "pending":
        return
    if row.is_correct:
        if row.task_id not in state.first_graded:
            state.first_graded[row.task_id] = True
        new_solve = row.task_id not in state.solved
        if new_solve:
            first_try = state.first_graded.get(row.task_id, True)
            state.solved[row.task_id] = row.task_rating
            state.rating_counts[row.task_rating] += 1
            state.solved_order.append(first_try)
            if first_try:
                state.first_try_solved.add(row.task_id)
                state.lesson_first_try_solved[row.lesson_id] += 1
            state.lesson_solved[row.lesson_id] += 1
            state.language_solved[row.language_id] += 1
            if row.task_kind == "code":
                state.code_solved += 1
            else:
                state.quiz_solved += 1

        state.streak += 1
        state.best_streak = max(state.best_streak, state.streak)

        day = _local_date(row.created_at)
        if state.last_correct_day and (day - state.last_correct_day).days >= 21:
            state.has_comeback = True
        state.last_correct_day = day

        week = _week_start(day)
        state.add_week(week)
        week_set = state.week_tasks[week]
        week_set.add(row.task_id)
        if state.first_graded.get(row.task_id) is not True:
            state.week_bad.add(week)
        if week not in state.week_bad:
            state.perfect_week_best = max(state.perfect_week_best, len(week_set))

        day_set = state.day_tasks[day]
        day_set.add(row.task_id)
        state.max_day_solved = max(state.max_day_solved, len(day_set))
    else:
        state.streak = 0
        state.error_count += 1
        state.last_error_at = row.created_at
        state.error_by_lesson.add(row.lesson_id)
        state.last_error_by_lesson[row.lesson_id] = row.created_at
        if row.task_id not in state.first_graded:
            state.first_graded[row.task_id] = False
        state.week_bad.add(_week_start(_local_date(row.created_at)))


def replay(rows: Iterable[HistoryRow]) -> HistoryState:
    """Replay history through the single stepping implementation."""
    state = HistoryState()
    for row in rows:
        _advance_state(state, row)
    return state
