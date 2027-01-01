# Interactive plan playbook

How a plan goes from the first page to work that someone can start.
`SKILL.md` says how the page works.
This file says which stage the plan is in, what the page shows then, and when to move on.

| Stage | What the user does | It ends when |
| --- | --- | --- |
| 1. Start | Sees that everything they asked for is there, and what there is today | The first question makes sense to them |
| 2. Decide | Answers one question at a time | No question is open |
| 3. Check | Reads what will be built | They press "Plan looks good" |
| 4. Hand on | Picks who builds it | The work has started, or the plan is kept for later |

A changed answer or a new question takes the plan back to stage 2, from any stage.

"Working with the user" in `../../SKILL.md` counts in every stage.
A long plan outlives your memory of it.
So after a summary of the conversation, go through "Continue a plan" before you change anything.

## Continue a plan

Any agent can go on with any plan: the same one after a summary, another session, or another tool when a usage limit stops the first one.
Everything it needs is in the plan's folder, so the user only opens the other agent in the project's folder and sends `/huy-prompter handoff <link>`.
`/huy-session-handoff` is the other way around: the old Claude session hands its whole conversation to a fresh one, so it works only while the old one still does.
When that conversation has an open plan, the fresh session follows this section too.

**The agent that goes on:**

1. Run `node ~/.agents/apps/interactive-plan/plan.mjs continue '<link or folder>'`.
   It finds the plan, also when its page is closed, and names the rules to read, where the work stands, the questions without an answer and what was said last.
   Read `.interactive-plan/AGENTS.md` and the first and last step of the page too.
   A page full of pictures is too big to open, so search a copy without them: `sed -E 's/(base64,)[A-Za-z0-9+/=]+/\1/g' plan.html`.
2. Look at the files of everything under "Running" in `progress.md`, because the work may have stopped halfway, and the subagents that did it are gone.
   Say for each one whether it is finished, half done or not started, and correct `progress.md`.
   Add a line under "Handoffs" with the time, your tool and the one before you, because the page does not record who took over.
3. Open the page with `serve`, as `SKILL.md` says, unless it is your own and still open.
   This closes the page of the other agent, so that only one works on the plan.
4. Give every suggestion that waits for the user without a question its question.
5. Tell the user in a few sentences what is done, what had stopped halfway and what you do next, with the new link.
   Outside Claude Code, send the same words with `reply` before you end your turn, because the log gets nothing else of what you say.
   Then go on with "Next" in `progress.md`.
   An old "yes" in the log is for the work it was about: merging, pushing and deleting need a new one.

**The agent that works now** keeps `progress.md` in the plan's folder true, because a limit comes without a warning.
Write it before each longer piece of work, when one ends, and as the last thing before you end your turn, in at most one page:

```markdown
# Progress, 2027-01-01 13:40
## Running
- Film of the new Spike: subagent, writes to `drafts/spike/v2/`, finished when `film.webp` is there
## Done, not on the page yet
- Icon of Cover: `drafts/icons/cover.svg`
## Next
1. Put both on the page, each with its question
## Said in the terminal
- 13:20, the user: "keep the old Cover if the new one is not clearly better"
## Handoffs
- 13:05 droid went on from Claude Code
```

**The agent that had the plan before** stops when `serve` ends with "another agent goes on with this plan", unless it stopped the page itself.
It changes nothing until the user tells it to continue, and then starts with step 1, because its memory of the page, the drafts and the answers is old.
When `serve` ends with "no page was open for 30 minutes", nobody took the plan: "Open it again" in `SKILL.md` says what to do.

### When a handoff is not that simple

