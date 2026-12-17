"""Каталог встроенных достижений и метаданные конструктора.

Определения не зависят от БД и истории отправок: движок пересчёта живёт
в ``achievement_history`` и ``achievements``.
"""

from __future__ import annotations

from typing import Any

from .achievement_types import AchievementDef


TIER_LABELS = {
    "common": "обычное",
    "rare": "редкое",
    "epic": "эпическое",
    "legend": "особое",
}

CATEGORY_ORDER = [
    "volume",
    "streak",
    "accuracy",
    "difficulty",
    "languages",
    "rhythm",
    "trials",
    "secret",
    "special",
    "custom",
]

CATEGORY_LABELS = {
    "volume": "Объём — первые шаги",
    "streak": "Серия подряд",
    "accuracy": "Точность — с первой попытки",
    "difficulty": "Сложность",
    "languages": "Языки",
    "rhythm": "Ритм",
    "trials": "Испытания без права на ошибку",
    "secret": "Секретные",
    "special": "Особые",
    "custom": "Свои достижения",
}

META_CODES = {"meta_10", "meta_25", "meta_50"}
STREAK_MILESTONES = (5, 10, 15, 20, 25, 30, 50, 100)

# Черновые звёзды каталога подобраны так, чтобы после backfill медиана звёзд
# за достижения была ~0.5–1× медианы базовых звёзд за задачи (~95 ★ на базе
# 08.12.2026). Пользовательские достижения конструктора не масштабируются.
BUILTIN_STAR_SCALE = 0.4


def _builtin_stars(raw: int) -> int:
    return max(1, round(raw * BUILTIN_STAR_SCALE))


