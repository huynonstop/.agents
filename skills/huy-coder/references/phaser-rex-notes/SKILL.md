---
name: phaser-rex-notes
description: Suggestion index into rexrainbow's Phaser 4 pattern library (rexUI / rex plugins) - use when solving grid/board math, board games, behaviour-state (FSM), pathfinding, noise/procedural generation, shader filters/stencils, complex UI sizers (rexUI), or gesture input in a Phaser 4 game. Also load before deciding whether to install a rex/Phaser plugin at all - it carries the build-vs-install ladder.
---

# Rex Notes - Suggestion Index (Phaser 4)

This skill holds **no vendored documentation**. It is a cheap index for recommending the right
rex/Phaser pattern, plus the rule for whether to install anything. Full doc content is fetched on
demand, only when actually implementing.

Rex's docs migrated to Phaser 4 in 2026-07. Treat anything that smells like Phaser 3 (`postFX`,
`RenderTexture`, `phaser3-rex-*`) as suspect. Read `chagelog-v3-v4` first for anything that looks
v3-shaped - it lists every rename and every abandoned pipeline/plugin (Glow, Drop-shadow,
Gray-scale, Inverse, Kawase-blur, Pixelation, `PerspectiveSprite`/`PerspectiveCarousel`, rexUI
`TransitionImage`, official `Mesh`).

## Load rule

Pick a topic below (or from `INDEX.md`), then fetch its source **at implementation time**, not
while exploring:

```
https://raw.githubusercontent.com/rexrainbow/phaser3-rex-notes/master/docs/docs/<topic>.md
```

Fallback (rendered page): `https://rexrainbow.github.io/phaser3-rex-notes/docs/site/<topic>/`

The upstream repo is still named `phaser3-rex-notes`; that is correct inside URLs.

## Tier-1 index

| Topic | What it gives you |
|---|---|
| `chagelog-v3-v4` | v3 to v4 renames/removals - read first if anything looks v3-shaped |
| `board`, `board-pathfinder`, `board-hexagonmap`, `board-match`, `gridalign` | Grid/board game architecture, pathfinding, hex maps, snap-to-grid |
| `fsm`, `statemanager`, `sequence` | Finite state machine, state manager, action sequencing |
| `noise`, `noise-simplex`, `noise-cell`, `hash` | Procedural noise generators, seeded hashing |
| `shader-custom`, `shader-p3fx`, `stencil` | Custom shader authoring, P3 filter pipeline, stencil masking (all v4) |
| `mesh2d`, `sprite-gpulayer` | v4 mesh game object (replaces removed `Mesh`), GPU sprite layer |
| `ui-sizer`, `ui-gridsizer`, `ui-scrollablepanel`, `ui-gridtable` | In-canvas layout composition, scrollable panels, data grids |
| `gesture-pan`, `gesture-pinch` | Multi-touch pan/pinch handling |
| `anchor`, `moveto`, `pathfollower` | Relative positioning, tweened movement along paths |

Full topic map (all sections): `INDEX.md`, generated from upstream's own nav. Read it when tier 1
has no match; its header documents how to regenerate it.

## Build vs. install - check before reaching for a plugin

Order of preference:

1. **Phaser 4 built-in.** Already a dependency and guaranteed v4-correct. It covers more than the
   v3-era docs imply: `Actions`, `Curves`, seeded `Math.RandomDataGenerator`, `DynamicTexture`,
   `Layer`, `filters`, `NineSlice`, tween chains, `Structs.List` (v4 removed `Structs.Set`; use
   native `Set`). Never hand-roll or install past a built-in.
2. **The project's existing module.** If the codebase already owns the capability (iso/depth math,
   placement rules, coordinate conversion), use it. A plugin doing it a second, divergent way is
   worse than either.
3. **Read the rex doc, reimplement the algorithm.** Default for logic that must stay
   Phaser-free, headless or deterministic.
4. **Install `phaser4-rex-plugins`** (not `phaser3-rex-plugins`, which predates rex's v4
   migration) - only if every test below passes.

Install only if ALL hold:

- **Phaser-side only.** Simulation or headless-test code must not import it; FSM, pathfinder and
  board-math plugins are the usual temptation.
- Package is `phaser4-rex-plugins@^4.2.0`.
- Imported **deep and per-plugin** (`phaser4-rex-plugins/plugins/<name>.js`), never as a barrel;
  unpacked size is ~164 MB, so justify against the *built* bundle, not just dev.
- The topic is not on the abandoned list in `chagelog-v3-v4`.
- Determinism is untouched: anything affecting simulation outcome uses the project's seeded RNG,
  not a plugin's internal randomness.

Do not decide silently. Check the project's recorded decisions first (if it keeps a decision log).
If a built-in or existing module clearly owns the need, just use it. If it is a real trade-off
(no built-in, meaningful hand-roll effort, a plugin exists), ask the user with the plugin's cost
(bundle, deep imports, no declared phaser peer dependency, abandoned-list check), an honest
hand-roll estimate, any hard constraints, and a recommendation. Record the answer, and revisit
only on new information.

If an install is approved: spike it on a branch, verify it boots against the project's installed
`phaser` version (rex declares no peer dependency on phaser, so npm will not warn on a mismatch),
and check the production bundle delta before merging.

## Two more upstream sources - fetch at implementation time

**Pre-built skill packs** (`skills/` in the rex repo). Better than `docs/docs/` when implementing
rexBoard or rexUI: each pack has sub-skills with their own `SKILL.md` + `references/`, and a
`components-catalog` sub-skill as the routing index.

- `skills/rexboard/` - `setup-and-factory`, `components-catalog`, `grids-and-coordinates`,
  `board-and-chess`, `rendered-tiles-and-pieces`, `movement-and-pathfinding`, `match-and-puzzle`,
  `miniboard-and-composite`, `visibility-and-routes`, `map-generation-and-import`
- `skills/rexui/` - `setup-and-factory`, `components-catalog`, `basic-widgets`,
  `dialogs-and-popups`, `interactions-and-effects`, `layout-sizers`, `scroll-lists-and-tables`,
  `shapes-and-states`, `text-and-input`

Browse: `https://api.github.com/repos/rexrainbow/phaser3-rex-notes/contents/skills/<pack>`;
read: `https://raw.githubusercontent.com/rexrainbow/phaser3-rex-notes/master/skills/<pack>/<sub-skill>/SKILL.md`.
They feed step 3 or an approved step 4; they do not skip steps 1-2.

**Plugin source paths** (`plugins/` in the rex repo - only once an install is approved). Most
topics are `plugins/<topic>.js` + `plugins/<topic>-plugin.js`, but `board-*` topics group under
`plugins/board-plugin.js` + `plugins/board/`, **rexUI lives under `templates/ui/`**, and several
others (`mesh2d`, `sprite-gpulayer`, `stencil`, `noise`, `shader-custom`, `gesture-*`) are not
flat. Never guess an import path: grep the topic slug in
`https://api.github.com/repos/rexrainbow/phaser3-rex-notes/git/trees/master?recursive=1`, or
browse `https://github.com/rexrainbow/phaser3-rex-notes/tree/master/plugins`.

Live examples: `https://codepen.io/rexrainbow/pens/public`
