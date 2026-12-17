"""Achievement service layer: user cards, notifications, recomputation.

Catalog lives in ``achievement_catalog``, pure history replay in
``achievement_history``, DB helpers in ``achievement_store`` and retroactive
issuance in ``achievement_backfill``. This module exposes the stable API used
by routers, stats and rating.
"""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from .achievement_backfill import (
    BackfillUserReport,
    backfill_achievements,
    backfill_user,
)
from .achievement_catalog import (
    BUILTIN_STAR_SCALE,
    CATEGORY_LABELS,
    CATEGORY_ORDER,
    CUSTOM_CONDITION_TYPES,
    CUSTOM_CONDITION_TYPES_MAP,
    META_CODES,
    STREAK_MILESTONES,
    TIER_LABELS,
    _builtin_stars,
    _static_defs,
    condition_summary,
)
from .achievement_history import (
    DISPLAY_OFFSET,
    HistoryRow,
    HistoryState,
    _has_error_for,
    _is_missed,
    _missed_at,
    compute_trigger_times,
    condition_status,
    evaluate,
    load_history_rows,
    replay,
)
from .achievement_store import (
    _achievement_stars,
    _custom_defs_by_code,
    _custom_to_def,
    _lesson_totals,
    _load_earned_rows,
    _load_languages,
    _load_lessons,
    load_catalog,
)
from .achievement_types import (
    AchievementDef,
    Progress,
    ProgressResult,
    UnlockedAchievement,
)
from .models import CustomAchievement, User, UserAchievement


def _next_streak_info(
    catalog: list[AchievementDef], current_streak: int, earned_codes: set[str]
) -> dict[str, Any] | None:
    for defn in sorted(
        (d for d in catalog if d.category == "streak" and d.code.startswith("streak_")),
        key=lambda d: d.condition_target,
    ):
        if defn.code in earned_codes:
            continue
        target = int(defn.condition_target)
        return {
            "code": defn.code,
            "streak": target,
            "name": defn.name,
            "stars": defn.stars,
            "remaining": max(0, target - current_streak),
        }
    return None


def _streak_block(
    catalog: list[AchievementDef], state: HistoryState, earned_codes: set[str]
) -> dict[str, Any]:
    milestones = []
    for defn in sorted(
        (d for d in catalog if d.category == "streak" and d.code.startswith("streak_")),
        key=lambda d: d.condition_target,
    ):
        milestones.append(
            {
                "code": defn.code,
                "streak": int(defn.condition_target),
                "name": defn.name,
                "stars": defn.stars,
                "earned": defn.code in earned_codes,
            }
        )
    return {
        "current": state.streak,
        "best": state.best_streak,
        "milestones": milestones,
        "next": _next_streak_info(catalog, state.streak, earned_codes),
    }


def _skills_block(state: HistoryState) -> list[dict[str, Any]]:
    solved = state.solved_count
    first_try = len(state.first_try_solved)
    share = round(first_try / solved * 100) if solved else 0
    after_error = max(0, solved - first_try)
    hard = state.hard_solved

    def branch(
        code: str,
        name: str,
        value: int,
        thresholds: list[int],
        *,
        requires_solved: int = 0,
        unit: str = "",
    ) -> dict[str, Any]:
        level = 0
        if solved >= requires_solved:
            for threshold in thresholds:
                if value >= threshold:
                    level += 1
        next_target = thresholds[min(level, len(thresholds) - 1)]
        return {
            "code": code,
            "name": name,
            "level": level,
            "max_level": len(thresholds),
            "current": value,
            "target": next_target,
            "unit": unit,
        }

    return [
        branch("volume", "Объём", solved, [10, 25, 50, 100, 150], unit="задач"),
        branch(
            "precision",
            "Точность",
            share,
            [50, 60, 70, 80, 90],
            requires_solved=10,
            unit="%",
        ),
        branch("difficulty", "Сложность", hard, [1, 5, 10, 25, 50], unit="сложных"),
        branch("persistence", "Настойчивость", after_error, [1, 5, 15, 30, 60], unit="задач"),
        branch("rhythm", "Ритм", state.max_week_streak, [2, 3, 4, 6, 8], unit="недель"),
    ]


