#!/usr/bin/env python3
"""structure_report.py — deslop-lite для Windows.

Считает структурные метрики проекта в духе
https://github.com/deterministic-machines/deslop-please :
глубокие модули, узкие интерфейсы, отсутствие циклов.

Только читает файлы. Ничего не пишет и не меняет.

Использование:
    python structure_report.py .
    python structure_report.py . --json report.json
    python structure_report.py . --top 15
"""

from __future__ import annotations

import argparse
import ast
import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

SKIP_DIRS = {
    ".git", "node_modules", "__pycache__", "dist", "build", ".venv", "venv",
    "env", "uploads", ".opencode", ".idea", ".vscode", "coverage",
}
SOURCE_EXT = {".py", ".ts", ".tsx", ".js", ".jsx"}

LONG_FILE_WARN = 400
LONG_FILE_ERROR = 700
WIDE_DIR = 12
WIDE_MODULE_FUNCS = 15
WIDE_CLASS_METHODS = 12
DATA_BAG_ATTRS = 8


def setup_stdout() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def iter_sources(root: Path):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".")]
        for name in filenames:
            p = Path(dirpath) / name
            if p.suffix in SOURCE_EXT:
                yield p


def line_count(p: Path) -> int:
    try:
        return sum(1 for _ in p.open("r", encoding="utf-8", errors="replace"))
    except OSError:
        return 0


# --------------------------------------------------------------------------- #
# Python
# --------------------------------------------------------------------------- #

def module_key(root: Path, p: Path) -> str:
    rel = p.relative_to(root).with_suffix("")
    parts = list(rel.parts)
    if parts and parts[-1] == "__init__":
        parts = parts[:-1]
    return ".".join(parts)


def resolve_py_import(current: str, node: ast.ImportFrom, known: set[str]) -> list[str]:
    if node.level:
        base = current.split(".")
        base = base[: len(base) - node.level] if node.level <= len(base) else []
        mod = ".".join(base + ([node.module] if node.module else []))
    else:
        mod = node.module or ""
    if not mod:
        return []
    candidates = [mod]
    for alias in node.names:
        candidates.append(f"{mod}.{alias.name}")
    return [c for c in candidates if c in known]


def top_level_imports(body):
    """Импорты уровня модуля (внутри if/try рекурсивно, но не внутри функций/классов)."""
    for node in body:
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            yield node
        elif isinstance(node, (ast.If, ast.Try)):
            yield from top_level_imports(node.body)
            yield from top_level_imports(getattr(node, "orelse", []) or [])
            for handler in getattr(node, "handlers", []) or []:
                yield from top_level_imports(handler.body)


def py_graph(root: Path, files: list[Path]):
    known = {module_key(root, p) for p in files}
    graph: dict[str, set[str]] = defaultdict(set)
    funcs: dict[str, list[str]] = {}
    classes: dict[str, list[dict]] = {}

    for p in files:
        mod = module_key(root, p)
        try:
            tree = ast.parse(p.read_text(encoding="utf-8", errors="replace"))
        except SyntaxError:
            continue

        for node in top_level_imports(tree.body):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    if alias.name in known:
                        graph[mod].add(alias.name)
            elif isinstance(node, ast.ImportFrom):
                for target in resolve_py_import(mod, node, known):
                    graph[mod].add(target)

        funcs[mod] = [
            n.name for n in tree.body
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and not n.name.startswith("_")
        ]

        info = []
        for n in tree.body:
            if not isinstance(n, ast.ClassDef) or n.name.startswith("_"):
                continue
            attrs, methods = set(), []
            for item in n.body:
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    if not item.name.startswith("_"):
                        methods.append(item.name)
                    for sub in ast.walk(item):
                        if (
                            isinstance(sub, ast.Attribute)
                            and isinstance(sub.value, ast.Name)
                            and sub.value.id == "self"
                            and isinstance(sub.ctx, (ast.Store, ast.Load))
                            and not sub.attr.startswith("_")
                        ):
                            attrs.add(sub.attr)
            info.append({
                "name": n.name,
                "attrs": len(attrs),
                "methods": len(methods),
            })
        classes[mod] = info

    return graph, funcs, classes


