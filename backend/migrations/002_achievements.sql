-- 002_achievements.sql
-- Система достижений TaskGym.
--
-- ВАЖНО:
--   * Перед запуском сделай бэкап базы (скил db-migration-sqlite).
--   * Скрипт идемпотентен: CREATE TABLE / INDEX IF NOT EXISTS.
--   * Рейтинг: users.rating = сумма tasks.rating за решённые задачи
--     + сумма user_achievements.stars. После миграции запусти backfill:
--       python backend/scripts/backfill_achievements.py --dry-run
--       python backend/scripts/backfill_achievements.py --apply
--   * Применение (SQLite):
--       sqlite3 backend_data.sqlite3 ".read migrations/002_achievements.sql"

BEGIN;

-- Выданные достижения. Строка только добавляется; stars — снимок на момент
-- выдачи (правка каталога не отбирает уже начисленное).
CREATE TABLE IF NOT EXISTS user_achievements (
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_id TEXT    NOT NULL,              -- код встроенной ачивы или custom:<id>
    earned_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notified_at    DATETIME,                      -- NULL = тост ещё не показан ученику
    stars          INTEGER NOT NULL DEFAULT 0,    -- снимок звёзд на момент выдачи
    PRIMARY KEY (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS ix_user_achievements_user ON user_achievements(user_id, earned_at);
CREATE INDEX IF NOT EXISTS ix_user_achievements_pending ON user_achievements(user_id, notified_at);

-- Конструктор достижений администратора: собственные достижения и их условия.
CREATE TABLE IF NOT EXISTS custom_achievements (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT    NOT NULL,
    description      TEXT    NOT NULL DEFAULT '',
    hint             TEXT    NOT NULL DEFAULT '',
    category         TEXT    NOT NULL DEFAULT 'custom',
    tier             TEXT    NOT NULL DEFAULT 'common',
    icon             TEXT    NOT NULL DEFAULT 'star',
    stars            INTEGER NOT NULL DEFAULT 1,
    mode             TEXT    NOT NULL DEFAULT 'normal',   -- normal | retry | missable
    is_secret        INTEGER NOT NULL DEFAULT 0,
    is_active        INTEGER NOT NULL DEFAULT 1,
    condition_type   TEXT    NOT NULL,
    condition_target INTEGER NOT NULL DEFAULT 1,
    condition_extra  TEXT    NOT NULL DEFAULT '{}',       -- JSON: language_id, lesson_id, kind, min_rating, min_solved
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_custom_achievements_active ON custom_achievements(is_active);

COMMIT;
