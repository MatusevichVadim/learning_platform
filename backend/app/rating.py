from __future__ import annotations

"""Рейтинг ученика TaskGym.

``users.rating`` = сумма ``tasks.rating`` за уникальные решённые задачи
+ сумма ``stars`` выданных достижений (снимок на момент выдачи).
``users.rating_bonus`` — ручная правка администратора; эффективный рейтинг
в интерфейсе = ``rating + rating_bonus``.

Повторяемых бонусов за серию больше нет: рубежи серии 5/10/15/20/... —
одноразовые достижения из ``achievements.py``. ``pending`` — пауза серии,
ошибка сбрасывает текущую серию, но не отбирает полученное.
"""

from dataclasses import dataclass

from sqlalchemy import func, select

from . import achievements as ach
from .models import User, UserAchievement


@dataclass(frozen=True)
class RatingComputation:
    """Снимок рейтинга без выдачи новых достижений (для baseline/delta)."""

    rating: int
    base_rating: int = 0
    achievement_stars: int = 0
    streak: int = 0
    best_streak: int = 0


def effective_rating(user: User) -> int:
    """Рейтинг, который видит пользователь: автоматический + ручной бонус."""
    return (user.rating or 0) + (user.rating_bonus or 0)


def compute_rating(db, user_id: int) -> RatingComputation:
    """Прочитать текущий рейтинг по истории и уже выданным достижениям.

    Ничего не пишет в БД и не выдаёт новые достижения. Используется как
    baseline перед действием, чтобы дельта показывала только его эффект.
    """
    rows = ach.load_history_rows(db, user_id)
    state = ach.replay(rows)
    base = sum(state.solved.values())
    stars = int(
        db.execute(
            select(func.coalesce(func.sum(UserAchievement.stars), 0)).where(
                UserAchievement.user_id == user_id
            )
        ).scalar()
        or 0
    )
    return RatingComputation(
        rating=base + stars,
        base_rating=base,
        achievement_stars=stars,
        streak=state.streak,
        best_streak=state.best_streak,
    )


def compute_rating_base(db, user_id: int) -> int:
    return compute_rating(db, user_id).rating


def apply_rating(
    db,
    user_id: int,
    *,
    mark_notified: bool = True,
    rating_before: int | None = None,
) -> ach.ProgressResult:
    """Пересчитать прогресс, выдать новые достижения и записать рейтинг."""
    return ach.recompute_user_progress(
        db, user_id, mark_notified=mark_notified, rating_before=rating_before
    )


def recompute_user_rating(db, user_id: int, *, mark_notified: bool = True) -> int:
    return apply_rating(db, user_id, mark_notified=mark_notified).rating


def recompute_all_ratings(db, *, mark_notified: bool = True) -> dict[str, int]:
    """Пересчитать рейтинг и достижения всех пользователей."""
    return ach.recompute_all_progress(db, mark_notified=mark_notified)
