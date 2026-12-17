#!/usr/bin/env python3
"""economy_report.py — аудит экономики TaskGym по SQLite-базе.

Только читает базу (mode=ro). Ничего не пишет.

Учитывает реальный формат: у детей ОДНО занятие в неделю.
Поэтому доход считается за занятие (активный день), а не за день недели.

Использование:
    python economy_report.py backend/backups/backup0812.sqlite3
    python economy_report.py backend/backups/backup0812.sqlite3 --days 84
    python economy_report.py backend/backend_data.sqlite3 --all
"""

from __future__ import annotations

import argparse
import sqlite3
import statistics
import sys
from datetime import datetime, timedelta

STREAK_MILESTONES = (5, 10, 15, 20)
MEDIAN_INCOME = 26  # монет за занятие, из бэкапа 08.12.2026


def setup_stdout() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def q(c, sql, params=()):
    return list(c.execute(sql, params))


def one(c, sql, params=()):
    row = c.execute(sql, params).fetchone()
    return row[0] if row else None


def exists(c, name):
    return one(c, "select 1 from sqlite_master where type='table' and name=?", (name,)) == 1


def pct(values, p):
    vals = sorted(v for v in values if v is not None)
    if not vals:
        return None
    return vals[min(len(vals) - 1, int(len(vals) * p))]


def med(values):
    vals = [v for v in values if v is not None]
    return statistics.median(vals) if vals else None


def fmt(v, digits=1):
    if v is None:
        return "—"
    if isinstance(v, float):
        return f"{v:.{digits}f}"
    return str(v)


def overview(c, since, all_time):
    print("== Обзор")
    if all_time:
        print("  период: вся история")
    else:
        print(f"  период: с {since}")
    users_total = one(c, "select count(*) from users")
    students = one(c, "select count(*) from users where role='user'")
    print(f"  пользователей: {users_total} (учеников {students})")
    print(f"  отправок: {one(c, 'select count(*) from submissions')}, "
          f"уроков: {one(c, 'select count(*) from lessons')}, "
          f"задач: {one(c, 'select count(*) from tasks')}")
    mn, mx = c.execute("select min(created_at), max(created_at) from submissions").fetchone()
    print(f"  данные: {mn} .. {mx}")
    active = one(c, "select count(distinct user_id) from submissions where created_at >= ?", (since,))
    print(f"  активных учеников за период: {active}")


def cadence(c, since):
    print("\n== Ритм занятий (ученик × ISO-неделя)")
    rows = q(c, """
        select s.user_id, strftime('%Y-%W', s.created_at) w,
               count(distinct date(s.created_at)) days,
               sum(case when s.is_correct = 1 then 1 else 0 end) correct,
               coalesce(sum(case when s.is_correct = 1 then t.rating else 0 end), 0) stars
        from submissions s join tasks t on t.id = s.task_id
        where s.created_at >= ?
        group by s.user_id, w
    """, (since,))
    if not rows:
        print("  нет данных за период — увеличь --days")
        return
    days = [r[2] for r in rows]
    stars = [r[4] for r in rows]
    print(f"  ученик-недель: {len(rows)}")
    print(f"  занятий в неделю: медиана {fmt(med(days))}, "
          f"p90 {fmt(pct(days, .9))}, max {fmt(max(days))}; "
          f"доля недель с 1 занятием: {100 * sum(1 for d in days if d == 1) / len(days):.0f}%")
    print(f"  монет/звёзд за неделю: медиана {fmt(med(stars))}, "
          f"p75 {fmt(pct(stars, .75))}, p90 {fmt(pct(stars, .9))}, "
          f"p95 {fmt(pct(stars, .95))}, max {fmt(max(stars))}")
    for cap in (40, 60, 80):
        hit = sum(1 for s in stars if s > cap)
        print(f"  недель выше капа {cap}: {hit} ({100 * hit / len(stars):.1f}%)")


