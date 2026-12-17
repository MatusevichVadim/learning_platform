"""Автокарта архитектуры TaskGym: обновление и проверка актуальности.

Использование:
    python .opencode\\skills\\taskgym-architecture\\scripts\\architecture_check.py .
    python .opencode\\skills\\taskgym-architecture\\scripts\\architecture_check.py . --update

Скрипт только читает проект и правит блок между маркерами
<!-- ARCH:AUTO:START --> / <!-- ARCH:AUTO:END --> в SKILL.md.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

SKILL_REL = Path(".opencode/skills/taskgym-architecture/SKILL.md")
REF_REL = Path("docs/skills/architecture-reference.md")
START = "<!-- ARCH:AUTO:START -->"
END = "<!-- ARCH:AUTO:END -->"


def _stems(directory: Path, pattern: str) -> list[str]:
    if not directory.is_dir():
        return []
    return sorted(
        p.stem for p in directory.glob(pattern) if p.is_file() and p.name != "__init__.py"
    )


def _tables(root: Path) -> list[str]:
    tables: set[str] = set()
    models = root / "backend/app/models.py"
    if models.is_file():
        text = models.read_text(encoding="utf-8")
        tables.update(re.findall(r'__tablename__\s*=\s*["\']([\w]+)["\']', text))
    migrations = root / "backend/migrations"
    if migrations.is_dir():
        for path in migrations.glob("*.sql"):
            text = path.read_text(encoding="utf-8", errors="ignore")
            tables.update(
                re.findall(
                    r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[\"`\[]?(\w+)",
                    text,
                    flags=re.IGNORECASE,
                )
            )
    return sorted(tables)


def collect(root: Path) -> dict[str, object]:
    app = root / "backend/app"
    routers = app / "routers"
    packages = {
        d.name: _stems(d, "*.py")
        for d in sorted(routers.iterdir())
        if d.is_dir() and _stems(d, "*.py")
    } if routers.is_dir() else {}
    pages_dir = root / "frontend/src/pages"
    page_files = sorted(p.stem for p in pages_dir.glob("*.tsx")) if pages_dir.is_dir() else []
    page_dirs = sorted(d.name for d in pages_dir.iterdir() if d.is_dir()) if pages_dir.is_dir() else []
    return {
        "core": _stems(app, "*.py"),
        "routers": _stems(routers, "*.py"),
        "packages": packages,
        "migrations": sorted(p.name for p in (root / "backend/migrations").glob("*.sql")),
        "tables": _tables(root),
        "api": _stems(root / "frontend/src/api", "*.ts"),
        "page_files": page_files,
        "page_dirs": page_dirs,
        "components": _stems(root / "frontend/src/components", "*.tsx"),
    }


def _code_list(items: list[str]) -> str:
    return ", ".join(f"`{item}`" for item in items) if items else "—"


def render(data: dict[str, object]) -> str:
    packages = data["packages"]
    pkg_text = "; ".join(
        f"`{name}/` → {_code_list(files[:12])}{'…' if len(files) > 12 else ''}"
        for name, files in packages.items()
    ) or "—"
    pages = _code_list(data["page_files"])
    dirs = _code_list([f"{d}/" for d in data["page_dirs"]])
    lines = [
        "## Автокарта (обновляется скриптом)",
        "",
        f"- **Backend core:** {_code_list(data['core'])}",
        f"- **Routers:** {_code_list(data['routers'])}; пакеты: {pkg_text}",
        f"- **Миграции:** {_code_list(data['migrations'])}",
        f"- **Таблицы:** {_code_list(data['tables'])}",
        f"- **Frontend API:** {_code_list(data['api'])}",
        f"- **Frontend Pages:** {pages}; разделы: {dirs}",
        f"- **Компоненты:** {_code_list(data['components'])}",
    ]
    return f"{START}\n" + "\n".join(lines) + f"\n{END}"


def check_reference(root: Path, data: dict[str, object]) -> list[str]:
    ref = root / REF_REL
    if not ref.is_file():
        return [f"Нет справочника: {REF_REL}"]
    text = ref.read_text(encoding="utf-8")
    expected: set[str] = set()
    for key in ("core", "routers", "api", "page_files"):
        expected.update(data[key])
    for name, files in data["packages"].items():
        expected.add(name)
        expected.update(files)
    expected.update(data["page_dirs"])
    expected.update(p.stem for p in (root / "backend/migrations").glob("*.sql"))
    missing = sorted(token for token in expected if not re.search(rf"(?<![\w-]){re.escape(token)}(?![\w-])", text))
    if missing:
        return ["Справочник не упоминает: " + ", ".join(missing)]
    return []


def main() -> int:
    parser = argparse.ArgumentParser(description="Проверка/обновление автокарты архитектуры")
    parser.add_argument("root", nargs="?", default=".", help="Корень проекта")
    parser.add_argument("--update", action="store_true", help="Перезаписать автоблок в SKILL.md")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    skill_path = root / SKILL_REL
    if not skill_path.is_file():
        print(f"ERROR: не найден {SKILL_REL}")
        return 2
    skill = skill_path.read_text(encoding="utf-8")
    block = render(collect(root))

    if args.update:
        if START in skill and END in skill:
            pattern = re.compile(re.escape(START) + r".*?" + re.escape(END), flags=re.DOTALL)
            updated = pattern.sub(lambda _: block, skill, count=1)
        else:
            marker = "\n## Поддержание актуальности"
            insert = f"\n{block}\n"
            updated = skill.replace(marker, insert + marker, 1) if marker in skill else skill.rstrip() + "\n\n" + block + "\n"
        if updated != skill:
            skill_path.write_text(updated, encoding="utf-8")
            print(f"Обновлено: {SKILL_REL}")
        else:
            print(f"Без изменений: {SKILL_REL}")
        problems = check_reference(root, collect(root))
        for problem in problems:
            print(f"WARN: {problem}")
        return 0

    problems: list[str] = []
    if START not in skill or END not in skill:
        problems.append(f"В {SKILL_REL} нет маркеров автокарты (запусти с --update)")
    else:
        match = re.search(re.escape(START) + r".*?" + re.escape(END), skill, flags=re.DOTALL)
        if not match or match.group(0) != block:
            problems.append(f"Автокарта в {SKILL_REL} устарела (запусти с --update)")
    problems.extend(check_reference(root, collect(root)))
    if problems:
        for problem in problems:
            print(f"ERROR: {problem}")
        return 1
    print("OK: автокарта и справочник актуальны")
    return 0


if __name__ == "__main__":
    sys.exit(main())
