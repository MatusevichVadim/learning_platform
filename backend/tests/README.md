# Проверки backend

Все проверки в этой папке создают временную SQLite-базу и **не затрагивают**
рабочую `backend/backend_data.sqlite3`.

Запуск из корня проекта:

```powershell
python backend\tests\verify_optimizations.py   # API, сортировки, рейтинг, здоровье БД
python backend\tests\verify_quiz_limit.py      # лимит 3 попыток в quiz
python backend\tests\test_language_access.py   # доступ ученика к языкам
```

Тесты используют `TestClient` (дополнительных пакетов не требуют) и печатают
итог `PASSED` / `all checks passed`; при ошибке возвращают код 1.