def strongly_connected(graph: dict[str, set[str]]) -> list[list[str]]:
    index, low, on_stack = {}, {}, {}
    stack, result, counter = [], [], [0]
    for node in graph:
        if node not in index:
            _scc(node, graph, index, low, on_stack, stack, result, counter)
    return [c for c in result if len(c) > 1]


def _scc(node, graph, index, low, on_stack, stack, result, counter):
    index[node] = low[node] = counter[0]
    counter[0] += 1
    stack.append(node)
    on_stack[node] = True
    for nxt in graph.get(node, ()):
        if nxt not in index:
            _scc(nxt, graph, index, low, on_stack, stack, result, counter)
            low[node] = min(low[node], low[nxt])
        elif on_stack.get(nxt):
            low[node] = min(low[node], index[nxt])
    if low[node] == index[node]:
        comp = []
        while True:
            w = stack.pop()
            on_stack[w] = False
            comp.append(w)
            if w == node:
                break
        result.append(comp)


# --------------------------------------------------------------------------- #
# TypeScript / JavaScript (regex-level)
# --------------------------------------------------------------------------- #

REL_IMPORT_RE = re.compile(r"""(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]""")
EXPORT_RE = re.compile(r"^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class|interface|type|enum)\s+([A-Za-z0-9_$]+)", re.M)


def resolve_ts_import(current: Path, spec: str, root: Path, known: set[Path]) -> Path | None:
    base = (current.parent / spec).resolve()
    for cand in (
        base,
        base.with_suffix(".ts"), base.with_suffix(".tsx"),
        base / "index.ts", base / "index.tsx",
    ):
        if cand in known:
            return cand
    return None


def ts_graph(root: Path, files: list[Path]):
    known = {p.resolve() for p in files}
    graph: dict[str, set[str]] = defaultdict(set)
    exports: dict[str, int] = {}
    imports: dict[str, int] = {}

    for p in files:
        key = str(p.relative_to(root)).replace("\\", "/")
        text = p.read_text(encoding="utf-8", errors="replace")
        exports[key] = len(EXPORT_RE.findall(text))
        specs = REL_IMPORT_RE.findall(text)
        imports[key] = len(specs)
        for spec in specs:
            target = resolve_ts_import(p, spec, root, known)
            if target:
                graph[key].add(str(target.relative_to(root)).replace("\\", "/"))
    return graph, exports, imports


# --------------------------------------------------------------------------- #
# Report
# --------------------------------------------------------------------------- #

