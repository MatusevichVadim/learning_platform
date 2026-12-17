---
name: DB Migration (SQLite)
description: Безопасные миграции TaskGym (SQLite dev, PostgreSQL prod): бэкап, схемы, идемпотентность.
---

# Миграции БД

Потеря данных недопустима: **миграция без бэкапа = инцидент**. Перед любым изменением схемы или массовой правкой данных — бэкап и явная причина.

## Где база

- Dev: `backend/backend_data.sqlite3` (`DB_PATH` в `backend/.env`); fallback — `backend/prod.sqlite3`.
- Prod: SQLite-файл из `.env` или PostgreSQL (`DATABASE_URL` перекрывает `DB_PATH`).
- Бэкапы: `backend/backups/backup*.sqlite3` (в git не попадают).

## Обязательный порядок

1. **Бэкап** (SQLite в WAL — только `.sqlite3` недостаточно). Штатный backup API:
   ```powershell
   python -c "import sqlite3,datetime; s=sqlite3.connect('backend_data.sqlite3'); d=sqlite3.connect('backup-' + datetime.datetime.now().strftime('%Y%m%d-%H%M') + '.sqlite3'); s.backup(d); d.close(); s.close()"
   ```
   При остановленном сервере можно скопировать `backend_data.sqlite3` + `-wal` + `-shm`.
2. Миграция — пронумерованный файл в `backend/migrations/` (`001_gamification.sql`, `002_achievements.sql`). Новые только в `backend/migrations/`, не дублировать в корне.
3. Применить **в одной транзакции**.
4. Проверить `pragma integrity_check` и `pragma foreign_key_check`.
5. Только потом запускать приложение.

## SQLite: можно / нельзя

| Операция | Можно? |
|---|---|
| `ALTER TABLE ... ADD COLUMN` | ✅ быстро и безопасно |
| `DROP COLUMN` / `RENAME COLUMN` | ⚠️ ломает старый код/ORM |
| Изменить тип / `NOT NULL` у колонки | ❌ только пересборка таблицы |
| Пересборка таблицы | ✅ create new → copy → drop → rename |

## Правила TaskGym

- Не трогать `submissions`, `tasks`, `users` без явной причины и бэкапа.
- Новые таблицы геймификации (`items`, `inventory`, `coin_ledger`, `user_streaks`, `user_pets`) — **без FK на `submissions`** (31k строк, каскады не нужны).
- `DEFAULT` только явные: `DEFAULT 0`, `DEFAULT CURRENT_TIMESTAMP`.
- Индексы сразу под реальные запросы: `coin_ledger(user_id, created_at)`, `inventory(user_id)`, `items(is_active, kind, tier)`.
- Миграции идемпотентны: `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`.
- `ADD COLUMN` нельзя `NOT NULL` без `DEFAULT`.
- `Base.metadata.create_all()` в `init_db()` создаёт только отсутствующие таблицы, колонки в существующие **не** добавляет — нужен `ALTER`.
- После изменения `tasks.rating` → `POST /api/admin/recompute-ratings`.
- Откат = восстановление бэкапа (`DROP`/`RENAME` необратимы).
- Команды проверок, SQL пересборки и детали: `docs/skills/db-migration-reference.md`.
