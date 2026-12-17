# Миграции БД — справочник

Подробности к скилу `db-migration-sqlite`.

## Фактическая база

```powershell
cd backend
python -c "from app.db import DATABASE_URL; print(DATABASE_URL)"
```

Бэкап 08.12.2026: **31 441 отправка, 255 пользователей, 578 задач, 28 уроков**.

| Окружение | Путь | Как задаётся |
|---|---|---|
| Dev (по умолчанию) | `backend/backend_data.sqlite3` | `DB_PATH` в `backend/.env` |
| Fallback в коде | `backend/prod.sqlite3` | `db.py`, если `DB_PATH` не задан |
| Production | SQLite из `.env` или PostgreSQL | `DATABASE_URL` перекрывает `DB_PATH` |
| Бэкапы | `backend/backups/*.sqlite3` | в git не попадают |

## Проверка целостности

```powershell
python backend\scripts\db_info.py
```

Или вручную:
```powershell
python -c "import sqlite3; c=sqlite3.connect('backend_data.sqlite3'); print(c.execute('pragma integrity_check').fetchone()); print(c.execute('pragma foreign_key_check').fetchall())"
```

## Пересборка таблицы

```sql
BEGIN;
CREATE TABLE users_new ( /* новая схема */ );
INSERT INTO users_new (id, username, /* ... явный список */) SELECT id, username, /* ... */ FROM users;
DROP TABLE users;
ALTER TABLE users_new RENAME TO users;
COMMIT;
```

Никогда `INSERT INTO ... SELECT *` — порядок колонок может не совпасть.

## Детали правил

- Новые таблицы геймификации создавать отдельно, без FK на `submissions`.
- `002_achievements.sql` создаёт `user_achievements` и `custom_achievements`; после миграции — backfill (`python backend/scripts/backfill_achievements.py --dry-run` / `--apply`).
- Для прода есть единый безопасный скрипт: `python3 backend/scripts/migrate_achievements.py` (бэкап через SQLite backup API → `002_achievements.sql` → индексы → backfill dry-run/apply → проверки). Перед запуском остановить backend, запускать от пользователя сервиса (`learning`).
- При остановленном сервере копировать все три файла: `backend_data.sqlite3`, `-wal`, `-shm`.
- Откат: восстановление бэкапа; `DROP`/`RENAME` необратимы. Бэкап — не формальность, а план Б.
