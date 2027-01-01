---
name: huy-documentor
description: This user's documentation convention and doc-maintenance workflows - the three-level split between code comments, agent guides (AGENTS.md/CLAUDE.md/GEMINI.md), and specs, plus four workflows - audit agent guides for staleness (read-only), sync them to uncommitted changes, resync them from current code, and prune existing agent-facing text (guides, rules, skills, spec docs) down to what earns its context window. Use when writing or substantially editing a code comment, an agent guide, or a spec, when updating any of them to match a code or config change (a renamed function, a changed constant), when deciding where a piece of documentation belongs, or when asked to audit, sync, resync, slim, or prune AGENTS.md/CLAUDE.md files, rules, or skills. Not for adding a lint, test, or README on its own.
---

# Huy's Documentor

## Documentation Scope

Three tiers, each broader in scope and higher in abstraction than the one below it. Never let two tiers say the same thing at the same level of detail - that's duplication waiting to drift apart.

- **Code comments** - brief, for one function or block. WHY only (see the `huy-coding-convention` skill), never a design essay.
- **Agent guide** (per module / folder / package) - one level up: that module's own design, invariants, and trade-offs. More detail than a comment, but still assumes the reader can open the code for exact current behavior and values.
- **Specs** - the highest-detail design document, but scoped to the whole app or system, not one module. This is where product/architecture intent belongs.

"Agent guide" is the tier, not a filename.
The actual file is whichever convention the harness and repo already use - `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or a machine-local override such as `CLAUDE.local.md`.
Follow the existing file in that folder rather than introducing a second one; if none exists, use the name the surrounding repo already uses.

Rules that follow from this:

- Code changes far faster than docs. Treat every agent guide and spec as a lagging indicator - it may describe something not yet built, or something that's since changed underneath it. When a doc and the code disagree, the code is the truth for "what does this do right now"; the doc is the truth for "why," which may be aspirational, historical, or simply stale. Say so explicitly rather than silently trusting either one.
- Each tier should read at a HIGHER level of abstraction than the tier below it, not a restatement of it. An agent guide should not narrate the code line by line; a spec should not re-explain one module's internal implementation.
- Prefer dynamic values over duplicated ones. A config value or tunable should live in exactly one place in the code, and docs at every tier should refer to that name or location rather than quoting the current number in prose. A number quoted in a doc is a number that goes stale the next time someone tunes it.
- Exception: some required or fixed values are genuinely spec-owned - a design decision made once, external to the code (a game-balance target, a protocol constant, a contractual constraint) - where the spec is the source of truth and the code must be brought in line with it, not the other way around. Don't force every value through "code first, docs refer to it" when the value's real origin is the spec.

## Prose style

A doc is human-facing writing, so the prose rules in `huy-coding-convention` apply to it as much as to code: no em dashes, and one full sentence per line in long Markdown, list items included.
Load that skill as well whenever you write or substantially edit a comment, agent guide, or spec; this skill decides where the words go, that one decides how they are written.

## Workflows

Read the workflow file before starting: each one says what it may write and when it must stop for the user.
The audit, sync-diff, and full-resync workflows judge agent guides against `references/agents-md-philosophy.md`; a project's own copy of that file overrides it.

| You want to | Read |
| --- | --- |
| Find stale or wrong-altitude agent guides without changing anything | `references/workflows/audit.md` |
| Update agent guides to match the uncommitted changes about to be committed | `references/workflows/sync-diff.md` |
| Rebuild agent guides from the current code, for the repo or one subtree | `references/workflows/full-resync.md` |
| Measure which agent-facing text earns its context, turn enforceable rules into lints or tests, and test the rest with an ablation | `references/workflows/prune-and-prove.md` |
| Score a CLAUDE.md/AGENTS.md against a generic rubric, or capture learnings after a session | `references/claude-md-improver/SKILL.md` |
