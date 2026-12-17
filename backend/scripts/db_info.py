"""Краткая сводка по рабочей БД TaskGym (только чтение).

Показывает путь/диалект БД, целостность и число строк по таблицам.
Рабочую базу не изменяет.

Запуск (из корня проекта):
    python backend/scripts/db_info.py
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import inspect, text  # noqa: E402

from app.db import engine  # noqa: E402


def main() -> int:
    print(f"БД: {engine.url.render_as_string(hide_password=True)}")
    inspector = inspect(engine)
    tables = sorted(inspector.get_table_names())

    if engine.dialect.name == "sqlite":
        with engine.connect() as conn:
            integrity = conn.execute(text("PRAGMA integrity_check")).scalar()
            fk_errors = conn.execute(text("PRAGMA foreign_key_check")).fetchall()
        print(f"integrity_check: {integrity}")
        print(f"foreign_key_check: {'OK' if not fk_errors else f'{len(fk_errors)} нарушений'}")

    preparer = engine.dialect.identifier_preparer
    with engine.connect() as conn:
        for table in tables:
            count = conn.execute(
                text(f"SELECT COUNT(*) FROM {preparer.quote(table)}")
            ).scalar()
            print(f"  {table:24} {count}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