| What happens | What you do |
| --- | --- |
| **The link is old.** Every start of the page makes a new link, and `continue` finds a plan only by its newest one | Run `continue` with the plan's folder. The error lists the plans of the project: take the only one, or ask the user which one they mean |
| **`continue` finds no plans at all,** because you are not in the project, or in a worktree outside of it | Ask the user for the project, and give the full path of the plan's folder |
| **`progress.md` is missing, or older than the page or the drafts** | Trust the files. Compare it with the page, the newest drafts and the last messages, and correct it before you go on |
| **`continue` lists a question with an answer that was given to another question** | It is open, but the page shows it as answered. Give it a new `data-decision`, as for a question that is open again |
| **You come back after a limit and saw no message that the page was stopped** | Someone may have worked on the plan anyway. Go through step 1 before your first change |
| **The user typed something in the terminal of a tool other than Claude Code** | The log does not have it. The agent there writes each decision under "Said in the terminal", in the user's own words. If you take over and something does not fit, ask the user what they said there |
| **`serve` says "Already open", but another agent opened the page.** Between two tools that are not Claude Code, the page does not change hands | Ask the user to close the other tool, then run `serve` again. Otherwise both change the plan, and the page closes when the first tool does |
| **Your tool hides the key of the new link** | Say so, name the question by its number, and point the user to the page that `serve` opened in their browser. Never give them a link with a part missing |
| **Your tool runs one task and then ends,** like `droid exec` | The page closes with it. Say that in your last message, and give the `serve` command |

When one of these rules was not enough, tell the user.
`followup.md` has the code change that could replace it, and you need that file for nothing else.

## The folder's AGENTS.md

`.interactive-plan/AGENTS.md` turns the general rules into the ones of this repo, so that every plan and every agent keeps to them.
When it is missing, read the repo's own guides (`AGENTS.md`, `CLAUDE.md`, a workflow or contributing guide) and write it, in about a page:

1. **Where things are:** the page, its demos, and `drafts/` with the kinds of draft this repo has.
2. **What a draft may not touch,** with the repo's real paths: its source, its generated files, its assets and its versions.
   A draft changes nothing outside the plan's folder.
3. **How a draft is made and shown here:** the repo's own command for it, and what must be real in a demo.
4. **When a draft becomes real:** after "Plan looks good" and the user's "go", on the kind of branch the repo uses, with its rules for merging and pushing.
5. **What the repo keeps private.**

Take each rule from the repo's guides or from the user's words, and point to the guide instead of copying it.
Do not invent rules: leave out a part the repo says nothing about, except parts 1, 2 and 4, which always count.
When the user gives a rule that counts for every plan here, add it with the date.
A rule about plans or their drafts goes only into this file, never into the repo's own guides: plans are local, and the repo's guides are for everyone.
When a guide it points to has changed, correct it.

## The page

The page works like an interview.
It shows one step at a time, with Back and Next, and a row of steps to jump to any of them.
Each `<section>` is a step, in the order you write them.
Start from `template.html` in this folder, an example plan in the middle of deciding, and use only these three kinds of step:

1. **The start:** the problem, what there is today, what it should become, and "What you asked for".
2. **One step per question,** in the order you ask them.
   Only a question that confirms a change stands in the step of the thing it changes.
   A question never moves: its answer and the reason are added to its own step, so the user finds it where they left it.
3. **What will be built,** always last: the result in one sentence, the steps in order, the rules the user gave along the way, what is left out, the cleanup, and how to check that it is done.
   With more than five questions, a table under the first sentence shows where each part stands: waiting for the user, being worked on, approved or built.

The page counts the answers, folds each answered question to its answer and opens at the first open question.
A step gets its check mark when every question in it is answered.
A list at the top names every open question of all steps, and after each answer the page offers the next one.
So write no table of questions, no "Decide now" and no list of earlier decisions.

The page cannot know what you are working on.
While you or a subagent still work on a step, its first line says so: what is being made, and that nothing waits for the user there yet.
Change that line in the same turn as the work, so nobody has to ask you for the status.

### One question, one screen

The user should see the question, the options and what they look like without scrolling.
Write a step in this order:

1. The `<fieldset>`, with the numbered question as its `<legend>` and no heading above it.
   Under the legend, a `<p>` of two or three sentences for someone who remembers nothing of the conversation: what this is about and how it works today, with one real example, and what is wrong with it.
   Each option is a bold name and one sentence.
2. Once it is answered, `data-answer` on the `<fieldset>`, and one line on what follows from it and why.
   Do not repeat the answer, because the page shows it.
3. The pictures, as "The pictures of a change" says, at most 400 high together.
   A demo that is higher gets a new layout, because a frame that scrolls hides an option.
4. Everything else, such as measurements, tables and background, inside `<details>` with a summary that says what it answers.
   When the user asks something about a question, the answer goes there too.

### The pictures of a change

Everything the user judges by eye, such as a screen, a layout, an icon, an animation or an effect, stands in this order:

1. **Before the plan:** how it looked when the plan started.
   It is small, only a reminder, and never changes.
