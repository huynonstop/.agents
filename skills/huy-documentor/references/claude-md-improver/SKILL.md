---
name: claude-md-improver
description: Audit and improve CLAUDE.md/AGENTS.md files in repositories. Use when user asks to check, audit, update, improve, or fix CLAUDE.md or AGENTS.md files. Scans for config files, evaluates quality against templates, outputs quality report, then makes targeted updates. Also use when the user mentions "config file maintenance" or "project memory optimization".
tools: Read, Glob, Grep, Bash, Edit
---

# Authority: Agent Guide Philosophy (this repo)

For CLAUDE.md/AGENTS.md work in this repo, **[../agents-md-philosophy.md](../agents-md-philosophy.md) is the authority** — it defines what a good CLAUDE.md/AGENTS.md is here (design-spirit summary, not a code mirror; mermaid-first format; root vs leaf expectations; the behavior-preserving-refactor rule of thumb). It is driven by the audit, sync-diff, and full-resync workflows in `../workflows/` and **overrides** the generic rubric/templates below where they conflict.

# Config File Standard

Audit whichever instructions file the repo uses (`CLAUDE.md` or `AGENTS.md`) and use that filename consistently in reports, diffs, and proposals - follow the existing file in that folder.
Do not propose migrating a `CLAUDE.md`-only repo to `AGENTS.md`, or the reverse.

**Flag duplication only when `AGENTS.md` and `CLAUDE.md` sit in the SAME folder and `CLAUDE.md` is neither a symlink to `AGENTS.md` nor importing it with `@AGENTS.md`.** Two files that can say different things drift apart. Propose collapsing to one of:

- `ln -s AGENTS.md CLAUDE.md` - simplest, works as long as nothing Claude-specific needs to live outside `AGENTS.md`
- `@AGENTS.md` import at the top of `CLAUDE.md`, with Claude-specific additions below it - use this when the project genuinely needs instructions that only Claude Code should see

> Adapted from [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-md-management).

# Config File Improver

Audit, evaluate, and improve `CLAUDE.md`/`AGENTS.md` files across a codebase to ensure AI agents have optimal project context.

**This skill can write to `CLAUDE.md`/`AGENTS.md` files.** After presenting a quality report and getting user approval, it updates files with targeted improvements.

## Workflow

### Phase 1: Discovery

Find all config files in the repository:

```bash
find . \( -name "AGENTS.md" -o -name "CLAUDE.md" -o -name "CLAUDE.local.md" \) 2>/dev/null | head -50
find . -path "*/.claude/rules/*.md" 2>/dev/null | head -50
```

**File Types & Locations:**

| Type             | Location                          | Purpose                                                      |
| ---------------- | ---------------------------------- | -------------------------------------------------------------- |
| Managed policy   | `/Library/Application Support/ClaudeCode/CLAUDE.md` (macOS), `/etc/claude-code/CLAUDE.md` (Linux/WSL), `C:\Program Files\ClaudeCode\CLAUDE.md` (Windows) | Org-wide instructions, cannot be excluded by individual settings |
| User instructions | `~/.claude/CLAUDE.md`             | Personal preferences across all projects                     |
| Project root     | `./CLAUDE.md` or `./AGENTS.md` (whichever the repo uses; also `./.claude/CLAUDE.md`) | Team-shared project context (checked into git) |
| Local overrides  | `./CLAUDE.local.md`               | Personal/local settings (gitignored, not shared)              |
| Project rules    | `.claude/rules/*.md`              | Topic files; unconditional ones load at launch, ones with `paths:` frontmatter load only when a matching file is opened |
| User-level rules | `~/.claude/rules/`                 | Personal rules applied to every project                      |
| Package-specific | `./packages/*/CLAUDE.md` (or `AGENTS.md`) | Module-level context in monorepos                             |
| Subdirectory     | Any nested location                | Feature/domain-specific context                               |

**Note:** Claude Code loads `CLAUDE.md`/`CLAUDE.local.md` from the working directory and every directory above it at launch, and from subdirectories on demand when it opens a file there. It reads `AGENTS.md` the same way whenever there's no `CLAUDE.md`/`CLAUDE.local.md` on the path - controlled by the **Project instructions** setting in `/config` (`claude-md-or-agents-md` is the default; `claude-md-and-agents-md` reads both).

### Phase 2: Quality Assessment

For each instructions file, evaluate against quality criteria. See [references/quality-criteria.md](references/quality-criteria.md) for detailed rubrics.

**Quick Assessment Checklist:**

| Criterion                     | Weight | Check                                         |
| ----------------------------- | ------ | --------------------------------------------- |
| Commands/workflows documented | High   | Are build/test/deploy commands present?       |
| Architecture clarity          | High   | Can the agent understand the codebase structure? |
| Non-obvious patterns          | Medium | Are gotchas and quirks documented?            |
| Conciseness                   | Medium | No verbose explanations or obvious info?      |
| Currency                      | High   | Does it reflect current codebase state?       |
| Actionability                 | High   | Are instructions executable, not vague?       |

**Quality Scores:**

- **A (90-100)**: Comprehensive, current, actionable
- **B (70-89)**: Good coverage, minor gaps
- **C (50-69)**: Basic info, missing key sections
- **D (30-49)**: Sparse or outdated
- **F (0-29)**: Missing or severely outdated

