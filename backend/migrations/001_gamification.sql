-- 001_gamification.sql
-- Геймификация TaskGym: монеты, магазин, инвентарь, серии занятий, питомцы.
--
-- ВАЖНО:
--   * Перед запуском сделай бэкап базы (скил db-migration-sqlite).
--   * Блок ALTER не идемпотентен: повторный запуск упадёт на
--     "duplicate column name". Таблицы и индексы — IF NOT EXISTS.
--   * Экономика: скил taskgym-economy, цены — docs/balance-report-2026-12-08.md.
--   * У детей одно занятие в неделю: серия считается в занятиях, кап — за занятие.
--
-- Применение (SQLite):
--   sqlite3 backend_data.sqlite3 ".read migrations/001_gamification.sql"

BEGIN;

-- ---------------------------------------------------------------- users
ALTER TABLE users ADD COLUMN coins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN equip_character_id INTEGER;
ALTER TABLE users ADD COLUMN equip_pet_id INTEGER;

-- ---------------------------------------------------------------- каталог
CREATE TABLE IF NOT EXISTS items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    kind          TEXT    NOT NULL,              -- character | clothes | pet | accessory
    slot          TEXT,                          -- body|hair|top|bottom|shoes|hat|accessory|pet
    name          TEXT    NOT NULL,
    tier          INTEGER NOT NULL DEFAULT 1,    -- 1..4, 5 = только за достижение
    price         INTEGER NOT NULL DEFAULT 0,    -- 0 = не продаётся
    unlock_level  INTEGER NOT NULL DEFAULT 1,    -- уровень effective_rating
    image         TEXT,
    is_active     INTEGER NOT NULL DEFAULT 1,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    CHECK (price >= 0),
    CHECK (tier BETWEEN 1 AND 5)
);

CREATE INDEX IF NOT EXISTS ix_items_shop ON items(is_active, kind, tier);

-- ---------------------------------------------------------------- инвентарь
CREATE TABLE IF NOT EXISTS inventory (
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id     INTEGER NOT NULL REFERENCES items(id),
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_equipped INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS ix_inventory_user ON inventory(user_id);

-- ---------------------------------------------------------------- журнал монет
-- sum(delta) по пользователю обязан совпадать с users.coins.
CREATE TABLE IF NOT EXISTS coin_ledger (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    delta      INTEGER NOT NULL,
    reason     TEXT    NOT NULL,   -- task|repeat|streak|quest|purchase|refund|admin
    ref_id     INTEGER,            -- task_id / item_id
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CHECK (reason IN ('task','repeat','streak','quest','purchase','refund','admin'))
);

CREATE INDEX IF NOT EXISTS ix_ledger_user_time ON coin_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_ledger_time ON coin_ledger(created_at);

-- ---------------------------------------------------------------- серии занятий
-- Не дни: у ребёнка одно занятие в неделю. last_lesson_week = '2026-W49'.
CREATE TABLE IF NOT EXISTS user_streaks (
    user_id           INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    current_lessons   INTEGER NOT NULL DEFAULT 0,
    best_lessons      INTEGER NOT NULL DEFAULT 0,
    last_lesson_week  TEXT,
    freeze_tokens     INTEGER NOT NULL DEFAULT 0,
    updated_at        DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------- питомцы
CREATE TABLE IF NOT EXISTS user_pets (
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id      INTEGER NOT NULL REFERENCES items(id),
    stage        INTEGER NOT NULL DEFAULT 1,   -- 1..3, только рост
    lessons_seen INTEGER NOT NULL DEFAULT 0,
    acquired_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, item_id),
    CHECK (stage BETWEEN 1 AND 3)
);

CREATE INDEX IF NOT EXISTS ix_user_pets_user ON user_pets(user_id);

-- ---------------------------------------------------------------- стартовый магазин
-- Цены v2 под доход ~26 монет за занятие.
INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'character', 'body', 'Персонаж 1', 1, 30, 1, '/assets/characters/base_01.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Персонаж 1');

INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'character', 'body', 'Персонаж 2', 2, 90, 2, '/assets/characters/base_02.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Персонаж 2');

INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'character', 'body', 'Персонаж 3', 3, 200, 3, '/assets/characters/base_03.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Персонаж 3');

-- одежда: тир 1 (первая покупка), тир 2 (месяц), тир 3 (комплект)
INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'clothes', 'hat', 'Кепка', 1, 35, 1, '/assets/clothes/hat/cap_blue.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Кепка');

INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'clothes', 'top', 'Худи', 2, 100, 2, '/assets/clothes/top/hoodie_red.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Худи');

INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'clothes', 'shoes', 'Кроссовки', 2, 90, 2, '/assets/clothes/shoes/sneakers_white.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Кроссовки');

INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'accessory', 'accessory', 'Очки', 1, 40, 1, '/assets/accessories/glasses_round.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Очки');

-- питомцы: тир 3, три стадии
INSERT INTO items (kind, slot, name, tier, price, unlock_level, image)
SELECT 'pet', 'pet', 'Кот', 3, 220, 3, '/assets/pets/cat/cat_01.png'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'Кот');

COMMIT;
