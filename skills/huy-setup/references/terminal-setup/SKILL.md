---
name: terminal-setup
description: Knowledge of this user's terminal stack on macOS - Ghostty (terminal), herdr (pane/session multiplexer), AstroNvim (editor), lazygit, yazi, Biome, and the supporting shell/CLI tooling. Use whenever the user asks how to do something in Ghostty, herdr, or AstroNvim (splitting/closing/navigating panes or windows, keybinds, config reload, file explorer, git pickers, lazygit), asks to change a keybind or setting in any of these tools, or hits an error/confusing behavior while using them. For which host a session is running under, whole-machine config locations, Orca, or the `~/.agents` layout, start from the `huy-setup` skill instead.
---

# Terminal Setup

Ghostty hosts **herdr**, which holds shell/agent panes with session-persistence;
**AstroNvim** is the editor; **lazygit** is the git UI. Primary workload is a pnpm
monorepo (`axie-terrarium-tools`, Phaser 4 + TS packages).

This stack is used together with **Orca**, which is the primary agent development
environment on this machine: Orca owns worktrees, agent panes, and the embedded
browser, while this stack owns terminal panes, the editor, and the CLI tooling. Host
detection, the whole-machine config table, and the `~/.agents` layout live in the
`huy-setup` skill; everything below is this stack's own detail.

Full config file locations:

| Tool | Config |
| --- | --- |
| Ghostty | `~/.config/ghostty/config`, theme at `~/.config/ghostty/themes/Anysphere Cursor Dark` |
| herdr | `~/.config/herdr/config.toml` |
| AstroNvim | `~/.config/nvim/` (own git repo, cloned from AstroNvim template; packs in `lua/community.lua`) |
| lazygit | `~/Library/Application Support/lazygit/config.yml` (currently empty — all defaults) |
| Biome | `~/.config/biome/biome.json` (global default) + a real `biome.json` per project that wants formatting |
| yazi | none by design - stock defaults, inherits Ghostty's ANSI palette |
| shell | `~/.zshrc` |

**`references/keybinds.md` lists only this user's custom keymap** — the handful of
rebinds/remaps/custom commands that differ from each tool's own defaults (e.g. herdr's
horizontal split is rebound from `-` to `d`, detach is still `q` not `d`, pane-swap is a
custom command with no upstream default). Read it before answering any
keybind question so you don't miss one of these overrides. For everything else (stock
behavior not listed there), the tool's own defaults apply — confirm with
`ghostty +list-keybinds --default` / `herdr --default-config` / the actual AstroNvim
mapping files rather than answering from general tmux/vim knowledge, since packs and
versions drift.

## Changing a keybind or setting

This is a narrow, fragile operation — follow this sequence exactly, don't skip
verification steps:

1. Read the current config file before editing (both Ghostty and herdr configs are
   commented — preserve the comment explaining *why* a non-default choice was made).
2. Before binding something new, check it isn't already claimed:
   - Ghostty: `ghostty +list-keybinds --default 2>&1 | grep -i "<chord>"`
   - herdr: `herdr --default-config 2>&1 | grep -n -i "<key>"`
3. Edit the file.
4. Validate:
   - Ghostty: `ghostty +validate-config` (silent output = valid)
   - herdr: `herdr server reload-config` (check the returned JSON's `diagnostics` array
     is empty — this both validates and applies in one step)
5. For Ghostty, config reload itself (`Cmd+Shift+,`) is silent on success with no visual
   confirmation. To prove a reload actually happened, change something that applies live
   to an already-open window (e.g. `font-size`) rather than trusting the keypress alone —
   some settings (`shell-integration-features`) only take effect for *new* shells
   regardless of whether the reload succeeded.
6. State the change plainly and, where feasible, verify interactively (e.g. via a
   throwaway `tmux`/`nvim` session) rather than assuming it works from reading the config.

## macOS specifics

- **Alt = Option (⌥)**. Any `alt+...` chord means hold Option, not a physical Alt key.
- This only reaches herdr/Neovim correctly because Ghostty has `macos-option-as-alt = true`
  set — without it, macOS intercepts Option to type special characters instead.
- **Cmd+B also works as herdr's prefix** (in addition to the default `Ctrl+B`) via a
  Ghostty keybind that sends the raw Ctrl-B control byte: `keybind = cmd+b=text:\x02`.
  herdr itself only supports one `prefix` string, so this remap lives in Ghostty, not
  herdr's config.

## yazi (file manager)

Installed via Homebrew, deliberately left on stock defaults with no `~/.config/yazi/`.
Colors come from Ghostty's ANSI palette, so it tracks the terminal theme automatically and there is no flavor to keep in sync.
Press `~` inside yazi for the authoritative keymap of the installed version rather than answering key questions from memory, since bindings drift between releases.

Two pieces of wiring make it usable here:

- **`prefix+f` opens it as a herdr popup.**
  `popup` rather than `pane` so browsing never disturbs the tab's pane layout, and `90%` rather than the lazygit-style `80%` because yazi's three columns plus an image preview need the width.
- **`y`, not `yazi`, is the shell entry point.**
  A child process cannot chdir its parent, so yazi writes its final directory to a temp file and the `y` wrapper in `~/.zshrc` cd's there on exit.
  Inside yazi, `q` quits into the browsed directory and `Q` quits leaving the shell where it was.

`$EDITOR` and `$VISUAL` are set to `nvim` in `~/.zshrc`, so yazi's `o`/`Enter` and herdr's `prefix+e` (edit_scrollback) open AstroNvim.
If they are unset, both fall back to plain `vi`.

Preview dependencies are all installed: `ffmpeg` (video), `poppler` (PDF), `imagemagick`, `sevenzip` (archive contents), `resvg` (SVG), plus `fd`/`ripgrep`/`fzf`/`zoxide` for the `s`/`S`/`Z`/`z` jump and search keys.
Inline image previews work because herdr has `kitty_graphics = true`; if images degrade to text placeholders, check that setting before suspecting yazi.

## AstroNvim / Biome notes

- Biome's LSP hard-requires a `biome.json` upward in the directory tree to activate at
  all (no CLI flag or init-option fallback exists in nvim-lspconfig's bundled server
  definition) — `:BiomeInit` copies the global default into the cwd if one's missing.
  If Biome silently isn't attaching/formatting, check for a `biome.json` first.
- AstroNvim core ships its own default `none-ls` plugin that can attach with
  `documentFormattingProvider=true` and zero real sources — this repo disables it
  entirely (`plugins/none-ls.lua` → `enabled = false`) so Biome is the sole formatter.
  If format-on-save seems to silently no-op, check `vim.lsp.get_clients()` for a
  stray `null-ls` client before assuming Biome itself is broken.
- Testing LSP-attach or startup-hook behavior (like the Neo-tree auto-open below) via
  headless `nvim -c`/`--cmd` scripts is unreliable — `vim.lsp.enable()`'s retroactive
  attach and dashboard-open timing depend on `VimEnter`/plugin-load ordering that behaves
  differently headless vs. interactive. Verify via a real `tmux` session driving actual
  `nvim`, not a headless script.
- Neo-tree auto-opens on plain `nvim` by hooking the dashboard plugin's own
  `User SnacksDashboardOpened` event (not `VimEnter` directly) — opening it on `VimEnter`
  races the dashboard and replaces it with a blank "Untitled" buffer instead of leaving
  the dashboard visible.
