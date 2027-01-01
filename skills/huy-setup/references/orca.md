# Orca (primary ADE)

Orca is the agent development environment this machine runs day to day.
One app hosts agent chats and terminals, tabs and panes, git worktrees, an embedded browser, plugins, and managed Claude/Codex accounts, so work that used to be split between a terminal emulator and a multiplexer now lives in one place.

This file covers what Orca *is* on this machine.
It deliberately holds no command syntax: that belongs to `references/orca-cli/SKILL.md`, which loads a guide version-matched to the installed binary.

## Am I inside Orca?

`TERM_PROGRAM=Orca` is the cheapest check.
When it is set, the pane also exports identifiers worth knowing, because they explain paths and behavior that look surprising from outside:

| Variable | What it identifies |
| --- | --- |
| `ORCA_WORKSPACE_ID` / `ORCA_WORKTREE_ID` | the workspace and worktree this pane belongs to, as `<uuid>::<path>` |
| `ORCA_TAB_ID` / `ORCA_PANE_KEY` | the tab, and the pane within it |
| `ORCA_TERMINAL_HANDLE` | the terminal handle other agents address when sending or reading this terminal |
| `ORCA_IMAGE_PROTOCOL` | inline image protocol in use (`kitty`) |
| `ORCA_CODEX_HOME` / `CODEX_HOME` | Codex runtime home, redirected under Orca's app data rather than `~/.codex` |
| `ORCA_AGENT_HOOK_*` | the local hook endpoint, port, and token Orca uses to talk to the agent in this pane |
| `HISTFILE` | shell history, redirected into `~/Library/Application Support/orca/terminal-history/` |

Two of these cause real confusion if you do not know them.
Shell history is per-terminal under Orca's app data, so `~/.zsh_history` looks stale or empty.
Orca's zsh wrapper applies that `HISTFILE` in a deferred hook after `~/.zshrc` runs, so setting `HISTFILE` in `.zshrc` does not change it.
Codex state is under Orca's runtime home, so `~/.codex` is not where a managed session's auth lives.

## Config and state

Orca is app-managed, with no dotfile to edit.
State lives in `~/Library/Application Support/orca/` (runtime metadata, `orchestration.db`, terminal history, profiles, shell wrappers) and hook scripts in `~/.orca/agent-hooks/`.
Treat that directory as Orca's private storage: read it for diagnosis, do not hand-edit it to change settings.

## The CLI

On this machine `orca` resolves to `/Applications/Orca.app/Contents/Resources/bin/orca`, which Orca puts on `PATH` for its managed terminals.
The `ORCA_CLI_COMMAND` / `orca-ide` / `orca-dev` resolution rules for other platforms live in `references/orca-cli/SKILL.md` and are not duplicated here.

Command groups, as a map of what the CLI can reach (`orca --help` section headers):

- startup and health: `open`, `serve`, `status`, `diagnostics`
- code: `repo`, `worktree`, `file`, `project`, `ports`
- terminals and agents: `terminal`, `agent launch` (opens a chat or a terminal per that agent's Chat | CLI setting), `account`, `search`, `agent-context`
- multi-agent work: `orchestration` (runs, tasks, dispatch, workers, gates)
- GUI and browser: `computer`, plus `tab` / `snapshot` / `click` / `fill` / `goto` / `dialog` / `download` / `eval`
- devices: `emulator` (iOS Simulator and Android, live view in Orca's emulator pane)
- integrations and scheduling: `linear`, `reference` (PRs and issues linked to a workspace), `automations`, `environment`, `vm recipe`, `host`
- plugins: `plugin` (scaffold, validate, test, dev-load, enable or disable, screenshot a panel)
- skills: `skills list|get|install|update|installed|share`

Get syntax from `orca --help` and `orca skills get orca-cli`, never from this file.
Flags move between Orca versions, and the bundled guide is the version-matched authority.

## Orca's own skills

`orca skills list` prints the guides bundled with the installed binary, and that output is the authority for which ones exist.
They cover the CLI, orchestration, computer use, the iOS and Android emulators, Linear and Jira tickets, per-workspace environments, and plugin authoring.
Some keep a legacy alias next to the current name (`linear-tickets`, `jira-tickets`).

Three of them are kept in this repo: `orca-cli` and `orca-computer-use` nested under `references/`, and `orchestration` as its own top-level skill.
All three are short discovery stubs that run `orca skills get <name>`, so the guide an agent actually reads always comes from the installed binary.
Only the stub text itself (trigger description, troubleshooting lines) can fall behind an Orca update.
`orca-computer-use` lives in `references/computer-use/` because the folder predates the upstream rename and other docs link to that path; `orca skills get computer-use` still resolves to it.

The stubs refresh in two different ways:

- `orchestration`: `orca skills update` refreshes it, and Orca also updates an unedited copy on its own.
- `orca-cli` and `orca-computer-use`: `orca skills update` cannot see them, because it only updates copies at paths Orca installed and these were moved.
  Run `scripts/refresh_orca_stubs.sh` after an Orca update, or `scripts/refresh_orca_stubs.sh --check` to report staleness without writing.

`orca skills installed` lists every skill selector visible to Orca from all sources, not just Orca's own, so it does not answer "which Orca skills did we install"; the three above are the answer.
Do not run `orca skills install --all` to fill gaps.
Orca still detects a `~/.factory` folder and would link every skill into it, even though Factory support was dropped from this setup.
Pass `--agent universal` to keep an install inside `~/.agents/skills`.

## Terminal engine

Orca panes are not Ghostty, and not any other terminal emulator embedded as a process.
Orca is an Electron app that renders terminals itself with xterm.js (`@xterm/xterm` plus `WebglAddon`) over `node-pty`, so the PTY, the renderer, and the keymap all belong to Orca.
`/Applications/Orca.app/Contents/Frameworks/` holds only Electron Framework and Orca's helper apps, with no Ghostty binary or framework anywhere in the bundle.

Ghostty still appears inside `app.asar`, which is the thing that misleads.
Every occurrence is either the Ghostty logo or the onboarding settings import, which reads `~/.config/ghostty` and its `themes/` directory (plus `/Applications/Ghostty.app/Contents/Resources/ghostty/themes`) to copy font and theme choices into Orca's own settings.
Ghostty is a one-time config donor here, not the engine.

Two consequences worth stating directly.
Ghostty keybinds and Ghostty config changes have no effect on a running Orca pane, because Orca's keymap is app-managed and independent.
`GHOSTTY_RESOURCES_DIR` is unset in an Orca pane while `TERM` is `xterm-256color`, which is the cheapest confirmation that no Ghostty process is involved.

## Images

Orca sets `ORCA_IMAGE_PROTOCOL=kitty`, so inline images work in its panes.

## Keybinds

Not captured yet.
Orca's keymap is app-managed and cannot be read from disk, so do not answer Orca keybind questions from memory or by analogy with herdr.
Check the app's own keybinding settings, and record any custom binding here once the user confirms it.
