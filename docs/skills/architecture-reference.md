# TaskGym — справочник по архитектуре

Подробные заметки к скилу `taskgym-architecture`. Читать по необходимости.

## Структура репозитория

```
rrrr/
├── backend/
│   ├── app/
│   │   ├── main.py, config.py, db.py, models.py, schemas.py
│   │   ├── auth.py, deps.py, access.py
│   │   ├── rating.py, stats.py, checker.py, seed.py
│   │   ├── achievements.py, achievement_types.py, achievement_catalog.py
│   │   ├── achievement_store.py, achievement_history.py, achievement_backfill.py
│   │   └── routers/
│   │       ├── public.py, profile.py, auth.py
│   │       ├── admin/  (users, languages, lessons, tasks, submissions, achievements, classes, common, user_card, uploads)
│   │       └── teacher/ (classes, content, students, submissions, common)
│   ├── migrations/ (001_gamification.sql, 002_achievements.sql)
│   ├── scripts/    (migrate_achievements, backfill_achievements, add_performance_indexes, db_info)
│   ├── tests/      (verify_optimizations, verify_quiz_limit, test_language_access — на временной БД)
│   ├── backups/    (локальные бэкапы SQLite, в git не попадают)
│   ├── backend_data.sqlite3
│   └── prod.sqlite3 (fallback, если DB_PATH не задан)
├── frontend/src/
│   ├── main.tsx
│   ├── api/{client,types,auth,content,profile,teacher,admin,index}.ts
│   ├── pages/ (Home, Login, LanguageSelect, Lessons, LessonDetail, Profile, TeacherDashboard, admin/, teacher/, lesson/)
│   └── components/ (AchievementBadge, AchievementsTab, AchievementNotifier, ReviewToast,
│       ProfileContent, ProfileModal, ProfileLinkButton, StreakModal, UserCardContent,
│       UserCardModal, CardChart, LeaderboardModal, ...)
├── docs/           (индекс — docs/README.md, рейтинг — docs/rating-system.md)
└── start.bat
```

## Маршруты API

| Префикс | Файл | Что внутри |
|---|---|---|
| `/api` | `public.py` | `GET /languages`, `/lessons`, `/lessons/{id}`, `/tasks`; `POST /tasks/{id}/submit-quiz`, `/submit-code`; `GET /progress`, `/leaderboard` |
| `/api/auth` | `auth.py` | `POST /login`, `POST /logout`, `GET /me` |
| `/api/profile` | `profile.py` | `GET /summary`, `/card`, `/streak`, `/submissions`, `/submissions/{id}`; `GET /achievements/pending`, `POST /achievements/ack` |
| `/api/teacher` | `teacher/` | классы, ученики, языки учеников, проверка pending-отправок |
| `/api/admin` | `admin/` | пользователи, языки, уроки, задачи, отправки, достижения (`/api/admin/achievements`), `POST /recompute-ratings`, загрузка картинок для Markdown (`POST /api/admin/markdown/upload-image`) |

## Таблицы (SQLite)

| Таблица | Ключевые поля | Замечания |
|---|---|---|
| `users` | `id, username, hashed_password, full_name, role, is_active, user_class, rating, rating_bonus, coins` | `role ∈ {admin, teacher, user}` |
| `languages` | `id (строка), name, is_custom, image_url` | id вида `python`, `cpp` |
| `lessons` | `id, language, language_id, title, order_index, additional_info` | `language` — legacy-строка |
| `tasks` | `id, lesson_id, title, description, kind, test_spec, order_index, rating` | `kind ∈ {quiz, code}`, `rating 1..5` |
| `submissions` | `id, user_id, task_id, answer, code, is_correct, result, status, created_at` | `status ∈ {pending, completed}` |
| `user_languages` | `user_id, language_id` | доступ ученика к языкам |
| `teacher_classes` | `teacher_id, user_class` | какие классы ведёт учитель |
| `user_achievements` | `user_id, achievement_id, earned_at, notified_at, stars` | PK `(user_id, achievement_id)`, `stars` — снимок; `notified_at IS NULL` — тост не показан; `achievement_id` = код или `custom:<id>` |
| `custom_achievements` | `id, name, description, hint, category, tier, icon, stars, mode, is_secret, is_active, condition_type, condition_target, condition_extra` | конструктор ачив админа; `mode ∈ {normal, retry, missable}` |

## Рейтинг и достижения (детали)

