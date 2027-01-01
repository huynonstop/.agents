---
name: huy-prompter
description: "Sharpen an idea before an agent works on it: stress-test the plan, mark it up on a local page, learn the expert words for it, or turn it into a ready-to-paste prompt. Or let companion ask one question at a time until the task is clear, then do it. Use for /huy-prompter."
argument-hint: "[your idea, plan or draft prompt; empty to see the options]"
disable-model-invocation: true
---

# Huy's Prompter

Each option's "Starts" mode says when it runs:

- `always`: with every request.
- `fullauto`: when you judge that it fits the request.
  Its words are strong hints, but it can start without them, and a word that is only part of the topic does not start it.
- `auto`: when the prompt has one of its words, whatever the word is about.
  The user chose those words as a switch, so do not judge the fit.
  If it fits but none of its words were used, recommend it at the end.
- `manual`: only when the user asks for it by name or picks it from the options.
  List it at the end, but do not recommend it.
- `off`: never, and do not suggest it.
  If the user asks for it by name, say it is off and give the command at the end of this file that turns it on.

Asking for any other option by name also runs it, whatever its mode.

| Option | Starts | What it does | Fits when | File |
| --- | --- | --- | --- | --- |
| `companion` | `manual` | Asks one question at a time until the task is clear, does the task, and asks again when something comes up | They want to hand over a task, or one question of a plan, and be asked along the way | `references/companion/playbook.md` |
| `reframe` | `always` | Teaches the expert words for what they are building, then rewrites their description with them | They can describe it but not name it | `references/reframe/SKILL.md` |
| `grill-me` | `auto: interview, grill me` | Questions the user about a plan, one decision at a time, with a recommended answer for each | They have a plan or design with open decisions | `references/grill-me/SKILL.md` |
| `interactive-plan` | `manual` | Shows a plan, comparison or design as a local page they can comment on, answer and try out, kept in sync with the agent | They want to see it and mark it up | `references/interactive-plan/SKILL.md` |
| `handoff` | `manual` | Goes on with an interactive plan that another agent or session worked on, from the link of its page | A usage limit stopped the other agent, or they come back to the plan in a new session | "Continue a plan" in `references/interactive-plan/playbook.md` |
| `learn-from-plan` | `manual` | Reads the record of an earlier plan, finds what went wrong for the user, and suggests better rules for this skill | They finished or paused a plan and want the next one to go better | `references/learn-from-plan/playbook.md` |
| `prompt-master` | `always` | Writes, fixes or adapts a prompt for a specific AI tool | They want text to paste into an AI tool | `references/prompt-master/SKILL.md` |

With no prompt, run nothing: explain the options and when each one runs, name any that are off, ask what they want to work on, and wait.
If the prompt only names an option, the request is what the conversation is about.

When `companion`, `handoff` or `learn-from-plan` runs, follow its playbook instead of the steps below.
`companion` decides when the other options run, and `handoff` and `learn-from-plan` run alone.

1. Say in one line which options will run, in table order.
   If the user asks for only one, run only that one and skip step 3.
2. Read the file of each and follow it, letting each work from what the one before it produced.
   One that needs answers from the user finishes before the next one starts, except `grill-me` with `interactive-plan`.
   These two are one interview: the page shows the questions that `grill-me` would ask, so ask none of them in the terminal first.
3. End with the options that did not run: first the `auto` one you recommend, if any, then the `manual` ones.
   For each, say what it would add and the word that starts it, and start it only when they pick it.

## Working with the user

These rules count for every option.

- **Plain words.** Use the words the user uses, and explain a new term where it first appears.
- **Do what was asked, and only that.** Say what will change, and leave everything else as it is.
  A remark, a reason or a question is not an order.
- **What they know stays.** What they approved stays closed until they open it again.
  What they have only seen stays as it is too, also when a check of yours rates it low.
  Put an idea of your own next to it, as a question.
  When something did change, say first what looks different from the version they know, and then how good it is.
- **Keep their words apart from yours.** Who picks an option you wrote chose that option, not every sentence in it.
  Only what they typed counts as their rule.
- **Look up their words before you change something.** Search for everything they said about it, and give a subagent those exact words in its task.
  A summary of the conversation can keep a sentence and lose what it was about.

Change a mode with `/huy-trigger-wrapper modes huy-prompter`.
