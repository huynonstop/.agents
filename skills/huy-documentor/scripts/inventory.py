"""List every piece of agent-facing text in a repo with its size.

Usage: python3 -I inventory.py <repo-root> [--json] [--exclude PATH ...]

Prints a table (kind, path, bytes, estimated tokens, lines) sorted by kind and size,
then totals per kind. --json prints the same rows as JSON for opened_docs.py.
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

SKIP_DIRS = {".git", "node_modules", "dist", "build", "out", "vendor", ".next", ".venv", "venv", "__pycache__", "coverage", "target"}
# Test inputs often contain sample guides and docs that no agent reads as instructions.
# Gitignored files are kept on purpose: CLAUDE.local.md and synced skills are still loaded by agents.
TEST_INPUT_DIRS = {"evals", "fixtures", "__fixtures__", "testdata", "test-fixtures"}

GUIDE_NAMES = {"AGENTS.md", "CLAUDE.md", "CLAUDE.local.md", "GEMINI.md", "AGENT.md"}
RULE_FILES = {".cursorrules", ".windsurfrules", ".clinerules"}
SPEC_NAME = re.compile(r"(architecture|spec|design|adr|rfc)", re.IGNORECASE)

# Rough English prose average; good enough to rank files and compare before and after.
BYTES_PER_TOKEN = 4


def classify(relative: Path) -> str | None:
    parts = relative.parts
    name = relative.name
    if name in GUIDE_NAMES:
        return "guide"
    if name in RULE_FILES or relative.as_posix() == ".github/copilot-instructions.md":
        return "rule"
    if ".claude" in parts and "rules" in parts and name.endswith(".md"):
        return "rule"
    if ".cursor" in parts and "rules" in parts and name.endswith((".md", ".mdc")):
        return "rule"
    if "commands" in parts and name.endswith(".md") and (".claude" in parts or parts[0] == "commands"):
        return "command"
    if name.endswith(".md") and any(part == "skills" for part in parts[:-1]):
        return "skill"
    if name.endswith(".md") and (parts[0] == "docs" or SPEC_NAME.search(name)):
        return "doc"
    return None


def collect(root: Path, excludes: list[str]) -> list[dict]:
    rows = []
    for directory, subdirectories, files in os.walk(root):
        subdirectories[:] = [entry for entry in subdirectories if entry not in SKIP_DIRS and entry not in TEST_INPUT_DIRS]
        for file_name in files:
            path = Path(directory) / file_name
            relative = path.relative_to(root)
            if any(relative.as_posix().startswith(prefix.rstrip("/") + "/") or relative.as_posix() == prefix for prefix in excludes):
                continue
            kind = classify(relative)
            if kind is None or path.is_symlink():
                continue
            data = path.read_bytes()
            rows.append({
                "path": relative.as_posix(),
                "kind": kind,
                "bytes": len(data),
                "tokens": round(len(data) / BYTES_PER_TOKEN),
                "lines": data.count(b"\n"),
            })
    kind_order = ["guide", "rule", "skill", "command", "doc"]
    rows.sort(key=lambda row: (kind_order.index(row["kind"]), -row["bytes"]))
    return rows


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("root")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--exclude", action="append", default=[], help="repo-relative path prefix to skip; repeatable")
    args = parser.parse_args()
    root = Path(args.root).resolve()
    if not root.is_dir():
        sys.exit(f"not a directory: {root}")

    rows = collect(root, args.exclude)
    if args.json:
        print(json.dumps({"root": str(root), "files": rows}, indent=2))
        return

    print(f"| kind | path | bytes | ~tokens | lines |\n| --- | --- | ---: | ---: | ---: |")
    for row in rows:
        print(f"| {row['kind']} | {row['path']} | {row['bytes']} | {row['tokens']} | {row['lines']} |")
    print("\nTotals per kind:")
    for kind in sorted({row["kind"] for row in rows}):
        kind_rows = [row for row in rows if row["kind"] == kind]
        print(f"  {kind:8} {len(kind_rows):4} files  {sum(row['bytes'] for row in kind_rows):8} bytes  ~{sum(row['tokens'] for row in kind_rows)} tokens")
    print(f"  {'all':8} {len(rows):4} files  {sum(row['bytes'] for row in rows):8} bytes  ~{sum(row['tokens'] for row in rows)} tokens")


if __name__ == "__main__":
    main()
