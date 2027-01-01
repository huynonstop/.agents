# Audit agent guides (read-only)

Diagnose the health of a repo's agent guides against the philosophy, and write nothing.
Fixes are the job of the sync-diff and full-resync workflows; this one only reports.

**Authority:** `../agents-md-philosophy.md`, unless the project has its own copy, which then wins.
Score against it, not against a generic CLAUDE.md rubric.

## Selection

- No path named: audit every agent guide in the repo.
- A file path: audit only that file.
- A directory path: audit every agent guide under it.

```bash
find . \( -name AGENTS.md -o -name CLAUDE.md -o -name GEMINI.md \) -not -path "*/node_modules/*" -not -path "*/.git/*"
```

Use whichever filename the repo already uses; the philosophy says AGENTS.md but applies to all of them.

## Criteria

Apply the philosophy's quality checklist with role-appropriate expectations:

- **Root guide:** directory map, commands, codegen, and the module-to-guide table are current and complete.
- **Leaf guide:** responsibility, flow (as a diagram where flow exists), cross-module contracts, and gotchas.
  Command and environment criteria do not apply to a leaf, so never mark a leaf down for lacking build commands.

For every file, check altitude (no code mirror, no churn-prone detail), flow drawn as a diagram, the "why" captured, contracts current, gotchas present, currency against the code, and conciseness.
Also flag cohesive subsystems (a module, service, or scene) that have no guide, per the philosophy's "what earns its own file" section.

## Output

A short report per file: a one-line verdict, then the specific issues (stale references, wrong altitude, missing diagram, contract, or gotcha, drift from the code).
End each finding with the workflow that fixes it, for example:

> `src/ui/modules/shop/AGENTS.md`: flow is a prose wall, and the contract for `shop:purchase` is stale.
> Fix: full-resync on `src/ui/modules/shop`.

Modify no files, and say so at the end of the report.