2. **Latest approved:** the last version the user said yes to, large.
   Until there is one, show only two pictures, with 1 large in this place.
3. **Suggested change:** large, right beside 2, with the same scene, size and moment.
   Films of 2 and 3 go into one demo, because two demos cannot run in step.
   There can be many suggestions: 3A, 3B, 3C and so on, with the same letters as the options of the question and your pick marked.

- **One sentence above 2 and 3 says what differs between them,** and with many suggestions, each one has its own.
  Compare each 3 with 2, never with 1 and not only with each other, because their yes is about that difference.
- **Two or three suggestions** stand in a row under 1 and 2.
  With more, a switch changes the picture in place 3, and 2 stays beside it.
- **Their answer:** the 3 they take becomes the new 2, and every other 3 goes from the page.
  When they refuse all, 2 stays.
  When they want one different, or a mix such as the shape of A with the color of B, that is the next 3, and the question stays open.
- **Every 3 has its confirm question,** as "From a request to a question" says.
  An improvement nobody asked for is a 3 too, and never replaces 2 without their yes.
- **Changes that do not depend on each other,** such as size and color, are separate questions, because every mix of them would need a picture.

A checkpoint is something else: the page saves one for every change, also for versions nobody said yes to.

### Many things of one kind

When the request is about one of several things that work alike, such as icons, messages or screens, one decision for all of them beats one for each:

1. Say in one sentence what makes something one of them, and list them all from the code.
   When the user named only one, ask first whether the others should follow, and show no more than a sketch of that one until they answer.
2. Ask what counts for all of them: how they work, when they show, and what they share.
   Sort them into groups by that.
3. Give them one step together.
   A table at the top has a row for each, with its pictures in the order above and where it stands.
   Below it, each one has a heading and the same layout.
4. Choose the details of each one yourself, and ask one question for all of them when they are finished: take all, or all except the ones they name.

## What the user asked for

A request that is only in the chat gets lost.
So the first step of the page lists every one of them under "What you asked for":

| What you asked for | Where it is |
| --- | --- |
| One point, in their words | The question or the build step that covers it, or "Left out" and why |

- Split their first message into single points before you write the rest of the page.
  Every later wish, rule or correction joins the list in the turn it arrives, wherever they wrote it.
- "What will be built" says each point in full, with its numbers and names, because whoever builds the plan reads only that.
  "As decided above" is not enough.
- With more than ten points, put the table into `<details>`, with the number of points in its summary.

**Outside the goal.** Ask yourself whether the plan reaches its goal without it.
If it does, the request is work of its own: write it under "For another session" in "What will be built", with what to do, why, and what is known so far.
Say so in one sentence, and go on with the plan.
If it cannot wait for this plan, also give the user a command to start it now: `/huy-session-delegate <what to do, why, and what is known so far>`.
If you cannot tell, ask.

## Docs and cleanup

Docs go out of date easily, and a build makes more of them wrong.

- **Check a doc against the code before you rely on it.**
  When the two disagree, the code says what is true today.
- **List every doc that is wrong already, or that the build makes wrong,** under "Cleanup" in "What will be built", with what changes in it.
  Search the whole repo, and also comments, schemas and settings.
  Each one changes in the same step as the code it describes.
- **Let the user choose the check after the build.**
  When no other question is open, ask this as the last one, with the next free number:

  ```html
  <fieldset data-decision="docs">
    <legend>4. Which docs should be checked once more after the build?</legend>
    <label><input type="radio" value="listed" data-recommended> <strong>The ones on the list.</strong> Quick, but misses a doc nobody thought of.</label>
    <label><input type="radio" value="all"> <strong>All docs of the repo.</strong> A fresh agent reads each one against the code. Finds the most, and costs the most.</label>
    <label><input type="radio" value="none"> <strong>No extra check.</strong> The docs on the list still change with their code.</label>
  </fieldset>
  ```

  Recommend all of them when the build removes or renames something that is used in many places, or when you found docs that were wrong already.
  Skip the question when `.interactive-plan/AGENTS.md` answers it, or when the repo has ten docs or fewer, and then check them all.
  "Plan looks good" without an answer means your pick.
  The chosen check is the last step of "Cleanup".

"Cleanup" also names what the build leaves behind, such as old code, files and branches.
Deleting something the build did not make needs the user's OK in an ordinary message.