def per_lesson(c, since):
    print("\n== Доход за одно занятие (активный день ученика)")
    rows = q(c, """
        select s.user_id, date(s.created_at) d,
               count(*) attempts,
               sum(case when s.is_correct = 1 then 1 else 0 end) correct,
               coalesce(sum(case when s.is_correct = 1 then t.rating else 0 end), 0) stars
        from submissions s join tasks t on t.id = s.task_id
        where s.created_at >= ?
        group by s.user_id, d
    """, (since,))
    if not rows:
        return
    stars = [r[4] for r in rows]
    corr = [r[3] for r in rows]
    att = [r[2] for r in rows]
    print(f"  занятий (ученик-день): {len(rows)}")
    print(f"  звёзд за занятие: медиана {fmt(med(stars))}, p75 {fmt(pct(stars, .75))}, "
          f"p90 {fmt(pct(stars, .9))}, p95 {fmt(pct(stars, .95))}, max {fmt(max(stars))}")
    print(f"  правильных за занятие: медиана {fmt(med(corr))}, p90 {fmt(pct(corr, .9))}")
    print(f"  попыток за занятие: медиана {fmt(med(att))}, p90 {fmt(pct(att, .9))}")

    print("\n  Калибровка цен от медианы {} монет/занятие:".format(MEDIAN_INCOME))
    for lessons, label in ((1, "тир 1, первая покупка"), (4, "тир 2, одежда"),
                           (8, "тир 3, комплект/питомец"), (16, "тир 4, редкое")):
        print(f"    {lessons:>2} зан. ({label}): {lessons * MEDIAN_INCOME} монет")


def lifetime(c):
    print("\n== Звёзды за всё время на ученика")
    rows = q(c, """
        select s.user_id, coalesce(sum(case when s.is_correct = 1 then t.rating else 0 end), 0)
        from submissions s join tasks t on t.id = s.task_id
        group by s.user_id
    """)
    vals = [r[1] for r in rows]
    if not vals:
        return
    print(f"  учеников: {len(vals)}")
    for p in (.25, .5, .75, .9, .99):
        print(f"  p{int(p * 100):>2}: {fmt(pct(vals, p))}")
    print(f"  среднее {fmt(statistics.mean(vals))}, максимум {max(vals)}")


def integrity(c):
    print("\n== Целостность")
    print(f"  отправок без задачи: {one(c, 'select count(*) from submissions s left join tasks t on t.id = s.task_id where t.id is null')}")
    print(f"  уроков без задач: {one(c, 'select count(*) from lessons l where not exists (select 1 from tasks t where t.lesson_id = l.id)')}")
    dup = one(c, """
        select count(*) from (
            select user_id, task_id, created_at, count(*) n
            from submissions where is_correct = 1
            group by user_id, task_id, created_at having n > 1
        )
    """)
    print(f"  дублей «правильно» в одну секунду: {dup}")

    # Точный пересчёт users.rating по правилам app/rating.py
    computed = {}
    rows = q(c, """
        select s.user_id, s.task_id, s.is_correct, s.status, t.rating
        from submissions s join tasks t on t.id = s.task_id
        order by s.user_id, s.created_at, s.id
    """)
    cur_user, rating, streak, solved = None, 0, 0, set()
    for uid, task_id, is_correct, status, task_rating in rows:
        if uid != cur_user:
            if cur_user is not None:
                computed[cur_user] = rating
            cur_user, rating, streak, solved = uid, 0, 0, set()
        if is_correct:
            streak += 1
            if task_id not in solved:
                solved.add(task_id)
                rating += int(task_rating or 1)
            if streak in STREAK_MILESTONES:
                rating += streak
        else:
            streak = 0
    if cur_user is not None:
        computed[cur_user] = rating

    stored = dict(q(c, "select id, rating from users where role = 'user'"))
    bad = [(uid, stored.get(uid), computed.get(uid, 0)) for uid in stored
           if (stored.get(uid) or 0) != computed.get(uid, 0)]
    if bad:
        print(f"  !! users.rating не совпадает с пересчётом: {len(bad)} учеников")
        for uid, s, cc in sorted(bad, key=lambda x: abs((x[1] or 0) - x[2]), reverse=True)[:5]:
            name = one(c, "select username from users where id = ?", (uid,))
            print(f"     {name} (id={uid}): stored={s} computed={cc}")
        print("     лечится: POST /api/admin/recompute-ratings")
    else:
        print("  users.rating совпадает с пересчётом ✓")


