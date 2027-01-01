# Revise `CLAUDE.md`/`AGENTS.md` After a Session

> Adapted from [revise-claude-md.md](https://github.com/anthropics/claude-plugins-official/blob/main/plugins/claude-md-management/commands/revise-claude-md.md).

A lightweight workflow for updating the repo's instructions file with learnings discovered during a working session — as opposed to the full audit workflow in the main skill.

## Step 1: Reflect

What context was missing that would have helped the agent work more effectively?

- Bash commands that were used or discovered
- Code style patterns followed
- Testing approaches that worked
- Environment/configuration quirks
- Warnings or gotchas encountered

## Step 2: Find Config Files

```bash
find . \( -name "AGENTS.md" -o -name "CLAUDE.md" -o -name "CLAUDE.local.md" \) 2>/dev/null | head -20
```

Decide where each addition belongs:

| Scope | Location |
| ----- | -------- |
| Team-shared (checked into git) | `CLAUDE.md` or `AGENTS.md`, whichever the folder already uses |
| Personal / local only (gitignored) | `CLAUDE.local.md` |
| Topic-specific, loads only for matching files | `.claude/rules/*.md` with `paths:` frontmatter |

Only if an `AGENTS.md` and a `CLAUDE.md` sit in the same folder, and `CLAUDE.md` is neither a symlink to it nor importing it with `@AGENTS.md`, propose collapsing them: either `ln -s AGENTS.md CLAUDE.md`, or an `@AGENTS.md` import at the top of `CLAUDE.md` if it needs Claude-specific additions. One file beats two that can drift. Never propose migrating a single-file repo.

## Step 3: Draft Additions

**Keep it concise** — one line per concept. The config file is part of the prompt, so brevity matters.

Format: `<command or pattern>` - `<brief description>`

Avoid:

- Verbose explanations
- Obvious information
- One-off fixes unlikely to recur

## Step 4: Show Proposed Changes

For each addition:

````markdown
### Update: ./CLAUDE.md

**Why:** [one-line reason]

```diff
+ [the addition - keep it brief]
```
````

## Step 5: Apply with Approval

Ask if the user wants to apply the changes. Only edit files they approve.