## 1. Start

- Look for what the request leaves open.
  Each of these that the task touches gets a question, or a line under "My own choices":
  - **Scope:** what else is of the same kind and should change too?
    See "Many things of one kind".
  - **Structure:** where do the new parts live, and how is the next one added?
  - **Data:** what is kept, in which shape, and what happens to what exists already?
  - **Way back:** what happens to the old version, and how do you return to it?
  - **Quality:** when is it good enough, and which check finds a bad result?
- Show today, what is wrong with it, and the goal before you ask anything, because nobody can choose a fix for a problem they have not seen.
- Show anything they will look at, such as a screen, a layout or an effect, as a picture or a demo of the real thing.
  When they named an example to match, put it after the pictures of the change.
- Give every question you can foresee its own step, and put the ones that others depend on first.
  Write the options of each one that does not depend on an open answer, so the user can press Next without waiting for you.
  A question that has to wait gets a step with only its numbered title as `<h2>` and what it waits for.
- When you give the user the address, say that `companion <number>` in the chat helps them through a question they are stuck on.

## 2. Decide

For each question:

1. Show what the answer changes, then give two to four options that each say what the user gets and what it costs.
   Mark your pick, and say that the text box under the options takes an idea of their own.
2. Read their reply for what it is:
   - **An answer**, also when it is a comment such as "follow your suggestion": write it into `data-answer` on its `<fieldset>`, add what follows from it to its step, work it into "What will be built", and write the options of a question that waited for it.
   - **A change to an option:** update the draft and keep the same question open.
     The page has a checkpoint from before, so "undo" works, as `SKILL.md` explains.
   - **"What do you mean?":** explain it, and also reword the page, since the page was unclear.
   - **A rule, or a new way to show or explain things:** add it to "What will be built", and apply it now to every step that shows the same kind of thing, also when they said it about one question.
   - **A wish for later:** add it under "Left out", or under "For another session" when it is outside the goal.
   - **"companion", with or without a number:** they want help to find their answer to that question, so follow "One question of a plan" in `../companion/playbook.md`.
3. End your turn with what was decided or changed, and which question is next.
   Keep it to one or two sentences and put tables and explanations on the page, because the chat beside it is narrow.
4. When their answer closes a step on which they had to correct you, end that message with the lesson: one sentence on what the next plan should do differently, the place it belongs in, such as `.interactive-plan/AGENTS.md` or a guide of the repo, and the question whether to write it there.

### Keep every picture true

The user judges the plan by its pictures, so one that still shows an old decision tells them you did not listen.
A reply about one question often changes the pictures of others: a rule, a shared part such as a header, or a format they asked for.
Before you answer:

1. Go through every step, the first and the answered ones too, and list each picture, caption and earlier answer that the reply makes wrong.
   An answer that the reply replaces gets the new one as its `data-answer`.
2. Correct the words first.
   On the `<iframe>` of each picture that takes longer, put `data-outdated="what will change"`, so the page shows which pictures not to judge yet.
3. Redraw all of them except "Before the plan" in this turn, starting with the step the reply was about, and take off each mark as its new picture goes in.
   Their reply already asked for this, so do not ask whether to go on with the other steps.
4. Look at each new picture and compare it with its caption and the decisions.
   What the sentence above a suggestion does not name looks the same as in "Latest approved".

### Rough before finished

- Settle what is cheap to change before what is expensive: first what it does and when it shows, then how it goes step by step, then form, size and place, and the finished version last.
  Show each in the cheapest way that can be judged, such as a sentence, a table or a sketch.
- When the answer is a matter of degree, such as size, speed or amount, let the user try it: a slider in the demo that shows its value beats a new version for every change.
- A finished version is a suggested change to the rough one they approved.
  Compare the two detail by detail before you show it.
- A check, such as a rating or a test, counts only for the version it looked at.
  Say what it compared that version with, because "better than today" does not mean "good enough".

### From a request to a question

Everything that waits for the user is a question on the page, because the page counts the open ones and leads the user from one to the next.
One that stands only in the chat, or in a text on the page, gets lost.
So whatever they ask for, and whatever you find or suggest, becomes one of these in the same turn:

