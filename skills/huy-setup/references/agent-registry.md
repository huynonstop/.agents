# Agent registry playbook

`~/.agents/registry/<id>.json` is the one place that says which coding agents are attached to this machine, how each one reads `~/.agents`, and how another agent can hand it work.
`~/.agents/apps/agent-registry/agents.mjs` reads the registry; this file calls it `agents`, which is short for `node ~/.agents/apps/agent-registry/agents.mjs`.
Run `agents help` for the exact flags.

## Commands

| Need | Command |
| --- | --- |
| Which agent am I, and where am I running | `agents whoami`, `agents env` |
| What is registered | `agents list` |
| Something looks broken | `agents doctor` |
| Recreate links and the docs table | `agents sync` (`--force` replaces a wrong link or a real file in the way) |
| Turn an agent off or back on | `agents detach <id>`, `agents attach <id>` |
| Hand a task to another agent | `agents run <id> "task"`, then `agents wait`, `agents read`, `agents close` |

## Registering an agent

Do this only when the user asks ("register yourself", "add agy to the registry").
The agent being registered does the work from inside its own session, because only it can see its own env and what it loaded.

1. **Check it is not there yet.**
   `agents whoami` exits 3 when no entry matches.
   If it names another agent, your process was started by that one; registration still goes ahead, but note it.
2. **Find the process name.**
   `ps -o comm= -p $PPID` from your shell tool, walking up with `ps -o ppid=` until the name is your CLI, not a shell.
3. **Find the env marker.**
   `env | cut -d= -f1 | sort` and pick a variable only your agent sets, such as `FACTORY_SESSION_ID` for Droid or `ANTIGRAVITY_AGENT` for agy.
   Never copy values into the entry; names only.
4. **Find what it reads.**
   Answer from your own context: which global instruction file is loaded, and from which folder your skills come.
   Then confirm from a neutral folder (`mkdir -p /tmp/registry-check && cd /tmp/registry-check`), because inside `~/.agents` the repo's own `AGENTS.md` looks like a global one.
   Each of `instructions` and `skills` is `native` (reads `~/.agents` itself) or `link` (needs a symlink listed in `links`).
   For `link`, find the file name the agent looks for in its docs or `--help`, and never point a link at a path that already exists as a real file without asking the user.
5. **Find the commands.**
   From `<binary> --help`: the one-shot print or exec mode for `headless.argv` (with `{prompt}` where the task goes), the flag that allows file edits for `writeArgs`, and the plain interactive start for `interactive.argv`.
   Keep the default headless run read-only.
   Put the vendor's official install command in `install`, so the setup interview in `init.md` can install the agent on a new computer.
6. **Find the host names.**
   `herdr agent start --help` lists herdr kinds; `orca agent installed` lists Orca IDs.
   Put the herdr kind in `herdr.kind`, and `"integration": true` only if the user wants herdr's state hooks installed.
7. **Write the entry** as `~/.agents/registry/<id>.json`, copying the shape of an existing one, with `"verified": false`.
   Put traps a future agent must know in `notes`, one sentence each.
8. **Apply it:** `agents sync`, which creates the links and regenerates the table in `coding-agents.md`.
9. **Verify** from another agent, so the test does not depend on the new agent's own claims:
   `agents run <id> --via headless --cwd /tmp/registry-check "List the global instruction files and the huy- skills you have, and the folder they came from."`, then `agents wait` and `agents read` on the target it prints.
   When the answer shows `~/.agents/AGENTS.md` content (or its linked copy) and the `huy-` skills, set `"verified": true`.
10. **Check:** `agents doctor` shows the entry as `OK`.

The registration is a normal change to this repo: leave it uncommitted unless the user asked for a commit.

## Detaching

`agents detach <id>` sets `"enabled": false`, removes the entry's links (only when they still point into this repo), and uninstalls its herdr integration if the entry turned one on.
The entry stays, so `agents attach <id>` restores everything.
Delete the JSON file only when the user wants the agent gone for good.
Detaching never touches the agent's own home directory or the agent itself.

## Delegating

`agents run <id> "task"` starts another agent on a task and prints a `target`; `agents wait <target>`, `agents read <target>` and `agents close <target>` work on any target.
Use it when the user asks, or when your own agent is near a usage limit and the user agreed to hand work off.
Each agent bills its own account (Droid through Factory, Claude Code through the Claude subscription, agy through Google), so delegating moves the cost, it does not remove it.

**Pick the transport from where you run.**
`agents env` prints it, and `--via auto` (the default) uses it:

| You run in | Default `--via` | What happens | Use it when |
| --- | --- | --- | --- |
| herdr (`HERDR_ENV=1`) | `herdr` | split pane, `herdr agent start`, `herdr agent prompt` | the user should watch or steer |
| Orca terminal | `orca` | `orca terminal split` beside you, then the task is sent once the agent is ready | the user should watch or steer |
| anywhere else | `headless` | background one-shot run, output in `$TMPDIR/agent-runs/<name>/output.log` | you only need the answer |

Pass `--via headless` inside a host too when the user does not need to see it: it costs no pane and returns plain text.
herdr wins when both herdr and Orca are present, because herdr owns the panes there.

**Write the brief as the whole context.**
The other agent has seen none of this conversation: state the goal, the check that proves it is done, the files it may change, and what it must not do (commit, push, post).
Long briefs go in a file: `--prompt-file <path>`.
Add `--write` only when the task must edit files, and then keep away from those files yourself until it reports.

**Wait, read, close.**
`agents wait <target> --timeout <seconds>` exits 0 when the agent settles and 2 on timeout; a timeout is not a failure, wait again.
`agents read <target>` prints the pane screen or the log.
`agents close <target>` closes the pane or stops the run, once you have read the result.

**When it blocks.**
A trust, login or permission prompt in the new pane is the user's to answer.
`agents run` exits 4 and names the prompt; tell the user which pane, and never send keys to answer it.
Starting in a folder the agent already trusts (the repo you are in) avoids the trust prompt.

## Registry entry fields

| Field | Meaning |
| --- | --- |
| `id`, `name` | file name without `.json`, and the display name |
| `enabled` | `false` after `detach` |
| `verified` | `true` once step 9 passed; `doctor` warns while it is `false` |
| `binary` | command name on `PATH` |
| `install` | how a new computer installs it, read by the `new-agent-clis` step in `init.md`: an official command, or where to look it up |
| `detect.process`, `detect.env` | process names and env marker names for `whoami` |
| `home` | the agent's own config folder; `doctor` looks there for broken links into `~/.agents` |
| `reads.instructions`, `reads.skills` | `native` or `link` |
| `links` | `{ "path": "~/...", "target": "<path inside ~/.agents>" }` symlinks that `sync` keeps |
| `herdr.kind`, `herdr.integration` | herdr agent kind, and whether attach installs herdr's integration |
| `headless.argv`, `headless.writeArgs` | one-shot command with `{prompt}`, and the flags that allow edits |
| `interactive.argv`, `interactive.writeArgs` | command for a pane, and the flags that allow edits |
| `notes` | traps, one sentence each; they show in `coding-agents.md` |
