# Prune agent-facing text and prove what earns its context

Find which agent-facing text actually helps, move every rule a machine can check into a lint, type, or test, and measure the rest before keeping it.
Every token of instructions is read on every run, so text that restates code or could be a check costs context and drifts out of date for nothing.

**This workflow reports and suggests; the user decides.**
It writes no file until the user has picked which suggested actions to apply, because deleting instructions removes context other agents may rely on.

## 1. Inventory

List every piece of agent-facing text with its size:

```bash
python3 -I <this skill>/scripts/inventory.py <repo-root>            # table
python3 -I <this skill>/scripts/inventory.py <repo-root> --json > inventory.json
```

It covers agent guides at every level (AGENTS.md, CLAUDE.md, GEMINI.md), `.claude/rules`, Cursor and Copilot rules, skills with their references, commands, and Markdown under `docs/` or named like an architecture or spec doc.
Treat `docs/` entries as candidates: confirm which ones agents are actually pointed at before counting them.

Then classify each claim in each file into exactly one class:

| Class | Meaning | Suggested action |
| --- | --- | --- |
| Restates code or types | The code, a type, a config file, or `package.json` already says it | Delete the prose |
| Mechanically enforceable | A linter rule, compiler flag, typed API, or test could catch a violation | Add that check, then delete the prose |
| Irreducible judgment | No check can catch it, and it changes what an agent does | Keep, only if concise |

Give evidence for each classification: the file and line of the code it restates, or the exact check that would enforce it (lint rule id, `tsconfig` flag, test file and assertion, CI step).
A claim with no evidence is a judgment call by default, not a deletion.

## 2. Prune and enforce plan

Turn the classification into a numbered list of suggested actions, enforceable rules first:

1. Each new check, with the prose it replaces and how to confirm it fails on a violation (a known-bad sample).
2. Each deletion of restated text.
3. What the root instructions shrink to: only the judgment calls no automated check can catch.

Stop here and present the plan with the inventory table (every file with its bytes and estimated tokens) and the totals before and after.
Apply only the actions the user picks.

## 3. Blinded ablation (only on request)

Before keeping the remaining text, test it.
This costs real model runs, so give a token estimate and get the user's go-ahead first.

**Tasks.** Pick 1 or 2 representative real tasks from the repo with an objective rubric and stress tests (probe tests a correct result must pass).

**Pre-register the prune rule in writing before any run,** for example: drop the larger text set unless its median score beats the smaller set by at least 2 points.
Writing it down first stops the goalposts moving once results arrive.

**Conditions,** on clean commits or worktrees that differ only in the text under test:

- A: full current instructions and skills
- B: domain-only instructions
- C: minimal root instructions only, no skills or extra docs

Run 3 fresh, isolated replicates per condition.

**Isolation pitfalls seen in practice:**

- `claude -p --setting-sources project` drops the user's CLAUDE.md, skills, plugins, and hooks; load the text under test explicitly (the commit itself, `--plugin-dir`, `--append-system-prompt-file`).
- Start runs from a directory outside `$HOME`: Claude Code walks up from the working directory, and `~/.claude` above it leaks the user's setup into every condition.
- Before spending, confirm isolation with a one-line probe ("does your context contain X?") per condition.
- Keep rubrics, expected answers, and fixtures where no run can read them; eval folders inside a skill a run loads leak the answers.
- Give every condition the same tool allowlist, or the difference measures permissions instead of text.

**Leak audit.** Check which docs each run actually opened, as opposed to text that only sat in the system prompt:

```bash
python3 -I <this skill>/scripts/opened_docs.py --inventory inventory.json --root <run-dir> <transcript.jsonl>...
```

**Blinded grading.** Grade only the diffs and built artifacts, with branch names, SHAs, and notes stripped, using a separate judge model plus the automated probe tests.
Before trusting an automated check, run it on one known-good and one known-bad sample: regex graders produce false positives (list markers read as sentence ends, comments counted as API use).

## 4. Report

- Scorecard: each condition's scores per task, as counts (for example 3 of 3), not percentages, and with 3 replicates say "consistent direction", never "significant".
- Docs and skills that no run ever opened.
- Where extra text helped, where it hurt, and where it made no difference.
- Everything that fails the pre-registered rule, as a suggested deletion.
- Each recurring failure mode as a proposed test or lint, never as new prose.

The user picks which suggestions to apply.