def _static_defs() -> list[AchievementDef]:
    defs: list[AchievementDef] = []

    def add(
        code: str,
        category: str,
        name: str,
        description: str,
        icon: str,
        tier: str,
        stars: int,
        mode: str = "normal",
        condition_type: str = "solved",
        target: int = 1,
        extra: dict[str, Any] | None = None,
        is_secret: bool = False,
        hint: str = "",
    ) -> None:
        defs.append(
            AchievementDef(
                code=code,
                category=category,
                name=name,
                description=description,
                icon=icon,
                tier=tier,
                stars=_builtin_stars(stars),
                mode=mode,
                is_secret=is_secret,
                condition_type=condition_type,
                condition_target=target,
                condition_extra=extra or {},
                hint=hint,
            )
        )

    # --- Объём (9)
    for code, name, target, stars, tier, icon in [
        ("first_step", "Первая задача", 1, 5, "common", "star"),
        ("solved_10", "Десяток", 10, 5, "common", "target"),
        ("solved_25", "Двадцать пять", 25, 10, "common", "book"),
        ("solved_50", "Полсотни", 50, 15, "common", "book"),
        ("solved_75", "Три четверти", 75, 20, "rare", "book"),
        ("solved_100", "Сотня", 100, 30, "rare", "medal"),
        ("solved_150", "Полторы сотни", 150, 40, "epic", "medal"),
        ("solved_200", "Двести", 200, 60, "epic", "crown"),
        ("solved_250", "Двести пятьдесят", 250, 80, "legend", "crown"),
    ]:
        suffix = "задачу" if target == 1 else "разных задач"
        add(code, "volume", name, f"Решить {target} {suffix}", icon, tier, stars, target=target)

    # --- Серия подряд (8)
    for code, name, target, stars, tier in [
        ("streak_5", "Пять подряд", 5, 5, "common"),
        ("streak_10", "Десять подряд", 10, 10, "common"),
        ("streak_15", "Пятнадцать подряд", 15, 15, "rare"),
        ("streak_20", "Двадцать подряд", 20, 20, "rare"),
        ("streak_25", "Двадцать пять подряд", 25, 25, "epic"),
        ("streak_30", "Тридцать подряд", 30, 30, "epic"),
        ("streak_50", "Пятьдесят подряд", 50, 60, "legend"),
        ("streak_100", "Сотня подряд", 100, 120, "legend"),
    ]:
        add(
            code,
            "streak",
            name,
            f"{target} правильных ответов подряд без ошибок",
            "flame",
            tier,
            stars,
            mode="retry",
            condition_type="streak_best",
            target=target,
        )

    # --- Точность (10)
    for code, name, target, stars, tier in [
        ("firsttry_10", "Чистое начало", 10, 5, "common"),
        ("firsttry_25", "Меткий", 25, 10, "common"),
        ("firsttry_50", "Снайпер", 50, 20, "rare"),
        ("firsttry_100", "Без промахов", 100, 40, "epic"),
        ("firsttry_150", "Ювелир", 150, 60, "legend"),
    ]:
        add(
            code,
            "accuracy",
            name,
            f"{target} задач, решённых с первой попытки",
            "target",
            tier,
            stars,
            condition_type="first_try",
            target=target,
        )
    for code, name, pct, min_solved, stars, tier in [
        ("share_60", "Ровный счёт", 60, 25, 5, "common"),
        ("share_70", "Уверенный счёт", 70, 25, 10, "rare"),
        ("share_80", "Твёрдая рука", 80, 50, 25, "epic"),
        ("share_90", "Виртуоз", 90, 50, 45, "legend"),
        ("share_95", "Почти безупречно", 95, 75, 75, "legend"),
    ]:
        add(
            code,
            "accuracy",
            name,
            f"Доля решений с первой попытки ≥ {pct}% при {min_solved}+ решённых задачах",
            "target",
            tier,
            stars,
            condition_type="first_try_share",
            target=pct,
            extra={"min_solved": min_solved},
        )

    # --- Сложность (8)
    for code, name, target, stars, tier in [
        ("hard_1", "Первый вызов", 1, 5, "common"),
        ("hard_5", "Пять вызовов", 5, 10, "common"),
        ("hard_10", "Десяток вызовов", 10, 15, "rare"),
        ("hard_25", "Двадцать пять вызовов", 25, 25, "rare"),
        ("hard_50", "Мастер сложного", 50, 45, "epic"),
        ("hard_75", "Семьдесят пять сложных", 75, 75, "legend"),
    ]:
        word = "задачу" if target == 1 else "задач"
        add(
            code,
            "difficulty",
            name,
            f"Решить {target} {word} сложности 3 и выше",
            "mountain",
            tier,
            stars,
            condition_type="rating_at_least",
            target=target,
            extra={"min_rating": 3},
        )
    add(
        "max_5",
        "difficulty",
        "Пятый уровень",
        "Решить задачу максимальной сложности (5)",
        "mountain",
        "rare",
        15,
        condition_type="rating_exact",
        target=1,
        extra={"rating": 5},
    )
    add(
        "max_5_10",
        "difficulty",
        "Десяток пятёрок",
        "Решить 10 задач максимальной сложности (5)",
        "crown",
        "epic",
        35,
        condition_type="rating_exact",
        target=10,
        extra={"rating": 5},
    )

    # --- Языки: особые (динамические по языкам добавляются отдельно)
    add(
        "lang_two",
        "languages",
        "Два языка",
        "Решённые задачи на двух разных языках",
        "globe",
        "rare",
        35,
        condition_type="languages_count",
        target=2,
    )
    add(
        "lang_three",
        "languages",
        "Три языка",
        "Решённые задачи на трёх разных языках",
        "globe",
        "legend",
        75,
        condition_type="languages_count",
        target=3,
    )

    # --- Ритм (8)
    for code, name, target, stars, tier in [
        ("weeks_2", "Две недели подряд", 2, 5, "common"),
        ("weeks_3", "Три недели подряд", 3, 10, "common"),
        ("weeks_4", "Месяц в ритме", 4, 20, "rare"),
        ("weeks_6", "Полтора месяца", 6, 25, "epic"),
        ("weeks_8", "Два месяца", 8, 40, "epic"),
        ("weeks_10", "Десять недель", 10, 60, "legend"),
    ]:
        add(
            code,
            "rhythm",
            name,
            f"Задачи в {target} неделях подряд (понедельник–воскресенье)",
            "calendar",
            tier,
            stars,
            condition_type="weeks_streak",
            target=target,
        )
    add(
        "sessions_5",
        "rhythm",
        "Пять занятий",
        "Задачи в 5 разных неделях",
        "calendar",
        "common",
        10,
        condition_type="sessions",
        target=5,
    )
    add(
        "sessions_10",
        "rhythm",
        "Десяток занятий",
        "Задачи в 10 разных неделях",
        "calendar",
        "rare",
        20,
        condition_type="sessions",
        target=10,
    )

    # --- Испытания без права на ошибку (5 статических + уроки)
    for code, name, target, stars, tier in [
        ("flawless_10", "Чистый старт", 10, 20, "rare"),
        ("flawless_25", "Безупречный старт", 25, 40, "epic"),
        ("flawless_50", "Безупречный полтинник", 50, 80, "legend"),
    ]:
        add(
            code,
            "trials",
            name,
            f"Первые {target} решённых задач — все с первой попытки",
            "shield",
            tier,
            stars,
            mode="missable",
            condition_type="perfect_first",
            target=target,
        )
    for code, name, target, stars, tier in [
        ("zero_errors_25", "Ни одной ошибки · 25", 25, 50, "epic"),
        ("zero_errors_50", "Абсолютная точность", 50, 150, "legend"),
    ]:
        add(
            code,
            "trials",
            name,
            f"{target} решённых задач и ни одной неверной отправки за всё время",
            "medal",
            tier,
            stars,
            mode="missable",
            condition_type="zero_errors",
            target=target,
        )

    # --- Секретные (4)
    add(
        "secret_comeback",
        "secret",
        "С возвращением",
        "Ты снова здесь — и это здорово",
        "star",
        "rare",
        15,
        condition_type="comeback",
        target=1,
        is_secret=True,
        hint="«Ты снова здесь — и это здорово»",
    )
    add(
        "secret_perfect_week",
        "secret",
        "Идеальное занятие",
        "За неделю решить 5+ задач, все с первой попытки и без ошибок",
        "star",
        "rare",
        25,
        condition_type="perfect_week",
        target=5,
        is_secret=True,
        hint="«Одна неделя, ни одной ошибки»",
    )
    add(
        "secret_both_kinds",
        "secret",
        "И квиз, и код",
        "10 решённых задач-тестов и 10 решённых задач с кодом",
        "code",
        "common",
        10,
        condition_type="kinds_both",
        target=10,
        extra={"kind_a": "quiz", "kind_b": "code"},
        is_secret=True,
        hint="«Не только теория»",
    )
    add(
        "secret_ten_day",
        "secret",
        "Десять за один раз",
        "10 решённых разных задач за один день",
        "calendar",
        "rare",
        15,
        condition_type="max_per_day",
        target=10,
        is_secret=True,
        hint="«Один день — десять задач»",
    )

    # --- Особые (3)
    for code, name, target, stars, tier, icon in [
        ("meta_10", "Коллекционер", 10, 20, "rare", "medal"),
        ("meta_25", "Собиратель", 25, 40, "epic", "crown"),
        ("meta_50", "Мастер коллекции", 50, 75, "legend", "crown"),
    ]:
        add(
            code,
            "special",
            name,
            f"Получить {target} любых достижений",
            icon,
            tier,
            stars,
            condition_type="meta",
            target=target,
        )

    return defs



