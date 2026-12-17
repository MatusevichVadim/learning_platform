"""Pure dataclasses shared by the achievement catalog and engine."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass(frozen=True)
class AchievementDef:
    code: str
    category: str
    name: str
    description: str
    icon: str = "star"
    tier: str = "common"
    stars: int = 0
    mode: str = "normal"  # normal | retry | missable
    is_secret: bool = False
    condition_type: str = "solved"
    condition_target: int = 1
    condition_extra: dict[str, Any] = field(default_factory=dict)
    hint: str = ""

    def matches(self, category: str) -> bool:
        return self.category == category


@dataclass(frozen=True)
class Progress:
    """Прогресс по одному достижению (для витрины и выдачи)."""

    code: str
    category: str
    name: str
    description: str
    hint: str
    icon: str
    tier: str
    stars: int
    mode: str
    is_secret: bool
    earned: bool
    earned_at: datetime | None
    missed: bool
    missed_at: datetime | None
    current: int
    target: int
    condition_type: str = ""

    def to_item(self) -> dict[str, Any]:
        # Секретное достижение до получения не раскрывает условие и прогресс.
        secret_locked = self.is_secret and not self.earned
        return {
            "code": self.code,
            "category": self.category,
            "name": "Секрет" if secret_locked else self.name,
            "description": self.hint if secret_locked else self.description,
            "hint": self.hint,
            "icon": self.icon,
            "tier": self.tier,
            "stars": self.stars,
            "mode": self.mode,
            "is_secret": self.is_secret,
            "earned": self.earned,
            "earned_at": self.earned_at,
            "missed": self.missed,
            "missed_at": self.missed_at,
            "current": 0 if secret_locked else self.current,
            "target": 0 if secret_locked else self.target,
            "condition_type": self.condition_type,
        }


@dataclass(frozen=True)
class UnlockedAchievement:
    code: str
    name: str
    description: str
    tier: str
    icon: str
    stars: int
    category: str
    mode: str
    is_secret: bool = False

    def to_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "name": self.name,
            "description": self.description,
            "tier": self.tier,
            "icon": self.icon,
            "stars": self.stars,
            "category": self.category,
            "mode": self.mode,
            "is_secret": self.is_secret,
        }


@dataclass(frozen=True)
class ProgressResult:
    rating: int
    base_rating: int
    achievement_stars: int
    streak: int
    best_streak: int
    next_streak: dict[str, Any] | None
    achievements_unlocked: tuple[UnlockedAchievement, ...]
    rating_delta: int = 0


# ---------------------------------------------------------------------------
# Каталог
