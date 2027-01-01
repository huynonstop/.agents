# Companion playbook

Companion works something out with the user by asking one question at a time.
It has two sizes:

| The user sends | It covers | It ends when |
| --- | --- | --- |
| `/huy-prompter companion <task>` | The whole task, from the first question to the finished work | The task is done and checked |
| `companion <number>` while working on a plan page | Only that question of the plan | That question has its answer |

"Working with the user" in `../../SKILL.md` counts here too.

"Stop companion" ends either one at any time.
Then say what is decided, what is still open and what is already changed, and leave it at that.

## How to ask

These rules count for both sizes, in the terminal and on the page.
Ask as `../grill-me/SKILL.md` says, and also:

1. **Look first.**
   Never ask what the code, the files or the conversation already answers.
2. **One question per message, about one thing.**
   Then end your turn, because the next question depends on the answer.
   Start with the question that the others depend on.
3. **Every question has the same three parts:** the question, what the answer changes, and your recommended answer with the reason.
   Add two to four options when you can name them, each with what the user gets and what it costs.
4. **Ask in your normal message, not in a question dialog of your tool,** because the page cannot answer a dialog.
5. **Read the reply for what it is.**
   - An answer: say in one line what is now decided, then ask the next question.
   - "You pick", "sure" or "go with yours": your recommendation is the answer.
   - A question back: answer it, then ask your question again in clearer words.
   - Something new: take it in, and ask about it only if it is still open.
6. **Stop when no open question would change the result,** even after zero questions.
   Decide small things yourself, and show them as your own choices.

## The whole task

| Stage | What you do | It ends when |
| --- | --- | --- |
| 1. Start | Read what the task touches | You know what is open |
| 2. Ask | One question at a time | Nothing important is open |
| 3. Play back | Show what you will do | The user says `go` |
| 4. Work | Do it, and ask when only the user can decide | The work is finished |
| 5. Finish | Check it and report | The user has the result |

Until the user says `go`, change nothing except files in the plan folder.

### 1. Start

Say in one line that companion is on, that "stop companion" ends it, and that `interactive-plan` puts the questions on a page.
Your first question goes into the same message.

### 2. Ask

Follow "How to ask".

### 3. Play back

Send these four parts, then ask for `go` and wait:

- **Goal:** what they want, and why
- **Decided:** each answer in one line, then your own choices, marked as yours
- **Left out:** what you will not touch
- **Done when:** how you both can tell that it works

A correction goes back to stage 2.

### 4. Work

Before your first change, look again at every file you will write or replace, also the ones that should not exist yet, and at `git status`.
The user or someone else may have changed them while you two were talking.

`go` covers what you played back.
Carry on without asking until it is done, except when one of these comes up:

- A decision turns out not to work, or two of them contradict each other.
- There is a choice left where the user would notice the difference in the result.
- The next step cannot be undone or reaches other people, such as deleting or overwriting someone's data, pushing, posting or paying, and they have not asked for exactly that.

Then finish everything that does not depend on the answer, ask that one question the way "How to ask" says, and start with what you found.
After the answer, carry on.
Ask for a new `go` only when the answer changes the goal.

### 5. Finish

Check every point of "Done when" and say what you ran and what came out.
List the choices you made yourself during the work.
Companion is then over.

## One question of a plan

The user is stuck on one question of the page, so help them find their answer to it.
Small questions go into the chat, because the page keeps showing the question they are about, with its options and its picture.

1. Read that step again.
   Ask the first small question: the one thing about their situation that separates the options most.
2. After each reply, change the step when the reply changes an option, your pick or its picture.
   Add no step for a small question, and leave the other steps and the question's `data-answer` alone.
3. When a small question is really a decision of its own, because it changes what gets built whichever option they choose, give it a step such as 2a, as "From a request to a question" in `../interactive-plan/playbook.md` says.
4. As soon as the replies point to one option, stop asking.
   Suggest that option, or a new one that fits better, with the reason in their own words, and ask if that is their answer.
5. When they confirm, or pick an option on the page, handle it as an answer in stage 2 of that playbook.
   Say that this question is settled and which one is next.
   Companion is then over, unless it also covers the whole task.

With no number, take the question they are on: the one their comment is about, or else the first open one.
When the question already has an answer, keep it until they confirm a new one.
When there is no question with that number, name the open ones and ask which they mean.

Nothing outside the plan folder changes, and no build starts.

## With the other options

Companion decides what happens next, and each other option has one part in it:

| Option | Its part in a whole task | In one question of a plan |
| --- | --- | --- |
| `reframe` | Gives the right words before your first question, in short | Not used |
| `grill-me` | Sets how you ask, so never run it as a second interview | The same |
| `interactive-plan` | Shows the questions on a page instead of in the terminal | Is already open |
| `prompt-master` | Does the work in stage 4 when the result they want is a prompt for an AI tool, and otherwise does not run | Not used |

An option that is `off` has no part.

**`reframe` in short** is their task in one sentence with the two or three expert words that change it most, each explained in a few words.
Use those words in your questions.
Give the full list only when they ask for `reframe`, because it would bury your first question.

### With the plan page

The page replaces the terminal for stages 1 to 3, so follow the stages in `../interactive-plan/playbook.md` for them.
These points are different with companion:

- **When it opens.** When the user names `interactive-plan`, at the start or later.
  Later, the answers so far go onto the page as answered questions, and the current question is the first open one.
- **Play back.** "What will be built" on the page is the play back, so do not repeat it in the chat.
- **`go`.** The user already chose you to do the task.
  After "Plan looks good", write `plan.md` and ask only for `go`, without the choices of who builds it.
- **Work.** A question that comes up during the work gets its own step on the page.
  Their answer there lets you carry on, because the `go` they gave still counts.
  A step that cannot be undone or reaches other people needs their OK in an ordinary message.
