# Система рейтинга TaskGym

Актуально на 17.12.2026. Источник истины по формулам — `backend/app/rating.py`,
`backend/app/achievements.py` и скил `taskgym-architecture`.

## Формула

```
users.rating = Σ tasks.rating (за уникальные решённые задачи)
             + Σ user_achievements.stars (выданные достижения)
```

- `tasks.rating` — сложность задачи **1–5**; начисляется один раз за первое
  правильное решение задачи.
- `user_achievements.stars` — снимок звёзд на момент выдачи достижения;
  выданное не отбирается даже при изменении каталога.
- `users.rating_bonus` — ручная правка администратора.
- **Эффективный рейтинг** в интерфейсе = `users.rating + users.rating_bonus`
  (`effective_rating(user)`). Рейтинг **не тратится** на покупки.
- Повторных бонусов за серию нет: рубежи серии (5/10/15/20 и т.д.) —
  одноразовые достижения.

## Серия

Серия считается по истории отправок (`replay` в `achievement_history.py`) и
в БД не хранится. `pending` ставит серию на паузу, ошибка сбрасывает текущую
серию, но лучшая серия и уже выданные достижения сохраняются.

## Где пересчитывается

- `apply_rating(db, user_id, mark_notified=..., rating_before=...)`
  (`backend/app/rating.py`) — единый пересчёт: история → replay → выдача
  новых достижений → `users.rating`.
- Вызывается при отправке решения, ручной проверке админом/учителем,
  изменении `tasks.rating`, массовом пересчёте.
- Массовый пересчёт: `POST /api/admin/recompute-ratings`
  (и ретроактивная выдача: `python backend/scripts/backfill_achievements.py --apply`).

## Где хранится

| Таблица | Поле | Назначение |
|---|---|---|
| `tasks` | `rating` | вес задачи 1–5 |
| `users` | `rating` | вычисляемая часть рейтинга |
| `users` | `rating_bonus` | ручная правка администратора |
| `user_achievements` | `stars` | звёзды за достижение (снимок) |

При изменении `tasks.rating` старый кэш `users.rating` устаревает — нужен
`POST /api/admin/recompute-ratings`. Подробности по достижениям:
`docs/skills/architecture-reference.md`, `docs/achievements-plan.md`.
