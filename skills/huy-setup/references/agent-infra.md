# Agent infrastructure (`~/.agents`)

`~/.agents` is a git repo and the single source of truth for every coding agent's config on this machine.
Each agent reaches it in one of two ways: it reads `~/.agents` directly, or it reads symlinks that point back into this repo, so editing a symlinked path edits this repo.
Which agent uses which way is recorded in `registry/<id>.json` and summarized in `references/coding-agents.md`.

`~/.agents/README.md` holds the full directory layout and skill inventory.
This file covers only what the README does not: which consumer gets what, and the one mechanic that surprises people.

## Coverage

| Source | What agents read |
| --- | --- |
| `AGENTS.md` | global instructions |
| `skills/` | skills |
| `apps/` | nothing by themselves; a skill runs the tool it needs from here by its full path |
| `registry/` | nothing; `apps/agent-registry/agents.mjs` reads it to create links and delegate work |

A new skill reaches every agent the moment the file exists, with no sync step: the symlinks are at directory level, and the direct readers scan the repo themselves. The sync script below only repairs the symlinks.

Reaching an agent does not mean the agent can start it.
A skill with `disable-model-invocation: true` starts only when the user types its command, so when one fits, tell the user which command to type.
A skill nested in another skill's `references/` is not listed at all, and only its parent opens it.
The README groups the skills by who can start them.

A skill with an `upstream.conf` holds unedited copies of someone else's skills in its `references/`.
Change those only with `/huy-trigger-wrapper update <skill>`, because a hand edit there blocks the next update.

## The plan page

`apps/interactive-plan/` shows a plan in the browser, for any agent in any project.
It needs only Node and keeps no data of its own.
The user starts it with `/huy-prompter interactive-plan`.
When they ask for a plan page in other words, read `skills/huy-prompter/references/interactive-plan/SKILL.md` and follow it.
They continue one in another agent or session with `/huy-prompter handoff <link>`.
Each plan stays in `.interactive-plan/<name>/` of the project whose session opened it, outside git.

- **In Claude Code inside Orca or herdr, the page is part of the chat.**
  It types what the user does there into their terminal, so a message that starts with `[Plan page]` is a click or comment of theirs.
  Anywhere else the agent listens with a background command.
- **The page's address contains a key.**
  Whoever has it can write to Claude as the user, so never put it in a file, a commit or a message to someone else.
- **Every change of a plan can be undone.**
  The checkpoints are in `checkpoints/` of the plan folder.
  The first one takes about as much space as the pictures in the plan, and later ones only what changed.
- **A page that is open keeps running the old code.**
  Open the plan again after a change in `apps/interactive-plan/`.
- **The page shows a message while the agent is still writing it.**
  Claude Code saves a message only when it is complete, so a `MessageDisplay` hook in `~/.claude/settings.json` runs `apps/interactive-plan/live.sh` for every few lines it shows.
  That file is not in this repo, so on a new machine the hook has to be added again.
  Without it, the page shows each message when it is complete.
  The lines that end in "· summary" do not go through that hook, so the page reads them from the terminal's screen until they are saved.
- **It depends on parts of Claude Code that are not documented:** the session files in `~/.claude`, how Claude Code puts a draft aside, and how it marks a summary line on the screen.
  If the chat or the typing stops working after a Claude Code update, start with `session.mjs` and `terminal.mjs`.

## Symlink sync

The symlinks are not listed here any more: each agent's `links` in `registry/<id>.json` is the list, and `agents sync` creates them (see `references/agent-registry.md`).

```bash
node ~/.agents/apps/agent-registry/agents.mjs sync          # create missing links, remove detached ones, regenerate docs
node ~/.agents/apps/agent-registry/agents.mjs sync --force  # also replace wrong links and real files in the way
```

`scripts/sync_symlinks.sh` still works and runs the same `sync`.
Statuses are `OK`, `MISSING`, `WRONG_TARGET` and `EXISTS_NOT_SYMLINK`, as before.

## Vendored references under `huy-setup/references/`

`terminal-setup`, `orca-cli`, `computer-use`, and `herdr` live nested at `huy-setup/references/<name>/`, and `huy-setup` is the only entry point for them. `orchestration` is a separate top-level skill.

`orca-cli` and `computer-use` (plus the still-standalone `orchestration`) are discovery stubs vendored from `stablyai/orca`; treat their contents as vendored and send fixes upstream rather than editing in place.
`references/orca.md` owns how each one is refreshed, since the nested two are invisible to `orca skills update`.
`herdr`'s `SKILL.md` is generated verbatim from the installed `herdr --skill` binary output - refresh it with `references/herdr/scripts/refresh_skill.sh`, never hand-edit it.
`terminal-setup` is the one locally authored by hand, with no upstream to diff against.
