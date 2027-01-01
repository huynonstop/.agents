---
name: {{wrapper}}
description: "Interview the user until their goal is clear, then run the {{upstream name}} skill that fits. Use for /{{wrapper}}."
argument-hint: "[what you want done, or an option name; empty to see the options]"
disable-model-invocation: true
---

# {{Title}}

Find out what the user wants, then run the {{upstream name}} skill that fits.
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
    If the user asks for it by name, say it is off and that `/huy-trigger-wrapper modes {{wrapper}}` turns it on.

  Asking for any other option by name also runs it, whatever its mode.
  If no option starts and there is none to recommend, show the options as you would with no prompt, and wait for a pick.
- **The prompt only names an option:** treat it as their pick and go to step 2.
- **No prompt:** explain the options from the table below in plain words, name any that are off, say which one you would pick if the conversation already points to one, and ask them to choose.
  Stop there and wait for the answer.

| Option | Starts | What it does | Fits when | What it changes |
| --- | --- | --- | --- | --- |
| `{{skill folder}}` | {{`always`, `fullauto: word, other word`, `auto: word, other word`, `manual` or `off`: the user's choice, or judged from its role}} | {{one plain sentence}} | {{the user's situation}} | {{files, services or accounts it touches, or "Nothing, report only"}} |

{{Options that only display something have no goal to clarify. Name them here: "`x` has no goal to clarify: once picked, go straight to step 4." Delete this line if there are none.}}

## 2. Interview until the goal is clear

- Read the code or files the prompt points at first, and ask only what neither they nor the conversation answers.
- Ask about one thing per message, since two questions joined by "and" usually get one answer.
  Give the answer you recommend and why, then wait.
- Start with what they want to be able to do afterwards, not with how to build it.
- The goal is clear when you can state all three without guessing: what they want and why, what is out of scope, and what done looks like.
  For an option that only reports, it is enough to know what to look at and what they are worried about.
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
Those files were written to be installed on their own, so these points replace what they say:

- **Commands.** The upstream slash commands do not exist here.
  Where a file mentions one, read the matching file in `references/` yourself, and tell the user `/{{wrapper}} <option>`.
- {{One point for each place where upstream is wrong inside this wrapper: plugin-only features, hooks, config, session-long modes.}}
- {{One point for each option that pushes, posts, deploys or deletes: "The OK from step 3 covers the goal only. Still show the plan and wait for a separate go before ..."}}

`references/` is an unedited copy of the upstream skills, pinned in `upstream.conf`.
Update it with `/huy-trigger-wrapper update {{wrapper}}`, not by hand.
