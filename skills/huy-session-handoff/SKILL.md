---
name: huy-session-handoff
description: Hand the current conversation off to a fresh Claude session that picks up the work immediately - in a split pane beside this one inside Orca, or as the new main session anywhere else.
argument-hint: "What will the next session be used for?"
disable-model-invocation: true
---

# Session Handoff

Write a brief of this conversation, start a fresh Claude session seeded with it, then settle what happens to this session.

## 1. Write the brief

Write the brief to a new file outside the repo, in the session scratchpad or a `mktemp -d` directory.
Start it with a plain sentence, because a leading `-` or `/` is read as a flag or a slash command.

It contains, in order:

1. The goal, and what the next session should do first.
   If the user passed arguments, they describe the next session's focus, so tailor the brief to them.
2. Current state: what is done, what is in progress, and the decisions already made.
3. Pointers, by path or URL, to specs, plans, issues, commits and diffs, instead of their content.
4. Suggested skills: which ones the next session should call the Skill tool for.

**When the conversation is about an interactive plan that is still open,** bring `progress.md` in the plan's folder up to date first.
Then make this the first thing the next session does: follow "Continue a plan" in `~/.agents/skills/huy-prompter/references/interactive-plan/playbook.md` with the plan's folder.
Give the folder and not the link, because the link holds a key.
A session that only builds an approved `plan.md` does not need this.

This skill needs a session that can still write the brief.
After a sudden usage limit, the user opens another tool and sends `/huy-prompter handoff <link>` there instead.

Redact API keys, passwords and personal information, since the brief becomes the new session's prompt.

## 2. Start the new session

Pick a short descriptive name such as `Fix login bug`, then check the host with `printenv ORCA_TERMINAL_HANDLE`.

### Inside Orca (it prints a handle): split, keep both

```bash
orca terminal split --terminal "$ORCA_TERMINAL_HANDLE" --direction vertical --json \
  --command "claude --name '<name>' \"\$(cat '<absolute brief path>')\""
```

- The new pane opens beside this one in the same tab.
- If the split times out, re-run it with `--retry-split <leafId>` from the error.
  A second plain split could start a second session.
- If the split fails for any other reason, report the error and use the path below.

Both sessions stay alive, so do not offer to close this one.

### Anywhere else: the new session becomes the main one

```bash
claude --bg --name '<name>' "$(cat '<absolute brief path>')"
```

It prints the id that `claude attach <id>` takes.

## 3. Confirm it started

`claude agents --json` lists the new session by name.
If it is missing, say so, show the launch output, and keep this session open.

## 4. Finish

**Inside Orca:** report the new session's name and that it is running in the pane beside this one.
Then stop working on the handed-off task, so the two sessions do not edit the same files.

**Anywhere else:** tell the user the new session is now the main one and give them `claude attach <id>`.
Then ask whether to close this old session, with the options "Close it" and "Keep it open".

- **Keep it open:** stop working on the handed-off task.
- **Close it:** close this session in the same turn.
  Find this session in `claude agents --json` by `$CLAUDE_CODE_SESSION_ID`:
  - `kind` is `interactive`: `bash <this skill's directory>/scripts/close_old_session.sh <new session id>`.
    It ends this session after 5 seconds and prints the attach command in the user's shell.
  - `kind` is `background`: `claude stop <its id>`

  The conversation is kept, and `claude --resume` opens it again.

Close this session only after the user picks "Close it" in this handoff.
