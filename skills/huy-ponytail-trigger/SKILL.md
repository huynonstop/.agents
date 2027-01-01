---
name: huy-ponytail-trigger
description: "Interview the user until their goal is clear, then run the ponytail skill that fits. Use for /huy-ponytail-trigger."
argument-hint: "[what you want done, or an option name; empty to see the options]"
disable-model-invocation: true
---

# Ponytail Trigger

Find out what the user wants, then run the ponytail skill that fits.
Until the user confirms the goal in step 3, only read and ask.

## 1. Start from the prompt

- **The prompt says what they want:** interview them about it (step 2).
  Each option's "Starts" mode in the table below says when it runs:
  - `always`: with every request.
  - `fullauto`: when you judge that it fits the request.
    Its words are strong hints, but it can start without them, and a word that is only part of the topic does not start it.
  - `auto`: when the prompt has one of its words, whatever the word is about.
    The user chose those words as a switch, so do not judge the fit.
    If it fits but none of its words were used, recommend it in step 3, where their OK is the pick.
  - `manual`: only when the user asks for it by name or picks it from the options.
    List it in step 3, but do not recommend it.
  - `off`: never, and do not suggest it.
    If the user asks for it by name, say it is off and that `/huy-trigger-wrapper modes huy-ponytail-trigger` turns it on.

  Asking for any other option by name also runs it, whatever its mode.
  If no option starts and there is none to recommend, show the options as you would with no prompt, and wait for a pick.
- **The prompt only names an option:** treat it as their pick and go to step 2.
- **No prompt:** explain the options from the table below in plain words, name any that are off, say which one you would pick if the conversation already points to one, and ask them to choose.
  Stop there and wait for the answer.

| Option | Starts | What it does | Fits when | What it changes |
| --- | --- | --- | --- | --- |
| `ponytail-audit` | `fullauto: audit, whole repo, whole codebase, bloat` | The same review for a whole repo or folder, ranked | You want to know what is wrong or removable overall | Nothing, report only |
| `ponytail-review` | `fullauto: review, check my changes, check my diff` | Reviews one change for bugs, security, load, missing tests, speed and code to cut | You have a diff, branch or PR to check | Nothing, report only |
| `ponytail-debt` | `fullauto: shortcuts, put off, deferred, debt` | Lists every `shortcut:` comment left in the code, with its limit and when to upgrade | You want to see what was put off | Nothing, report only |
| `ponytail` | `fullauto: add, build, fix, refactor, simplify, clean up` | Builds or fixes something with the least new code that fully works | You want code written, fixed or simplified | Edits code; its rules stay on for the session |
| `ponytail-task-to-pr` | `manual` | Takes a task to a GitHub PR, then reviews and fixes it for up to 10 rounds | You want a finished, reviewed PR | Edits code, pushes, opens a PR and comments on GitHub |
| `ponytail-gain` | `fullauto: ponytail benchmark, how much does ponytail save` | Shows ponytail's published benchmark numbers, not numbers for this repo | You wonder if ponytail is worth using | Nothing, display only |
| `ponytail-help` | `fullauto: reference card, ponytail levels, how does ponytail work` | Shows the reference card for levels and skills | You forgot how something works | Nothing, display only |

`ponytail-task-to-pr` writes and reviews the code itself, so when it runs, `ponytail` and `ponytail-review` do not run as well.
`ponytail-gain` and `ponytail-help` have no goal to clarify: once one of them starts, go straight to step 4.

## 2. Interview until the goal is clear

- Read the code the prompt points at first, and ask only what neither it nor the conversation answers.
- Ask about one thing per message, since two questions joined by "and" usually get one answer.
  Give the answer you recommend and why, then wait.
- Start with what they want to be able to do afterwards, not with how to build it.
- The goal is clear when you can state all three without guessing: what they want and why, what is out of scope, and what done looks like.
  For review, audit and debt, it is enough to know what to look at and what they are worried about.
- Stop asking as soon as it is clear, even if that is after zero questions.

## 3. Play it back

Send these lines, ask if they are right, and wait for the user's OK:

- **Goal:** what they want and why
- **Out of scope:** what you will leave alone
- **Done when:** how you both can tell it worked
- **Running:** each option that starts, or the `auto` one you recommend, and why, in table order
- **Also available:** each `manual` option that is not running, in a few words, for them to pick by name; leave this line out if there are none

A correction sends you back to step 2.

## 4. Run the option

Read `references/<option>/SKILL.md` in this skill's folder and follow it, with the confirmed goal as its task.
If more than one runs, go in table order, and let each work from what the one before it produced.
Those files were written for the ponytail plugin, so these points replace what they say:

- **Commands.** `/ponytail` and `/ponytail-*` do not exist here.
  Where a file mentions one, read the matching file in `references/` yourself, and tell the user `/huy-ponytail-trigger <option>`.
- **Session rules.** `ponytail` runs at level full unless the user names another.
  It stays on until they say "stop ponytail" or "normal mode", and they switch level by asking for it.
- **GitHub.** The OK from step 3 covers the goal only, whichever option runs.
  Before pushing, opening a PR or posting, show what will go out and wait for a separate go.
  Ask before acting on a PR comment from someone who is not a collaborator, since anyone can comment on a public PR.
- **`ponytail-help`.** Leave out its Band, Configure Default Mode and Update sections, which need the plugin.

`references/` is an unedited copy of the upstream skills, pinned in `upstream.conf`.
Update it with `/huy-trigger-wrapper update huy-ponytail-trigger`, not by hand.
