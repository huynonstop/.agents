# Sync agent guides to uncommitted changes

Keep agent guides in lockstep with the change about to be committed: update only what the current diff touches, at the philosophy's altitude.

**Authority:** `../agents-md-philosophy.md`, unless the project has its own copy, which then wins.
Read it first: the design-spirit summary, the behavior-preserving-refactor rule of thumb, mermaid-first format, root versus leaf, and what earns its own file.

## Change set

All uncommitted changes, working tree and staged:

```bash
git status --short
git diff HEAD
```

If there are no changes, say so and stop.

## Mapping changes to guides

1. For each changed file, find its nearest-ancestor guide and reconcile it per the philosophy: keep human notes, refresh what the change affects.
2. Also refresh the root guide when directories were added, removed, or renamed, so its directory map and module-to-guide table stay correct.
   Leave unrelated root content alone.
3. Touch only guides whose subsystem actually changed; do not rewrite the world.

## New subsystems

When the diff adds a new cohesive subsystem (for example a new `src/ui/modules/foo/`) with no guide, flag it and propose the file.
Ask before writing it: updates are written directly, new files never are.

## Write discipline

Write updates to existing guides directly.
The result lands in the same `git diff` the user reviews before committing, which is the checkpoint.

## Finish

List which guides changed and why, name any proposed new guide, and ask the user to check the diff before committing.
