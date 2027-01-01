#!/bin/bash
set -euo pipefail

SKILLS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORK_DIR="$(mktemp -d)"
REVIEWED_DIR="$HOME/.cache/huy-trigger-wrapper"
trap 'rm -rf "$WORK_DIR"' EXIT

usage() {
    cat >&2 <<'EOF'
Usage:
  upstream_skills.sh create <wrapper> <github-url> [skill ...]  copy skills into a new wrapper
  upstream_skills.sh check <wrapper>|--all                      show upstream changes, write nothing
  upstream_skills.sh update <wrapper> <commit>                  apply the commit that check printed
EOF
    exit 2
}

fail() {
    printf '%s\n' "$*" >&2
    exit 1
}

check_source() {
    local ref="$1" path="$2"
    [[ -n "$ref" && "$ref" != -* ]] || fail "Invalid branch or tag: '$ref'"
    [[ -n "$path" && "$path" != /* && "/$path/" != */../* ]] || fail "Invalid folder path: '$path'"
}

fetch_revision() {
    local repo="$1" revision="$2" destination="$3"
    git init -q "$destination"
    git -C "$destination" fetch -q --depth 1 -- "$repo" "$revision"
    # Symlinks become plain text files, so none can lead a copy or delete out of the checkout.
    git -C "$destination" config core.symlinks false
    git -C "$destination" checkout -q FETCH_HEAD
}

is_binary_asset() {
    case "$1" in
        *.png | *.jpg | *.jpeg | *.gif | *.webp | *.ico | *.pdf | *.ttf | *.otf | *.woff | *.woff2) return 0 ;;
    esac
    return 1
}

copy_skill() {
    local checkout="$1" relative="$2" destination="$3" entries file
    entries="$(git --literal-pathspecs -C "$checkout" -c core.quotePath=false ls-files -s -- "$relative")"
    # Git puts a name in quotes only when it holds control characters, quotes or backslashes.
    if grep -qE $'^120000 |\t"' <<< "$entries"; then
        fail "Refusing upstream '$relative': it has a symlink or an unsafe file name."
    fi
    cp -R "$checkout/$relative" "$destination"
    rm -rf "$destination/.git"

    # diff does not show files that hold NUL bytes, so a change in one would skip the review.
    while IFS= read -r file; do
        is_binary_asset "$file" && continue
        LC_ALL=C tr -d '\000' < "$file" | cmp -s - "$file" || fail "Refusing binary content in upstream file: ${file#"$destination"/}"
    done < <(find "$destination" -type f)
}

# Shows control, invisible and text-direction characters as <U+202E>, so upstream cannot hide text from the review.
# U+FE0F stays as it is, because it is part of many ordinary emoji.
printable() {
    perl -MEncode -ne '
        my $line = decode("UTF-8", $_, sub { join "", map { sprintf "<0x%02X>", $_ } @_ });
        $line =~ s/(?![\t\n\x{FE0F}])([\p{C}\p{Default_Ignorable_Code_Point}])/sprintf "<U+%04X>", ord $1/ge;
        print encode("UTF-8", $line);
    '
}

copy_skills() {
    local checkout="$1" repo="$2" path="$3" only="$4" destination="$5"
    local source_dir="$checkout/$path" skill_dir name
    mkdir -p "$destination"

    if [[ -f "$source_dir/SKILL.md" ]]; then
        name="$(basename "$path")"
        [[ "$path" == "." ]] && name="$(basename "$repo" .git)"
        copy_skill "$checkout" "$path" "$destination/$name"
    else
        for skill_dir in "$source_dir"/*/; do
            [[ -f "$skill_dir/SKILL.md" ]] || continue
            name="$(basename "$skill_dir")"
            [[ -z "$only" || " $only " == *" $name "* ]] || continue
            copy_skill "$checkout" "$path/$name" "$destination/$name"
        done
    fi

    [[ -n "$(ls "$destination")" ]] || fail "No skills found in $repo at path '$path'."
}

copy_license() {
    local checkout="$1" wrapper_dir="$2" file
    for file in LICENSE LICENSE.md LICENSE.txt COPYING; do
        if [[ -f "$checkout/$file" && ! -L "$checkout/$file" ]]; then
            cp "$checkout/$file" "$wrapper_dir/LICENSE"
            return
        fi
    done
    printf 'warning: no license file at the repo root, check each skill folder for one\n' >&2
}

write_config() {
    local wrapper_dir="$1" repo="$2" ref="$3" path="$4" only="$5" commit="$6"
    cat > "$wrapper_dir/upstream.conf" <<EOF
repo=$repo
ref=$ref
path=$path
only=$only
commit=$commit
EOF
}

load_wrapper() {
    wrapper="$1"
    [[ "$wrapper" =~ ^[a-z0-9-]+$ ]] || fail "Invalid wrapper name: $wrapper"
    wrapper_dir="$SKILLS_DIR/$wrapper"
    local config="$wrapper_dir/upstream.conf"
    [[ -f "$config" ]] || fail "$wrapper has no upstream.conf, so it was not made by this skill."
    repo="$(sed -n 's/^repo=//p' "$config")"
    ref="$(sed -n 's/^ref=//p' "$config")"
    path="$(sed -n 's/^path=//p' "$config")"
    only="$(sed -n 's/^only=//p' "$config")"
    commit="$(sed -n 's/^commit=//p' "$config")"
    check_source "$ref" "$path"
    [[ "$commit" =~ ^[0-9a-f]{40}$ ]] || fail "Invalid commit in $config: '$commit'"
}

fetch_installed_version() {
    fetch_revision "$repo" "$commit" "$WORK_DIR/$wrapper/installed-checkout"
    copy_skills "$WORK_DIR/$wrapper/installed-checkout" "$repo" "$path" "$only" "$WORK_DIR/$wrapper/installed"
}

local_edits() {
    diff -r -x .DS_Store "$WORK_DIR/$wrapper/installed" "$wrapper_dir/references" || true
}

create_wrapper() {
    [[ $# -ge 2 ]] || usage
    local wrapper="$1" url="${2%/}"
    shift 2
    local only="$*" ref="HEAD" path="" repo commit name file
    [[ "$wrapper" =~ ^[a-z0-9-]+$ ]] || fail "Invalid wrapper name: $wrapper"
    [[ "$wrapper" == *-trigger ]] || fail "Wrapper names end in -trigger. Use $wrapper-trigger."
    local wrapper_dir="$SKILLS_DIR/$wrapper"
    [[ ! -e "$wrapper_dir" ]] || fail "$wrapper_dir already exists."
    [[ "$url" =~ ^https://github\.com/([^/]+)/([^/]+)(/tree/([^/]+)(/(.+))?)?$ ]] || fail "Not a GitHub repo or folder URL: $url"
    repo="https://github.com/${BASH_REMATCH[1]}/${BASH_REMATCH[2]%.git}.git"
    [[ -n "${BASH_REMATCH[4]:-}" ]] && ref="${BASH_REMATCH[4]}"
    path="${BASH_REMATCH[6]:-}"
    check_source "$ref" "${path:-.}"

    fetch_revision "$repo" "$ref" "$WORK_DIR/checkout"
    commit="$(git -C "$WORK_DIR/checkout" rev-parse HEAD)"
    if [[ -z "$path" ]]; then
        path="."
        [[ -d "$WORK_DIR/checkout/skills" ]] && path="skills"
    fi
    copy_skills "$WORK_DIR/checkout" "$repo" "$path" "$only" "$WORK_DIR/references"
    for name in $only; do
        [[ -d "$WORK_DIR/references/$name" ]] || fail "Upstream has no skill named '$name' at path '$path'."
    done

    mkdir -p "$wrapper_dir"
    cp -R "$WORK_DIR/references" "$wrapper_dir/references"
    copy_license "$WORK_DIR/checkout" "$wrapper_dir"
    write_config "$wrapper_dir" "$repo" "$ref" "$path" "$only" "$commit"

    printf 'created %s at %s\n' "$wrapper_dir" "$commit"
    ls "$wrapper_dir/references"
    while IFS= read -r file; do
        is_binary_asset "$file" && continue
        printable < "$file" | cmp -s - "$file" || printf 'HIDDEN CHARACTERS in %s\n' "${file#"$wrapper_dir"/}"
    done < <(find "$wrapper_dir/references" -type f)
}

check_wrapper() {
    load_wrapper "$1"
    fetch_installed_version
    local edits latest changes
    edits="$(local_edits)"
    [[ -z "$edits" ]] || printf '%s: LOCAL EDITS in references/, update will refuse to run:\n%s\n' "$wrapper" "$edits"

    fetch_revision "$repo" "$ref" "$WORK_DIR/$wrapper/latest-checkout"
    latest="$(git -C "$WORK_DIR/$wrapper/latest-checkout" rev-parse HEAD)"
    copy_skills "$WORK_DIR/$wrapper/latest-checkout" "$repo" "$path" "$only" "$WORK_DIR/$wrapper/latest"
    changes="$(cd "$WORK_DIR/$wrapper" && diff -ruN installed latest | printable || true)"

    if [[ -z "$changes" ]]; then
        printf '%s: UP TO DATE (installed %s, latest %s)\n' "$wrapper" "${commit:0:9}" "${latest:0:9}"
        return
    fi
    printf '%s: UPDATE AVAILABLE %s -> %s\n' "$wrapper" "${commit:0:9}" "${latest:0:9}"
    (cd "$WORK_DIR/$wrapper" && diff -rq installed latest | printable || true)
    mkdir -p "$REVIEWED_DIR"
    printf '%s %s\n' "$repo" "$latest" > "$REVIEWED_DIR/$wrapper"
    printf '\n%s\n\nApply with: update %s %s\n' "$changes" "$wrapper" "$latest"
}

update_wrapper() {
    [[ "$2" =~ ^[0-9a-f]{40}$ ]] || fail "Pass the full commit that check printed."
    load_wrapper "$1"
    local target="$2" edits
    [[ "$(cat "$REVIEWED_DIR/$wrapper" 2>/dev/null)" == "$repo $target" ]] || fail "$target is not the version the last check showed. Run check $wrapper first."
    fetch_installed_version
    edits="$(local_edits)"
    [[ -z "$edits" ]] || fail "$wrapper has local edits in references/, nothing was changed:"$'\n'"$edits"

    fetch_revision "$repo" "$target" "$WORK_DIR/$wrapper/target-checkout"
    copy_skills "$WORK_DIR/$wrapper/target-checkout" "$repo" "$path" "$only" "$WORK_DIR/$wrapper/target"

    rm -rf "$wrapper_dir/references"
    cp -R "$WORK_DIR/$wrapper/target" "$wrapper_dir/references"
    copy_license "$WORK_DIR/$wrapper/target-checkout" "$wrapper_dir"
    write_config "$wrapper_dir" "$repo" "$ref" "$path" "$only" "$target"
    rm -f "$REVIEWED_DIR/$wrapper"
    printf 'updated %s %s -> %s\n' "$wrapper" "${commit:0:9}" "${target:0:9}"
}

command="${1:-}"
[[ $# -gt 0 ]] && shift
case "$command" in
    create)
        create_wrapper "$@"
        ;;
    check)
        [[ $# -eq 1 ]] || usage
        if [[ "$1" == "--all" ]]; then
            failed=0
            for config in "$SKILLS_DIR"/*/upstream.conf; do
                [[ -f "$config" ]] || fail "No wrappers with an upstream.conf in $SKILLS_DIR."
                name="$(basename "$(dirname "$config")")"
                # A separate process, because calling the function behind || would turn off set -e inside it.
                bash "${BASH_SOURCE[0]}" check "$name" || { printf '%s: CHECK FAILED\n' "$name"; failed=1; }
            done
            exit "$failed"
        else
            check_wrapper "$1"
        fi
        ;;
    update)
        [[ $# -eq 2 ]] || usage
        update_wrapper "$@"
        ;;
    *)
        usage
        ;;
esac
