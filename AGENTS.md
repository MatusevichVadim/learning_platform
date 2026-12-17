# TaskGym — заметки для агента

Платформа для обучения детей 11–13 лет: уроки, задачи, автоматическая проверка,
рейтинг, кабинет учителя и админка. Backend — FastAPI + SQLAlchemy, frontend —
React 18 + TypeScript + Vite. БД — SQLite в dev, PostgreSQL в prod.

**Главный факт:** у детей **одно занятие в неделю** (подтверждено бэкапом:
92% «ученик-недель» = 1 активный день). Любая экономика и UX считаются
за занятие, а не за день.

## Перед работой

| Задача | Скил |
|---|---|
| Где что лежит, куда вставлять код | `taskgym-architecture` |
| Монеты, цены, кап, серии, уровни | `taskgym-economy` |
| «Как баланс?», проверка экономики | `economy-audit` |
| Любая миграция БД | `db-migration-sqlite` |
| Тексты для детей | `kids-ux-copy` |
| Картинки персонажей/одежды | `avatar-assets` |
| Рефакторинг и структура | `code-structure` |
| Изменил модули/роуты/таблицы/страницы/API | обнови `taskgym-architecture` (`architecture_check.py --update`) |

## Факты о базе (бэкап 08.12.2026)

- 255 пользователей (241 ученик, 13 учителей, 1 админ), 31 441 отправка,
  578 задач, 28 уроков, 6 языков.
- `tasks.rating` — сложность 1–5, средняя 1.98; 65% задач имеют rating = 1.
- `users.rating` = сумма `tasks.rating` за уникальные решённые задачи + сумма
  `user_achievements.stars`. `users.rating_bonus` — ручная правка.
- Эффективный рейтинг = `rating + rating_bonus`. Рейтинг **не тратится**.
- Валюта геймификации — отдельное поле `users.coins` + журнал `coin_ledger`.
- Медиана: 25 звёзд за неделю, 95 звёзд за всё время. Цены обязаны это учитывать.

## Правила

- Не изменять `submissions`, `tasks`, `users` без бэкапа и явной причины.
- Не делать `UPDATE users SET coins` без записи в `coin_ledger`.
- Рейтинг и монеты — разные сущности. Никакой одежды, влияющей на очки.
- После изменения `tasks.rating` — `POST /api/admin/recompute-ratings`.
- Не отбирать купленное и не наказывать за пропуск недели.
- Не дублировать миграции в корне и в `backend/` — новые только в `backend/migrations/`.
- Структура и команды: `README.md`, `docs/README.md`; источник истины по коду — скил `taskgym-architecture`.
- Обслуживающие скрипты — только в `backend/scripts/`, проверки — в `backend/tests/`, бэкапы — в `backend/backups/`.
- Меняешь структуру (модули, роуты, таблицы, страницы, API, компоненты) — обнови `taskgym-architecture`: `python .opencode\skills\taskgym-architecture\scripts\architecture_check.py . --update`; проверка без `--update` покажет устаревание.

## Структурный аудит (deslop-please)

- Запускай `python .opencode\skills\code-structure\scripts\structure_report.py .`
  перед крупным рефакторингом и после него.
- Находки исправляй от первопричины, а не механическими переносами:
  - `module-cycle` / `tangle`: какой слой абстракции выше? Кто кого должен знать?
  - `field-leak` / `shallow-module`: зачем эти поля и функции? Можно ли спрятать
    их за узким интерфейсом?
  - `time-in-test`: чего ждёт тест? Передавай время/событие явно.
- Перед правкой рисуй схему «до / после».
- Оригинальный бинарь `deslop-please` — только macOS/Linux (Rust); на Windows
  используем локальный `structure_report.py`.

## Команды

```powershell
# backend
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
# frontend
cd frontend; npm run dev
# оба
start.bat

# аудит экономики
python .opencode\skills\economy-audit\scripts\economy_report.py backend\backups\backup0812.sqlite3 --days 84

# проверки backend (на временной БД)
python backend\tests\verify_optimizations.py
python backend\tests\verify_quiz_limit.py
python backend\tests\test_language_access.py

# сводка по рабочей БД (только чтение)
python backend\scripts\db_info.py

# аудит структуры
python .opencode\skills\code-structure\scripts\structure_report.py .
```

## Неизвестно / не трогать

- Production-база — SQLite/PostgreSQL по `backend/.env`; локальные скрипты запускать только на копии.
- Папка `deploy/` — отдельный контур, не менять без запроса.
