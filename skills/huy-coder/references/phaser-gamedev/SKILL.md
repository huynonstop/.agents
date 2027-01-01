---
name: phaser-gamedev
description: >
  Phaser 4 (phaser@4.x) 2D game development base: scenes, sprites, animation, input, Arcade/Matter
  physics, tilemaps (incl. GPU layers), filters (replaces postFX/preFX/masks), DynamicTexture,
  lighting, object pooling, spritesheets and nine-slice. Load before writing or debugging any
  Phaser-facing code, including symptoms that don't say "Phaser": "objects draw in the wrong
  order", "animation looks frozen", "texture is blank", "postFX/preFX/RenderTexture/setTintFill/
  Geom.Mesh/Pipeline not found". Treat any Phaser 3-shaped answer as suspect.
---

# Phaser Game Development (Phaser 4)

Assume `phaser@4.x`. Do not guess signatures: check the official docs / the package's own
`changelog/v4/4.0/MIGRATION-GUIDE.md` and `skills/` folder (shipped in the npm tarball, e.g.
https://unpkg.com/phaser@4.2.1/skills/v3-to-v4-migration/SKILL.md). Claims were checked against the 4.2.1 source; anything later marked "(unverified)"
below was not confirmed against those sources.

## Quick reference

| Need | Use | Notes |
|---|---|---|
| Scene lifecycle | `init` / `preload` / `create` / `update(time, delta)` | `scene.start/launch/pause/resume/stop` |
| Visuals | `Image`, `Sprite`, `Container`, `Layer` | `Layer.sort(prop, cmp)` reads `child[prop]` directly |
| Collisions | Arcade (default) or Matter | Arcade covers most 2D needs; see `references/arcade-physics.md` |
| Frame animation | `this.anims` | Gate `play`/`setAnimation` on the clip changing |
| Effects / masks | `obj.enableFilters()` then `obj.filters.internal` / `.external` | Replaces `preFX`/`postFX`/`BitmapMask`. Mask: `filters.internal.addMask(maskObject)` |
| Baked textures | `DynamicTexture` / `RenderTexture` | Buffered: call `render()` after drawing |
| Big sprite counts | `SpriteGPULayer` | One draw call, single texture, bulk-populate |
| Tile maps | `this.make.tilemap` + `createLayer` | 5th arg `true` gives `TilemapGPULayer`; `references/tilemaps.md` |
| Lighting | `obj.setLighting(true)` | Replaces `setPipeline('Light2D')`; lights take explicit `z` |
| Tint | `setTint(c).setTintMode(Phaser.TintModes.FILL)` | `setTintFill` removed |
| 9-slice | `NineSlice` | `references/spritesheets-nineslice.md` |
| Input | `this.input`, `createCursorKeys()`, `setInteractive()`, `setDraggable()` | |
| Cross-scene state | `this.registry` | Not `window` |
| Pooling | Group + `setActive`/`setVisible` | `references/performance.md` |

## v3 to v4 changes (source: official migration guide, https://raw.githubusercontent.com/phaserjs/phaser/HEAD/changelog/v4/4.0/MIGRATION-GUIDE.md)

- **Pipelines removed**, replaced by RenderNodes (`RenderConfig#renderNodes`). `setPipeline(...)` is gone. Do not call raw `gl`; use an `Extern` object.
- **FX + Masks unified into Filters.** `preFX`/`postFX` become `filters.internal` (object-local, cheaper) / `filters.external` (screen space). Removed FX: Bloom -> `Phaser.Actions.AddEffectBloom()`, Shine -> `AddEffectShine()`, Circle -> `AddMaskShape()`, Gradient -> `Gradient` game object. `ColorMatrix` methods now live on `.colorMatrix` (`colorMatrix.colorMatrix.sepia()`). `BitmapMask` removed; `GeometryMask` is Canvas-only.
- **Removed:** `Mesh`, `Plane`, Camera3D/Layer3D, `Geom.Point` (use `Vector2`; Geom shapes now return `Vector2`), `Math.PI2` (use `Math.TAU`), `Math.SinCosTableGenerator`, `Create.GenerateTexture` / `TextureManager.generate`, `Phaser.Struct.Set/Map` (use native `Set`/`Map`), bundled Spine 3/4 plugins (use Esoteric's official plugin).
- **Changed meaning:** `Math.TAU` is now 2*PI (was PI/2; the old value is `Math.PI_OVER_2`). `roundPixels` defaults to `false`. Texture Y is GL-oriented (Y=0 bottom): re-compress compressed textures. `Camera#matrix` excludes position (`matrixExternal`, `matrixCombined` added).
- **Canvas renderer is deprecated**; most v4 features are WebGL-only.
- **Textures:** `DynamicTexture`/`RenderTexture` draw commands are buffered; call `render()` or the result is blank.
- **Physics, tilemaps, particles, input, animations:** no removals listed in the migration guide; standard code is expected to carry over. The one note: `PhysicsGroup.add` / `StaticPhysicsGroup.add` destroy a child with the wrong body type.
- **Shaders:** `Shader` takes a `ShaderQuadConfig`; Shadertoy uniforms no longer automatic; `#pragma` replaces templates.
- **Tint:** `tintFill`/`setTintFill` removed; `tintMode` values MULTIPLY, FILL, ADD, SCREEN, OVERLAY, HARD_LIGHT.
- **New:** `Gradient`, noise objects (`add.noiseCell2D` etc.), `CaptureFrame`, `SpriteGPULayer`, `TilemapGPULayer`, `Stamp`, `Blend` / `Mask` / `Glow` / `Blur` / etc. filters, self-shadow lighting (`setSelfShadow`).
- **Filter methods** (verified in `src/gameobjects/components/FilterList.js`, called on `obj.filters.internal` / `.external` after `obj.enableFilters()`; each returns its controller and adds it to the list). Also `add(filter, index)`, `remove(filter, forceDestroy)`, `getActive()`, `clear()`.
  - `addBarrel(amount)`, `addBlend(texture, blendMode, amount, color)`, `addBlocky(config)`, `addBlur(quality, x, y, strength, color, steps)`, `addBokeh(radius, amount, contrast)`
  - `addColorMatrix()` (adjust via the returned filter's `.colorMatrix`), `addCombineColorMatrix(texture)`, `addDisplacement(texture, x, y)`, `addGlow(color, outerStrength, innerStrength, scale, knockout, quality, distance)`, `addGradientMap(config)`
  - `addImageLight(config)`, `addKey(config)`, `addMask(mask, invert, viewCamera, viewTransform, scaleFactor)` (`mask` is a texture key string or a GameObject), `addNormalTools(config)`, `addPanoramaBlur(config)`
  - `addPixelate(amount)`, `addQuantize(config)`, `addSampler(callback, region)`, `addShadow(x, y, decay, power, color, samples, intensity)`, `addThreshold(edge1, edge2, invert)`
  - `addTiltShift(radius, amount, contrast, blurX, blurY, strength)`, `addVignette(x, y, radius, strength, color, blendMode)`, `addWipe(wipeWidth, direction, axis, reveal, wipeTexture)`
  - There is no `addBloom`/`addShine`/`addCircle`; use the `Phaser.Actions.AddEffectBloom` / `AddEffectShine` / `AddMaskShape` actions (present in `src/actions/`).
- Verified in 4.2.1 source: `enableFilters()` (Filters.js, WebGL only, returns early without GL), `setTintMode` + `Phaser.TintModes.FILL` (Tint.js, renderer/TintModes.js), `setLighting(enable)` and `setSelfShadow` (Lighting.js), `add.spriteGPULayer(texture, size)` (SpriteGPULayerFactory.js), `Tilemap#createLayer(layerID, tileset, x, y, gpu)` with `gpu=true` giving a WebGL-only `TilemapGPULayer` (Tilemap.js).

## Anti-patterns (traced bugs, do not reintroduce)

- **`setAnimation`/`play` called every tick restarts the clip from frame 0.** Gate on the clip actually changing (`lastClip` check). Per-tick calls are a silent "wired but never visibly plays" bug, not an error.
- **`Layer.sort(prop, cmp)` reads `child[prop]` directly, not the `setData` bag.** Assign sort keys as direct properties or the comparator silently no-ops.
- **Scene lookup timing:** do not call `game.scene.getScene(key)` synchronously right after creating the game. On first boot the scene is still in the internal `_pending` queue and is not found; use a callback from the scene's `create()` instead.
- **Managers outliving a scene restart must not touch a destroyed Group's `children`.** `group?.` only guards null, not a dead Group. Destroy the game objects directly and null the group ref.
- **v4's `SceneRenderer` is per-scene, not per-game.** After a manual `scale.resize` or a scene sleep/wake, re-sync any plugin viewport you own (for example a Spine WebGL viewport); one-time `onResize` hooks fire once and scene reuse only fires `onStart`.
- **Assuming spritesheet frame size.** Measure the image (width, height, spacing, margin) before loading; wrong guesses corrupt frames silently.
- **Nine-slice with centered or padded art.** Slicing the full frame leaks interior fill into the edges as bands. Trim to alpha bounds first; see `references/spritesheets-nineslice.md`.
- **Frame-count timing.** Use `delta`, not frame counts, for anything speed-related.
- **Loading in `create()`.** Load in `preload()` (or a loader-complete callback) so assets exist when referenced.
- **Drawing to a `DynamicTexture`/`RenderTexture` and not calling `render()`** (v4): the texture appears blank.
- **Porting v3 snippets verbatim** (`postFX`, `setTintFill`, `Phaser.Geom.Point`, `Math.PI2`, `Phaser.Struct.Set`, `Mesh`): see the v4 list above.

## Build vs install

Prefer a Phaser 4 built-in, then your own module, then reimplementing a documented pattern, and only then a third-party plugin. Verify any plugin explicitly targets Phaser 4.

## References

- `references/arcade-physics.md`: Arcade physics deep dive
- `references/tilemaps.md`: tilemap techniques incl. GPU layer
- `references/performance.md`: pooling, batching, GPU layers
- `references/spritesheets-nineslice.md`: spritesheet spacing/margin, nine-slice, asset inspection
