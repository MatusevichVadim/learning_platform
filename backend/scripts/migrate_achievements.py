from __future__ import annotations

"""Безопасное применение миграции достижений к рабочей SQLite-базе TaskGym.

Что делает скрипт:
  1. Проверяет, что БД доступна и это SQLite.
  2. Делает резервную копию через штатный SQLite backup API (учитывает WAL).
  3. Применяет backend/migrations/002_achievements.sql (идемпотентно).
  4. Создаёт индексы производительности (backend/scripts/add_performance_indexes.py).
  5. Делает dry-run backfill достижений, затем применяет его.
  6. Проверяет целостность БД и печатает сводку.

Перед запуском на сервере остановите backend:
    sudo systemctl stop learning-backend
    cd /var/www/learning-platform
    python3 backend/scripts/migrate_achievements.py
    sudo systemctl start learning-backend

Путь к БД берётся из backend/.env (DB_PATH / DATABASE_URL), как у приложения.
Отдельный файл БД можно указать через переменную окружения DB_PATH.
"""

import argparse
import sqlite3
import subprocess
import sys
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

MIGRATION = BACKEND_DIR / "migrations" / "002_achievements.sql"
INDEX_SCRIPT = BACKEND_DIR / "scripts" / "add_performance_indexes.py"


def _sqlite_path() -> Path:
    from app.db import DATABASE_URL

    if not DATABASE_URL.startswith("sqlite:///"):
        raise SystemExit(
            "ERROR: скрипт предназначен для SQLite, а в backend/.env задан "
            f"DATABASE_URL={DATABASE_URL!r}.\n"
            "Для PostgreSQL примените backend/migrations/002_achievements.sql "
            "через psql и запустите backfill_achievements.py вручную."
        )
    raw = DATABASE_URL[len("sqlite:///"):]
    return Path(raw).expanduser().resolve()


def _table_names(conn: sqlite3.Connection) -> set[str]:
    rows = conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    ).fetchall()
    return {row[0] for row in rows}


def _backup(db_path: Path, backup_dir: Path) -> Path:
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup_path = backup_dir / f"backup-before-achievements-{stamp}.sqlite3"
    source = sqlite3.connect(str(db_path))
    target = sqlite3.connect(str(backup_path))
    try:
        source.backup(target)
    finally:
        target.close()
        source.close()
    return backup_path


def _apply_sql(db_path: Path) -> None:
    sql = MIGRATION.read_text(encoding="utf-8")
    conn = sqlite3.connect(str(db_path))
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=15000")
        conn.executescript(sql)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _apply_indexes() -> None:
    subprocess.run([sys.executable, str(INDEX_SCRIPT)], check=True, cwd=str(BACKEND_DIR.parent))


def _run_backfill() -> dict:
    from app.achievements import backfill_achievements
    from app.db import SessionLocal

    db = SessionLocal()
    try:
        print("--- backfill: dry-run ---")
        backfill_achievements(db, dry_run=True, verbose=True)
        db.rollback()

        print("--- backfill: apply ---")
        report = backfill_achievements(db, dry_run=False, verbose=True)
        db.commit()
        return report
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _verify(db_path: Path) -> None:
    conn = sqlite3.connect(str(db_path))
    try:
        integrity = conn.execute("PRAGMA integrity_check").fetchone()
        fk = conn.execute("PRAGMA foreign_key_check").fetchall()
        tables = _table_names(conn)
        ua = conn.execute(
            "SELECT COUNT(*), COALESCE(SUM(stars), 0) FROM user_achievements"
        ).fetchone()
        users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    finally:
        conn.close()

    print("--- проверка ---")
    print(f"  integrity_check: {integrity[0] if integrity else 'n/a'}")
    print(f"  foreign_key_check: {'OK' if not fk else f'{len(fk)} нарушений'}")
    print(f"  таблицы достижений: "
          f"{'OK' if {'user_achievements', 'custom_achievements'} <= tables else 'НЕТ'}")
    print(f"  пользователей: {users}; выдано достижений: {ua[0]}, звёзд: {ua[1]}")
    print("--- проверка завершена ---", flush=True)
    if not integrity or integrity[0] != "ok" or fk:
        raise SystemExit("ERROR: проверка целостности БД не пройдена")


def main() -> int:
    parser = argparse.ArgumentParser(description="Миграция достижений TaskGym (SQLite)")
    parser.add_argument("--skip-backup", action="store_true", help="Не делать бэкап (не рекомендуется)")
    parser.add_argument(
        "--backup-dir",
        type=Path,
        default=None,
        help="Куда сохранить бэкап (по умолчанию рядом с БД)",
    )
    args = parser.parse_args()

    from app.db import BACKEND_DIR as APP_BACKEND_DIR  # noqa: F401 - ensure .env loaded

    db_path = _sqlite_path()
    if not db_path.is_file():
        raise SystemExit(f"ERROR: файл БД не найден: {db_path}")

    print(f"БД: {db_path}", flush=True)
    conn = sqlite3.connect(str(db_path))
    try:
        before = _table_names(conn)
    finally:
        conn.close()
    already = "user_achievements" in before
    print(f"Миграция достижений уже применена: {'да' if already else 'нет'}", flush=True)

    if not args.skip_backup:
        backup_path = _backup(db_path, args.backup_dir or db_path.parent)
        print(f"Бэкап: {backup_path}", flush=True)
    else:
        print("WARNING: бэкап пропущен (--skip-backup)", flush=True)

    print("--- применение 002_achievements.sql ---", flush=True)
    _apply_sql(db_path)
    print("  OK", flush=True)

    print("--- индексы производительности ---", flush=True)
    _apply_indexes()

    report = _run_backfill()
    print(
        f"Готово: пользователей {report['users']}, "
        f"новых достижений {report['new_achievements']}",
        flush=True,
    )

    _verify(db_path)
    print("Миграция завершена успешно.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
