# Resync agent guides from current code

Make agent guides fully reflect the current code at the philosophy's altitude, which is a design-spirit summary and never a 1:1 code mirror.

**Authority:** `../agents-md-philosophy.md`, unless the project has its own copy, which then wins.
Everything below assumes its rules: the design-spirit summary, the behavior-preserving-refactor rule of thumb, mermaid-first format, root versus leaf expectations, and what earns its own file.

## Target

- No path named: the whole repo, every directory that has, or should have, a guide, top to bottom.
- A path: that subtree only.

## Reconcile, never overwrite

For each existing guide:

1. Read the guide and the code in its directory.
2. Keep everything the code cannot tell you: design rationale, gotchas, the "why" behind decisions, cross-module contract notes.
   These are the highest-value content, and losing them is the worst failure this workflow can have.
3. Update or add what the code now requires: corrected flow, new contracts, changed responsibilities, stale references.
4. Cut what the philosophy says does not belong: exhaustive prop lists, signatures, churn-prone detail.
5. Apply root versus leaf criteria: the root is hub, index, and commands; a leaf is responsibility, flow, contracts, and gotchas.

## New guides

When a directory is a cohesive subsystem (module, service, scene) with no guide, propose one: show the proposed file and ask before writing.
Do not propose guides for trivial leaf folders.

## Write discipline

Propose a diff per file and wait for approval before applying any of them.
A whole-repo run can touch many files, so the user needs a checkpoint before anything is written.
After approval, apply the approved diffs only.

## Finish

After writing, list the files changed and ask the user to verify them before closing.
