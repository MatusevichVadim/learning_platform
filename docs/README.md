# Документация TaskGym

| Документ | О чём |
|---|---|
| `../README.md` | быстрый старт, структура проекта, команды |
| `../AGENTS.md` | правила работы агента/разработчика |
| `rating-system.md` | актуальная формула рейтинга и достижений |
| `achievements-plan.md` | план и детали системы достижений |
| `gamification-plan.md` | план экономики (монеты, магазин, питомцы) |
| `balance-report-2026-12-08.md` | замеры баланса по бэкапу 08.12.2026 |
| `structure-audit.md` | структурный аудит и история рефакторинга |
| `achievements/mockup.html` | макет профиля/достижений |
| `achievements/icon-preview.html` | превью иконок и рамок тиров |
| `skills/architecture-reference.md` | подробная карта архитектуры |
| `skills/*-reference.md` | справочники к проектным скилам |

Актуальная карта кода также автоматически поддерживается в
`.opencode/skills/taskgym-architecture/SKILL.md`:

```powershell
python .opencode\skills\taskgym-architecture\scripts\architecture_check.py . --update
python .opencode\skills\taskgym-architecture\scripts\architecture_check.py .
```
