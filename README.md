# Agents Configuration Hub

Central repository for this user's coding-agent configuration. This is the source of truth for the global `AGENTS.md` instructions file and reusable skills, shared by every coding agent on the machine.

## Directory Structure

```
~/.agents/
├── AGENTS.md           # Global agent instructions
├── apps/               # Local tools, such as the interactive plan page and the agent registry CLI
├── machine/            # Saved by the setup interview on the old computer: Brewfile, config files (created on first run)
├── registry/           # One JSON file per attached coding agent (Claude Code, omp, Droid, agy, ...)
└── skills/             # Reusable skill definitions
```

## New computer

Install git and one coding agent, put this repo at `~/.agents`, start the agent there and say:
`Set up this computer: follow ~/.agents/skills/huy-setup/references/init.md`.
The agent walks you through `apps/init/init.sh`, one question at a time.
The full workflow, including preparing the old computer, is in `skills/huy-setup/references/init.md`.

## Agents and symlinks

Each coding agent has an entry in `registry/<id>.json` that says how it reads this repo (natively or through symlinks) and how another agent can hand it work.
The playbook for registering, attaching, detaching and delegating is `skills/huy-setup/references/agent-registry.md`.

```bash
node ~/.agents/apps/agent-registry/agents.mjs list     # what is registered
node ~/.agents/apps/agent-registry/agents.mjs sync     # create the symlinks the registry asks for
node ~/.agents/apps/agent-registry/agents.mjs doctor   # find broken links and unverified entries
```

## Skills

Reusable skill definitions in `skills/`, grouped by who can start them.

**Agents start these when a task fits:**
- `huy-setup/`: this machine, with the Orca, herdr and terminal references nested under it
- `huy-coder/`: React/Next.js, GraphQL/Apollo, Phaser, ethereum-wingman and Figma-to-code, nested under `huy-coder/references/`
- `huy-documentor/`, `huy-coding-convention/`
- `orchestration/`

**Only you start these, by typing the command (`disable-model-invocation: true`):**
- `huy-prompter/`: companion, grill-me, interactive-plan, handoff, learn-from-plan, reframe and prompt-master, nested under `huy-prompter/references/`
- `huy-ponytail-trigger/`: the ponytail skills, behind an interview
- `huy-obsidian-trigger/`: Obsidian notes, Bases and CLI, behind an interview
- `huy-trigger-wrapper/`: creates and updates wrappers like the two above, and sets how each of their options starts
- `huy-explainer/`: explains a topic for a chosen role, as prose, a diagram, a web page or a video
- `huy-session-handoff/`: continues the conversation in a fresh Claude session, in a split pane inside Orca or as the new main session elsewhere
- `huy-session-delegate/`: gives work to a second Claude session in a split pane in herdr or Orca, or in the background elsewhere, and checks its report here
- `find-skills/`

### Skill File Format

Each skill is a directory containing:
- `SKILL.md` - Main skill definition with frontmatter
- `scripts/` - Optional supporting scripts
- Additional resources as needed
