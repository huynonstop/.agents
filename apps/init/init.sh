#!/bin/sh
# Interview driver for setting up a computer from ~/.agents.
# It only asks, records and verifies; the agent that runs it does every install.
# POSIX sh on purpose: a clean computer may have no Node, jq or bash 4 yet.
set -u

AGENTS_HOME="${AGENTS_HOME:-$HOME/.agents}"
INIT_DIR=$(cd "$(dirname "$0")" && pwd)
INTERVIEW="$INIT_DIR/interview.txt"
STATE_DIR="$AGENTS_HOME/.init"
STATE_FILE="$STATE_DIR/answers"
REGISTRY_CLI="$AGENTS_HOME/apps/agent-registry/agents.mjs"
export AGENTS_HOME

die() {
  printf 'init: %s\n' "$1" >&2
  exit 1
}

detect_environment() {
  case "$(uname -s)" in
    Darwin) OS=darwin ;;
    Linux) if grep -qi microsoft /proc/version 2>/dev/null; then OS=wsl; else OS=linux; fi ;;
    *) OS=other ;;
  esac
  ARCH=$(uname -m)
  if [ "${HERDR_ENV:-}" = 1 ]; then
    HOST=herdr
  elif [ "${TERM_PROGRAM:-}" = Orca ]; then
    HOST=orca
  else
    HOST=plain
  fi
  # A tool installed a moment ago is not on the PATH of the agent's current shell yet,
  # so checks also look where the installers put things.
  PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin:$PATH"
  export OS ARCH HOST PATH
}

ans() {
  [ -f "$STATE_FILE" ] || return 0
  sed -n "s/^$1=//p" "$STATE_FILE" | tail -n 1
}

record() {
  mkdir -p "$STATE_DIR"
  touch "$STATE_FILE"
  grep -v "^$1=" "$STATE_FILE" > "$STATE_FILE.tmp" || true
  printf '%s=%s\n' "$1" "$2" >> "$STATE_FILE.tmp"
  mv "$STATE_FILE.tmp" "$STATE_FILE"
}

step_ids() {
  awk '/^@step /{ print $2 }' "$INTERVIEW"
}

field() {
  awk -v id="$1" -v key="$2: " '
    /^@step /{ current = $2; next }
    /^@end/{ current = ""; next }
    current == id && index($0, key) == 1 { print substr($0, length(key) + 1) }
  ' "$INTERVIEW"
}

trim() {
  printf '%s' "$1" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//'
}

# Helpers below are used by the when/check/verify lines in interview.txt.

node_ok() {
  if ! command -v node >/dev/null 2>&1 && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
    . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1
  fi
  major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null) || return 1
  [ "${major:-0}" -ge 18 ]
}

registry_files() {
  ls "$AGENTS_HOME"/registry/*.json 2>/dev/null
}

registry_missing_binaries() {
  for file in $(registry_files); do
    grep -q '^  "enabled": true' "$file" || continue
    binary=$(sed -n 's/^  "binary": "\([^"]*\)".*/\1/p' "$file")
    command -v "$binary" >/dev/null 2>&1 || printf '%s\n' "$binary"
  done
}

registry_links_ok() {
  node_ok && [ -f "$REGISTRY_CLI" ] || return 1
  ! node "$REGISTRY_CLI" doctor 2>/dev/null | grep -qE 'MISSING|WRONG_TARGET|EXISTS_NOT_SYMLINK'
}

herdr_integrations_missing() {
  for file in $(registry_files); do
    grep -q '^  "enabled": true' "$file" || continue
    line=$(awk '/"herdr":/ { inside = 1 } inside { printf "%s", $0 } inside && /}/ { exit }' "$file")
    case "$line" in *'"integration": true'*) ;; *) continue ;; esac
    kind=$(printf '%s' "$line" | sed -n 's/.*"kind": "\([^"]*\)".*/\1/p')
    herdr integration status 2>/dev/null | grep -q "^$kind: current" || printf '%s\n' "$kind"
  done
}

home_list() {
  [ -f "$AGENTS_HOME/machine/home.list" ] || return 0
  grep -v -e '^#' -e '^[[:space:]]*$' "$AGENTS_HOME/machine/home.list"
}

home_unlinked() {
  home_list | while IFS= read -r relative; do
    target="$AGENTS_HOME/machine/home/$relative"
    link="$HOME/$relative"
    if [ ! -L "$link" ] || [ "$(readlink "$link")" != "$target" ]; then
      printf '%s\n' "$relative"
    fi
  done
}

login_shell_has() {
  "${SHELL:-/bin/sh}" -lic "command -v $1" </dev/null >/dev/null 2>&1
}

applies() {
  condition=$(field "$1" when)
  [ -z "$condition" ] || (eval "$condition") >/dev/null 2>&1
}

already_done() {
  check=$(field "$1" check)
  [ -n "$check" ] && (eval "$check") >/dev/null 2>&1
}

