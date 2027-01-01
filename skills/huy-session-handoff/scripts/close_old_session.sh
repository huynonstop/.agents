#!/usr/bin/env bash
# Usage: close_old_session.sh <new-session-id>
# Ends the interactive Claude session that runs this script, then prints how to open the new one.
set -euo pipefail

new_session_id="${1:?usage: close_old_session.sh <new-session-id>}"
old_session_pid="${CLAUDE_PID:?CLAUDE_PID is not set, so the session to close is unknown}"
terminal="/dev/$(ps -o tty= -p "$old_session_pid" | tr -d ' ')"

close_and_print_attach_command() {
  # Leaves time for the final reply to render before the session ends.
  sleep 5
  kill -TERM "$old_session_pid"

  for _ in $(seq 1 20); do
    kill -0 "$old_session_pid" 2>/dev/null || break
    sleep 0.5
  done

  # Claude clears its screen on exit, so the attach command is only visible if printed afterwards.
  sleep 0.5
  if [ -w "$terminal" ]; then
    printf '\nNew main session: claude attach %s\n' "$new_session_id" >"$terminal"
  fi
}

# Ignoring the hangup lets this outlive the session it closes.
trap '' HUP
close_and_print_attach_command </dev/null >/dev/null 2>&1 &
echo "This session closes in 5 seconds."
