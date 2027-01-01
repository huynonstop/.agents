---
name: huy-obsidian-trigger
description: "Interview the user until their goal is clear, then run the Obsidian skill that fits. Use for /huy-obsidian-trigger."
argument-hint: "[what you want done, or an option name; empty to see the options]"
disable-model-invocation: true
---

# Obsidian Trigger

Find out what the user wants, then run the Obsidian skill that fits.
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
    If the user asks for it by name, say it is off and that `/huy-trigger-wrapper modes huy-obsidian-trigger` turns it on.

  Asking for any other option by name also runs it, whatever its mode.
  If no option starts and there is none to recommend, show the options as you would with no prompt, and wait for a pick.
- **The prompt only names an option:** treat it as their pick and go to step 2.
- **No prompt:** explain the options from the table below in plain words, name any that are off, say which one you would pick if the conversation already points to one, and ask them to choose.
  Stop there and wait for the answer.

| Option | Starts | What it does | Fits when | What it changes |
| --- | --- | --- | --- | --- |
| `obsidian-markdown` | `fullauto: write, rewrite, edit, callout, wikilink, embed, tag, property` | Writes and edits notes with Obsidian's own syntax: links, embeds, callouts, properties, tags | You want a note written, fixed or restructured | Note files in the vault |
| `obsidian-bases` | `fullauto: base, table, cards, kanban, database, formula` | Builds `.base` files, which show notes as a table, cards, list, map or kanban board, with filters and formulas | You want a database-like view of your notes | `.base` files; dragging a card on a kanban board also edits that note |
| `obsidian-cli` | `auto: rename, daily note, plugin` | Works on the vault through the running Obsidian app: search, daily notes, tasks, rename and move with links kept, and plugin or theme development | You want something done across the vault, or are building a plugin | The live vault: creates, renames, moves and deletes notes, and can run code inside the app |

A request that only reads or searches the vault needs no option and no interview: read the note files and answer it.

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

- **Other skills.** The three options are not installed as separate skills.
  Where a file mentions one, such as `obsidian-cli`, read the matching file in `references/`.
- **Goals that need two options.** Name both in step 3, for example `obsidian-markdown` to add a property to the notes and `obsidian-bases` to show it, then follow both files.
- **`obsidian-cli`, changes that can lose work.** The OK from step 3 covers the goal only.
  Before `delete`, `overwrite`, or an `eval` that changes the vault, list the exact notes and wait for a separate go.
  The same holds when you change the files directly instead of through the CLI.

`references/` is an unedited copy of the upstream skills, pinned in `upstream.conf`.
Update it with `/huy-trigger-wrapper update huy-obsidian-trigger`, not by hand.
