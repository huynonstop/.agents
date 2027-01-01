# Code changes that wait for a reason

For whoever works on `~/.agents/apps/interactive-plan/`.
An agent that works on a plan does not need this file.

The playbook handles each case below with a rule.
Build a change only when a real plan shows that its rule is not enough, and the user says yes to it.

1. When a rule was not enough, add a line under "Seen": the date, the tool and what went wrong.
2. Show the user that line and ask whether to build the change.
3. Start with a failing test, as the other changes in the app did.
4. When it is built, correct the rule in `playbook.md` and delete the row here.

| Case | Code change | Build it when |
| --- | --- | --- |
| Nobody can see who took over, or when | `serve` writes each takeover into `chat.jsonl`, and `continue` shows what came after it | A "Handoffs" line in `progress.md` is missing or wrong |
| The link is old | `state.json` remembers the older keys, only so that `continue` finds the folder. They must not open the page | An agent picks the wrong plan, or the user has to look for the folder |
| `continue` runs in a worktree outside of the project | `continue` also looks in the main checkout | Someone hands a plan to an agent in such a worktree |
| `progress.md` is older than the page or the drafts | `continue` compares the times and warns | An agent trusts an old `progress.md` and does work again, or skips some |
| An agent comes back and does not know that the plan has moved | The page refuses `reply` and `wait` from an agent that no longer has the plan | Two agents change the same plan |
| The user typed in the terminal of a tool other than Claude Code | A reader for the chat of that tool in `session.mjs`, `droid` first | A decision from a terminal is lost |
| Two tools that are not Claude Code | `serve` recognizes each tool and session, not only `CLAUDE_PID`, and moves the page to the new one | The user goes from one such tool to another |
| The tool hides the key of the new link | A command that opens the page at one question, without printing the key | The user cannot find the question they should answer |
| The tool runs one task and then ends | The page keeps running without the tool that started it | The user wants to answer on the page after such a run |
| A question is asked again under its old `data-decision` | The page compares the title with the one that was answered, and shows the question as open | The user misses an open question |

## Seen

- 2027-01-01, `droid`: with the key hidden, it could not give a full link to the new page. This was a test, and the page would have opened in the browser.
- 2027-01-01, Claude Code: in a real plan, a new question reused the `data-decision` of an answered one. Until it gets a new one, the page counts it as answered.