print_step() {
  id=$1
  position=$2
  total=$3
  printf 'STEP %s of %s: %s\n' "$position" "$total" "$id"
  printf 'MACHINE: os=%s arch=%s host=%s AGENTS_HOME=%s\n\n' "$OS" "$ARCH" "$HOST" "$AGENTS_HOME"
  printf 'QUESTION: %s\n' "$(field "$id" question)"
  context=$(field "$id" context | tr '\n' ' ')
  [ -n "$context" ] && printf 'CONTEXT: %s\n' "$(trim "$context")"
  if [ "$(field "$id" multi)" = yes ]; then
    printf '\nOPTIONS (the user may pick several; answer them comma-separated; first is recommended):\n'
  else
    printf '\nOPTIONS (the user picks one; first is recommended):\n'
  fi
  field "$id" option | while IFS='|' read -r option_id label description; do
    printf '  %-10s %s - %s\n' "$(trim "$option_id")" "$(trim "$label")" "$(trim "$description")"
  done
  printf '\nACTION for each option:\n'
  for option_id in $(field "$id" option | cut -d'|' -f1); do
    action=$(field "$id" "do $option_id")
    [ -z "$action" ] && action=$(field "$id" 'do *')
    [ -z "$action" ] && action='Nothing to do.'
    printf '  %s: %s\n' "$option_id" "$(printf '%s' "$action" | tr '\n' ' ')"
  done
  verify=$(field "$id" verify)
  [ -n "$verify" ] && printf '\nVERIFY (run by `answer`, skipped for skip/later): %s\n' "$verify"
  printf '\nNEXT: ask the user QUESTION, do the ACTION for their choice, then record it:\n'
  printf '  sh %s/init.sh answer %s <option>\n' "$INIT_DIR" "$id"
}

cmd_next() {
  total=$(step_ids | wc -l | tr -d ' ')
  position=0
  for id in $(step_ids); do
    position=$((position + 1))
    [ -n "$(ans "$id")" ] && continue
    applies "$id" || continue
    if already_done "$id"; then
      record "$id" already
      printf 'already done, recorded: %s\n' "$id"
      continue
    fi
    print_step "$id" "$position" "$total"
    return 0
  done
  printf 'COMPLETE: every step that applies to this computer is answered.\n\n'
  cmd_status
}

cmd_answer() {
  id=${1:-}
  choice=${2:-}
  [ -n "$id" ] && [ -n "$choice" ] || die 'usage: init.sh answer <step> <option>[,<option>...]'
  step_ids | grep -qx "$id" || die "no step \"$id\" in $INTERVIEW"
  options=$(field "$id" option | cut -d'|' -f1 | tr -d ' ')
  case $choice in
    *,*) [ "$(field "$id" multi)" = yes ] || die "step \"$id\" takes one option, not \"$choice\"" ;;
  esac
  for picked in $(printf '%s' "$choice" | tr ',' ' '); do
    printf '%s\n' "$options" | grep -qx "$picked" || die "\"$picked\" is not an option of \"$id\" (options: $(printf '%s' "$options" | tr '\n' ' '))"
  done
  verify=$(field "$id" verify)
  case ",$choice," in
    *,skip,* | *,later,*) verify= ;;
  esac
  if [ -n "$verify" ]; then
    ANSWER=$choice
    export ANSWER
    if ! (eval "$verify") >/dev/null 2>&1; then
      die "verify failed for \"$id\", nothing recorded. Finish the action, or ask the user whether to answer skip. Verify: $verify"
    fi
  fi
  record "$id" "$choice"
  printf 'recorded: %s=%s\n\n' "$id" "$choice"
  cmd_next
}

cmd_status() {
  printf 'MACHINE: os=%s arch=%s host=%s AGENTS_HOME=%s\n' "$OS" "$ARCH" "$HOST" "$AGENTS_HOME"
  for id in $(step_ids); do
    answer=$(ans "$id")
    if [ -n "$answer" ]; then
      state=$answer
    elif applies "$id"; then
      state='open'
    else
      state='does not apply'
    fi
    printf '  %-24s %s\n' "$id" "$state"
  done
}

cmd_reset() {
  if [ -n "${1:-}" ]; then
    [ -f "$STATE_FILE" ] && grep -v "^$1=" "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE"
    printf 'reset: %s\n' "$1"
  else
    rm -f "$STATE_FILE"
    printf 'reset: every answer\n'
  fi
}

usage() {
  cat <<USAGE
Usage: sh ~/.agents/apps/init/init.sh <command>

  next                          Print the next open question (the default)
  answer <step> <option>[,...]  Verify the action was done, record the answer, print the next question
  status                        Every step and its answer, "open" or "does not apply"
  reset [step]                  Forget one answer, or all of them

Answers are kept in $STATE_FILE, so a new session can resume with \`next\`.
The workflow is in ~/.agents/skills/huy-setup/references/init.md.
USAGE
}

detect_environment
[ -f "$INTERVIEW" ] || die "missing $INTERVIEW"
command=${1:-next}
[ $# -gt 0 ] && shift
case $command in
  next) cmd_next ;;
  answer) cmd_answer "$@" ;;
  status) cmd_status ;;
  reset) cmd_reset "$@" ;;
  help | -h | --help) usage ;;
  *) usage; exit 1 ;;
esac
