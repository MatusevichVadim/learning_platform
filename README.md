# TaskGym — учебная платформа

Веб-платформа для обучения детей 11–13 лет программированию: уроки, задачи,
автоматическая проверка, рейтинг, достижения, кабинет учителя и админка.
Backend — FastAPI + SQLAlchemy, frontend — React 18 + TypeScript + Vite,
БД — SQLite (dev) / PostgreSQL или SQLite (prod).

## Быстрый старт (Windows)

```bat
start.bat
```

Или вручную:

```powershell
# backend (из корня проекта)
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000

# frontend
cd frontend
npm run dev
```

Нужен `backend/.env` (скопируй из `backend/.env.example` и задай
`APP_SECRET_KEY`, `ADMIN_PASSWORD`, `DB_PATH`).

## Структура

```
backend/
  app/              runtime-код FastAPI (роутеры, достижения, рейтинг)
  migrations/       только SQL-миграции (001_gamification, 002_achievements)
  scripts/          рабочие обслуживающие скрипты
    migrate_achievements.py   безопасная миграция достижений (бэкап → SQL → backfill)
    backfill_achievements.py  ретроактивная выдача достижений
    add_performance_indexes.py индексы для существующей БД
    db_info.py                readonly-сводка по БД
  tests/            изолированные проверки на временной БД
  backups/          локальные бэкапы БД (в git не попадают)
  backend_data.sqlite3  рабочая dev-БД (в git не попадает)
  prod.sqlite3      fallback, если DB_PATH не задан
frontend/src/       React-приложение (api/, pages/, components/)
docs/               планы, отчёты, справочники (см. docs/README.md)
deploy/             конфигурация VPS (nginx, systemd, скрипты установки)
.opencode/skills/   проектные скилы и их скрипты
AGENTS.md           правила для агента/разработчика
```

## Полезные команды

```powershell
# проверить БД (только чтение)
python backend\scripts\db_info.py

# проверить backend на временных БД
python backend\tests\verify_optimizations.py
python backend\tests\verify_quiz_limit.py
python backend\tests\test_language_access.py

# проверить структуру проекта
python .opencode\skills\code-structure\scripts\structure_report.py .

# проверить актуальность архитектурной карты
python .opencode\skills\taskgym-architecture\scripts\architecture_check.py .

# проверить экономику по бэкапу
python .opencode\skills\economy-audit\scripts\economy_report.py backend\backups\backup0812.sqlite3 --days 84
```

## Миграции БД

Новые миграции добавляются только в `backend/migrations/` в виде
пронумерованных `.sql`. Перед изменением БД обязательно делай бэкап
(правила — `.opencode/skills/db-migration-sqlite/SKILL.md`).

Для прода достижений используется один безопасный скрипт:

```bash
python3 backend/scripts/migrate_achievements.py
```

Он делает бэкап через SQLite backup API, применяет
`backend/migrations/002_achievements.sql`, создаёт индексы, запускает backfill
и проверяет целостность. Перед запуском остановить backend.

## Документация

- `AGENTS.md` — правила и факты о проекте.
- `docs/README.md` — индекс документов.
- `.opencode/skills/taskgym-architecture/SKILL.md` — актуальная карта кода.
