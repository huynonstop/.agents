#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_MD="$SCRIPT_DIR/../SKILL.md"
CHECK_ONLY=false

[[ "${1:-}" == "--check" ]] && CHECK_ONLY=true

if ! command -v herdr >/dev/null 2>&1; then
    printf 'herdr not found on PATH - install it before refreshing this skill.\n' >&2
    exit 1
fi

TMP_SKILL="$(mktemp)"
trap 'rm -f "$TMP_SKILL"' EXIT

herdr --skill > "$TMP_SKILL"

if [[ ! -s "$TMP_SKILL" ]] || [[ "$(head -1 "$TMP_SKILL")" != "---" ]]; then
    printf 'herdr --skill did not return a skill file (missing frontmatter) - aborting.\n' >&2
    exit 1
fi

VERSION="$(herdr --version 2>/dev/null || echo unknown)"

if [[ -f "$SKILL_MD" ]] && diff -q "$SKILL_MD" "$TMP_SKILL" >/dev/null 2>&1; then
    printf 'unchanged (%s)\n' "$VERSION"
    exit 0
fi

if $CHECK_ONLY; then
    printf 'stale - SKILL.md differs from `herdr --skill` output (%s)\n' "$VERSION" >&2
    exit 1
fi

cp "$TMP_SKILL" "$SKILL_MD"
printf 'updated (%s)\n' "$VERSION"
