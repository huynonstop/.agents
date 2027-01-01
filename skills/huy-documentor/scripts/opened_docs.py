"""Report which inventoried docs agent runs actually opened.

Usage: python3 -I opened_docs.py --inventory inventory.json [--root RUN_DIR ...] TRANSCRIPT.jsonl ...

Transcripts are JSONL from `claude -p --output-format stream-json --verbose` or Claude Code
session logs; both carry assistant tool_use blocks. A doc counts as opened when a Read, Grep,
Glob, or Bash call names it, or a Skill call loads the skill it belongs to. Text that only sat
in the system prompt (an auto-loaded CLAUDE.md, a skill description) is not an open: that is
the point of the audit.
"""
import argparse
import json
import re
from pathlib import Path


def tool_calls(transcript: Path):
    for line in transcript.read_text(errors="replace").splitlines():
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        message = event.get("message") if isinstance(event.get("message"), dict) else None
        if event.get("type") != "assistant" or not message:
            continue
        for block in message.get("content") or []:
            if isinstance(block, dict) and block.get("type") == "tool_use":
                yield block.get("name", ""), block.get("input") or {}


def mentioned_paths(name: str, tool_input: dict) -> list[str]:
    if name == "Read":
        return [str(tool_input.get("file_path", ""))]
    if name in ("Grep", "Glob"):
        return [str(tool_input.get("path", "")), str(tool_input.get("glob", "")), str(tool_input.get("pattern", ""))]
    if name == "Bash":
        # Any path-looking token in the command, such as `cat docs/spec.md` or `sed -n 1,40p AGENTS.md`.
        return re.findall(r"[\w./~-]+\.mdc?\b", str(tool_input.get("command", "")))
    return []


def relative_to_roots(path: str, roots: list[str]) -> str:
    for root in roots:
        prefix = root.rstrip("/") + "/"
        if path.startswith(prefix):
            return path[len(prefix):]
    return path.lstrip("./")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--inventory", required=True, help="output of inventory.py --json")
    parser.add_argument("--root", action="append", default=[], help="directory a run worked in; repeat per run")
    parser.add_argument("transcripts", nargs="+")
    args = parser.parse_args()

    inventory = json.loads(Path(args.inventory).read_text())
    roots = args.root + [inventory["root"]]
    docs = [row["path"] for row in inventory["files"]]
    opened = {doc: set() for doc in docs}

    # Keyed by full path: runs usually share a file name such as transcript.jsonl.
    for transcript_name in args.transcripts:
        transcript = Path(transcript_name)
        for name, tool_input in tool_calls(transcript):
            if name == "Skill":
                skill = str(tool_input.get("skill", "")).split(":")[-1]
                for doc in docs:
                    if doc.endswith(f"/{skill}/SKILL.md") or doc == f"{skill}/SKILL.md":
                        opened[doc].add(str(transcript))
                continue
            for raw in mentioned_paths(name, tool_input):
                path = relative_to_roots(raw, roots)
                for doc in docs:
                    # Suffix matching needs a directory part, so "AGENTS.md" alone never matches every guide.
                    if path == doc or ("/" in doc and path.endswith("/" + doc)):
                        opened[doc].add(str(transcript))

    total = len(args.transcripts)
    print(f"| doc | opened in runs |\n| --- | ---: |")
    for doc in docs:
        print(f"| {doc} | {len(opened[doc])} of {total} |")
    never = [doc for doc in docs if not opened[doc]]
    print(f"\nNever opened ({len(never)} of {len(docs)}):")
    for doc in never:
        print(f"  {doc}")


if __name__ == "__main__":
    main()
