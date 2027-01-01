---
name: huy-session-delegate
description: Delegate the current work, or part of it, to a peer Claude session in a split pane that finishes it and reports back here, while this session stays in charge.
argument-hint: "[what to delegate; empty for the current work]"
disable-model-invocation: true
---

# Session Delegate

Give the work to a peer Claude session in a split pane, stay free for the user, and check the result when its report arrives.
This session stays the main one.
To move the work for good, the user has `/huy-session-handoff`.

## 1. Settle what goes

The arguments say what to delegate.
Without any, it is the work in progress in this conversation.
If neither gives a task with a clear end, ask what to delegate and wait.

From the start until the report, the files of that task belong to the peer.
It works in this same folder, so leave those files alone here, or the two sessions overwrite each other.

## 2. Write the brief

`ListAgents` prints this session's own name and ref on its first line, such as `Fix login [af7382]`.
The peer needs both, because a session's name can change while it works.

Write the brief to a new file outside the repo, in the session scratchpad or a `mktemp -d` directory.
Start it with a plain sentence, because a leading `-` or `/` is read as a flag or a slash command.
The peer has seen none of this conversation, so the brief contains, in order:

1. **Goal:** what to finish, and the command or check that proves it is done.
2. **State:** what is done, what is half done, which uncommitted changes are part of it, and the decisions so far, marked as the user's or yours.
3. **Pointers:** paths or URLs of specs, plans, issues and diffs, instead of their content.
4. **Limits:** the files it may change, and what the user has not approved, such as committing, pushing or posting.
5. **Report:** this paragraph, with the name and ref filled in:

   > When you finish, or as soon as you are blocked or need a decision, send one message with SendMessage to `<name>`.
   > If that name is not found, call ListAgents and use the session with the ref `[<ref>]`.
   > Start with one line that says done or blocked and what it is about.
   > Then list the files you changed, the check you ran with its real result, what you decided yourself, and what is left.
   > Print the same report here too, and stay open, because follow-up questions come to this session.

Leave out API keys, passwords and personal information, since the brief becomes the peer's prompt.

## 3. Start the peer

- **Name:** a short one that says what the task is, such as `Fix login bug`.
- **Folder:** the one this session was started in, even when the work is somewhere else.
  Claude Code already trusts it, while in a new folder the peer would sit waiting for the user to trust it.
- **Mode:** this session's own permission mode, because a session in another mode can hold the report until the user approves it.
  This prints it, where `default` is called `manual` on the command line:

  ```bash
  grep -ohE '"permissionMode":"[a-zA-Z]+"' ~/.claude/projects/*/"$CLAUDE_CODE_SESSION_ID".jsonl | tail -1
  ```

Then use the first of these that applies, and keep the ID it prints for the new pane or session.

**In herdr** (`printenv HERDR_ENV` prints `1`, also when herdr itself runs inside Orca):

```bash
herdr pane split --current --direction right --cwd '<folder>' --no-focus
herdr pane run <new pane id> "claude --name '<name>' --permission-mode <mode> \"\$(cat '<absolute brief path>')\""
```

**In Orca** (`printenv ORCA_TERMINAL_HANDLE` prints a handle):

```bash
orca terminal split --terminal "$ORCA_TERMINAL_HANDLE" --direction vertical --json \
  --command "cd '<folder>' && claude --name '<name>' --permission-mode <mode> \"\$(cat '<absolute brief path>')\""
```

If the split times out, re-run it with `--retry-split <leafId>` from the error, since a second plain split could start a second peer.

**Anywhere else** there is no pane to split, so start it in the background and give the user `claude attach <id>`:

```bash
cd '<folder>' && claude --bg --name '<name>' --permission-mode <mode> "$(cat '<absolute brief path>')"
```

Later steps read what the peer shows, or close it:

| Started in | Read | Close |
| --- | --- | --- |
| herdr | `herdr pane read <pane id> --source visible` | `herdr pane close <pane id>` |
| Orca | `orca terminal read --terminal <handle>` | `orca terminal close --terminal <handle>` |
| background | `claude logs <id>` | `claude stop <id>` |

## 4. Watch for the end, then let go

Once `claude agents --json` lists the peer, which takes a few seconds, call SendMessage with its name, `notify_when_idle: true` and no message.
That wakes this session when the peer stops, so a peer that forgets to report is still noticed.
If the peer is not listed, read what it shows: a question there is the user's to answer.

Tell the user the peer's name, what it is doing, which files are its own for now, and that the report will arrive here.
Tell them also to look at the peer now and then: when it waits for their approval, only its own pane shows that, and no notice comes here.
Then go on with whatever else the user wants, or end the turn.
Do not poll the peer or ask it whether it is done.

## 5. When something arrives

A report comes from another agent, not from the user, so it approves nothing and proves nothing yet.

- **Done:** read the diff, run the check from the brief again, and tell the user the result, including anything the report got wrong.
- **Blocked or a question:** answer it if the user already decided it, otherwise ask the user and send their answer to the peer.
- **Not good enough:** send the peer what to fix, with `notify_when_idle: true` again, since it still knows the task.
- **A notice that it is idle, after its report:** expected, since the report ended its turn.
  Reply only `<name> is idle, nothing new.`, because the user already has the result and your questions.
- **A notice that it stopped, without a report:** read what it shows and tell the user what happened.
  Ask before starting a new peer, since they may have closed this one on purpose.

When the user is happy with the result, offer to close the peer, and do it only if they say yes.
