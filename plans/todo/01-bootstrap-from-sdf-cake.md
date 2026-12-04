---
title: Bootstrap Hackathon Magic from sdf-cake
description: Copies the rules, build, user interface and raymarching pipeline of sdf-cake into this repo, strips the cake, and adds three placeholder scenes that morph on springs.
type: plan
---

## Context

- **What it delivers.** This repo becomes sdf-cake with the cake taken out:
  the same top-level files, rules, skills, stack, Rollup build, GitHub Pages
  deploy, loading screen, Help and Settings, buttons, dialogs, prompts,
  tooltips, captions, Quicksand font and favicon. Three placeholder scenes
  prove the pipeline end to end: each is 192 floats packed into uniform
  vectors, and Next and Previous spring every float from one scene to the
  next.
- **Why.** The hackathon is on 4 December 2026 and the concept is not
  chosen. The repo must be ready for any concept that renders animated SDF
  scenes, each defined entirely by a couple of hundred floats in uniforms,
  that transforms seamlessly from scene to scene, and whose every
  interaction is a button, never a slider.
- **Authority.** [sdf-cake](https://github.com/richplastow/sdf-cake) at
  commit `91a289f` (clean and pushed, 4 December 2026), its `CLAUDE.md` and
  its ADRs 001 to 003. Every `file:line` in this plan is that commit's.
- **Where the source is.** The two repos are sibling folders. Every command
  runs from this repo's root and reads sdf-cake at `../sdf-cake`. Nothing in
  sdf-cake is changed.
- **Depends on** no plan. **Feeds** plan 02, the first concept plan, which
  replaces the placeholder scenes.
- **Sources.** The smooth union is Inigo Quilez's quadratic
  [smooth minimum](https://iquilezles.org/articles/smin/), already in
  `sdf/primitives.js:122`; the springs are Ryan Juckett's
  [damped springs](https://www.ryanjuckett.com/damped-springs/), already in
  `motion/spring.js`; Three.js is r187, checked against
  [its source](https://github.com/mrdoob/three.js/tree/r187/src), never the
  vendored files
  ([the minified-code rule](../../CLAUDE.md#critical-never-read-minified-threejs-code)).
- **What was checked, 4 December 2026.** Read directly: the top-level
  files, the ADRs, both vendor `README.md`s, the draft-plan and
  implement-plan skills, and the modules whose rewrites are spelled out
  below. Taken from four read-only inventory passes that read every other
  source file in full: the remaining bucket verdicts and the line maps of
  `main.js`, `index.html`, `main.css` and `fragment.js`. Not checkable
  before a browser runs it: that the cut shader and the new field compile.

## Decisions

1. **Local ports are 3333 for `app/` and 3334 for `docs/`.** Both are free
   on this machine, and no sibling repo's `CLAUDE.md`, `README.md` or
   `package.json` names either (checked 4 December 2026). The app can then
   run beside sdf-cake (2222, 2223) and pureland-simulator (1111).
2. **The loading screen shows its spinner alone, with no words.** The
   words in sdf-cake are 14 outlined glyphs spelling "Baking cakes…",
   inline in `app/index.html:477-863`, drawn from
   `fonts-etc/baking-cakes-quicksilver.af`. New words need new artwork, no
   tool on the machine outlines text, and none may be installed. The
   `.loading-words` CSS rule stays, so new artwork drops in later as one
   inline `<svg class="loading-words" role="img" aria-label="…">` between
   the spinner and the apology.
3. **`LICENSE` and authorship are sdf-cake's: MIT, "Copyright (c) Rich
   Plastow", `author: Rich Plastow`.** The repo sits in the same GitHub
   account and its code derives from sdf-cake. `CLAUDE.md` keeps "the Lead
   Developer is the only developer on this repo".
4. **The user interface that comes across, wired:** the loading screen,
   the Menu button with the Help and Settings modal, tooltips, the Previous
   and Next arrows, captions, one page dialog (a welcome), one prompt, the
   bouncy buttons, the favicon, the keys (`h`, `?`, `x`, `t`, Space,
   Escape, Left, Right) and drag, pan, zoom and double-click.
   - **Left behind for good:** `ui/sliders.js`, both range inputs and
     their CSS.
   - **Left behind until a concept needs them:** `ui/play-button.js` and
     `ui/previous-track.js`, with their markup and the `p` and Shift + Left
     shortcuts, because both only mean something with the tour's autoplay
     and its eaten slider. Their CSS stays in `main.css`, so restoring one
     is a module, its markup and its wiring
     ([Decision 21](#decisions) lists where each lives).
5. **`tour/` is left behind; captions come across.** `autoplay.js` and
   `beats.js` are keyed by the two sliders' positions, `guess.js` and
   `path.js` are the quiz and the slider gate, and `scripts.js` is cake
   text. Only `pageIndexForHash()` (`tour/pages.js:49`) comes, as
   `sceneIndexForHash()`. `ui/caption.js` comes whole: each scene carries
   one caption, shown on arrival.
6. **The placeholder subject is blobs:** up to 24 spheres in a smooth
   union, in three scenes whose ids and captions say "placeholder". All of
   it is thrown away when the concept is chosen.
7. **Scene content lives in the existing `app/src/scene/` group**, beside
   the Three.js set-up already there (`quad.js`, `lights.js`): one group
   for what the quad draws. `cake/` becomes `scene/`, `motion/cake-motion.js`
   becomes `motion/scene-motion.js`, `sdf/cake.js` becomes `sdf/scene.js`
   and `ui/cake-arrows.js` becomes `ui/scene-arrows.js`.
8. **The plan is implemented from a session opened in this repo, after a
   three-command seed.** This repo has no `CLAUDE.md` or skills until
   [Step 1](#step-1-seed-the-rules-and-skills) copies them, so the Lead
   Developer runs Step 1 first, opens a new Claude Code session in
   hackathon-magic with sdf-cake added as a second directory
   (`claude --add-dir ../sdf-cake`, or `/add-dir ../sdf-cake`), and runs
   `/implement-plan plans/todo/01-bootstrap-from-sdf-cake.md`. The session
   then has this repo's instructions, skills and working folder, and every
   Agent QA line runs as written. Until Step 7 rewrites it, the seeded
   `CLAUDE.md` still says cake and 2222: where it and this plan disagree,
   this plan wins.
9. **The source is pinned.** Copies come from sdf-cake's working tree, which
   must be clean at `91a289f`. `CLAUDE.md` and `.claude/skills/` are
   git-ignored there, so no commit holds them: they are copied as they
   stand. If sdf-cake has moved on, copy tracked files with
   `git -C ../sdf-cake archive 91a289f <paths> | tar -x -C .` instead of
   `cp`, and say so in the Audit entry.
10. **A scene is plain data with an assigned id.** `caption` is the shape
    `ui/caption.js` already takes, and may be `null`. Colours are sRGB
    `#rrggbb`; lengths are metres.

    ```json
    {
      "id": "placeholder-stack",
      "caption": {
        "title": "Placeholder 3 of 3",
        "beats": [{ "text": "A stack of three blobs." }]
      },
      "shapes": [
        {
          "centerMeters": [0, 0.07, 0],
          "color": "#76b041",
          "radiusMeters": 0.07,
          "roughness": 0.8
        },
        {
          "centerMeters": [0, 0.17, 0],
          "color": "#17bebb",
          "radiusMeters": 0.05,
          "roughness": 0.8
        },
        {
          "centerMeters": [0, 0.245, 0],
          "color": "#e4572e",
          "radiusMeters": 0.035,
          "roughness": 0.8
        }
      ]
    }
    ```

    The three scenes, each inside a cylinder of radius 0.15 m from height 0
    to 0.3 m, about the cake's size, so every camera constant carries over:

    | `id` | Shapes | Colours | Roughness |
    | --- | --- | --- | --- |
    | `placeholder-one` | one, radius 0.09 m, centre (0, 0.09, 0) | `#e4572e` | 0.5 |
    | `placeholder-ring` | six, radius 0.035 m, every 60° on a circle of radius 0.09 m at height 0.04 m | `#17bebb` and `#ffc914`, alternating | 0.3 |
    | `placeholder-stack` | three on the axis: radius 0.07 m at height 0.07 m, 0.05 m at 0.17 m, 0.035 m at 0.245 m | `#76b041`, `#17bebb`, `#e4572e` | 0.8 |

    Captions are "Placeholder 1 of 3" to "Placeholder 3 of 3", each with one
    beat of one plain sentence, the first ending "Replace these scenes once
    the concept is chosen."
11. **A packed scene is 192 floats in one fixed layout,** so any scene can
    spring into any other. `SHAPE_SLOTS = 24`, `VECTORS_PER_SHAPE = 2`,
    `SCENE_VECTORS = 48`, `SCENE_FLOATS = 192`. Slot `i` holds, from float
    `8 * i`: centre x, y, z and radius, in metres; then the colour's sRGB
    r, g and b, 0 to 1, and the roughness, 0 to 1. A slot the scene does
    not use copies shape `i mod count`, with radius 0, so a surplus blob
    shrinks into a neighbour rather than flying to the origin. A scene
    with no shape, or more than `SHAPE_SLOTS`, throws.
12. **A transition is one spring per float, in JavaScript, as in
    sdf-cake.** The shader reads one live set of values and knows nothing
    of "from" or "to". x, z and radius use `LENGTH_SPRING`; y uses
    `STACK_SPRING`, so blobs bounce as they land; colour and roughness use
    `COLOR_SPRING`, which never overshoots. A radius whose target is 0
    stops at 0 the step it reaches it, as `stepLengthSpring()` does
    (`motion/cake-motion.js:1092`). A retarget mid-transition carries on
    from each float's value and velocity. Reduced Motion snaps every
    spring to its target. Previous runs at the same speed as Next:
    `BACK_WALK_TIME_SCALE` is not carried. `retargetSceneMotion()`,
    `stepSceneMotion()` and `writeSceneUniforms()` take the object they
    mutate first, then its input, as `stepSpring()`, `stepCakeMotion()`
    and `writeCakeUniforms()` do in sdf-cake: a deliberate exception to
    A-Z argument order.
13. **The fragment shader calls the field through one fixed contract,**
    which `sdf/scene.js` supplies. Five lookups are `sdf/cake.js`'s,
    renamed; three are new, where `fragment.js` reached into cake uniforms
    directly.

    | The shader calls | It replaces | The placeholder returns |
    | --- | --- | --- |
    | `vec2 sceneFieldOf(vec3 p, int hidden, bool isShadowRay)` | `cakeFieldOf()` | the smooth union's distance in metres, and the nearest shape's slot as the material id; skips slot `hidden` |
    | `vec3 sceneAlbedoOf(float materialId, vec3 point)` | `cakeAlbedoOf()`, less `plateWear` | the shapes' colours, blended across a join, made linear by `sRGBTransferEOTF()` |
    | `float sceneRoughnessOf(float materialId, vec3 point)` | `cakeRoughnessOf()`, less `plateWear` | the roughnesses, blended likewise |
    | `float sceneMetalnessOf(float materialId)` | `cakeMetalnessOf()` | `0.0` |
    | `float sceneRimMagentaOf(float materialId)` | `cakeRimMagentaOf()` | `0.0` |
    | `float sceneOcclusionOf(float materialId, vec3 normal, vec3 point)` | `occlusionAt()` and the layer lookups, `fragment.js:542-566` | `1.0` |
    | `float sceneTranslucencyOf(float materialId)`, `float sceneThicknessOf(float materialId)` | the part chosen at `fragment.js:886-916` | `0.0`, `0.0` |
    | `const int HIDE_NONE`, `const float SCENE_STEP_FACTOR` | `HIDE_NONE`, `marchStepFactor()` | `-1`, `1.0` |

    Its uniforms are `vec4 sceneParams[SCENE_VECTORS]`, `int shapeCount`
    (one more than the highest slot of radius above 0, and the loops'
    unprovable zero, as `decorationCount` was), `vec3 sceneBound` (the
    bounding cylinder's bottom, radius and top, in metres) and
    `float sceneSeconds`. Each is created three-free, as a number or a
    `Float32Array`, as `spongeShadeTint` is (`sdf/cake.js:522`), so Node
    can import the shader.
14. **What leaves the shader, and what stays.** The layer-cavity ambient
    occlusion, the plate's bump normal and wear, the sponge shade tint, the
    flame branch and `WONKY_GRADIENT` go. The march, the normal, the soft
    shadow, `cylinderSpan()`, the physical shading, the procedural
    environment, the vignette and the translucent second pass stay. The
    second pass never runs for a placeholder shape, as none is translucent,
    so it is unproven here until a scene makes it run. The soft shadow
    runs, but falls behind the blobs, away from the viewer, so these scenes
    barely show it.
15. **The lights are unchanged, and the "plate" lights become "metal"
    lights.** `plate` becomes `metal`, `plateFill` becomes `metalFill`, and
    `PLATE_LIGHT_*` and `PLATE_FILL_LIGHT_*` become `METAL_LIGHT_*` and
    `METAL_FILL_LIGHT_*`. The shader still shadows the first directional
    light and shares the third and fourth out by metalness, so they light
    nothing until a shape is metal.
16. **Tuning numbers.** `SHAPE_BLEND_METERS = 0.03`, the smooth union's
    blend radius. `SHAPE_BOB_METERS = 0.004`, `SHAPE_BOB_HERTZ = 0.5` and
    `SHAPE_BOB_PHASE_TURNS = 0.125` a slot: each shape bobs on
    `sceneSeconds`, which proves a scene can animate by itself.
    `SCENE_CLOCK_WRAP_SECONDS = 3600` is `FLAME_CLOCK_WRAP_SECONDS`
    renamed; 0.5 Hz over 3600 s is a whole number of cycles, so the wrap
    shows no jump. `SCENE_RAISE_SHARE = 0.1` is `CAKE_RAISE_SHARE` renamed.
    The bounding cylinder is padded by `SHAPE_BOB_METERS +
    SHAPE_BLEND_METERS`: a smooth union swells by a quarter of its blend
    at most (`sdf/primitives.js:122-125`). The numbers JavaScript and GLSL
    share live in `scene/layout.js` and are templated into the GLSL. Every
    other constant keeps sdf-cake's value, and its name unless that names
    the cake.
17. **How the page behaves.** Previous is disabled on the first scene and
    Next on the last, each with a tooltip that says why. The location hash
    names the scene (`#placeholder-ring`); the first scene writes the bare
    path. The welcome dialog shows on a load with no scene in its hash,
    until its Start button or a first move. The one prompt, kind `"next"`,
    shows on the first scene from then until the visitor first changes
    scene. Up, Down, `p` and Shift + Left are unbound; Shift + Left acts as
    Left.
18. **`main.css` is kept whole, apart from the sliders.** Deleted: the
    slider rules (`:358-389`) and their five custom properties
    (`:200-204`), which nothing else reads. Renamed: `--cake-arrow-*` to
    `--round-button-*`, `.cake-arrow` to `.round-button`, `.tour-dialog` to
    `.page-dialog`. The `.play-button` and `.previous-track` rules stay with
    no markup to style, as [Decision 4](#decisions) says: the `.prompt`
    block's keyframes are shared by the dialogs and the caption, so cutting
    blocks apart risks more than it saves.
19. **The three ADRs keep their numbers and file names,** each re-recorded
    as adopted from sdf-cake's on 4 December 2026, so every "ADR 001" in
    `CLAUDE.md` still resolves.
20. **`package.json` is created by this plan,** with the two dev
    dependencies ADR 003 approves at the versions sdf-cake's lockfile pins.
    `npm ci` installs exactly what the lockfile holds and fails rather than
    rewriting it. `node_modules/` is 9.9 MB in sdf-cake (measured 4
    December 2026), and is git-ignored.
21. **Left behind, worth fetching when the concept needs it.** Paths are
    under `../sdf-cake/app/`, as the inventory passes reported them:

    | What | Where |
    | --- | --- |
    | Value noise and the cell hash, in GLSL | `src/sdf/crumb.js`: `cellHash()` `:197`, `valueNoiseInCells()` `:363`, `valueNoise()` `:389`, `irregularityAt()` `:440` |
    | Fractal holes, iq's fbm SDF | `src/sdf/crumb.js`: `holedDistances()` `:244` |
    | Turning a point by a quaternion, in GLSL | `src/sdf/decorations.js`: `unturnPoint()` `:263`, `turnVector()` `:156` |
    | A revolved dish, a possible pedestal | `src/sdf/plate.js`: `plateField()` `:684-701` |
    | Hashing text to a seed, Euler angles to a quaternion | `src/cake/place.js`: `hashText()` `:305`, `unitOf()` `:318`, `rotationOf()` `:452` |
    | An sRGB hex as a linear GLSL `vec3` | `src/sdf/decorations.js`: `linearColorOf()` `:485` |
    | Delayed retargets and per-part springs | `src/motion/cake-motion.js` `:293-308`, `:652-687`, `:815-889` |
    | Autoplay timers, reading time, the progress timeline | `src/tour/autoplay.js`, `src/tour/beats.js`: `holdSecondsOf()` `:40` |
    | Play/Pause with its progress ring | `src/ui/play-button.js`, `index.html:132-158`; its CSS is already here |
    | The `<<` button | `src/ui/previous-track.js`, `index.html:73-86`; its CSS is already here |

22. **Performance gets one measuring step, which informs and never
    gates:** the field runs per pixel per march step, and every later scene
    will be compared with this one
    ([Manual QA](#manual-qa), step 12).
23. **The inventory: every sdf-cake file has one bucket.** "Verbatim" is
    byte for byte. "Rewrite" is copied, then edited as its step says.
    "Leave" is never copied. "New" is written here.

    | sdf-cake source | hackathon-magic destination | Bucket | What changes |
    | --- | --- | --- | --- |
    | `.editorconfig`, `.gitignore` | same | Verbatim | Step 1 |
    | `CLAUDE.md` (git-ignored) | same | Rewrite | Step 1 copies, Step 7 rewrites |
    | `.claude/skills/**`, 8 files (git-ignored) | same | Rewrite | Step 1 copies, Step 7 rewrites 6 of them |
    | `.vscode/settings.json`, `.vscode/vs-code-markdown-preview-styles.css` | same | Verbatim | |
    | `LICENSE` | same | Verbatim | Decision 3 |
    | `rollup.config.js` | same | Verbatim | names no cake: its chunk rule is the paths `sdf/`, `raymarch/fragment.js` and `raymarch/vertex.js`, all kept |
    | `README.md` | same | Rewrite | Step 7 |
    | `package.json`, `package-lock.json` | same | Rewrite | Step 8: name, description, homepage, bugs, repository |
    | `adr/001-sdf-raymarching-with-three.md`, `adr/002-quicksand-font.md`, `adr/003-rollup-build.md` | same | Rewrite | Step 7 |
    | `20261126-cake-day.md`, `fonts-etc/**`, `plans/**`, `tmp-*`, `node_modules/`, every `.DS_Store` | none | Leave | |
    | `docs/**` | none | Leave | Step 8 builds it afresh |
    | `app/.nojekyll` | same | Verbatim | |
    | `app/vendor/three/LICENSE`, `app/vendor/three/build/*.js`, `app/vendor/fonts/quicksand/*` | same | Verbatim | copied by `cp`, proven by `shasum`, never read |
    | `app/vendor/three/README.md`, `app/vendor/fonts/README.md` | same | Rewrite | Step 7: one provenance sentence each |
    | `app/index.html`, `app/styles/main.css`, `app/src/main.js` | same | Rewrite | Step 6 |
    | `app/src/raymarch/uniform-budget.js`, `vertex.js` | same | Verbatim | |
    | `app/src/raymarch/vignette.js` | same | Rewrite | Step 3: 4 comments |
    | `app/src/raymarch/fragment.js` | same | Rewrite | Step 5 |
    | `app/src/sdf/primitives.js` | same | Rewrite | Step 3: 4 comments |
    | `app/src/sdf/decorations.js` | `app/src/sdf/literals.js` | Rewrite | Step 3: `toGlslFloat()` alone |
    | `app/src/sdf/cake.js`, `crumb.js`, `layers.js`, `plate.js`, `topping.js` | none | Leave | the cake's field |
    | none | `app/src/sdf/scene.js` | New | Step 5 |
    | `app/src/cake/slots.js` | `app/src/scene/layout.js` | Rewrite | Step 4 |
    | `app/src/cake/materials.js`, `place.js`, `recipes.js`, `resolve.js`, `reveal.js`, `slice.js`, `wonky.js` | none | Leave | the cake's data |
    | none | `app/src/scene/scenes.js`, `app/src/scene/pack.js` | New | Step 4 |
    | `app/src/scene/render-scale.js` | same | Verbatim | |
    | `app/src/scene/color-scheme.js` | same | Rewrite | Step 3: the storage key |
    | `app/src/scene/lights.js` | same | Rewrite | Step 3: Decision 15 |
    | `app/src/scene/quad.js` | same | Rewrite | Step 5: one import, one call, 2 comments |
    | `app/src/motion/spring.js` | same | Rewrite | Step 3: 4 comments |
    | `app/src/motion/cake-motion.js` | none | Leave | Decision 21 |
    | none | `app/src/motion/scene-motion.js` | New | Step 4 |
    | `app/src/camera/fit.js` | same | Rewrite | Step 3 |
    | `app/src/input/drag.js`, `platform.js`, `zoom.js` | same | Verbatim | |
    | `app/src/input/view.js` | same | Rewrite | Step 3: 7 comments |
    | `app/src/tour/*.js`, 6 files | none | Leave | Decision 5 |
    | `app/src/ui/bouncy-button.js`, `help-dialog.js`, `loading-timing.js`, `rich-text.js`, `tooltip.js` | same | Verbatim | |
    | `app/src/ui/caption.js`, `controls-toggle.js`, `dialogs.js` | same | Rewrite | Step 3: comments |
    | `app/src/ui/button-rules.js`, `favicon.js`, `favicon-color.js`, `keys.js`, `prompt.js` | same | Rewrite | Step 3 |
    | `app/src/ui/cake-arrows.js` | `app/src/ui/scene-arrows.js` | Rewrite | Step 3 |
    | `app/src/ui/sliders.js`, `play-button.js`, `previous-track.js` | none | Leave | Decision 4 |

## Steps

### Step 1: Seed the rules and skills

Run by the Lead Developer, or by any session on their word, before the
implementing session starts ([Decision 8](#decisions)).

```bash
cp ../sdf-cake/.gitignore ../sdf-cake/.editorconfig ../sdf-cake/CLAUDE.md .
mkdir -p .claude
cp -R ../sdf-cake/.claude/skills .claude/
```

_(no observable behaviour)_

**Agent QA**

- Do: `git status --porcelain --ignored`
  Expect: `?? .editorconfig`, `?? .gitignore`, `?? plans/`, `!! .claude/`
  and `!! CLAUDE.md`, and no other line but a `.DS_Store`.
- Do: `find .claude/skills -type f | wc -l`
  Expect: `8`.
- Do: `cmp ../sdf-cake/CLAUDE.md CLAUDE.md`
  Expect: prints nothing.

### Step 2: Copy what needs no change

Adds every "Verbatim" row of [Decision 23](#decisions) not already copied.

```bash
mkdir -p .vscode adr app/styles
mkdir -p app/src/{camera,input,motion,raymarch,scene,sdf,ui}
cp ../sdf-cake/LICENSE ../sdf-cake/rollup.config.js .
cp ../sdf-cake/.vscode/settings.json .vscode/
cp ../sdf-cake/.vscode/vs-code-markdown-preview-styles.css .vscode/
cp ../sdf-cake/app/.nojekyll app/
cp -R ../sdf-cake/app/vendor app/
find app/vendor -name .DS_Store -delete
cp ../sdf-cake/app/src/raymarch/{uniform-budget,vertex}.js app/src/raymarch/
cp ../sdf-cake/app/src/ui/{bouncy-button,help-dialog,loading-timing}.js app/src/ui/
cp ../sdf-cake/app/src/ui/{rich-text,tooltip}.js app/src/ui/
cp ../sdf-cake/app/src/input/{drag,platform,zoom}.js app/src/input/
cp ../sdf-cake/app/src/scene/render-scale.js app/src/scene/
```

- It should hold byte-identical copies of sdf-cake's cake-free files and of
  the vendored Three.js and Quicksand, proven without reading them (Agent
  QA below).

**Agent QA**

- Do: `git -C ../sdf-cake status --porcelain; git -C ../sdf-cake rev-parse --short HEAD`
  Expect: `91a289f` and nothing else. If not, [Decision 9](#decisions)
  applies.
- Do: `shasum -a 256 app/vendor/three/build/*.js`
  Expect: `1c2045247e10cf74d52baf3b1d83874faf7d8efe3f01e602f3ae0b35b0c8d181`
  for `three.core.js` and
  `7e54c328b21a9b589c7c2558ca791704521fb62e19644fe65f448657ab78cc4d` for
  `three.module.js`, the "as stored" checksums in
  `app/vendor/three/README.md`.
- Do: `shasum -a 256 app/vendor/fonts/quicksand/*`
  Expect: `14d28541780d90f6577bb7abcc6f005bf6969614294e75c82abb8758a696ad46`
  for `OFL.txt` and
  `1b092c711df1c7ad200c2bc73305c792315ff882adbac925d79fb432bc0673c3` for
  `quicksand-latin.woff2`, as `app/vendor/fonts/README.md` records.
- Do: `diff -rq -x .DS_Store ../sdf-cake/app/vendor app/vendor`
  Expect: prints nothing.
- Do: `for f in LICENSE rollup.config.js .editorconfig .gitignore .vscode/settings.json .vscode/vs-code-markdown-preview-styles.css app/.nojekyll app/src/raymarch/vertex.js app/src/raymarch/uniform-budget.js app/src/ui/bouncy-button.js app/src/ui/help-dialog.js app/src/ui/loading-timing.js app/src/ui/rich-text.js app/src/ui/tooltip.js app/src/input/drag.js app/src/input/platform.js app/src/input/zoom.js app/src/scene/render-scale.js; do cmp ../sdf-cake/$f $f; done`
  Expect: prints nothing.

### Step 3: Copy and reword the general modules [P]

Each file is copied with `cp` from the same path under `../sdf-cake/`,
unless a new name is given, then edited. Where only comments change, the
code is left byte for byte.

**Comments only**, each reworded so no cake, tour or slider is named:

| File | Lines |
| --- | --- |
| `app/src/motion/spring.js` | `:4`, `:15-16`, `:18`, `:20`: the presets are described by what they suit (colours and surface numbers; lengths; a slow, bouncy one), not by cake parts |
| `app/src/sdf/primitives.js` | `:3`, `:19`, `:23`, `:185` |
| `app/src/raymarch/vignette.js` | `:4`, `:15`, `:16`, `:79`: "the cake" becomes "the scene" |
| `app/src/input/view.js` | `:3`, `:101`, `:121`, `:122`, `:125`, `:137`, `:155`: likewise |
| `app/src/ui/caption.js` | `:13`: a caption is a scene's `caption`, as `scene/scenes.js` holds it |
| `app/src/ui/controls-toggle.js` | `:1`, `:5` |
| `app/src/ui/dialogs.js` | `:3`: "the tour's dialogs" becomes "the page dialogs" |

**Code**, each kept as small as it reads here:

- `app/src/scene/color-scheme.js`: `:9`, the storage key becomes
  `"hackathon-magic-color-scheme"`. Both sites share one origin, so
  sdf-cake's key would share the setting.
- `app/src/scene/lights.js`: the renames of [Decision 15](#decisions), and
  its comments, which name the cake, the chocolate and the plate.
- `app/src/camera/fit.js`: `cakeRaiseOf()` becomes `sceneRaiseOf()`
  (`:108`, and its mention at `:113`); `fitSphereOfBounds()` (`:44-66`)
  becomes `fitSphereOfBound(bound, sphere)`, taking one cylinder,
  `bottomMeters`, `radiusMeters` and `topMeters`, where a radius of 0 gives
  a sphere of radius 0; comments at `:3`, `:32-38`, `:95`, `:111`.
- `app/src/sdf/literals.js`: `toGlslFloat()` alone, from
  `sdf/decorations.js:490-494`, as an exported arrow function with a
  `@fileoverview`.
- `app/src/ui/favicon-color.js`: drop the `MATERIALS` import (`:9`);
  `NO_CAKE_HEX` becomes `NO_SCENE_HEX`; `faviconColorOf(scene)` returns the
  first shape's `color`, or white for `null`. The blend code is untouched.
- `app/src/ui/favicon.js`: `recipe` becomes `scene` (`:27`, `:35`), and
  the comments at `:23` and `:32`.
- `app/src/ui/keys.js`: remove the `"down"`, `"up"`, `"play-pause"` and
  `"previous-page"` shortcuts, their four handlers and their cases, so
  `PAUSED_SHORTCUTS` is `"left"` and `"right"`, and `ArrowLeft` is `"left"`
  whether or not Shift is held. Reword the doc comments to match.
- `app/src/ui/prompt.js`: remove the button and `onReveal`, and the name
  (`cakeName`, `[data-cake-name]`, `shownName`, `:31-34`, `:70-73`), with
  the import they alone used, so `connectPrompt()` takes nothing and
  returns `showPrompt(kind)`, with `null` for none. The show and hide code
  is untouched.
- `app/src/ui/button-rules.js`: keep `LONG_PRESS_MILLISECONDS`,
  `pressActivates()`, the two arrow key caps and `withKeyHint()`. Remove
  `previousTrackOnArrival()`, `previousTrackOnEaten()` and what only they
  or the removed kinds used. `tooltipTextOf({ isDisabled, isTouch, kind })`
  takes `"next"` or `"previous"` and gives "Next scene" or "Previous
  scene" with the key hint, or when disabled the one line "No next scene:
  this is the end" or "No previous scene: this is the start".
- `app/src/ui/scene-arrows.js`, from `ui/cake-arrows.js`:
  `connectSceneArrows(container, { isTouch, onNext, onPrevious, tooltip })`
  returns `pressNext`, `pressPrevious`, `setNextDisabled` and
  `setPreviousDisabled`. Everything about the eaten slider, the reveal, the
  page kinds and the Previous Track button goes.

- It should name no cake, tour or slider in any of these modules, and
  their springs and key rulings should behave as in sdf-cake (Agent QA
  below; Manual QA steps 2 to 9 exercise them).

**Agent QA**

- Do: `for f in app/src/*/*.js; do node --check $f; done`
  Expect: prints nothing.
- Do: `grep -n -i -E 'cake|sponge|wonky|crumb|slider|recipe|chocolate' app/src/*/*.js; grep -n -i -w -E 'icing|bake|baking|tour|reveal|eaten|topping|bite|plate|plates|quiz|presentation' app/src/*/*.js; grep -n -E '[a-z](Eaten|Reveal|Topping|Plate|Layer|Bite)|(eaten|reveal|topping|plate|layer|bite)[A-Z]|(EATEN|REVEAL|TOPPING|PLATE|LAYER|BITE)_' app/src/*/*.js`
  Expect: prints nothing: no cake word as a substring, as a whole word or
  inside an identifier. The eleven verbatim modules already pass all three
  (run 4 December 2026).
- Do: `node --input-type=module -e 'import { createSpring, stepSpring, LENGTH_SPRING, COLOR_SPRING } from "./app/src/motion/spring.js"; const s = createSpring(0); s.target = 1; let peak = 0; for (let i = 0; i < 600; i++) { stepSpring(s, LENGTH_SPRING, 1 / 60); peak = Math.max(peak, s.value); } const c = createSpring(0); c.target = 1; let cpeak = 0; for (let i = 0; i < 600; i++) { stepSpring(c, COLOR_SPRING, 1 / 60); cpeak = Math.max(cpeak, c.value); } console.log(s.value.toFixed(3), peak > 1, c.value.toFixed(3), cpeak <= 1);'`
  Expect: `1.000 true 1.000 true`, as sdf-cake's copy prints (run 4
  December 2026).
- Do: `node --input-type=module -e 'import { shortcutOf } from "./app/src/ui/keys.js"; import { tooltipTextOf } from "./app/src/ui/button-rules.js"; const k = (key, shiftKey = false) => shortcutOf({ altKey: false, ctrlKey: false, key, metaKey: false, shiftKey }); console.log(k("ArrowLeft", true), k("ArrowUp"), k("p"), k("ArrowRight"), tooltipTextOf({ isDisabled: true, isTouch: true, kind: "next" })[0][0]);'`
  Expect: `left null null right No next scene: this is the end`.

### Step 4: Add the scenes, their packing and their motion

All four modules are pure: none imports `three`, so Node runs them.

- `app/src/scene/layout.js`, from `cake/slots.js`: the constants of
  [Decision 11](#decisions) and the shared ones of
  [Decision 16](#decisions), and `shapeCountOf(floats)`, one more than the
  highest slot of radius above 0, as `layerCountOf()` counts.
- `app/src/scene/scenes.js`: `SCENES`, the three scenes of
  [Decision 10](#decisions), and `sceneIndexForHash(hash, scenes)`, from
  `tour/pages.js:49`: a missing or unknown hash names the first scene.
- `app/src/scene/pack.js`: `packScene(scene)`, which returns a new
  `Float32Array(SCENE_FLOATS)` in the layout of
  [Decision 11](#decisions); and `writeSceneBound(bound, floats)`, which
  writes the padded cylinder round every shape of radius above 0 into
  `bound` in place: `bottomMeters`, `radiusMeters` and `topMeters`, all 0
  when there is none.
- `app/src/motion/scene-motion.js`: `createSceneMotion(floats)`, at rest on
  a packed scene, holding one spring a float, the live `values`
  (`Float32Array`) and the live `bound`;
  `retargetSceneMotion(motion, floats, { reducedMotion })`, which under
  Reduced Motion snaps every spring and writes `values` and `bound` at
  once; and `stepSceneMotion(motion, deltaSeconds)`, which steps every
  spring, writes `values` and `bound`, and allocates nothing
  ([Decision 12](#decisions)).

- It should pack any scene into 192 floats, with unused slots at radius 0
  on a used shape's centre (Agent QA below).
- It should spring every float to a new scene's values and settle there,
  and snap under Reduced Motion (Agent QA below; Manual QA steps 3, 4 and
  11).
- It should name the scene a location hash gives (Agent QA below; Manual QA
  step 6).

**Agent QA**

- Do: `node --input-type=module -e 'import { SCENES } from "./app/src/scene/scenes.js"; import { packScene } from "./app/src/scene/pack.js"; const f = packScene(SCENES[1]); console.log(SCENES.length, f.length, f[3].toFixed(3), f[51], f[48] === f[0]);'`
  Expect: `3 192 0.035 0 true`: slot 6 copies slot 0 at radius 0.
- Do: `node --input-type=module -e 'import { SCENES } from "./app/src/scene/scenes.js"; import { packScene } from "./app/src/scene/pack.js"; import { createSceneMotion, retargetSceneMotion, stepSceneMotion } from "./app/src/motion/scene-motion.js"; const m = createSceneMotion(packScene(SCENES[0])); const to = packScene(SCENES[1]); retargetSceneMotion(m, to, { reducedMotion: false }); stepSceneMotion(m, 1 / 60); const moving = m.values[3] !== to[3]; for (let i = 0; i < 1200; i++) stepSceneMotion(m, 1 / 60); let worst = 0; for (let i = 0; i < to.length; i++) worst = Math.max(worst, Math.abs(m.values[i] - to[i])); retargetSceneMotion(m, packScene(SCENES[2]), { reducedMotion: true }); console.log(moving, worst < 1e-4, m.values[3].toFixed(3), m.bound.topMeters.toFixed(3));'`
  Expect: `true true 0.070 0.314`: still moving after one frame, settled
  after 20 seconds, then snapped to the stack, whose top is 0.245 + 0.035
  with 0.034 of padding.
- Do: `node --input-type=module -e 'import { SCENES, sceneIndexForHash } from "./app/src/scene/scenes.js"; console.log(sceneIndexForHash("#placeholder-stack", SCENES), sceneIndexForHash("#nope", SCENES), sceneIndexForHash("", SCENES));'`
  Expect: `2 0 0`.

### Step 5: Add the field and cut the cake from the shader

- `app/src/sdf/scene.js`, new: `sceneChunk`, the GLSL of
  [Decision 13](#decisions), with its array length and the shared numbers
  templated in from `scene/layout.js`; `createSceneUniforms()`; and
  `writeSceneUniforms(uniforms, motion)`, which copies `motion.values` and
  `motion.bound` into the material's own uniforms, clamps each radius at
  0, sets `shapeCount`, and allocates nothing. `sceneSeconds` is
  `main.js`'s to advance. The field bobs each shape's centre by
  [Decision 16](#decisions), unions the spheres with
  `smoothMinDistance()`, and cites
  [iq's article](https://iquilezles.org/articles/smin/) beside it. Its
  gradient is never above 1, so it never overestimates and
  `SCENE_STEP_FACTOR` is 1. The albedo and roughness weigh each shape by
  `max(SHAPE_BLEND_METERS - distance, 0)`, so a join has no seam. The
  field, the albedo and the roughness skip any slot whose radius is 0 or
  less: a zero-radius slot is still a point in the smooth union, which
  would swell a surface within the blend of it by up to a quarter of the
  blend, and could draw a one-pixel speck where a ray grazes it.
- `app/src/raymarch/fragment.js`, copied, then cut. The map, at `91a289f`:

  | Lines | What | Change |
  | --- | --- | --- |
  | `:1-37` | file and export comments | reword for a scene |
  | `:8-10` | imports of `WONKY_GRADIENT`, `cakeChunk`, `toGlslFloat` | import `sceneChunk` instead; `toGlslFloat` goes unless still used |
  | `:73-104` | constants | delete the cake's: `IRREGULARITY_STEP_FACTOR` `:78`, `WONKY_GRADIENT` `:86`, `PLATE_BUMP_EPSILON_METERS` `:92`, `AO_*` `:100-104` |
  | `:178` | `${cakeChunk}` | `${sceneChunk}` |
  | `:245-265` | `boundSpan()` | one `cylinderSpan()` round `sceneBound`, grown by the margin |
  | `:302`, `:339`, `:369` | `cakeFieldOf()` | `sceneFieldOf()` |
  | `:311-322` | `marchStepFactor()` | delete; `:817` reads `SCENE_STEP_FACTOR` |
  | `:367`, `:826` | `decorationCount` | `shapeCount` |
  | `:374-443` | `eatenFaceTermAt()`, `occlusionAt()` | delete |
  | `:454-471` | `plateBumpNormal()` | delete |
  | `:535-737` | `shadeAt()` | the layer and plate lookups at `:542-575` become one `sceneOcclusionOf()` call; `:576`, `:578`, `:585` and `:624` call the `scene*Of()` lookups; the warmed crumb `:577`, the plate's bump `:601-604`, its back-light rule `:618` and the shade tint go, with every line that only applies them |
  | `:845-859` | the flame branch | delete |
  | `:886-916` | which part is translucent | `sceneTranslucencyOf()`, `sceneThicknessOf()` for the thickness and the reach, `sceneAlbedoOf()` for the colour, and the hit's slot as the part to hide |

  The line numbers come from the inventory and a symbol search, not a
  line-by-line read: read each range before cutting it, and keep anything
  the map does not name.
- `app/src/scene/quad.js`: `:17` imports `createSceneUniforms` from
  `../sdf/scene.js`; `:52` calls it; the comments at `:36-37` name a scene.

Before writing either, check against the r187 source that a
`Float32Array(3)` still feeds a `vec3` uniform
([`WebGLUniforms.js`](https://raw.githubusercontent.com/mrdoob/three.js/r187/src/renderers/webgl/WebGLUniforms.js))
and that `sRGBTransferEOTF()` is declared for a fragment shader
([`colorspace_pars_fragment.glsl.js`](https://raw.githubusercontent.com/mrdoob/three.js/r187/src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js)).
sdf-cake already relies on both (`sdf/cake.js:522`,
`raymarch/vignette.js:99`).

- It should hold no cake symbol in any shader source, and paste all three
  chunks into one shader string (Agent QA below).
- It should compile and draw a scene's blobs, lit by the scene's lights,
  on a transparent canvas (Manual QA steps 1, 3 and 5).

**Agent QA**

- Do: `node --check app/src/sdf/scene.js; node --check app/src/raymarch/fragment.js; node --check app/src/scene/quad.js`
  Expect: prints nothing.
- Do: `grep -n -i -E 'cake|sponge|wonky|crumb|decoration' app/src/raymarch/*.js app/src/sdf/*.js app/src/scene/quad.js; grep -n -i -w -E 'eaten|topping|bite|plate|plates|layer|layers|flame|flames' app/src/raymarch/*.js app/src/sdf/*.js app/src/scene/quad.js; grep -n -E '[a-z](Eaten|Reveal|Topping|Plate|Layer|Bite|Flame)|(eaten|reveal|topping|plate|layer|bite|flame)[A-Z]|(EATEN|REVEAL|TOPPING|PLATE|LAYER|BITE|FLAME)_' app/src/raymarch/*.js app/src/sdf/*.js app/src/scene/quad.js`
  Expect: prints nothing. A cake identifier left in the GLSL fails to
  compile, and only the browser would say so.
- Do: `node --input-type=module -e 'import { raymarchFragmentShader as s } from "./app/src/raymarch/fragment.js"; console.log(s.includes("float sphereDistance("), s.includes("vec2 sceneFieldOf("), s.includes("vec4 vignetteBackdrop("), s.includes("uniform vec4 sceneParams[48]"), s.split("#include <").length - 1);'`
  Expect: `true true true true 7`: ten includes at `91a289f`, less the
  flame branch's three.

### Step 6: Rewrite the page

- `app/index.html`, copied, then:
  - `:9` the title is "Hackathon Magic".
  - `:37` the canvas's `aria-label` is "Placeholder shapes that change
    from one scene to the next, turning slowly".
  - `class="cake-arrow"` becomes `class="round-button"` (`:61`, `:75`,
    `:88`, `:110`, `:312`).
  - Deleted from `.controls`: the `.previous-track` slot (`:73-86`), both
    range inputs (`:99-108`, `:121-131`) and the Play/Pause button
    (`:132-158`). Previous and Next stay, and the icon sprites
    (`:39-59`) stay whole.
  - `.prompt` (`:171-309`) keeps one part, `data-prompt="next"`, with the
    two wordings of `:220-227`: "Right arrow key [key cap] for the next
    scene" and "Tap the right arrow for the next scene."
  - Help (`:325-359`): "Use your keyboard and mouse to explore the
    scenes."; "Left and Right go to the previous and the next scene.",
    with their key caps; the drag, pan, zoom and double-click line, with
    "the scene"; and for touch, "Tap the left and right arrows to move
    between scenes. Drag with one finger to orbit the scene, drag with two
    fingers to pan, and pinch to zoom." The Up and Down, Shift + Left and
    `p` items go.
  - Settings (`:360-424`) stay; `:407` "Sliders and buttons" becomes
    "Buttons".
  - The three `.tour-dialog`s (`:427-474`) become one
    `<dialog class="page-dialog" data-page="welcome">`: an `<h1>`
    "Hackathon Magic", an `<h2>` "Placeholder scenes, until the concept is
    chosen", the help-and-settings paragraph of `:430-451` unchanged, and
    a text button "Start".
  - Loading (`:475-867`): the `<svg class="loading-words">`
    (`:477-863`) goes ([Decision 2](#decisions)); the spinner (`:476`)
    loses `aria-hidden="true"` and gains `role="img"
    aria-label="Loading"`, because `.loading` is a `role="status"` live
    region, which announces its content, not its own label, and would
    otherwise hold nothing to announce; `:865` reads "Sorry, this
    device’s graphics can’t draw the scene."
  - The import map and the module script tag (`:23-31`) are untouched:
    `rollup.config.js` matches both strings exactly.
- `app/styles/main.css`, copied, then [Decision 18](#decisions)'s two
  deletions and three renames, and every comment that names the cake, the
  tour, a slider or the Reveal button reworded (70 lines hold such a word
  at `91a289f`).
- `app/src/main.js`, copied, then cut to this shape. The line map, at
  `91a289f`, from the inventory:
  - **Keep:** the Three.js, input, spring, uniform-budget, colour-scheme,
    lights, quad, render-scale, loading and tooltip imports; the camera,
    caption, loading, fit, turntable, zoom, pan and render-scale constants
    (`:161`, `:168-197`, `:202-204`, `:212-250`); the renderer, rig, colour
    scheme, shader compile and loading set-up (`:252-403`); the camera
    springs, view and turntable state (`:501-554`); `placeView()`,
    `panBy()`, `zoomBy()` and `offsetView()` (`:872-945`); the render
    scale, resize, drag, zoom and double-click (`:947-1036`);
    `syncHelpDialog()`, the tooltip and the Help dialog (`:1068-1075`,
    `:1109-1123`); the controls toggle (`:1153-1154`); the pan snap-back
    and `stepCameraFit()` (`:1162-1241`); and the frame loop's timing,
    turntable, colour scheme, favicon, view, render scale and loading
    parts (`:1243-1263`, `:1316-1322`, `:1325-1355`).
  - **Delete:** every import from `cake/`, `tour/`, `motion/cake-motion.js`
    and `sdf/cake.js`, and `connectSliders`, `connectPlayButton`;
    `GUESS_CAKE_RAISE_SHARE`, `DIALOG_TARGET_IDS`, `BACK_WALK_TIME_SCALE`;
    the cake's state and staging (`:405-499`); the sliders, page controls,
    eaten and reveal steps, the guess and autoplay (`:556-870`,
    `:1038-1067`, `:1142-1152`); and the frame loop's guess, autoplay,
    prompt, reveal, caption and Play lines (`:1271-1315`).
  - **Write:** `sceneIndex`, from `sceneIndexForHash(location.hash,
    SCENES)`; the scenes packed once; `motion`, from
    `createSceneMotion()`; `goToScene(index)`, which retargets the motion
    and the favicon, jumps the camera under Reduced Motion as
    `goToPage()` does (`:658`), sets the two arrows' disabled states and
    writes the hash as `writeHash()` does (`:664-677`); `goNext()` and
    `goPrevious()`, which do nothing at an end; the `hashchange` listener;
    the welcome dialog and the prompt of [Decision 17](#decisions); the
    caption, `null` while the welcome shows; `connectKeys()` with its
    seven remaining handlers; `connectSceneArrows()`; the scene clock in
    place of the flame clock (`:1264-1270`), still paused by the Help
    modal and still under Reduced Motion; and `stepSceneMotion()`,
    `writeSceneUniforms()` in place of `:1323-1324`.
  - **Adapt:** `stepCameraFit()` fits `fitSphereOfBound(motion.bound,
    sphere)`, keeps the captioned framing, and loses its guess branch;
    `transitionTimeScale`, declared at `:473` inside the deleted staging
    but read at `:1325`, goes with `BACK_WALK_TIME_SCALE`, so
    `stepCameraFit()` takes `pausedDeltaSeconds`;
    `CAKE_RAISE_SHARE` (`:166`), `cakeRaise` (`:511`) and
    `FLAME_CLOCK_WRAP_SECONDS` (`:201`) take [Decision 16](#decisions)'s
    names; the rig adds `lights.metal` and `lights.metalFill`, in the
    order `lights.js` documents; the `@fileoverview` and every comment
    that names the cake.

- It should open on the loading screen, then the first scene with the
  welcome dialog, and show each scene's caption once the dialog has gone
  (Manual QA steps 1 and 2).
- It should morph to the next or previous scene on the arrow buttons and
  the Left and Right keys, carrying on smoothly from a transition under
  way (Manual QA steps 3 and 4).
- It should disable Previous on the first scene and Next on the last,
  each with a tooltip saying why, and tint the favicon to the scene (Manual
  QA steps 2, 3 and 5).
- It should open on the scene its hash names, and follow an edited hash
  (Manual QA step 6).
- It should keep Help and Settings, the theme, the turntable, the controls
  toggle, drag, pan, zoom and Reduced Motion working as in sdf-cake (Manual
  QA steps 7 to 11).
- It should hold no slider and no cake wording, and only relative paths
  (Agent QA below).

**Agent QA**

- Do: `node --check app/src/main.js; ls app/src/*/*.js | wc -l`
  Expect: prints only `35`: with `main.js`, the page has 36 modules.
- Do: `grep -rn -i -E 'cake|sponge|wonky|crumb|slider|recipe|chocolate|type="range"' app/src app/styles app/index.html; grep -rn -i -w -E 'icing|bake|baking|tour|reveal|eaten|topping|bite|plate|plates|quiz|presentation' app/src app/styles app/index.html; grep -rn -E '[a-z](Eaten|Reveal|Topping|Plate|Layer|Bite)|(eaten|reveal|topping|plate|layer|bite)[A-Z]|(EATEN|REVEAL|TOPPING|PLATE|LAYER|BITE)_' app/src`
  Expect: prints nothing.
- Do: `grep -c -E '(href|src)="(/|https?:)' app/index.html; grep -c -E 'url\(.?(/|https?:)' app/styles/main.css; grep -c '"\./vendor/three/' app/index.html; grep -n -E 'fetch\(|new URL|import\.meta' app/src/main.js`
  Expect: `0`, `0`, `2`, then nothing: every path is relative, so the site
  works under `/hackathon-magic/`.
- Do: `awk 'length > 80 { print FILENAME ":" FNR }' app/src/*.js app/src/*/*.js app/styles/main.css app/index.html`
  Expect: the favicon's `data:` URL line in `app/index.html`; the
  OrbitControls URL at `app/src/input/view.js:23`, which no wrap can
  shorten and which sdf-cake's copy holds too; and five lines of
  `app/src/ui/keys.js`, which macOS `awk` measures in bytes, counting each
  curly quote as three, and which are within 80 characters.

### Step 7: Rewrite the docs, rules and skills [P]

- `README.md`: this repo's own two opening lines, then sdf-cake's README
  with the name, repository and homepage URLs changed, and ports 3333 and
  3334.
- `adr/001-…`, `adr/002-…`, `adr/003-…`
  ([Decision 19](#decisions)): each copied, its status line reading
  "accepted, 4 December 2026, adopted from sdf-cake's ADR 00N (accepted
  <its date>)". ADR 001 speaks of scenes that morph, not a cake that takes
  bites. ADR 002 gives the font's path as `app/vendor/fonts/quicksand/` and
  says it is preloaded, folding in ADR 003's two corrections. ADR 003 says
  its module count and byte sizes were measured in sdf-cake.
- `app/vendor/three/README.md` and `app/vendor/fonts/README.md`: one
  sentence each, saying the files came unchanged from sdf-cake on 4
  December 2026. Nothing else in `app/vendor/` is touched.
- `CLAUDE.md`, by the line numbers of sdf-cake's copy:

  | Lines | Becomes |
  | --- | --- |
  | `:20-21` | the title-case examples are "Dark Mode", "Light Mode" and "Reduced Motion" |
  | `:31-36` | the app renders interactive, animated 3D scenes; each scene is a signed distance field |
  | `:43-44` | the app opens on the first of its scenes, placeholders until the concept is chosen |
  | `:57-61`, `:518-523` | ports 3333 and 3334, beside sdf-cake on 2222 and 2223 and pureland-simulator on 1111 |
  | `:99-106`, `:141`, `:152`, `:241`, `:469` | "the cake" and its bites, sponge and styles become a scene, its shapes and its transitions |
  | `:255-257` | the built files' sizes, re-measured in Step 8 |
  | `:319` | the build prints no warning; never silence one |
  | `:545` | the example plan is `01-bootstrap-from-sdf-cake.md` |

  Three rulings are added under "What this repo is", from this plan's
  Context: a scene is a couple of hundred floats in uniform vectors of one
  fixed layout; scenes change on per-float springs and never cut; and
  every interaction is a real `<button>` or a key, never a slider. The
  minified-code rule's exception also names `app/vendor/three/README.md`,
  which agent check 4 has always needed read.
- `.claude/skills/`, 32 lines in 6 files (`feed-me` and `implement-plan`
  need none):
  - Ports: `draft-plan/SKILL.md:264-265`, `:302-303`;
    `orchestrate-plan/SKILL.md:494-495`; `orchestrate-plan/stage-frame.md:89-92`.
  - Stale paths from before sdf-cake's Rollup build, `docs/src/` and
    `npx serve docs -p 2222`, become `app/src/` and
    `npx serve app -p 3333`: `draft-plan/SKILL.md:257`, `:261`, `:265`,
    `:302`; `final-quality-check-plan/SKILL.md:54`.
  - The live site: `orchestrate-plan/SKILL.md:282`.
  - Cake examples become scene examples: `draft-plan/SKILL.md:38`, `:86`,
    `:278`, `:297`, `:318`, `:333`, `:391`, `:396`;
    `review-plan/SKILL.md:96`, `:119`; `done-plan/SKILL.md:48`, `:59`;
    `final-quality-check-plan/SKILL.md:117`;
    `orchestrate-plan/SKILL.md:91-92`, `:329`.
  - Lessons from sdf-cake's own runs stay as evidence, each reworded to
    say it was sdf-cake's and to name no cake part:
    `orchestrate-plan/SKILL.md:79`, `:345`.

- It should describe this repo, its ports and its scenes in every doc,
  rule and skill, naming sdf-cake only as the source (Agent QA below).

**Agent QA**

- Do: `grep -rn -i -E 'cake|docs/src|sponge|candle|localhost:222|-p 222' CLAUDE.md README.md adr .claude/skills app/vendor/three/README.md app/vendor/fonts/README.md | grep -v -i 'sdf-cake'`
  Expect: prints nothing: a line may say "cake" only where it names
  sdf-cake.
- Do: `grep -c -E '333[34]' CLAUDE.md README.md .claude/skills/draft-plan/SKILL.md .claude/skills/orchestrate-plan/stage-frame.md`
  Expect: no file reports `0`.
- Do: `shasum -a 256 app/vendor/three/build/*.js app/vendor/fonts/quicksand/*`
  Expect: the four checksums of Step 2, unchanged.
- Do: `awk 'length > 80 { print FILENAME ":" FNR }' README.md`
  Expect: prints nothing.

### Step 8: Install, build and run the agent checks

- `package.json` and `package-lock.json`, copied, then: the name is
  `hackathon-magic` (once in `package.json`, twice in the lockfile, `:2`
  and `:8`); the description is "Immersive Interactive Team A Hackathon,
  4th December 2026"; and `homepage`, `bugs` and `repository.url` name
  `hackathon-magic` ([Decision 20](#decisions)).
- `npm ci`, then `npm run build` twice. The build empties `docs/`, so the
  placeholder `docs/index.html` goes, and writes the site.
- `CLAUDE.md:255-257`: the sizes and longest lines of `docs/main.js` and
  `docs/shaders.js`, from `wc -c` and
  `awk '{ if (length > m) m = length } END { print m }'`, which print no
  file text, dated 4 December 2026.
- Then every check in
  [CLAUDE.md's agent checks](../../CLAUDE.md#agent-checks), on ports 3333
  and 3334, stopping each server this step started.

- It should build `docs/` deterministically, with no warning, and serve
  every file the page loads from under a sub-path (Agent QA below; Manual
  QA steps 13 and 15).

**Agent QA**

- Do: `npm ci && npm run build 2>&1 | grep -c -E '\(!\)|[Ww]arning'`
  Expect: `npm ci` reports the packages it added, then `0`: the build
  warns of nothing.
- Do: `shasum -a 256 docs/main.js docs/shaders.js; npm run build >/dev/null 2>&1; shasum -a 256 docs/main.js docs/shaders.js`
  Expect: the same two checksums both times.
- Do: `diff -rq app/vendor docs/vendor; diff -rq app/styles docs/styles; grep -c -E '(href|src)="(/|https?:)' docs/index.html; grep -c 'modulepreload" href="shaders.js"' docs/index.html`
  Expect: nothing from either `diff`, then `0` and `1`.
- Do: start `npx serve . -p 3334` in the background, then
  `for p in docs/ docs/main.js docs/shaders.js docs/styles/main.css docs/vendor/three/build/three.module.js docs/vendor/three/build/three.core.js docs/vendor/fonts/quicksand/quicksand-latin.woff2; do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3334/$p; done`,
  then stop the server.
  Expect: `200` seven times: the built site, served from the sub-path
  `/docs/`.
- Do: `git status --porcelain --ignored | grep -c -E 'node_modules|CLAUDE.md|\.claude'`
  Expect: `3`, each on a `!!` line: none of the three is tracked.

## Done when

Every Agent QA block passes, the agent checks in `CLAUDE.md` pass on ports
3333 and 3334, and the page at `http://localhost:3333/` morphs between
three placeholder scenes on Next and Previous with a clean console. The
Lead Developer's Manual QA pass is confirmed at `/done-plan`; the commit,
the push and the live check are theirs alone.

## Manual QA

**Preconditions.** From the repo root, run `npx serve app -p 3333`. Open
`http://localhost:3333/` in Chrome on a desktop, with no hash in the URL,
open the dev tools console, and hard-reload. Turn off any extension that
rewrites pages, such as Dark Reader, or use a private window.

1. **Do:** Watch the page load.
   - **Expect:** A spinner turns on the page's colour, with no words, for
     about a second, then fades to one orange-red blob, lit and turning
     slowly, under a "Hackathon Magic" dialog with a Start button. The tab's
     icon blends from white to orange-red. The console holds one
     `Fragment uniforms: N of … vectors; compiled and linked in … ms` line
     and no error or warning. Note N.
   - **Why:** A GLSL error shows only here; no agent check parses the
     shader.
2. **Do:** Click Start, then hover Previous (bottom left) and Next (bottom
   right).
   - **Expect:** The dialog fades. A caption, "Placeholder 1 of 3", sits at
     the bottom centre, and a prompt at the top says "Right arrow key ➡
     for the next scene". Previous is greyed, and says "No previous scene:
     this is the start". Next says "Next scene", with "right arrow key ➡"
     beneath.
3. **Do:** Click Next.
   - **Expect:** The blob splits into a ring of six teal and yellow blobs,
     which fly out, bounce a little and settle within about three seconds,
     with no pop, flash or empty frame. Neighbours join smoothly, their
     colours blending across the join. The caption reads "Placeholder 2 of
     3", the prompt fades, the URL ends `#placeholder-ring`, and the tab's
     icon blends to teal.
4. **Do:** Press Right, then at once Left, Left.
   - **Expect:** The blobs turn back from wherever they have reached, never
     jumping, and settle as the one blob of "Placeholder 1 of 3".
   - **Why:** A retarget must carry each spring's value and velocity.
5. **Do:** Press Right twice, wait five seconds, hover Next, press Right.
   - **Expect:** A stack of three blobs, lit from the upper right, each
     bobbing by a few millimetres, and the tab's icon blends to green. Next
     is greyed and says "No next scene: this is the end". Right does
     nothing, and Next does not bounce.
6. **Do:** Reload the page. Then change the URL's hash to
   `#placeholder-ring` and press Enter.
   - **Expect:** The page opens on the stack, with its caption and no
     welcome dialog or prompt. The edited hash morphs it to the ring.
7. **Do:** Press `h`. Read the modal. Press `t` three times. Choose
   Turntable Off, then press `x`.
   - **Expect:** The Help and Settings modal opens, and the turning and
     bobbing behind it stop. Its text speaks of scenes, never of cake or
     sliders. `t` steps the theme through Light, Dark and Auto, and the
     page and its lighting follow. After `x`, the scene no longer turns;
     Space starts it again.
8. **Do:** Press Escape, then Escape again. Then press Tab until Next has
   focus, and press Enter.
   - **Expect:** The buttons fade out, leaving the scene alone, then
     return. Every button takes focus with a visible ring, and Enter
     presses Next.
9. **Do:** Drag the scene, Shift + drag it, scroll until a blob fills the
   view, then double-click.
   - **Expect:** It orbits, pans and zooms, the surface staying smooth with
     no banding or holes, and the view resets in under half a second.
10. **Do:** Drag the window narrow and tall, then wide and short. Then open
    the dev tools' device mode as a phone in portrait, and reload.
    - **Expect:** The canvas follows its window, nothing stretches, and the
      scene stays framed above the caption. On the phone, the prompt reads
      "Tap the right arrow for the next scene", a long press on Next shows
      its tooltip with no key hint, and a tap goes on. The prompt ends
      with a full stop: "Tap the right arrow for the next scene."
11. **Do:** In the dev tools' Rendering panel, emulate
    `prefers-reduced-motion: reduce`, then click Next and Previous.
    - **Expect:** Each scene appears at once, with no springing, bobbing or
      turning.
12. **Do:** On the ring scene, with Reduced Motion off and the window
    maximised, record five seconds in the Performance panel.
    - **Expect:** Nothing to pass. Record the frame time and N from step 1
      in the Audit entry: the baseline every later scene is compared with.
      N should sit well under 224, WebGL 2's guaranteed limit.
13. **Do:** Stop the server. Run `npx serve . -p 3334` from the repo root,
    and open `http://localhost:3334/docs/` with the Network panel open.
    - **Expect:** The same app, a clean console, and no 404: the built
      site runs from a sub-path, loading `main.js`, `shaders.js`, two
      Three.js files, the stylesheet and the font.

### After the commit

14. **Do:** Run `/final-quality-check-plan`, then `/done-plan`, then commit
    and push to `main`.
    - **Expect:** One commit holds the work and the plan's move to
      `plans/done/`. `CLAUDE.md`, `.claude/` and `node_modules/` are not in
      it.
15. **Do:** After a few minutes, hard-reload
    `https://richplastow.com/hackathon-magic/`.
    - **Expect:** The app, not the placeholder page. GitHub Pages already
      publishes `main` `/docs` for this repo (read from GitHub's API, 4
      December 2026), so there is nothing to enable; a cached page can last
      ten minutes.

**Looks wrong, but isn't**

- The loading screen has no words ([Decision 2](#decisions)).
- The blobs float on the page's colour: there is no ground, as in sdf-cake,
  and their cast shadows fall behind them, barely seen.
- There is no Play/Pause or `<<` button, and Up, Down and `p` do nothing
  ([Decision 4](#decisions)).
- The prompt at the top shows only until the first change of scene.

## Audit

- **2026-12-04T08:08:11Z** — **drafted**: bootstrap plan written from an inventory of sdf-cake at `91a289f`; Decisions 1 to 8 await the Lead Developer's ruling
- **2026-12-04T08:40:25Z** — **reviewed**: no blocking issue; five fixes applied: Step 6 drops the dangling `transitionTimeScale`, the field skips zero-radius slots, the loading spinner carries the live region’s accessible name, Decision 10’s example shows the whole stack, and Decision 12 records the object-first argument order as a deliberate exception
- **2026-12-04T08:42:00Z** — **ruled**: the Lead Developer confirmed Decisions 1 to 8 as recommended; the open question and each decision’s alternative are folded out
- **2026-12-04T08:58:00Z** — **implemented**: Steps 1 to 8, run from a session opened in sdf-cake on the Lead Developer’s word, not a new hackathon-magic session as Decision 8 planned; Steps 3 to 7 by subagents. sdf-cake was clean at `91a289f`, so `cp` was used throughout. Files: the top-level files, `adr/`, `.claude/skills/`, `CLAUDE.md`, `README.md`, `package.json`, `package-lock.json`, `app/` (35 modules under `app/src/*/` plus `main.js`, `index.html`, `main.css` and the vendor files) and the built `docs/`. Every Agent QA block gives its Expect, except Step 6’s line-length check, whose Expect was corrected: it also flags the OrbitControls URL in `input/view.js:23` and five `keys.js` lines that macOS `awk` overcounts in bytes. Departures: the favicon is set from the opening scene at load, so Manual QA step 1’s blend happens; only a real change of scene ends the welcome dialog and the prompt; the albedo blends sRGB colours, then converts once to linear; `CLAUDE.md`’s built sizes are re-measured (`docs/main.js` 28,125 bytes, `docs/shaders.js` 45,350). Manual QA changed: step 5 adds the green icon and no bounce on Next, step 10 quotes the touch prompt with its full stop
- **2026-12-04T08:59:00Z** — **verified**: agent checks pass: 36 modules and `rollup.config.js` parse; no long line but the favicon `data:` URL, the inherited OrbitControls URL and the byte-counted `keys.js` lines; every `app/` file served 200 on 3333 (`/index.html` 301 to `/`), and the seven built files 200 on 3334 under `/docs/`; vendored Three.js and Quicksand checksums match in `app/` and `docs/`; two builds give the same `main.js` and `shaders.js`, with no warning, and `diff -rq` on vendor and styles prints nothing; browser not run, so the shader compile is unproven
- **2026-12-04T09:35:00Z** — **quality-checked**: Fixed: the translucent pass marched at a fixed step factor of 1, so a later scene with `SCENE_STEP_FACTOR` below 1 would step through surfaces under a translucent shape (`march()` now always steps `SCENE_STEP_FACTOR`, `raymarch/fragment.js`); the `GLAZE_*` constants and the jam IOR comment still named the cake, against Decision 16 (now `TRANSLUCENT_*`, same values); `scene/pack.js` said a union swells by a quarter of its blend, true only for two shapes (comment corrected; the full-blend padding was already right); the `index.html` sprite comment said unwired buttons draw it. `docs/` rebuilt, `CLAUDE.md` `docs/shaders.js` size re-measured (45,214 bytes). Deferred: `shapeLookOf()` runs twice a hit (a cost worth halving once a concept needs the frame time); slot offsets defined in four modules (one export from `layout.js` would do); two hex parsers in `pack.js` and `favicon-color.js`; `main.js` re-derives the known-hash test that `sceneIndexForHash()` holds; the camera keeps the caption band behind the welcome dialog, so Start does not reframe; four exports used only in their own files, as in sdf-cake. Verified fine: the per-frame path from `renderFrame()` allocates nothing; springs and the scene clock scale with elapsed time; one quad, nothing created per change of scene; resize and pixel ratio as sdf-cake’s; the field is 1-Lipschitz, so a step factor of 1 holds; no dangling selector, id, uniform or import to removed code; the shader compiles and links in headless Chrome (SwiftShader) at `/`, `/#placeholder-stack` and the built `/docs/`, 81 of 4096 fragment vectors, no console error or warning; all Agent QA lines and agent checks re-run and pass
