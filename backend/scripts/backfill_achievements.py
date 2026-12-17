from __future__ import annotations

"""Ретроактивная выдача достижений и пересчёт рейтинга.

Запуск (из корня проекта):
    python backend/scripts/backfill_achievements.py --dry-run
    python backend/scripts/backfill_achievements.py --apply

Перед --apply обязательно сделайте бэкап базы (см. skill db-migration-sqlite).
"""

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.achievements import backfill_achievements  # noqa: E402
from app.db import SessionLocal  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Backfill TaskGym achievements")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--dry-run", action="store_true", help="Только показать отчёт")
    group.add_argument("--apply", action="store_true", help="Записать достижения и рейтинг")
    args = parser.parse_args()

    dry_run = not args.apply
    db = SessionLocal()
    try:
        report = backfill_achievements(db, dry_run=dry_run, verbose=True)
        if dry_run:
            db.rollback()
            print("DRY RUN: изменения не сохранены.")
        else:
            db.commit()
            print(
                f"APPLY: сохранено. Пользователей: {report['users']}, "
                f"новых достижений: {report['new_achievements']}."
            )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
