"""Data access for the achievement catalog and earned rows."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .achievement_catalog import (
    CATEGORY_ORDER,
    TIER_LABELS,
    _builtin_stars,
    _static_defs,
)
from .achievement_types import AchievementDef
from .models import CustomAchievement, Language, Lesson, Task, UserAchievement


def _load_languages(db: Session) -> list[tuple[str, str]]:
    rows = db.execute(
        select(Language.id, Language.name)
        .join(Lesson, Lesson.language_id == Language.id)
        .join(Task, Task.lesson_id == Lesson.id)
        .group_by(Language.id, Language.name)
        .order_by(Language.name)
    ).all()
    return [(str(r[0]), str(r[1])) for r in rows]


def _load_lessons(db: Session) -> list[dict[str, Any]]:
    rows = db.execute(
        select(Lesson.id, Lesson.title, Language.name, func.count(Task.id))
        .select_from(Lesson)
        .join(Language, Language.id == Lesson.language_id)
        .join(Task, Task.lesson_id == Lesson.id)
        .group_by(Lesson.id, Lesson.title, Language.name)
        .order_by(Language.name, Lesson.order_index, Lesson.id)
    ).all()
    return [
        {
            "id": int(r[0]),
            "title": str(r[1]),
            "language": str(r[2]),
            "tasks": int(r[3]),
        }
        for r in rows
    ]


def _custom_to_def(row: CustomAchievement) -> AchievementDef:
    try:
        extra = json.loads(row.condition_extra or "{}")
        if not isinstance(extra, dict):
            extra = {}
    except (TypeError, ValueError):
        extra = {}
    return AchievementDef(
        code=f"custom:{row.id}",
        category="custom",
        name=row.name,
        description=row.description or "",
        hint=row.hint or "",
        icon=row.icon or "star",
        tier=row.tier if row.tier in TIER_LABELS else "common",
        stars=max(0, int(row.stars or 0)),
        mode=row.mode if row.mode in ("normal", "retry", "missable") else "normal",
        is_secret=bool(row.is_secret),
        condition_type=row.condition_type,
        condition_target=max(0, int(row.condition_target or 0)),
        condition_extra=extra,
    )


def load_catalog(db: Session, *, include_custom: bool = True) -> list[AchievementDef]:
    """Весь каталог: статические + языки/уроки из БД + активные свои."""
    defs = _static_defs()
    for lang_id, lang_name in _load_languages(db):
        defs.extend(
            [
                AchievementDef(
                    code=f"lang_first:{lang_id}",
                    category="languages",
                    name=f"Первая программа: {lang_name}",
                    description=f"Решить первую задачу на языке {lang_name}",
                    icon="globe",
                    tier="common",
                    stars=_builtin_stars(5),
                    condition_type="solved_in_language",
                    condition_target=1,
                    condition_extra={"language_id": lang_id},
                ),
                AchievementDef(
                    code=f"lang_ten:{lang_id}",
                    category="languages",
                    name=f"Десять задач: {lang_name}",
                    description=f"Решить 10 задач на языке {lang_name}",
                    icon="globe",
                    tier="common",
                    stars=_builtin_stars(10),
                    condition_type="solved_in_language",
                    condition_target=10,
                    condition_extra={"language_id": lang_id},
                ),
                AchievementDef(
                    code=f"lang_twenty:{lang_id}",
                    category="languages",
                    name=f"Двадцать задач: {lang_name}",
                    description=f"Решить 20 задач на языке {lang_name}",
                    icon="globe",
                    tier="rare",
                    stars=_builtin_stars(20),
                    condition_type="solved_in_language",
                    condition_target=20,
                    condition_extra={"language_id": lang_id},
                ),
            ]
        )

    for lesson in _load_lessons(db):
        count = int(lesson["tasks"])
        if count <= 5:
            stars, tier = 5, "common"
        elif count <= 12:
            stars, tier = 10, "rare"
        else:
            stars, tier = 15, "epic"
        defs.append(
            AchievementDef(
                code=f"lesson_perfect:{lesson['id']}",
                category="trials",
                name=f"Урок без ошибок: {lesson['title']}",
                description=(
                    f"Все {count} задач урока «{lesson['title']}» решены с первой попытки"
                ),
                icon="code",
                tier=tier,
                stars=_builtin_stars(stars),
                mode="missable",
                condition_type="perfect_lesson",
                condition_target=count,
                condition_extra={"lesson_id": lesson["id"]},
            )
        )

    if include_custom:
        customs = db.execute(
            select(CustomAchievement)
            .where(CustomAchievement.is_active.is_(True))
            .order_by(CustomAchievement.id)
        ).scalars().all()
        defs.extend(_custom_to_def(c) for c in customs)
    return defs


def _lesson_totals(db: Session) -> dict[int, int]:
    rows = db.execute(
        select(Task.lesson_id, func.count(Task.id)).group_by(Task.lesson_id)
    ).all()
    return {int(r[0]): int(r[1]) for r in rows}


# ---------------------------------------------------------------------------
# История и чистое состояние


def _load_earned_rows(db: Session, user_id: int) -> dict[str, UserAchievement]:
    rows = db.execute(
        select(UserAchievement).where(UserAchievement.user_id == user_id)
    ).scalars().all()
    return {str(row.achievement_id): row for row in rows}


def _achievement_stars(db: Session, user_id: int) -> int:
    return int(
        db.execute(
            select(func.coalesce(func.sum(UserAchievement.stars), 0)).where(
                UserAchievement.user_id == user_id
            )
        ).scalar()
        or 0
    )


def _custom_defs_by_code(
    db: Session, *, include_inactive: bool = False
) -> dict[str, AchievementDef]:
    stmt = select(CustomAchievement)
    if not include_inactive:
        stmt = stmt.where(CustomAchievement.is_active.is_(True))
    rows = db.execute(stmt).scalars().all()
    out: dict[str, AchievementDef] = {}
    for row in rows:
        defn = _custom_to_def(row)
        out[defn.code] = defn
    return out
