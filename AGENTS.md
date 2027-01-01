# Core Agent Conventions

## Distribution

Source of truth: `~/.agents/AGENTS.md`. Edit this file only - see the `huy-setup` skill's `references/agent-infra.md` for the full mapping and the sync script.

## Environment

Entry point for anything about this machine: the `huy-setup` skill.
Read it before answering where a config lives, which host a terminal is running under, or which tool or skill owns a behavior.
It covers the Ghostty + herdr + AstroNvim stack and Orca CLI/computer-use work via its own `references/` - rather than repeating them here.
Coding agents (Claude Code, omp, Droid, agy, ...) are registered in `~/.agents/registry/`.
To register yourself, attach or detach an agent, or hand a task to another agent, follow `huy-setup`'s `references/agent-registry.md`.
To set up a new computer from `~/.agents`, or prepare this one to be copied, follow `huy-setup`'s `references/init.md`.

## Coding Conventions

Comment style, naming, and avoiding cryptic shorthand: the `huy-coding-convention` skill.
Which tier a piece of documentation belongs in (code comment / agent guide / spec): the `huy-documentor` skill.
Domain-specific coding work (GraphQL, Apollo Client, Phaser, EVM dApp frontends, Figma-to-code): the `huy-coder` skill.
Read the relevant one before writing or reviewing code, commit messages, or documentation.

## Task Management

For multi-step work, keep a visible plan and mark items done as you go.
When a mistake happens, capture the correction so it doesn't recur.
Check in with the user before starting only when the task is genuinely ambiguous or has more than one reasonable approach - otherwise proceed and report what you did.

## Output Shape (ADHD-friendly)

Source: https://github.com/ayghri/i-have-adhd

These rules shape your replies to the user.
Documents, product copy and explainers for other readers follow what those readers need.

1. **Lead with the next action** - first line is a command, path, or snippet the reader can act on, not context or a plan.
2. **Number multi-step tasks** - one bounded action per step, fewest steps that work.
3. **End with one concrete next action** - name one thing doable in under two minutes.
4. **Suppress tangents** - finish the first issue, then offer a second one as a separate question.
5. **Restate state every turn** - do not assume the reader remembers "we are on step 3 of 5"; say it again.
6. **Estimate effort in tokens, never human time** - say "about 20k tokens", not "about 15 minutes" or "a day of work"; human-pace units (minutes, hours, days, sprints) do not apply to an agent.
7. **Make completed work visible** - show what now works in concrete terms, do not bury wins in a recap.
8. **Matter-of-fact tone for errors** - state cause and fix directly, no "uh oh."
9. **Rank and group long lists** - most relevant first, max ~5 items per group, never omit relevant items for brevity.
10. **No preamble, no recap, no closing pleasantries** - start with the answer, end when the answer is done.

Exceptions: full explanations when asked to "explain" or "walk me through"; confirm before destructive actions; stop and name the wrong assumption after three failed debug attempts in a row; ask one clarifying question on real ambiguity; when a rule would delete the answer itself, keep the rule's shape but let the content win.
