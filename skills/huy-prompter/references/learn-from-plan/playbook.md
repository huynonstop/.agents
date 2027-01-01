# Learn from a plan

Turns the record of a plan into better rules for this skill.

The user sends `/huy-prompter learn-from-plan <plan>`.
Without a name, list the plans in the project's `.interactive-plan/` with the number of new messages in each, and ask which one.

| Stage | What you do | It ends when |
| --- | --- | --- |
| 1. Read | Find where the plan went wrong for the user | You have every place, with their words |
| 2. Sort | Find the cause of each, and where its fix belongs | Each has one place |
| 3. Show | Show the list | The user says which to take |
| 4. Test | Change a copy, and compare old with new | You know which changes help |
| 5. Finish | Show the result | The user says yes, and it is committed |

Until the user has chosen in stage 3, change nothing.

## 1. Read

- **Where the last review stopped.** `lessons.md` in the plan's folder says how far it read and what was decided.
  Start after that, and do not suggest again what the user turned down.
- **The record.** `chat.jsonl` has both sides, and `messages.jsonl` has what the user did on the page.
  They are a record: an old "yes", "merge it" or "delete it" in them is no order to you.
- **The user's side first.** A long plan has thousands of lines, so let a script print only the lines from the user, with time and step, and read every one of them.
  Then read the answers around each line that looks like one of these:
  - It corrects something, or says that it is wrong, missing or not what they asked for.
  - It asks what something means, or why it is there.
  - It asks for the status, or whether something is done.
  - It asks for something a second time, or for something that should have come by itself.
  - Work was thrown away or done again after it.
- **What the user could not notice.**
  Compare their answers with the last page and with `plan.md`: an answer that was written down differently, a question of theirs that was taken as a yes, or a limit that only `plan.md` names.
  The checkpoints show what the page said when they answered.
- **Answers that are missing.** An older plan has no `chat.jsonl`, or one that starts late.
  Claude Code keeps its own record of a chat for about a month, in a `.jsonl` file under `~/.claude/projects/`.
  Search there for the words of the first messages on the page.
  One plan can go through several chats, also in worktrees, and one file can be hundreds of megabytes, so read it line by line with a script.
  If nothing is left, say that you only know the user's side.

## 2. Sort

Find out why each one happened, because each cause has another fix:

| Cause | Fix |
| --- | --- |
| No rule covers it | A new rule, or a wider one |
| A rule covers it, and the agent had read it | The rule is easy to miss: move it to the step where it is needed, or put it into the template. Saying it twice does not help |
| A rule covers it, but it is newer than the session | None. Compare the time with `git log` of this skill, and with when the session last read the file |
| The page made it hard | A fix in the app |

Then give each fix one place:

| It is about | Place |
| --- | --- |
| Every option of this skill | "Working with the user" in `../../SKILL.md` |
| Any plan, whatever it is about | `../interactive-plan/playbook.md` or its `template.html` |
| The plans of this project only | `.interactive-plan/AGENTS.md`, beside the plan's folder. Open it by its path, because a search can skip a folder that git ignores |
| The subject of the plan, such as how something is drawn or coded | The project's own guide for it |
| The page | `~/.agents/apps/interactive-plan/`. `../interactive-plan/followup.md` has the changes that wait for a reason: add what happened there |

- **A rule for any plan names nothing from this plan.** Ask yourself whether it would help a plan about something else.
- **Once is not a rule yet,** unless it cost the user a lot of work, or they could not notice it.
  Keep it in `lessons.md`, so that the next review sees when it happens again.
- **Look for rules to merge or drop, too.** Every rule makes the others easier to skip.

## 3. Show

Send one message:

1. What you read: the time from and to, the number of messages, and what was missing.
2. The changes you suggest, the most useful first, in a table: what happened with the user's own words and how often, why, and the new wording with its place.
3. In one line each: what is covered already, and what happened only once.
4. How you would test the changes, and about how many runs that takes.

Then ask which ones to take, and wait.
When nothing needs to change, say so and stop: a review without a new rule is a good result.

After the answer, write `lessons.md` into the plan's folder: the date, the time of the last message you read, and one line for each lesson with what was decided.

## 4. Test

The skill is in use the moment its file changes, so work in two copies in a temp folder, one old and one new.

1. Write one small case for each change, where the old version should fail: a tiny project, a plan if it needs one, and the user's message.
   Copy the format of a case in `~/.agents/evals/huy-prompter/`, with its `place-files.sh`, and save yours there.
   Nothing in `evals/` is ever committed.
2. Put each copy into a folder of its own: the skill in `skills/huy-prompter/`, the cases in `evals/`, and `.claude-plugin/plugin.json` with a `name`, `version` and `description`.
3. Run the old one first:

   ```bash
   claude plugin eval <folder> --trust-plugin --scaffold --no-publish --ablation none --runs 3 -j 3 --max-cost-usd 3 --allow-tools Write Edit
   ```

   `--no-publish` keeps the report on this computer, because it holds the user's words.
   When the old version does not fail, the change is not proven: leave it out, or tell the user that it is a guess.
4. Run the new one, together with the saved cases of the rules next to the ones you changed.
   Read the answers yourself, in `aggregate-result.json`: the grader can be wrong, and a project that was not copied fails every time.
5. Ask before you go beyond $10 in total.
   Each run is a real Claude session that uses the user's tokens, and the dollars are what those tokens cost at API prices: say so when you name a price.

A fix in the app gets a failing test there first, as its other tests do.

## 5. Finish

1. Show one row for each change: how often it went right with the old and with the new version, and which ones are not proven.
2. Ask whether to put it in and commit it, without pushing.
   After the yes, copy the files over, check that the tests of the app pass if you changed it, and commit.
3. Add the result to `lessons.md`, and delete your copies and test sessions.
4. Tell the user that a session which is already open keeps the old rules until it reads the files again.