### Phase 3: Quality Report Output

Output the quality report before making any updates, so the user can choose what to apply.

Format:

```
## Quality Report

### Summary
- Files found: X
- Average score: X/100
- Files needing update: X

### File-by-File Assessment

#### 1. ./CLAUDE.md (Project Root)
**Score: XX/100 (Grade: X)**

| Criterion | Score | Notes |
|-----------|-------|-------|
| Commands/workflows | X/20 | ... |
| Architecture clarity | X/20 | ... |
| Non-obvious patterns | X/15 | ... |
| Conciseness | X/15 | ... |
| Currency | X/15 | ... |
| Actionability | X/15 | ... |

**Issues:**
- [List specific problems]

**Recommended additions:**
- [List what should be added]

#### 2. ./packages/api/CLAUDE.md (Package-specific)
...
```

### Phase 4: Targeted Updates

After outputting the quality report, ask user for confirmation before updating.

**Update Guidelines (Critical):**

1. **Propose targeted additions only** - Focus on genuinely useful info:

   - Commands or workflows discovered during analysis
   - Gotchas or non-obvious patterns found in code
   - Package relationships that weren't clear
   - Testing approaches that work
   - Configuration quirks

2. **Keep it minimal** - Avoid:

   - Restating what's obvious from the code
   - Generic best practices already covered
   - One-off fixes unlikely to recur
   - Verbose explanations when a one-liner suffices

3. **Show diffs** - For each change, show:
   - Which file to update
   - The specific addition (as a diff or quoted block)
   - Brief explanation of why this helps future sessions

**Diff Format:**

`````markdown
### Update: ./CLAUDE.md

**Why:** Build command was missing, causing confusion about how to run the project.

````diff
+ ## Quick Start
+
+ ```bash
+ npm install
+ npm run dev  # Start development server on port 3000
+ ```
````
`````

### Phase 5: Apply Updates

After user approval, apply changes using the Edit tool. Preserve existing content structure.

## Templates

See [references/templates.md](references/templates.md) for `CLAUDE.md`/`AGENTS.md` templates by project type (use the filename the repo already uses).

## Session Revision Workflow

See [references/revise-workflow.md](references/revise-workflow.md) for a lighter-weight flow that captures learnings from the current session into the repo's instructions file — useful as a post-session habit rather than a full audit.

## Common Issues to Flag

1. **Stale commands**: Build commands that no longer work
2. **Missing dependencies**: Required tools not mentioned
3. **Outdated architecture**: File structure that's changed
4. **Missing environment setup**: Required env vars or config
5. **Broken test commands**: Test scripts that have changed
6. **Undocumented gotchas**: Non-obvious patterns not captured
7. **File over ~200 lines with no path-scoped content**: propose moving subdirectory- or file-type-specific sections into `.claude/rules/*.md` with `paths:` frontmatter instead of trimming them outright
8. **Same content duplicated verbatim in two files** (e.g. a README and the instructions file both documenting setup steps): propose an `@path` import in the instructions file instead of a second copy that will drift
9. **`CLAUDE.md` next to an `AGENTS.md` in the same folder, neither symlinked nor `@AGENTS.md`-imported**: two files that can disagree - propose collapsing them (see Config File Standard above)

## User Tips to Share

When presenting recommendations, remind users:

- **Keep it concise**: the file should be human-readable; dense is better than verbose
- **Actionable commands**: All documented commands should be copy-paste ready
- **Target under 200 lines**: longer files consume more context and reduce adherence; Claude Code warns at startup and in `/status` above that threshold (hard limit is 4 MiB, past which the file is skipped entirely)
- **Use `CLAUDE.local.md`**: for personal preferences not shared with team (add to `.gitignore`) - note the filename has no leading dot
- **Global defaults**: put user-wide preferences in `~/.claude/CLAUDE.md`
- **`.claude/rules/`**: move topic-specific instructions here instead of growing the root file; add `paths:` frontmatter to load a rule only when Claude opens a matching file
- **Auto memory**: Claude also keeps its own notes in `~/.claude/projects/<project>/memory/`, separate from anything this skill writes - don't duplicate what Claude already remembered there; browse it with `/memory`
- **`/doctor prompt-audit`**: Claude Code's own built-in command for finding outdated or conflicting instructions across AGENTS.md/CLAUDE.md/rules files - complementary to this skill, run it for a second opinion or when the goal is specifically dated-content cleanup rather than a full quality pass
- **`/init`**: regenerates or proposes improvements to a project's CLAUDE.md/AGENTS.md from the codebase itself; suggests improvements instead of overwriting if one already exists

## What Makes a Great `CLAUDE.md`/`AGENTS.md`

**Key principles:**
- Concise and human-readable
- Actionable commands that can be copy-pasted
- Project-specific patterns, not generic advice
- Non-obvious gotchas and warnings

**Recommended sections** (use only what's relevant):
- Commands (build, test, dev, lint)
- Architecture (directory structure)
- Key Files (entry points, config)
- Code Style (project conventions)
- Environment (required vars, setup)
- Testing (commands, patterns)
- Gotchas (quirks, common mistakes)
- Workflow (when to do what)
