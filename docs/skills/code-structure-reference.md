# Code Structure — справочник

Подробности к скилу `code-structure`. Читать при разборе аудита или рефакторинге.

## Проверки deslop-lite

- `module-cycle` — цикл импортов между модулями.
- `tangle` — взаимная связность без прямого цикла.
- `field-leak` — доступ к полям класса снаружи.
- `shallow-module` — тонкая логика при широком публичном API.
- `time-in-test` — зависимость тестов от реального времени/сна.
- `wide-module`, `many-exports`, `data-bag`, `long-file` — пороги из таблицы в SKILL.md.

Оригинал — https://github.com/deterministic-machines/deslop-please (Rust, macOS/Linux):
```bash
cargo install deslop-please
deslop-please --lang python
deslop-please --lang ts
```

## Замеры

### До (08.12.2026)

```
84 исходных файла (55 py, 29 ts/js), 16 618 строк, 6 ERROR

  1503 frontend/src/pages/TeacherDashboard.tsx
  1246 backend/app/routers/admin.py
  1072 frontend/src/pages/admin/TasksTab.tsx
   777 frontend/src/pages/LessonDetail.tsx
   754 backend/app/routers/teacher.py
   747 frontend/src/pages/admin/SubmissionsTab.tsx

module-cycle: нет
wide-module:  backend.app.routers.admin (42 public funcs)
              backend.app.routers.teacher (20 public funcs)
many-exports: frontend/src/api.ts (55)
```

### После (09.12.2026)

```
152 исходных файла (68 py, 84 ts/js), 18 197 строк, 0 ERROR
warn > 400 строк: backend/tests/verify_optimizations.py (406) — служебный скрипт
module-cycle: нет
```

Что сделано: `routers/admin.py` и `routers/teacher.py` разложены на пакеты по доменам; фронтовые монолиты — на `вид + хук` (`pages/teacher/*`, `pages/lesson/*`, `pages/admin/{submissions,tasks,users,lessons}/*`); `api.ts` — на `api/{client,types,auth,content,profile,teacher,admin,index}.ts`. Подробный отчёт и диаграммы: `docs/structure-audit.md`.

### Скрытая связность db ↔ models

Настоящего цикла нет: `models.py` импортирует `Base` из `db.py`, а `db.init_db()` делает `from . import models` локально. Если понадобится чистый слой — вынести `Base` в `app/base.py`:

```
Сейчас:                         Гигиена:
db.py ──import──> models.py     app/base.py (Base)
  ▲                  │            ▲        ▲
  └──local import────┘          db.py    models.py
```

Не приоритет: делать только вместе с другими правками `db.py`.

## Блок для AGENTS.md

```markdown
- Запускай `python .opencode\skills\code-structure\scripts\structure_report.py .`
  перед крупным рефакторингом и после него.
- Находки исправляй от первопричины, а не механическими переносами:
  - `module-cycle` / `tangle`: какой слой абстракции выше? Кто кого должен знать?
  - `field-leak` / `shallow-module`: зачем эти поля и функции? Можно ли спрятать
    их за узким интерфейсом?
  - `time-in-test`: чего ждёт тест? Передавай время/событие явно.
- Перед правкой рисуй схему «до / после».
```
