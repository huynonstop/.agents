# Shell quirks for agents

Claude Code's Bash tool runs the user's login shell, which is zsh 5.9 with `~/.zshrc` loaded, not bash.
Two zsh behaviours cost it repeated retries; each has a fix that works the first time.
omp has neither problem, because its bash tool is a bash of its own that ignores the aliases in `~/.zshrc`.

| What happens | Why | Do this instead |
| --- | --- | --- |
| `P="bun path/x.ts"; $P start` fails with `command not found: bun path/x.ts` | zsh does not word-split an unquoted variable (bash does) | a function: `P() { bun path/x.ts "$@"; }; P start` |
| `grep -rn x --include=*.ts .` fails with `no matches found: --include=*.ts` | zsh expands the glob itself and stops when nothing matches | quote it: `--include='*.ts'` (the same for any `*` meant for the command, such as `find -name '*.md'`) |

`ls` is the plain one in both agents, with no icons.
In the user's own terminals it is `eza --icons`, but `eza` sometimes hung for minutes in Claude Code, so `~/.zshrc` skips that alias when `CLAUDECODE` is set.

Checked on 2026-12-28 with `type ls`, `P="echo a"; $P` and an unquoted `--include=*.ts` in both agents' shells.