def _archived_progress(
    row: UserAchievement, defn: AchievementDef | None = None
) -> Progress:
    if defn is not None:
        return Progress(
            code=row.achievement_id,
            category=defn.category,
            name=defn.name,
            description=defn.description,
            hint=defn.hint,
            icon=defn.icon,
            tier=defn.tier,
            stars=int(row.stars or 0),
            mode=defn.mode,
            is_secret=False,
            earned=True,
            earned_at=row.earned_at,
            missed=False,
            missed_at=None,
            current=1,
            target=1,
        )
    return Progress(
        code=row.achievement_id,
        category="custom",
        name="Архивное достижение",
        description="Достижение было выдано раньше и осталось с тобой",
        hint="",
        icon="star",
        tier="common",
        stars=int(row.stars or 0),
        mode="normal",
        is_secret=False,
        earned=True,
        earned_at=row.earned_at,
        missed=False,
        missed_at=None,
        current=1,
        target=1,
    )


def build_user_achievements(db: Session, user_id: int) -> dict[str, Any]:
    """Блоки ``achievements`` и ``streak`` для stats.build_user_card."""
    catalog = load_catalog(db)
    lesson_totals = _lesson_totals(db)
    rows = load_history_rows(db, user_id)
    state = replay(rows)
    earned_rows = _load_earned_rows(db, user_id)
    progresses = evaluate(state, catalog, lesson_totals, earned_rows)

    known_codes = {defn.code for defn in catalog}
    items = [p.to_item() for p in progresses]
    archived_defs = _custom_defs_by_code(db, include_inactive=True)
    for code, row in earned_rows.items():
        if code not in known_codes:
            items.append(_archived_progress(row, archived_defs.get(code)).to_item())

    earned_items = [item for item in items if item["earned"]]
    earned_items.sort(
        key=lambda item: item["earned_at"] or datetime.min, reverse=True
    )
    recent = [
        {
            "code": item["code"],
            "name": item["name"],
            "description": item["description"],
            "icon": item["icon"],
            "tier": item["tier"],
            "stars": item["stars"],
            "earned_at": item["earned_at"],
            "category": item["category"],
        }
        for item in earned_items[:8]
    ]

    stars = _achievement_stars(db, user_id)
    earned_codes = set(earned_rows)
    streak = _streak_block(catalog, state, earned_codes)

    return {
        "achievements": {
            "earned": len(earned_rows),
            "total": len(items),
            "stars": stars,
            "recent": recent,
            "items": items,
            "skills": _skills_block(state),
            "categories": [
                {"code": code, "label": CATEGORY_LABELS[code]}
                for code in CATEGORY_ORDER
            ],
        },
        "streak": streak,
    }


def get_streak_summary(db: Session, user_id: int) -> dict[str, Any]:
    catalog = load_catalog(db)
    rows = load_history_rows(db, user_id)
    state = replay(rows)
    earned_rows = _load_earned_rows(db, user_id)
    return _streak_block(catalog, state, set(earned_rows))


def pending_achievements(db: Session, user_id: int) -> list[dict[str, Any]]:
    """Не показанные ученику тосты (notified_at IS NULL), старые → новые."""
    rows = db.execute(
        select(UserAchievement)
        .where(
            UserAchievement.user_id == user_id,
            UserAchievement.notified_at.is_(None),
        )
        .order_by(UserAchievement.earned_at.asc(), UserAchievement.achievement_id.asc())
    ).scalars().all()
    if not rows:
        return []

    catalog = {defn.code: defn for defn in load_catalog(db)}
    archived_defs = _custom_defs_by_code(db, include_inactive=True)
    out: list[dict[str, Any]] = []
    for row in rows:
        code = str(row.achievement_id)
        defn = catalog.get(code) or archived_defs.get(code)
        out.append(
            {
                "code": code,
                "name": defn.name if defn else "Достижение",
                "description": defn.description if defn else "",
                "hint": defn.hint if defn else "",
                "icon": defn.icon if defn else "star",
                "tier": defn.tier if defn else "common",
                "stars": int(row.stars or 0),
                "category": defn.category if defn else "custom",
                "mode": defn.mode if defn else "normal",
                "is_secret": bool(defn.is_secret) if defn else False,
                "earned_at": row.earned_at,
            }
        )
    return out


