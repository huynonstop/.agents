#!/bin/sh
# MessageDisplay hook: passes on a message while Claude is still writing it, because the session file gets it only at the end.
# Claude Code waits for this before it shows each line, so it leaves at once when no plan page made the file.
input=$(cat)
file=${input#*'"transcript_path":"'}
file=${file%%'"'*}.live
[ -f "$file" ] || exit 0
case $input in
  *'"agent_id":"'*) ;;
  *'"index":0,'*) printf '%s\n' "$input" > "$file" ;;
  *) printf '%s\n' "$input" >> "$file" ;;
esac
