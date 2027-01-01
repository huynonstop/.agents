---
name: huy-setup
description: Entry point for this user's personal macOS dev environment as a whole - Orca (primary agent development environment), the Ghostty + herdr terminal stack, the coding agents that run in them, AstroNvim, lazygit, yazi, Biome, zsh, and the `~/.agents` agent config repo. Use whenever the user asks how their machine is set up, where a config lives, which host a terminal is running under, which coding agent is running, which tool or skill owns a behavior, or hits confusing behavior whose owning tool is not yet obvious. Covers Ghostty/herdr/AstroNvim terminal setup, coding-agent detection and wiring, and Orca CLI/computer-use detail via its own references/, and routes to the separate `orchestration` skill for supervised multi-agent work.
---

# Huy's Setup

This is a router, not an encyclopedia.
It answers "which host am I in", "where does that config live", and "which skill owns this", then hands off.
Anything deeper belongs to the skill or reference named below, and is deliberately not repeated here.

**Orca is the primary agent development environment.**
Ghostty + herdr is a terminal setup that still works and is used together with Orca, not a retired one.

## Which host am I in?

Check before answering any question about a terminal, shell, pane, window, or session (including shell history, env vars, keybinds, and splits), because the host can override what the dotfiles say, and the same wording means different things in each host.
Read the variables directly (`printenv TERM_PROGRAM HERDR_ENV`) rather than inferring the host from what is installed: herdr being installed does not make it the host, only `HERDR_ENV=1` does.

| Host | Check | Owns |
| --- | --- | --- |
| Orca | `TERM_PROGRAM=Orca`, plus `ORCA_WORKTREE_ID` / `ORCA_TAB_ID` / `ORCA_TERMINAL_HANDLE` | worktrees, agent panes, embedded browser, automations |
| herdr | `HERDR_ENV=1` | pane splits, tabs, scrollback, session persistence |

Both can be true at once, because herdr can be started inside an Orca terminal.
When they overlap, answer for the host that owns the thing being asked about: pane splits and scrollback go to herdr, worktrees and agents and the browser go to Orca.

## Which coding agent am I?

Several coding agents run here, each registered in `~/.agents/registry/`.
Run `node ~/.agents/apps/agent-registry/agents.mjs whoami` before answering about agent config, hooks, or integrations; `references/coding-agents.md` lists each agent's wiring.

## Where config lives

| Tool | Config |
| --- | --- |
| Orca | app-managed, not a dotfile: `~/Library/Application Support/orca/`, agent hooks in `~/.orca/agent-hooks/` |
| Ghostty | `~/.config/ghostty/config`, theme in `~/.config/ghostty/themes/` |
| herdr | `~/.config/herdr/config.toml` |
| AstroNvim | `~/.config/nvim/` (its own git repo) |
| lazygit | `~/Library/Application Support/lazygit/config.yml` |
| Biome | `~/.config/biome/biome.json` (global default) plus a real `biome.json` per project |
| yazi | none by design, stock defaults |
| shell | `~/.zshrc`; inside an Orca terminal, Orca re-sets some variables after it runs (for example `HISTFILE`), see `references/orca.md` |
| coding agents | one entry each in `~/.agents/registry/<id>.json`, summarized in `references/coding-agents.md` |
| agent config | `~/.agents/` (source of truth for every coding agent) |

The table says where to look; it does not say what is in there.
Per-tool behavior and the reasoning behind non-default choices live in the owning skill.

## Who owns what

| Question | Go to |
| --- | --- |
| Orca app, the env vars it injects into its terminals (`HISTFILE`, `CODEX_HOME`, ...), CLI surface | `references/orca.md` |
| Shell acting differently than `~/.zshrc` says, or differently in one terminal than another (history, env vars, PATH) | the host check above, then that host's reference (`references/orca.md` for Orca) |
| A command that works in bash failing in an agent's Bash tool (a command held in a variable, an unquoted glob), or `ls` not showing icons there | `references/shell-quirks.md` |
| `~/.agents` layout, symlink distribution, which skills an agent can start | `references/agent-infra.md` |
| Adding or updating skills from someone else's GitHub repo | `/huy-trigger-wrapper`, which only the user can type |
| Which coding agent is running, its config, Orca and herdr wiring | `references/coding-agents.md` |
| Setting up a new computer from `~/.agents`, or preparing this one to be copied | `references/init.md` |
| Registering, attaching or detaching an agent, or handing a task to another agent (Droid, agy, Claude Code, omp) | `references/agent-registry.md` |
| Ghostty, herdr, AstroNvim, Biome, yazi, lazygit config and behavior | `references/terminal-setup/SKILL.md` |
| Non-default keybinds for that stack | `references/terminal-setup/references/keybinds.md` |
| Orca CLI syntax: worktrees, terminals, browser, handoff | `references/orca-cli/SKILL.md` |
| Giving work to a second Claude session that reports back here | `/huy-session-delegate`, which only the user can type |
| Moving this conversation to a fresh Claude session | `/huy-session-handoff`, which only the user can type |
| Showing a plan as an interactive page in the browser, or terminal messages that start with `[Plan page]` | "The plan page" in `references/agent-infra.md` |
| Supervised multi-agent work in Orca | `orchestration` skill |
| GUI control of a visible window | `references/computer-use/SKILL.md` |
| herdr CLI control of panes, tabs, agents | `references/herdr/SKILL.md` |

## Doc contract for this family

The config files are the source of truth for what a setting currently is.
These docs are the source of truth for why a non-default choice was made.
When a doc and a config disagree, the config wins and the doc gets fixed, so verify against the file or the tool's own `--help` before answering a specific value.