def main() -> int:
    setup_stdout()
    ap = argparse.ArgumentParser()
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--json")
    ap.add_argument("--top", type=int, default=10)
    args = ap.parse_args()

    root = Path(args.root).resolve()
    files = list(iter_sources(root))
    py = [p for p in files if p.suffix == ".py"]
    ts = [p for p in files if p.suffix in {".ts", ".tsx", ".js", ".jsx"}]

    sizes = {str(p.relative_to(root)).replace("\\", "/"): line_count(p) for p in files}
    dir_counts: dict[str, int] = defaultdict(int)
    for p in files:
        dir_counts[str(p.parent.relative_to(root)).replace("\\", "/")] += 1

    findings: dict = {"root": str(root), "files": len(files), "python": len(py), "ts": len(ts)}

    print(f"Project: {root}")
    print(f"Source files: {len(files)}  (python {len(py)}, ts/js {len(ts)})")
    print(f"Total lines: {sum(sizes.values())}\n")

    print("== Длинные файлы (deep modules лучше дробить по ответственности)")
    long_files = sorted(
        ((k, v) for k, v in sizes.items() if v >= LONG_FILE_WARN), key=lambda x: -x[1]
    )
    for k, v in long_files[: args.top]:
        mark = "ERROR" if v >= LONG_FILE_ERROR else "warn "
        print(f"  {mark} {v:5d}  {k}")
    if not long_files:
        print("  нет")
    findings["long_files"] = long_files

    print("\n== Широкие директории (>= {} файлов)".format(WIDE_DIR))
    wide = sorted(((k, v) for k, v in dir_counts.items() if v >= WIDE_DIR), key=lambda x: -x[1])
    for k, v in wide:
        print(f"  {v:3d}  {k or '.'}")
    if not wide:
        print("  нет")
    findings["wide_dirs"] = wide

    # --- Python ---
    print("\n== Python: модули, интерфейсы, циклы")
    graph, funcs, classes = py_graph(root, py)
    fan_in = defaultdict(int)
    for src, dsts in graph.items():
        for d in dsts:
            fan_in[d] += 1

    public_funcs = sorted(((m, len(f)) for m, f in funcs.items()), key=lambda x: -x[1])
    for mod, n in public_funcs[: args.top]:
        if n >= WIDE_MODULE_FUNCS:
            print(f"  wide-module {n:3d} public funcs  {mod}")
    findings["wide_modules"] = [(m, n) for m, n in public_funcs if n >= WIDE_MODULE_FUNCS]

    bags = []
    for mod, infos in classes.items():
        for c in infos:
            if c["attrs"] >= DATA_BAG_ATTRS and c["methods"] <= 3:
                bags.append((mod, c["name"], c["attrs"], c["methods"]))
            elif c["methods"] >= WIDE_CLASS_METHODS:
                print(f"  wide-class  {c['methods']:3d} methods  {mod}.{c['name']}")
    for mod, name, a, m in bags:
        print(f"  data-bag    {a:3d} attrs / {m} methods  {mod}.{name}")
    findings["data_bags"] = bags

    cycles = strongly_connected(graph)
    if cycles:
        for comp in cycles:
            print("  module-cycle: " + " <-> ".join(sorted(comp)))
    else:
        print("  module-cycle: нет")
    findings["python_cycles"] = cycles

    top_fan = sorted(fan_in.items(), key=lambda x: -x[1])[: args.top]
    print("  top fan-in: " + ", ".join(f"{m}({n})" for m, n in top_fan))
    top_out = sorted(graph.items(), key=lambda x: -len(x[1]))[: args.top]
    print("  top fan-out: " + ", ".join(f"{m}({len(d)})" for m, d in top_out))
    findings["top_fan_in"] = top_fan
    findings["top_fan_out"] = [(m, len(d)) for m, d in top_out]

    # --- TS ---
    print("\n== TypeScript: зависимости компонентов и циклы")
    tgraph, texports, timports = ts_graph(root, ts)
    wide_components = sorted(timports.items(), key=lambda x: -x[1])[: args.top]
    for k, n in wide_components:
        if n >= 8:
            print(f"  wide-imports {n:3d}  {k}")
    findings["wide_ts_imports"] = [(k, n) for k, n in timports.items() if n >= 8]

    heavy_exports = sorted(texports.items(), key=lambda x: -x[1])[: args.top]
    for k, n in heavy_exports:
        if n >= 10:
            print(f"  many-exports {n:3d}  {k}")
    findings["many_exports"] = [(k, n) for k, n in texports.items() if n >= 10]

    tcycles = strongly_connected(tgraph)
    if tcycles:
        for comp in tcycles:
            print("  module-cycle: " + " <-> ".join(sorted(comp)))
    else:
        print("  module-cycle: нет")
    findings["ts_cycles"] = tcycles

    errors = (
        len([1 for _, v in long_files if v >= LONG_FILE_ERROR])
        + len(cycles) + len(tcycles) + len(bags)
    )
    print(f"\nИтого: {errors} структурных проблем (ERROR-уровень)")

    if args.json:
        Path(args.json).write_text(json.dumps(findings, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"JSON: {args.json}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