def ack_achievements(
    db: Session,
    user_id: int,
    codes: list[str] | None = None,
    *,
    now: datetime | None = None,
) -> int:
    """Отметить показанные тосты (идемпотентно, только свои строки)."""
    now = now or datetime.utcnow()
    stmt = select(UserAchievement).where(
        UserAchievement.user_id == user_id,
        UserAchievement.notified_at.is_(None),
    )
    if codes:
        stmt = stmt.where(UserAchievement.achievement_id.in_(codes))
    rows = db.execute(stmt).scalars().all()
    for row in rows:
        row.notified_at = now
    db.flush()
    return len(rows)


# ---------------------------------------------------------------------------
# Синхронизация и пересчёт
# ---------------------------------------------------------------------------

def recompute_user_progress(
    db: Session,
    user_id: int,
    *,
    rating_before: int | None = None,
    mark_notified: bool = True,
    now: datetime | None = None,
    catalog: list[AchievementDef] | None = None,
    lesson_totals: dict[int, int] | None = None,
) -> ProgressResult:
    """Единый пересчёт: база + выдача новых достижений + звёзды + rating."""
    user = db.get(User, user_id)
    if user is None:
        return ProgressResult(0, 0, 0, 0, 0, None, ())

    catalog = catalog if catalog is not None else load_catalog(db)
    lesson_totals = lesson_totals if lesson_totals is not None else _lesson_totals(db)
    rows = load_history_rows(db, user_id)
    state = replay(rows)
    earned_rows = _load_earned_rows(db, user_id)
    progresses = evaluate(state, catalog, lesson_totals, earned_rows)

    now = now or datetime.utcnow()
    unlocked: list[UnlockedAchievement] = []
    for progress in progresses:
        if not progress.earned or progress.code in earned_rows:
            continue
        db.add(
            UserAchievement(
                user_id=user_id,
                achievement_id=progress.code,
                earned_at=now,
                notified_at=now if mark_notified else None,
                stars=progress.stars,
            )
        )
        unlocked.append(
            UnlockedAchievement(
                code=progress.code,
                name=progress.name,
                description=progress.description,
                tier=progress.tier,
                icon=progress.icon,
                stars=progress.stars,
                category=progress.category,
                mode=progress.mode,
                is_secret=progress.is_secret,
            )
        )
    if unlocked:
        db.flush()

    achievement_stars = _achievement_stars(db, user_id)
    base_rating = sum(state.solved.values())
    rating = base_rating + achievement_stars
    user.rating = rating
    db.flush()

    earned_codes_after = set(earned_rows) | {u.code for u in unlocked}
    result = ProgressResult(
        rating=rating,
        base_rating=base_rating,
        achievement_stars=achievement_stars,
        streak=state.streak,
        best_streak=state.best_streak,
        next_streak=_next_streak_info(catalog, state.streak, earned_codes_after),
        achievements_unlocked=tuple(unlocked),
        rating_delta=(rating - rating_before) if rating_before is not None else 0,
    )
    return result


def recompute_all_progress(
    db: Session, *, mark_notified: bool = True, user_ids: list[int] | None = None
) -> dict[str, int]:
    """Пересчитать выбранных или всех пользователей. Возвращает сводку."""
    catalog = load_catalog(db)
    lesson_totals = _lesson_totals(db)
    if user_ids is None:
        users = db.execute(select(User).order_by(User.id)).scalars().all()
        ids = [u.id for u in users]
    else:
        ids = list(dict.fromkeys(user_ids))
    total_unlocked = 0
    for uid in ids:
        result = recompute_user_progress(
            db,
            uid,
            mark_notified=mark_notified,
            catalog=catalog,
            lesson_totals=lesson_totals,
        )
        total_unlocked += len(result.achievements_unlocked)
    return {"users": len(ids), "unlocked": total_unlocked}


# ---------------------------------------------------------------------------
# Backfill (ретроактивная выдача)


def custom_condition_to_dict(row: CustomAchievement, earned_count: int = 0) -> dict[str, Any]:
    try:
        extra = json.loads(row.condition_extra or "{}")
        if not isinstance(extra, dict):
            extra = {}
    except (TypeError, ValueError):
        extra = {}
    return {
        "id": row.id,
        "code": f"custom:{row.id}",
        "name": row.name,
        "description": row.description,
        "hint": row.hint,
        "category": row.category,
        "tier": row.tier,
        "icon": row.icon,
        "stars": row.stars,
        "mode": row.mode,
        "is_secret": bool(row.is_secret),
        "is_active": bool(row.is_active),
        "condition_type": row.condition_type,
        "condition_target": row.condition_target,
        "condition_extra": extra,
        "earned_count": earned_count,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }
