# Custom keymap

Only bindings that differ from a tool's own defaults (rebinds, remaps, custom commands).
For anything not listed here, the tool's stock default applies — check
`ghostty +list-keybinds --default` or `herdr --default-config` rather than assuming.

Grouped by host, because Ghostty + herdr and Orca coexist on this machine.
**Nothing here applies inside an Orca pane**: Orca's keymap is app-managed, has no
recorded overrides yet, and cannot be read from disk (see the `huy-setup` skill). Confirm
which host the session is in before answering a keybind question.

## Ghostty (`~/.config/ghostty/config`)

| Key | Action | Note |
| --- | --- | --- |
| `Cmd+Ctrl+\`` | Toggle Quick Terminal | rebound from Ghostty's default `Cmd+Opt+\`` |
| `Cmd+B` | Sends the raw `Ctrl+B` byte (`text:\x02`) | added so it also triggers herdr's prefix, which only accepts one `prefix` string in its own config |

## herdr (`~/.config/herdr/config.toml`, prefix `ctrl+b` / `cmd+b`)

| Key (after prefix) | Action | Note |
| --- | --- | --- |
| `d` | Split horizontal | rebound from herdr's default `-`, for muscle memory |
| `alt+h` / `alt+j` / `alt+k` / `alt+l` | Swap focused pane with neighbor in that direction | custom `[[keys.command]] type="shell"` running `herdr pane swap --current --direction ...` — herdr has no built-in action for this |
| `f` | Open yazi in a 90% floating popup | custom `[[keys.command]] type="popup"` - `popup` keeps the tab's pane layout untouched |
| `a` | Open nvim in a new pane | custom `[[keys.command]] type="pane"` - `pane` not `popup` because an editor belongs in the layout; distinct from the default `prefix+e`, which opens only the *scrollback* in `$EDITOR` |

Because `d` is now split-horizontal, **detach is still `prefix+q`** (herdr's default,
unchanged) — don't confuse the two.

Reload after any config.toml edit: `herdr server reload-config` (check the returned
JSON's `diagnostics` array is empty).

## AstroNvim / lazygit

No keybinds have been changed from their defaults. The one non-default *behavior*
change: Neo-tree now auto-opens on plain `nvim` (hooked to `User SnacksDashboardOpened`
in `~/.config/nvim/lua/plugins/neo-tree.lua`, not a keybind).