| What came up | What it becomes | Where it stands | Number |
| --- | --- | --- | --- |
| **New:** a wish that no question covers yet | A new question | A step of its own, after the last question | The next free one, such as 5 |
| **Follow-up:** an answer, a comment or something in the code leads to another choice | A follow-up question | A step of its own, right after the question it comes from | That number and a letter: 2a, then 2b |
| **Change:** a suggested change to something they approved | A confirm question | In place: in the same step, right under the pictures of the change | The number of the approved question and a letter: 3a |
| **Correction:** they want something different that is still open | No new question, the open one now asks about the new version | Where it is | The same |
| **Conflict:** an earlier answer no longer works | The same question, open again | Where it is | The same |
| **Their own question to you** | No question: answer it, and reword the page if it was unclear | | |

- **Each question has its own `data-decision`,** such as `q2a`, which is also the `id` of its step when it has one.
  A letter never changes the number of another question.
- **A confirm question** asks "Take the new …?".
  Its options are to take it, or 3A, 3B and 3C when there are many, and always "No, keep the approved one".
  Ask it also when the change was their own idea, because they have not seen the result yet.
  The approved question above it keeps its `data-answer` until they take the change.
- **A follow-up question** says below its options where it comes from, with a link to that answer.
- **A question that is open again** says what was chosen and why that no longer works.
  Remove `data-answer`, and give it a new `data-decision`, such as `q2-again`, so that no option is picked yet.
- **First the page, then the chat.**
  Name a question in the chat only when it stands on the page, with its direct link, because until then the user looks for something that is not there.
  When making it takes longer, say only that it is being made.
- **End your turn with what is open now:** each new question with its number, its direct link and why it came up, and how many are open in all.

## 3. Check

When the last question is answered:

1. Go through "What you asked for" point by point, and compare "What will be built" and every picture with each point, answer and rule.
   Read `chat.jsonl` and `messages.jsonl` in the plan's folder again for requests that never got onto the list, and for suggestions of yours that never got a question.
   Fix what does not match.
   Mark what you decided yourself, so the user can object to it.
2. Look back at what the user had to correct during the plan.
   Each correction that would also help in the next plan, and that is not written down yet, is a lesson: one line under "Lessons" in "What will be built", with the place it belongs.
3. End your turn with four things: everything is decided, what will be built in one or two sentences, the lessons and whether to write them down there, and that "Plan looks good" is their next step.

If they press it while a question other than the one about docs is still open, name the question and your pick for it, and ask whether to go with that.

## 4. Hand on

"Plan looks good" approves the plan and does not start the work.

1. Write `plan.md` next to `plan.html`, in plain text: the goal, each question with its answer, the rules, the steps in order, what is left out, the cleanup, how to check that it is done, what is for another session, and absolute paths to drafts and demos worth reusing.
   Whoever builds the plan reads this file, because the page can be megabytes of pictures.
2. Ask who should build it, with these choices and the real path filled in.
   Say which one you would pick and why, then wait:

   | Choice | What the user sends | Fits when |
   | --- | --- | --- |
   | Build it here | `go` | The work is small, or needs what was said in this conversation |
   | Another session builds it and reports back | `/huy-session-delegate build <absolute path>/plan.md` | The work is long, and they want to keep talking here |
   | Another session takes over | `/huy-session-handoff build <absolute path>/plan.md` | This conversation is long, or finished |
   | Keep it for later | nothing | They are not ready to start |

   Only the user can start the two commands, so give them ready to send.
   Outside Claude Code, leave the commands out and give the path of `plan.md`.
   A part that is approved and waits for nothing can be handed on before the rest, with a `plan.md` of its own.

   In the same message, give one command for each point under "For another session", so that none is forgotten, whoever builds the plan: `/huy-session-handoff <what to do>, see <absolute path>/plan.md`.
3. After `go`, build from `plan.md` and mark each finished step on the page.
   When a decision turns out not to work, bring the question back to the page instead of deciding it yourself.
4. End the build with the cleanup.
   Search for wrong docs again, because the code may have changed since the plan, then do the check the user chose.
   Give a check of all docs to subagents that did not build the plan, because the builder reads what they meant and not what is written.
   Report each doc as changed, right or still wrong.
5. Close the plan with what is left:
   - **Lessons:** add those from the build, and write down the ones the user said yes to.
   - **For another session:** give the command for each point that came up during the build.
6. When the build is done, or as soon as another session has the plan, stop the background commands you started.
   Keep the plan folder.
