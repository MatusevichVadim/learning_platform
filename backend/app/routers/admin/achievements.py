from __future__ import annotations

import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...achievements import (
    CUSTOM_CONDITION_TYPES,
    CUSTOM_CONDITION_TYPES_MAP,
    TIER_LABELS,
    condition_summary,
    custom_condition_to_dict,
    recompute_all_progress,
)
from ...deps import get_current_admin
from ...models import (
    CustomAchievement,
    Language,
    Lesson,
    Submission,
    Task,
    User,
    UserAchievement,
)

from .common import get_db

router = APIRouter()

ALLOWED_ICONS = [
    "flame",
    "target",
    "mountain",
    "calendar",
    "book",
    "globe",
    "shield",
    "crown",
    "code",
    "medal",
    "star",
]
ALLOWED_MODES = ["normal", "retry", "missable"]


def _as_bool(value, default: bool) -> bool:
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    return str(value).strip().lower() in ("1", "true", "yes", "on")


def _earned_counts(db: Session) -> dict[str, int]:
    rows = db.execute(
        select(UserAchievement.achievement_id, func.count(UserAchievement.user_id))
        .where(UserAchievement.achievement_id.like("custom:%"))
        .group_by(UserAchievement.achievement_id)
    ).all()
    return {str(code): int(count) for code, count in rows}


def _item(row: CustomAchievement, earned: int) -> dict:
    data = custom_condition_to_dict(row, earned)
    data["condition_summary"] = condition_summary(data)
    return data


def _validate_payload(db: Session, data: dict, existing: CustomAchievement | None = None) -> dict:
    if not isinstance(data, dict):
        raise HTTPException(status_code=400, detail="Некорректные данные достижения")

    name = str(data.get("name", "")).strip()
    if not name:
        raise HTTPException(status_code=400, detail="Название обязательно")
    if len(name) > 150:
        raise HTTPException(status_code=400, detail="Название длиннее 150 символов")

    description = str(data.get("description", "") or "").strip()
    hint = str(data.get("hint", "") or "").strip()

    tier = str(data.get("tier", "common") or "common")
    if tier not in TIER_LABELS:
        raise HTTPException(status_code=400, detail="Неизвестный тир")

    icon = str(data.get("icon", "star") or "star")
    if icon not in ALLOWED_ICONS:
        raise HTTPException(status_code=400, detail="Неизвестная иконка")

    try:
        stars = int(data.get("stars", 1))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Звёзды должны быть целым числом")
    if stars < 0 or stars > 999:
        raise HTTPException(status_code=400, detail="Звёзды должны быть от 0 до 999")

    mode = str(data.get("mode", "normal") or "normal")
    if mode not in ALLOWED_MODES:
        raise HTTPException(status_code=400, detail="Неизвестный режим достижения")

    condition_type = str(data.get("condition_type", "") or "")
    meta = CUSTOM_CONDITION_TYPES_MAP.get(condition_type)
    if not meta:
        raise HTTPException(status_code=400, detail="Неизвестный тип условия")

    try:
        target = int(data.get("condition_target", meta.get("target_default", 1)))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Цель условия должна быть целым числом")
    if target < 0 or target > 100000:
        raise HTTPException(status_code=400, detail="Цель условия вне допустимых границ")
    if condition_type in ("perfect_lesson", "task_solved", "comeback"):
        target = 1
    elif target < 1:
        raise HTTPException(status_code=400, detail="Цель условия должна быть не меньше 1")

    raw_extra = data.get("condition_extra") or {}
    if isinstance(raw_extra, str):
        try:
            raw_extra = json.loads(raw_extra)
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="Доп. параметры должны быть JSON-объектом")
    if not isinstance(raw_extra, dict):
        raise HTTPException(status_code=400, detail="Доп. параметры должны быть JSON-объектом")

    extra: dict = {}
    for field in meta.get("extra_fields", []):
        fname = field["name"]
        ftype = field["type"]
        value = raw_extra.get(fname)
        if value is None or value == "":
            value = field.get("default")
        if field.get("required") and (value is None or value == ""):
            raise HTTPException(status_code=400, detail=f"Поле «{field['label']}» обязательно")
        if value is None or value == "":
            continue
        if ftype == "language":
            lang_id = str(value)
            if not db.get(Language, lang_id):
                raise HTTPException(status_code=400, detail="Выбранный язык не найден")
            extra[fname] = lang_id
        elif ftype == "lesson":
            try:
                lesson_id = int(value)
            except (TypeError, ValueError):
                raise HTTPException(status_code=400, detail="Урок должен быть числом")
            if not db.get(Lesson, lesson_id):
                raise HTTPException(status_code=400, detail="Выбранный урок не найден")
            extra[fname] = lesson_id
        elif ftype == "task":
            try:
                task_id = int(value)
            except (TypeError, ValueError):
                raise HTTPException(status_code=400, detail="Задача должна быть числом")
            if not db.get(Task, task_id):
                raise HTTPException(status_code=400, detail="Выбранная задача не найдена")
            extra[fname] = task_id
        elif ftype == "select":
            allowed = [opt["value"] for opt in field.get("options", [])]
            val = str(value)
            if val not in allowed:
                raise HTTPException(status_code=400, detail=f"Недопустимое значение поля «{field['label']}»")
            extra[fname] = val
        else:
            try:
                num = int(value)
            except (TypeError, ValueError):
                raise HTTPException(status_code=400, detail=f"Поле «{field['label']}» должно быть числом")
            if "min" in field:
                num = max(int(field["min"]), num)
            if "max" in field:
                num = min(int(field["max"]), num)
            if fname in ("min_solved",) and num < 0:
                raise HTTPException(status_code=400, detail="Минимум решённых не может быть отрицательным")
            extra[fname] = num

    return {
        "name": name,
        "description": description,
        "hint": hint,
        "category": "custom",
        "tier": tier,
        "icon": icon,
        "stars": stars,
        "mode": mode,
        "is_secret": _as_bool(data.get("is_secret"), False),
        "is_active": _as_bool(
            data.get("is_active"),
            existing.is_active if existing is not None else True,
        ),
        "condition_type": condition_type,
        "condition_target": target,
        "condition_extra": json.dumps(extra, ensure_ascii=False),
    }


