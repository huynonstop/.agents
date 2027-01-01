# Setting up a computer from `~/.agents`

This is the workflow for giving a computer everything the old one had: the rules, skills and apps in `~/.agents`, the coding agents, the terminal stack and the config files.
It is an interview.
`~/.agents/apps/init/init.sh` asks one question at a time, skips what is already done, and refuses to record an answer until its check passes.
The coding agent running on that computer does every install and edit; the script never changes the computer itself.

## The whole flow

```
 OLD COMPUTER                          NEW COMPUTER
 1. agent runs the interview           3. you: install git + one agent CLI, get ~/.agents
    in "old" mode: saves Brewfile,     4. agent runs the interview in "new" mode:
    config files, nvim choice             installs tools, agents, links, hooks,
 2. push ~/.agents to a git remote        config files, Orca, shell, health check
    ──────────── git clone ─────────────>
```

Run the old-computer part once, whenever the old computer's setup has changed.
Run the new-computer part on every new computer.

## What you do by hand on the new computer

These four steps happen before any agent can help, because the agent and the interview live in `~/.agents`.

1. **Install git.**
   macOS: `xcode-select --install`.
   Ubuntu or WSL: `sudo apt install -y git curl`.
2. **Get `~/.agents`.**
   `git clone <your ~/.agents remote> ~/.agents`.
   Until the remote exists, copy the folder from the old computer (AirDrop, USB, `scp -r`); the interview offers to turn the copy into a clone later.
3. **Install one coding agent.**
   Any registered one works; its command is the `install` line in `~/.agents/registry/<id>.json`.
   For example Claude Code: `curl -fsSL https://claude.ai/install.sh | bash`, or Droid: `curl -fsSL https://app.factory.ai/cli | sh`.
   Sign in when it asks.
4. **Start the agent in `~/.agents` and say:**
   `Set up this computer: follow ~/.agents/skills/huy-setup/references/init.md`.

On the old computer, skip steps 1 to 3 and say `Prepare this computer to be copied: follow ~/.agents/skills/huy-setup/references/init.md`.

## What the agent does, step by step

Agent: follow this loop exactly, and do not batch questions.

1. **Start or resume.**
   Run `sh ~/.agents/apps/init/init.sh next`.
   It prints one step: `QUESTION`, `CONTEXT`, `OPTIONS`, `ACTION` per option, and `VERIFY`.
   It prints `already done, recorded: <step>` for each step it found done, and `COMPLETE` when nothing is left.
2. **Ask exactly that question.**
   Use your question tool (AskUser, AskUserQuestion or the like) with the question, the context and the options as printed, first option as the recommended one.
   One question per turn.
   If your agent has no question tool, ask in plain text and list the options.
3. **Do the action for the answer.**
   Follow the `ACTION` line for the chosen option.
   Before anything hard to undo (moving a file, `sync --force`, creating a remote, pushing) show the exact command and wait for a yes.
   A password prompt or a sign-in is the user's: open it where they can type, and never handle a secret yourself.
4. **Record the answer.**
   Run `sh ~/.agents/apps/init/init.sh answer <step> <option>` (several options comma-separated where the step allows it).
   It runs `VERIFY` first.
   If verify fails, nothing is recorded: finish the action, or ask the user whether to answer `skip`.
5. **Repeat.**
   `answer` prints the next question itself, so go back to step 2 until you see `COMPLETE`.
6. **Report.**
   Say what now works, then every skipped or failed step with the command that would fix it, worst first.

Rules that hold for the whole interview:

- **Resume anytime.** Answers are saved in `~/.agents/.init/answers` (ignored by git, one file per computer), so a new session continues with `next`.
- **Redo a step** with `init.sh reset <step>`, then `next`. `reset` alone forgets every answer.
- **See progress** with `init.sh status`: each step shows its answer, `already`, `open`, or `does not apply`.
- **New tools are not on your shell's PATH yet.** `init.sh` looks in `~/.local/bin` and the Homebrew folders itself; in your own commands use full paths or start a login shell (`zsh -lc '...'`).
- **Do not improvise steps.** If something the user needs is missing from the interview, finish the interview, then add a step (see "Changing the interview").

## The questions

`apps/init/interview.txt` is the source of truth; this table is the map.
A step is asked only when its condition holds, and skipped when its check finds it already done.

**Both computers**

| Step | Asks | What the agent does |
| --- | --- | --- |
| `mode` | new computer or old computer? | nothing; later steps depend on it |

**Old computer: save what `~/.agents` does not hold yet**

| Step | Asks | What the agent does |
| --- | --- | --- |
| `old-packages` | save the Homebrew package list? | `brew bundle dump` into `machine/Brewfile`, then removes entries the user names |
| `old-config-files` | which config files to move into `~/.agents`? | scans for secrets, moves each to `machine/home/<path>`, symlinks it back, lists it in `machine/home.list` |
| `old-nvim` | how should AstroNvim travel? | remote later, a copy without `.git`, or nothing |
| `old-remote` | add a git remote for `~/.agents`? | `gh repo create --private --push` after approval, or leaves it to the user |
| `old-commit` | commit `machine/`? | shows the staged files, commits |