def economy(c, since):
    print("\n== Экономика (монеты)")
    if not (exists(c, "coin_ledger") and exists(c, "inventory")):
        print("  Таблицы coin_ledger/inventory ещё не созданы.")
        print("  Схема: migrations/001_gamification.sql (см. скил db-migration-sqlite).")
        return

    balances = [r[0] for r in q(c, "select coins from users")]
    print(f"  баланс: медиана {fmt(med(balances))}, "
          f"p90 {fmt(pct(balances, .9))}, max {fmt(max(balances) if balances else None)}")

    earned = one(c, "select coalesce(sum(delta), 0) from coin_ledger where delta > 0 and created_at >= ?", (since,)) or 0
    spent = one(c, "select coalesce(-sum(delta), 0) from coin_ledger where delta < 0 and created_at >= ?", (since,)) or 0
    ratio = f" (ratio {spent / earned:.2f})" if earned else ""
    print(f"  за период: заработано {earned}, потрачено {spent}{ratio}")

    users = one(c, "select count(*) from users") or 1
    buyers = one(c, "select count(distinct user_id) from inventory") or 0
    print(f"  купили хоть что-то: {buyers} из {users} ({100 * buyers / users:.0f}%)")

    rows = q(c, """
        select f.user_id, julianday(min(i.acquired_at)) - julianday(min(f.fc))
        from (select user_id, min(created_at) fc from submissions group by user_id) f
        join inventory i on i.user_id = f.user_id
        group by f.user_id
    """)
    print(f"  недель до первой покупки: медиана {fmt(med([r[1] for r in rows]) / 7 if rows else None)}")

    rows = q(c, "select user_id, sum(delta) from coin_ledger where delta > 0 and created_at >= ? group by user_id", (since,))
    vals = [r[1] for r in rows]
    if vals and med(vals):
        print(f"  топ по заработку / медиана: {max(vals) / med(vals):.1f}×")

    dead = one(c, """
        select count(*) from items
        where is_active = 1 and id not in (select distinct item_id from inventory)
    """)
    total = one(c, "select count(*) from items where is_active = 1")
    if total:
        print(f"  предметы без покупок: {dead} из {total} ({100 * dead / total:.0f}%)")

    bad = q(c, """
        select u.id, u.coins, coalesce(sum(l.delta), 0) calc
        from users u left join coin_ledger l on l.user_id = u.id
        group by u.id having u.coins != calc limit 5
    """)
    if bad:
        print(f"  !! журнал и баланс расходятся: минимум {len(bad)} пользователей")
        for uid, coins, calc in bad:
            print(f"     user {uid}: coins={coins} ledger={calc}")
    else:
        print("  журнал и баланс сходятся ✓")


def main() -> int:
    setup_stdout()
    ap = argparse.ArgumentParser()
    ap.add_argument("db")
    ap.add_argument("--days", type=int, default=84, help="окно анализа, по умолчанию 12 недель")
    ap.add_argument("--all", action="store_true", help="вся история")
    args = ap.parse_args()

    since = "0000-01-01" if args.all else (
        datetime.now() - timedelta(days=args.days)
    ).strftime("%Y-%m-%d %H:%M:%S")

    con = sqlite3.connect(f"file:{args.db}?mode=ro", uri=True)
    try:
        print(f"База: {args.db}")
        overview(con, since, args.all)
        cadence(con, since)
        per_lesson(con, since)
        lifetime(con)
        integrity(con)
        economy(con, since)
    finally:
        con.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