def _recompute_if_active(db: Session, active: bool) -> dict[str, int] | None:
    if not active:
        return None
    # Выдаём новым достижениям notified_at = NULL, чтобы ученики увидели тост.
    return recompute_all_progress(db, mark_notified=False)


@router.get("/achievements")
def list_custom_achievements(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rows = db.execute(select(CustomAchievement).order_by(CustomAchievement.id.desc())).scalars().all()
    counts = _earned_counts(db)
    languages = db.execute(
        select(Language.id, Language.name).order_by(Language.name)
    ).all()
    lessons = db.execute(
        select(Lesson.id, Lesson.title, Language.name)
        .join(Language, Language.id == Lesson.language_id)
        .order_by(Language.name, Lesson.order_index)
    ).all()
    tasks = db.execute(
        select(Task.id, Task.title, Lesson.title)
        .join(Lesson, Lesson.id == Task.lesson_id)
        .order_by(Task.id)
        .limit(500)
    ).all()
    return {
        "items": [_item(row, counts.get(f"custom:{row.id}", 0)) for row in rows],
        "condition_types": CUSTOM_CONDITION_TYPES,
        "tiers": [
            {"value": value, "label": label} for value, label in TIER_LABELS.items()
        ],
        "modes": [
            {"value": "normal", "label": "Обычное (можно получить в любой момент)"},
            {"value": "retry", "label": "С повтором (серия/попытки)"},
            {"value": "missable", "label": "Испытание без права на ошибку"},
        ],
        "icons": ALLOWED_ICONS,
        "languages": [{"id": str(r[0]), "name": str(r[1])} for r in languages],
        "lessons": [
            {"id": int(r[0]), "title": str(r[1]), "language": str(r[2])}
            for r in lessons
        ],
        "tasks": [
            {"id": int(r[0]), "title": str(r[1]), "lesson": str(r[2])}
            for r in tasks
        ],
    }


@router.post("/achievements")
def create_custom_achievement(
    data: dict,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    fields = _validate_payload(db, data)
    now = datetime.utcnow()
    row = CustomAchievement(**fields, created_at=now, updated_at=now)
    db.add(row)
    db.flush()
    recomputed = _recompute_if_active(db, row.is_active)
    result = _item(row, _earned_counts(db).get(f"custom:{row.id}", 0))
    if recomputed is not None:
        result["recomputed"] = recomputed
    return result


@router.put("/achievements/{achievement_id}")
def update_custom_achievement(
    achievement_id: int,
    data: dict,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    row = db.get(CustomAchievement, achievement_id)
    if not row:
        raise HTTPException(status_code=404, detail="Достижение не найдено")
    fields = _validate_payload(db, data, existing=row)
    for key, value in fields.items():
        setattr(row, key, value)
    row.updated_at = datetime.utcnow()
    db.flush()
    recomputed = _recompute_if_active(db, row.is_active)
    result = _item(row, _earned_counts(db).get(f"custom:{row.id}", 0))
    if recomputed is not None:
        result["recomputed"] = recomputed
    return result


@router.delete("/achievements/{achievement_id}")
def delete_custom_achievement(
    achievement_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    row = db.get(CustomAchievement, achievement_id)
    if not row:
        raise HTTPException(status_code=404, detail="Достижение не найдено")
    # Мягкое удаление: уже выданные достижения и их звёзды остаются у учеников,
    # а название/иконка архивной записи сохраняются для профиля.
    row.is_active = False
    row.updated_at = datetime.utcnow()
    db.flush()
    return {"status": "deleted", "id": achievement_id}
