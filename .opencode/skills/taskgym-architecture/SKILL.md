---
name: TaskGym Architecture
description: Карта TaskGym (FastAPI + React/TS): модули, роутеры, достижения, рейтинг. Читай перед правкой backend/frontend.
---

# Архитектура TaskGym

Корень: `D:\WORK\Python\rrrr`. Дети 11–13 лет, **1 занятие в неделю**.
Backend — FastAPI + SQLAlchemy, frontend — React 18 + TS + Vite.
БД: dev — SQLite `backend/backend_data.sqlite3`, prod — SQLite/PostgreSQL по `DATABASE_URL`.
Подробности (API, таблицы, карточка, геймификация): `docs/skills/architecture-reference.md`.

## Backend (`backend/app/`)

- Ядро: config/db/models/schemas, `auth`, `deps`, `access`, `rating`, `stats`, `checker`, `seed`.
- Достижения: `achievement_types/catalog/store/history/backfill` + `achievements.py` (движок: `recompute_user_progress`, `apply_rating`, pending/ack).
- Роутеры: `public` (уроки, submit, leaderboard), `profile` (карточка, pending/ack, streak, отправки), `auth`; пакеты `admin/` и `teacher/` по доменам.
- Миграции — только `backend/migrations/`; обслуживающие скрипты — `backend/scripts/`, проверки — `backend/tests/`, бэкапы — `backend/backups/`.

## Frontend (`frontend/src/`)

- `api/` — HTTP по доменам; `pages/` — страницы ученика, `admin/`, `teacher/`, `lesson/`.
- Ключевые: `ProfileContent`/`ProfileModal` (общий профиль), `AchievementBadge`, `AchievementsTab`, `AchievementNotifier`, `ReviewToast`, `ProfileLinkButton` (чип серии + профиль), `StreakModal`, `UserCardContent`/`UserCardModal`, `CardChart`.
- `styles.css` — все стили, включая `ach-*` и тосты.

## Рейтинг и достижения

- `users.rating` = сумма `tasks.rating` за уникальные решённые задачи + сумма `user_achievements.stars`.
- `users.rating_bonus` — ручная правка; в UI `effective_rating = rating + rating_bonus`.
- Рейтинг **не тратится**. Монеты — отдельное поле `users.coins` + журнал `coin_ledger`.
- `apply_rating(db, user_id, mark_notified=..., rating_before=...)` — единый пересчёт: история → replay → выдача новых ачив → оценка → rating. Вызывается в submit, review (admin/teacher), смене рейтинга задачи, массовом пересчёте.
- Серия считается по истории (`replay`), в БД не хранится; `pending` — пауза, ошибка сбрасывает текущую серию, выданное не отбирается.
- Единый источник цифр карточки — `stats.py::build_user_card` (используют профиль, админ, учитель).
- После изменения `tasks.rating` — `POST /api/admin/recompute-ratings`.

<!-- ARCH:AUTO:START -->
## Автокарта (обновляется скриптом)

- **Backend core:** `access`, `achievement_backfill`, `achievement_catalog`, `achievement_history`, `achievement_store`, `achievement_types`, `achievements`, `auth`, `checker`, `config`, `db`, `deps`, `main`, `models`, `rating`, `schemas`, `seed`, `stats`
- **Routers:** `auth`, `profile`, `public`; пакеты: `admin/` → `achievements`, `classes`, `common`, `languages`, `lessons`, `submissions`, `tasks`, `uploads`, `user_card`, `users`; `teacher/` → `classes`, `common`, `content`, `students`, `submissions`
- **Миграции:** `001_gamification.sql`, `002_achievements.sql`
- **Таблицы:** `coin_ledger`, `custom_achievements`, `inventory`, `items`, `languages`, `lessons`, `submissions`, `tasks`, `user_achievements`, `user_pets`, `user_streaks`, `users`
- **Frontend API:** `admin`, `auth`, `client`, `content`, `index`, `profile`, `teacher`, `types`
- **Frontend Pages:** `LanguageSelect`, `LessonDetail`, `Lessons`, `Login`, `Profile`, `TeacherDashboard`; разделы: `admin/`, `lesson/`, `teacher/`
- **Компоненты:** `AchievementBadge`, `AchievementNotifier`, `AchievementsTab`, `CardChart`, `CodeInterpreter`, `LeaderboardModal`, `LessonProgress`, `ProfileContent`, `ProfileLinkButton`, `ProfileModal`, `ProtectedRoute`, `ResetPasswordModal`, `ReviewToast`, `RootLayout`, `RootRedirect`, `StatCard`, `StreakModal`, `TeacherProtectedRoute`, `UserCardContent`, `UserCardModal`, `UserProtectedRoute`
<!-- ARCH:AUTO:END -->

## Поддержание актуальности

- Автокарта выше генерируется скриптом — не править её вручную.
- После добавления/удаления/переименования модуля, роутера, миграции, таблицы, страницы, API-домена или компонента — запусти:
  `python .opencode\skills\taskgym-architecture\scripts\architecture_check.py . --update`
- В том же изменении обнови прозу этого скила и `docs/skills/architecture-reference.md`, если изменились маршруты, таблицы, формулы, роли или поток данных.
- Проверка без `--update` возвращает код 1, если карта или справочник отстали от кода.

## Правила

- Доступ: ученик — только свои `user_languages`; учитель — только свои `teacher_classes`; админ — всё. Новые ручки используют `deps.py`/`access.py`, а не проверяют роли вручную.
- `submissions`, `tasks`, `users` не менять без бэкапа и причины.
- Структура и команды: `README.md`, `docs/README.md`; источник истины по коду — этот скил и код.
- См. `docs/rating-system.md`, `docs/structure-audit.md`, `docs/achievements-plan.md`, `docs/gamification-plan.md`.
- Запуск: `uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000`; `cd frontend; npm run dev`; оба — `start.bat`.
- `backend/.env`: `APP_SECRET_KEY`, `ADMIN_PASSWORD`, `DB_PATH`. SQLite: WAL, `foreign_keys=ON`, `busy_timeout=15s`.
