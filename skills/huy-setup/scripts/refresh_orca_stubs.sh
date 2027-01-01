#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REFERENCES_DIR="$SCRIPT_DIR/../references"
CHECK_ONLY=false

[[ "${1:-}" == "--check" ]] && CHECK_ONLY=true

# Shipped skill name -> nested folder under references/.
# computer-use keeps its pre-rename folder name so existing links to it stay valid.
STUBS=(
    "orca-cli:orca-cli"
    "orca-computer-use:computer-use"
)

if ! command -v orca >/dev/null 2>&1; then
    printf 'orca not found on PATH - run this from an Orca terminal or add /Applications/Orca.app/Contents/Resources/bin to PATH.\n' >&2
    exit 1
fi

PROBE_DIR="$(mktemp -d)"
trap 'rm -rf "$PROBE_DIR"' EXIT

# `orca skills update` only refreshes copies at paths Orca installed itself, so it cannot see
# these nested stubs. Installing into a throwaway project yields exactly the copy this build ships.
git -C "$PROBE_DIR" init -q
install_args=()
for entry in "${STUBS[@]}"; do
    install_args+=(--skill "${entry%%:*}")
done
(cd "$PROBE_DIR" && orca skills install "${install_args[@]}" --agent universal --local >/dev/null)

VERSION="$(orca --version 2>/dev/null || echo unknown)"
any_stale=0

for entry in "${STUBS[@]}"; do
    shipped_name="${entry%%:*}"
    folder="${entry##*:}"
    shipped_stub="$PROBE_DIR/.agents/skills/$shipped_name/SKILL.md"
    local_stub="$REFERENCES_DIR/$folder/SKILL.md"

    if [[ ! -s "$shipped_stub" ]] || [[ "$(head -1 "$shipped_stub")" != "---" ]]; then
        printf '%s: orca did not ship a skill file (missing frontmatter) - aborting.\n' "$shipped_name" >&2
        exit 1
    fi

    if diff -q "$local_stub" "$shipped_stub" >/dev/null 2>&1; then
        printf '%s: unchanged (%s)\n' "$folder" "$VERSION"
    elif $CHECK_ONLY; then
        printf '%s: stale - differs from the stub orca %s ships\n' "$folder" "$VERSION" >&2
        any_stale=1
    else
        cp "$shipped_stub" "$local_stub"
        printf '%s: updated (%s)\n' "$folder" "$VERSION"
    fi
done

exit "$any_stale"
