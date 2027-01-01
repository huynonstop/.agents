# AGENTS.md Philosophy

The single source of truth for *what a good AGENTS.md is*. The audit,
sync-diff, and full-resync workflows in `workflows/` all treat this document
as authority. A project's own copy of this file overrides it.

## Core principle

**AGENTS.md is a design-spirit summary, not a code mirror.**

It captures the mental model an engineer (or agent) needs *before* touching a
module: its responsibility, the high-level flow, the key architectural
decisions and **why** they were made, the cross-module contracts it
participates in, and the non-obvious gotchas.

It deliberately does **not** mirror implementation 1:1:

- No exhaustive function / prop / parameter lists.
- No type signatures that merely restate the code.
- Nothing that `git diff` would force you to update on every refactor.

## The rule of thumb

> If a fact would change when the code is **refactored without changing
> behavior**, it does not belong in AGENTS.md.
> If it would still be true (and useful) after a **rewrite**, it does.

When in doubt, cut. A compact, high-signal doc beats an exhaustive one — the
goal is to convey *spirit*, not to be a second copy of the source.

## Format

Match the form to the content, in this order of preference:

1. **Mermaid diagrams + short prose (default).** Use a fenced ```mermaid block
   for flow, architecture, and sequence. `flowchart` for data/control flow and
   module relationships; `sequenceDiagram` for cross-boundary interactions
   (e.g. React ↔ Phaser, client ↔ API). Agents parse the source directly;
   humans get a rendered graph in GitHub / the IDE.
2. **Tables — only when they are genuinely the clearest form.** Catalogs and
   key→value lookups (event catalogs, asset-key maps, env vars). Do not use a
   table to express flow.
3. **ASCII sketches — only for trivial 3-node cases** where a fenced mermaid
   block would be overkill.

Keep prose short. Lead with the diagram, annotate with a few sentences of
*why*.

## Root vs leaf files

The tree has two kinds of file, audited and written against different
expectations:

- **Root `AGENTS.md`** = the hub. Directory map, commands, codegen workflows,
  the module → AGENTS.md table, repo-wide conventions. Command/environment/
  workflow content is expected here.
- **Leaf `AGENTS.md`** (per module / service / scene) = design spirit for one
  subsystem: responsibility, flow diagram, cross-module contracts, gotchas.
  Command / environment criteria are **N/A** — do not flag a leaf file for
  lacking build commands.

## What earns its own AGENTS.md

A directory gets an AGENTS.md when it is a **cohesive subsystem** with
cross-file design worth explaining, such as a module, service, or scene. Not
every leaf folder. Blanket coverage dilutes signal; that is the opposite of the
goal.

New AGENTS.md files are **always proposed for human approval**, never created
silently.

## Quality checklist (used by the audit workflow)

For each file, in addition to the rule of thumb above:

- **Altitude** — design-spirit level, no 1:1 code mirror, no churn-prone detail.
- **Flow expressed as a diagram** where flow exists (not buried in prose/tables).
- **Why captured** — architectural decisions explain their rationale.
- **Contracts current** — cross-module events / APIs / types match reality.
- **Gotchas present** — non-obvious constraints that aren't visible in code.
- **Currency** — nothing contradicts the current code; no dead references.
- **Conciseness** — no restating the obvious, no verbose explanation.
