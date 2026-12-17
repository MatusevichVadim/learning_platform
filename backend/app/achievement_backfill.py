"""Retroactive achievement issuance and rating backfill."""

from __future__ import annotations

import statistics
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from .achievement_history import (
    compute_trigger_times,
    evaluate,
    load_history_rows,
    replay,
)
from .achievement_store import (
    _achievement_stars,
    _lesson_totals,
    _load_earned_rows,
    load_catalog,
)
from .achievement_types import AchievementDef
from .models import User, UserAchievement


@dataclass
class BackfillUserReport:
    user_id: int
    username: str
    old_rating: int
    new_rating: int
    base_rating: int
    achievement_stars: int
    new_achievements: int
    earned_total: int


def backfill_user(
    db: Session,
    user: User,
    catalog: list[AchievementDef],
    lesson_totals: dict[int, int],
    *,
    dry_run: bool,
    now: datetime | None = None,
) -> BackfillUserReport:
    now = now or datetime.utcnow()
    old_rating = int(user.rating or 0)
    rows = load_history_rows(db, user.id)
    state = replay(rows)
    earned_rows = _load_earned_rows(db, user.id)
    progresses = evaluate(state, catalog, lesson_totals, earned_rows)
    missing = [p for p in progresses if p.earned and p.code not in earned_rows]

    trigger_at: dict[str, datetime] = {}
    if missing:
        trigger_at = compute_trigger_times(rows, catalog, lesson_totals, earned_rows)

    new_stars = 0
    if not dry_run:
        for progress in missing:
            stars = int(progress.stars)
            new_stars += stars
            db.add(
                UserAchievement(
                    user_id=user.id,
                    achievement_id=progress.code,
                    earned_at=trigger_at.get(progress.code, now),
                    notified_at=now,
                    stars=stars,
                )
            )
        if missing:
            db.flush()
        achievement_stars = _achievement_stars(db, user.id)
        base_rating = sum(state.solved.values())
        new_rating = base_rating + achievement_stars
        user.rating = new_rating
        db.flush()
    else:
        old_stars = sum(int(r.stars or 0) for r in earned_rows.values())
        new_stars = sum(int(p.stars) for p in missing)
        achievement_stars = old_stars + new_stars
        base_rating = sum(state.solved.values())
        new_rating = base_rating + achievement_stars

    return BackfillUserReport(
        user_id=user.id,
        username=user.username,
        old_rating=old_rating,
        new_rating=int(new_rating),
        base_rating=int(base_rating),
        achievement_stars=int(achievement_stars),
        new_achievements=len(missing),
        earned_total=len(earned_rows) + len(missing),
    )


def backfill_achievements(
    db: Session, *, dry_run: bool = True, verbose: bool = True
) -> dict[str, Any]:
    catalog = load_catalog(db)
    lesson_totals = _lesson_totals(db)
    users = db.execute(select(User).order_by(User.id)).scalars().all()
    details: list[BackfillUserReport] = []
    now = datetime.utcnow()
    for user in users:
        details.append(
            backfill_user(
                db,
                user,
                catalog,
                lesson_totals,
                dry_run=dry_run,
                now=now,
            )
        )

    deltas = [d.new_rating - d.old_rating for d in details]
    drops = sorted(
        (d for d in details if d.new_rating < d.old_rating),
        key=lambda d: d.new_rating - d.old_rating,
    )
    gains = sorted(
        (d for d in details if d.new_rating > d.old_rating),
        key=lambda d: d.old_rating - d.new_rating,
    )
    active = [d for d in details if d.base_rating > 0 or d.old_rating != 0]
    ach_medians = [
        d.achievement_stars for d in active if d.earned_total > 0
    ]
    report: dict[str, Any] = {
        "dry_run": dry_run,
        "catalog_size": len(catalog),
        "users": len(details),
        "active_users": len(active),
        "new_achievements": sum(d.new_achievements for d in details),
        "users_with_new": sum(1 for d in details if d.new_achievements > 0),
        "rating_delta_median": statistics.median(deltas) if deltas else 0,
        "rating_delta_min": min(deltas) if deltas else 0,
        "rating_delta_max": max(deltas) if deltas else 0,
        "achievement_stars_median": (
            statistics.median(ach_medians) if ach_medians else 0
        ),
        "drops": [
            {
                "username": d.username,
                "old": d.old_rating,
                "new": d.new_rating,
                "base": d.base_rating,
                "ach": d.achievement_stars,
                "new_ach": d.new_achievements,
            }
            for d in drops[:15]
        ],
        "top_gains": [
            {
                "username": d.username,
                "old": d.old_rating,
                "new": d.new_rating,
                "new_ach": d.new_achievements,
            }
            for d in reversed(gains[-15:])
        ],
        "details": details,
    }
    if verbose:
        print(f"Backfill achievements ({'DRY RUN' if dry_run else 'APPLY'})")
        print(f"  catalog size: {len(catalog)}")
        print(f"  users: {len(details)} (active: {len(active)})")
        print(
            f"  new achievements: {report['new_achievements']} "
            f"for {report['users_with_new']} users"
        )
        print(
            f"  rating delta: median {report['rating_delta_median']}, "
            f"min {report['rating_delta_min']}, max {report['rating_delta_max']}"
        )
        print(f"  median achievement stars: {report['achievement_stars_median']}")
        if drops:
            print("  biggest drops (removed repeated streak farm):")
            for d in drops[:10]:
                print(
                    f"    {d.username:24} {d.old_rating:4} -> {d.new_rating:4} "
                    f"(base {d.base_rating}, ach {d.achievement_stars}, +{d.new_achievements})"
                )
        if gains:
            print("  top gains:")
            for d in reversed(gains[-10:]):
                print(
                    f"    {d.username:24} {d.old_rating:4} -> {d.new_rating:4} "
                    f"(+{d.new_achievements} ach)"
                )
    return report


# ---------------------------------------------------------------------------
# Конструктор собственных достижений (метаданные для админки)
