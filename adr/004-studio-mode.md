# ADR 004: Studio Mode, and a single-file Studio build

- **Status:** accepted, 4 December 2026
- **Decided by:** the Lead Developer, for the Immersive Interactive
  hackathon of that day

## Context

The hackathon's game runs twelve copies of this app at once, as windows in
one scene of an Immersive Interactive studio Experience, six a team, as a
proof that WebGL and raymarched SDFs work in the room. A window is an
Alchemy Draggable, which takes one `.html` file of up to 100 MB and
refuses a page that loads files from its own folder. The studio sends a
page the values of settings the page declares, and the page sends values
back, through a bridge script the `Project-Alchemy-Web-Templates` repo
provides, `shared/immersive-flexmagic.js`. The same page must keep working
on its own, on GitHub Pages.

## Decision

- **Studio Mode is a runtime mode, not a second app.** `app/src/studio/`
  holds the settings, `controls.js`, and the bridge's connection and the
  pure rules that turn the studio's values into a scene, `studio.js`.
  `src/main.js` marks `<html>` with `data-studio`, and the CSS and the
  page logic branch on that. The mode is on when the bridge finds the
  studio, or when the query string has `mode=studio`, for a test in a
  browser.
- **The window is a pure function of the studio's values.** A shared
  `gameState` atom and the window's own `stepsDone` atom choose the scene;
  the window writes only `stepsDone`, on each step completed. So a reload,
  which the studio does on every switch between edit and play mode, loses
  nothing but the hits within the step under way.
- **The bridge script is vendored**, unchanged, at
  `app/vendor/immersive/`, the repo's third approved dependency, loaded as
  a classic script before the module. Only `studio.js` reads its global.
- **A second Rollup build makes the single file.** `rollup.studio.config.js`
  bundles the app with the vendored Three.js into one chunk and writes
  `studio/index.html`, with the stylesheet, the font as a `data:` address,
  the bridge and the Controls File inline, plus `index.flexmagic.json`.
  `npm run build:studio` runs it. `studio/` is committed output, like
  `docs/`, and never edited by hand.

## Alternatives considered

- **The templates repo's own `build-single-file.js`.** It inlines classic
  scripts and stylesheets, but not an ES module with an import map, which
  Three.js needs there. Rejected: bundling first is simpler than teaching
  it modules.
- **A separate page for the studio.** Rejected: two pages drift, and the
  point is to show the one app in the room.

## Consequences

- `studio/index.html` is about 0.9 MB, most of it Three.js, well under the
  studio's limit, and it loads nothing from the network.
- The studio keeps its own copy of the Controls File per draggable and
  never re-reads the page, so a change to `controls.js` means picking the
  page again in every window. Setting names are permanent.
- The 80-column check skips `app/vendor/`, which now holds a file that is
  not this repo's.