CUSTOM_CONDITION_TYPES: list[dict[str, Any]] = [
    {
        "type": "solved",
        "label": "Решено разных задач",
        "description": "Уникальные задачи с правильным ответом",
        "target_label": "Сколько задач",
        "target_default": 10,
        "extra_fields": [],
    },
    {
        "type": "first_try",
        "label": "Решено с первой попытки",
        "description": "Задачи, где первый же проверенный ответ был верным",
        "target_label": "Сколько задач",
        "target_default": 10,
        "extra_fields": [],
    },
    {
        "type": "first_try_share",
        "label": "Доля с первой попытки, %",
        "description": "Процент задач, решённых с первой попытки",
        "target_label": "Процент (0–100)",
        "target_default": 70,
        "extra_fields": [
            {
                "name": "min_solved",
                "label": "Минимум решённых задач",
                "type": "number",
                "default": 25,
            }
        ],
    },
    {
        "type": "rating_at_least",
        "label": "Задачи сложности от N",
        "description": "Сложность задачи (1–5) не ниже выбранной",
        "target_label": "Сколько задач",
        "target_default": 10,
        "extra_fields": [
            {
                "name": "min_rating",
                "label": "Минимальная сложность",
                "type": "number",
                "default": 3,
                "min": 1,
                "max": 5,
            }
        ],
    },
    {
        "type": "rating_exact",
        "label": "Задачи точной сложности",
        "description": "Задачи с выбранной сложностью (1–5)",
        "target_label": "Сколько задач",
        "target_default": 1,
        "extra_fields": [
            {
                "name": "rating",
                "label": "Сложность",
                "type": "number",
                "default": 5,
                "min": 1,
                "max": 5,
            }
        ],
    },
    {
        "type": "streak_best",
        "label": "Лучшая серия подряд",
        "description": "Максимум правильных ответов подряд за всё время",
        "target_label": "Длина серии",
        "target_default": 10,
        "extra_fields": [],
    },
    {
        "type": "solved_in_language",
        "label": "Задачи на языке",
        "description": "Сколько задач решено на выбранном языке",
        "target_label": "Сколько задач",
        "target_default": 10,
        "extra_fields": [
            {"name": "language_id", "label": "Язык", "type": "language", "required": True}
        ],
    },
    {
        "type": "languages_count",
        "label": "Количество языков",
        "description": "На скольких разных языках решены задачи",
        "target_label": "Сколько языков",
        "target_default": 2,
        "extra_fields": [],
    },
    {
        "type": "weeks_streak",
        "label": "Недель подряд",
        "description": "Лучшая серия календарных недель с решёнными задачами",
        "target_label": "Сколько недель",
        "target_default": 4,
        "extra_fields": [],
    },
    {
        "type": "sessions",
        "label": "Занятий всего",
        "description": "Число разных недель с решёнными задачами",
        "target_label": "Сколько недель",
        "target_default": 5,
        "extra_fields": [],
    },
    {
        "type": "solved_kind",
        "label": "Задачи определённого вида",
        "description": "Квизы или задачи с кодом",
        "target_label": "Сколько задач",
        "target_default": 10,
        "extra_fields": [
            {
                "name": "kind",
                "label": "Вид задач",
                "type": "select",
                "options": [
                    {"value": "quiz", "label": "Задачи-тесты"},
                    {"value": "code", "label": "Задачи с кодом"},
                ],
                "default": "quiz",
            }
        ],
    },
    {
        "type": "kinds_both",
        "label": "И тесты, и код",
        "description": "Поровну решённых задач каждого вида (не меньше N каждого)",
        "target_label": "Сколько каждого вида",
        "target_default": 10,
        "extra_fields": [],
    },
    {
        "type": "perfect_week",
        "label": "Идеальная неделя",
        "description": "За неделю решено N+ разных задач, все с первой попытки и без ошибок",
        "target_label": "Минимум задач за неделю",
        "target_default": 5,
        "extra_fields": [],
    },
    {
        "type": "max_per_day",
        "label": "Задач за один день",
        "description": "Максимум разных решённых задач за один день",
        "target_label": "Сколько задач за день",
        "target_default": 10,
        "extra_fields": [],
    },
    {
        "type": "perfect_first",
        "label": "Первые N задач без ошибок",
        "description": "Первые N решённых задач — все с первой попытки (испытание)",
        "target_label": "Сколько первых задач",
        "target_default": 10,
        "extra_fields": [],
        "suggest_missable": True,
    },
    {
        "type": "zero_errors",
        "label": "Ни одной ошибки до N задач",
        "description": "N решённых задач и ни одной неверной отправки (испытание)",
        "target_label": "Сколько задач",
        "target_default": 25,
        "extra_fields": [],
        "suggest_missable": True,
    },
    {
        "type": "perfect_lesson",
        "label": "Урок без ошибок",
        "description": "Все задачи урока решены с первой попытки, ошибок в уроке нет (испытание)",
        "target_label": "Цель (не используется, считается по уроку)",
        "target_default": 1,
        "extra_fields": [
            {"name": "lesson_id", "label": "Урок", "type": "lesson", "required": True}
        ],
        "suggest_missable": True,
    },
    {
        "type": "lesson_solved",
        "label": "Задачи урока",
        "description": "Сколько задач конкретного урока решено",
        "target_label": "Сколько задач",
        "target_default": 5,
        "extra_fields": [
            {"name": "lesson_id", "label": "Урок", "type": "lesson", "required": True}
        ],
    },
    {
        "type": "comeback",
        "label": "Возвращение после перерыва",
        "description": "Вернуться после перерыва 3+ недели и решить задачу",
        "target_label": "Цель (не используется)",
        "target_default": 1,
        "extra_fields": [],
    },
    {
        "type": "task_solved",
        "label": "Конкретная задача",
        "description": "Решена выбранная задача",
        "target_label": "Цель (не используется)",
        "target_default": 1,
        "extra_fields": [
            {"name": "task_id", "label": "Задача", "type": "task", "required": True}
        ],
    },
]

CUSTOM_CONDITION_TYPES_MAP = {item["type"]: item for item in CUSTOM_CONDITION_TYPES}




def condition_summary(custom: dict[str, Any]) -> str:
    """Человекочитаемое условие для списка в админке."""
    meta = CUSTOM_CONDITION_TYPES_MAP.get(str(custom.get("condition_type")), {})
    label = meta.get("label", str(custom.get("condition_type")))
    extra = custom.get("condition_extra") or {}
    tail = ""
    if "language_id" in extra:
        tail += f" · язык: {extra['language_id']}"
    if "lesson_id" in extra:
        tail += f" · урок #{extra['lesson_id']}"
    if "task_id" in extra:
        tail += f" · задача #{extra['task_id']}"
    if "min_rating" in extra:
        tail += f" · сложность ≥ {extra['min_rating']}"
    if "rating" in extra:
        tail += f" · сложность {extra['rating']}"
    if "min_solved" in extra:
        tail += f" · минимум решённых {extra['min_solved']}"
    if "kind" in extra:
        tail += f" · вид: {extra['kind']}"
    target = custom.get("condition_target")
    return f"{label}: {target}{tail}"