**New computer: rebuild from `~/.agents`**

| Step | Asks | What the agent does |
| --- | --- | --- |
| `new-repo` | turn a copied folder into a git clone? | re-clones, keeps the copy as `~/.agents.pre-init` |
| `new-homebrew` | install Homebrew? | official installer, then `brew shellenv` in the shell profile |
| `new-config-files` | link the saved config files? | backs up what is in the way as `.pre-init`, symlinks from `machine/home/` |
| `new-node` | install Node 22 with nvm 0.40.3? | nvm installer, `nvm install 22`, or `brew install node` |
| `new-packages` | install from the saved Brewfile? | `brew bundle install`, or only the core tools |
| `new-core-tools` | (no Brewfile) install the core tools? | `brew install herdr neovim lazygit yazi ripgrep fd fzf zoxide jq gh git-delta` |
| `new-apps` | (macOS) which desktop apps? | Orca from its GitHub releases, Ghostty and the Nerd Font as casks |
| `new-agent-clis` | install the registered agent CLIs? | runs each entry's `install` line after approval |
| `new-logins` | sign in now? | lists the sign-in command per agent and `gh auth login`, waits |
| `new-agent-links` | create the agents' links (`agents sync`)? | `agents.mjs sync` |
| `new-herdr-integrations` | install herdr integrations? | `herdr integration install <kind>` for entries that want one |
| `new-claude-hook` | add the plan page's Claude hook? | backs up `~/.claude/settings.json`, adds `hooks.MessageDisplay` |
| `new-nvim` | where does the AstroNvim config come from? | clones the user's repo or the AstroNvim template |
| `new-orca` | finish Orca? | refreshes the Orca skill stubs, gives the user the in-app checklist |
| `new-shell` | fix the shell startup files? | adds the missing `brew shellenv` or nvm line |
| `new-health-check` | run the final check? | `agents doctor` and `init.sh status`, reports what is left |

## What lives where

| Path | Holds | In git |
| --- | --- | --- |
| `apps/init/init.sh` | the interview driver, POSIX `sh`, no other dependency | yes |
| `apps/init/interview.txt` | every step: question, options, actions, checks | yes |
| `machine/Brewfile` | the old computer's Homebrew list | yes, once saved |
| `machine/home/` and `machine/home.list` | config files moved out of `$HOME`, and the list of them | yes, once saved |
| `registry/<id>.json` | each agent, with its `install` line (see `agent-registry.md`) | yes |
| `.init/answers` | this computer's answers | no |

Config files in `machine/home/` are linked, not copied, on both computers: editing `~/.zshrc` edits the file in `~/.agents`, so commit and pull to carry a change to the other computer.

## Environments

- **macOS:** every step can apply.
- **Linux and WSL:** the same, except `new-apps` (Orca and Ghostty are set up as macOS apps here), and Brewfile casks fail, which is expected.
  `init.sh` reports `os=wsl` under WSL.
- **Orca, herdr or a plain terminal:** the interview runs the same in all three; `MACHINE: host=` shows which one.
  `new-orca` needs an Orca terminal so `orca` is on PATH.
- **Any agent:** the script needs only `sh`, `awk`, `sed` and `grep`, so Claude Code, Droid, omp or agy can run it before Node exists.

## Changing the interview

- **Add a step** to `apps/init/interview.txt` between two others; the format is described at the top of that file.
  Give it a `check` whenever "already done" can be detected, so reruns skip it.
  Give it a `verify` whenever the action's result can be tested, so a step cannot be recorded by mistake.
- **A new tool or app** belongs in the Brewfile (rerun `old-packages`) unless it needs its own question.
- **A new agent** needs no interview change: register it (`agent-registry.md`) with an `install` line, and `new-agent-clis` picks it up.
- **Test a change** without touching this computer by pointing `HOME` and `AGENTS_HOME` at a copy:
  `mkdir -p /tmp/init-test && rsync -a --exclude .init ~/.agents/ /tmp/init-test/.agents/ && HOME=/tmp/init-test AGENTS_HOME=/tmp/init-test/.agents dash /tmp/init-test/.agents/apps/init/init.sh next`.
  Run it with `dash` as well as `bash`, since a clean Linux computer's `sh` is usually `dash`.

## When something goes wrong

| Symptom | Cause and fix |
| --- | --- |
| `verify failed for "<step>"` | the action did not finish; read the `VERIFY` command, run it yourself to see why, fix, answer again |
| a step you expected is `does not apply` | its `when` condition is false (wrong `mode`, no Brewfile, tool missing); `reset mode` if the mode was wrong |
| a step keeps being asked after the tool is installed | its `check` cannot see the tool; open a new login shell, or answer `new-shell` |
| an agent ignores the rules or skills after setup | `node ~/.agents/apps/agent-registry/agents.mjs doctor`, then `sync` |
| linked config files mention `/Users/<old name>` | the user name differs; replace the old home path in those files with `$HOME` |