- Формула: `users.rating = сумма tasks.rating за уникальные решённые + сумма user_achievements.stars`.
- `users.rating_bonus` — ручная правка админа; эффективный рейтинг в UI = `rating + rating_bonus` (`effective_rating`).
- `apply_rating(db, user_id, *, mark_notified=True, rating_before=None)` → `ProgressResult` (`rating`, `base_rating`, `achievement_stars`, `streak`, `best_streak`, `next_streak`, `achievements_unlocked`, `rating_delta`).
- `compute_rating(db, user_id)` — снимок без выдачи (baseline для delta).
- Вызовы пересчёта: `public.py` (submit_quiz/submit_code), `admin/submissions.py`, `teacher/submissions.py`, `admin/tasks.py` (смена рейтинга задачи), `POST /api/admin/recompute-ratings`.
- Ответы submit/review содержат `rating`, `rating_delta`, `streak`, `best_streak`, `next_streak`, `achievements_unlocked`. Обычный submit помечает тосты показанными, ревью/офлайн — `notified_at = NULL` (очередь pending).
- Серия: `pending` — пауза; ошибка сбрасывает текущую серию; лучшая серия и выданные ачивы не отбираются.
- Рейтинг никогда не тратится. Монеты — отдельное поле `users.coins` + журнал `coin_ledger`.

## Карточка ученика

- Один расчёт: `stats.py::build_user_card(...)`; используют `/api/profile/card`, `/api/admin/users/{id}/card`, `/api/teacher/students/{id}/card`, `/api/profile/summary`.
- «Результат» = доля задач, решённых с первой попытки (первый проверенный ответ верный; pending в знаменатель не входят).
- `lesson_progress.total_tasks` — все задачи урока; `total_code_tasks` / `total_quiz_tasks` — тот же знаменатель по типам.
- Одна строка на задачу: `submissions[].attempts`.
- Плитки: «Решено задач», «С первой попытки», «Не с первой попытки», «Задачи с кодом», «Задачи-тесты»; подсказки «из N начатых» (`attempted_code_tasks` / `attempted_quiz_tasks`, сумма = `attempted_tasks`).
- График: по умолчанию по урокам (полный знаменатель), переключается на занятия/языки. Высота — все задачи группы; внутри: решённый код (зелёный), решённые тесты (синий), не решено (серый). Клик показывает числа. Для занятий «всего» = задачи, открытые в эту неделю.
- `lesson_progress.order_index` — порядок столбиков; одноимённые уроки разных языков подписываются языком.
- UI: `CardChart.tsx`, `UserCardContent.tsx`, `UserCardModal` (у админа/учителя). У ученика — `ProfileModal` поверх страницы (общий `ProfileContent.tsx` со страницей `/profile`), вкладки «Достижения» (`/profile?tab=achievements`).

## Доступ и роли

- `deps.py` / `access.py`: ученик видит только языки из `user_languages`.
- Учитель — только учеников своих `teacher_classes`.
- Админ — всё.
- Новые ручки переиспользуют эти зависимости.

## Запуск и проверки

```powershell
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
cd frontend; npm run dev
start.bat
python .opencode\skills\code-structure\scripts\structure_report.py .
```

- `backend/.env`: `APP_SECRET_KEY`, `ADMIN_PASSWORD`, `DB_PATH`.
- SQLite: WAL, `foreign_keys=ON`, `busy_timeout=15s`.
- Миграция достижений: `backend/migrations/002_achievements.sql`; полный прогон — `python backend/scripts/migrate_achievements.py`; только backfill — `python backend/scripts/backfill_achievements.py --dry-run` / `--apply`.
- Проверки backend: `python backend/tests/verify_optimizations.py`, `verify_quiz_limit.py`, `test_language_access.py` (все на временной БД). Сводка по БД: `python backend/scripts/db_info.py`.

## Куда встраивать геймификацию (план)

См. `docs/gamification-plan.md`. Кратко: начисление монет — после `apply_rating(...)` в submit_quiz/submit_code и обеих ветках ручной проверки; общий `award_coins(...)`; ответы несут `rating_delta`; витрина — отдельный роутер; фронт — новая страница + `api/` по доменам.

## Известный структурный долг

См. `docs/structure-audit.md` и скил `code-structure`. Коротко: `db.py` локально импортирует `models` (можно вынести `Base` в `app/base.py`); старые скрипты и дубли миграций удалены (новые миграции — только в `backend/migrations/`); следить за порогами длины файлов.
