# ADR 003: Bundle the app with Rollup and Terser

- **Status:** accepted, 4 December 2026, adopted from sdf-cake’s ADR 003
  (accepted 29 November 2026)
- **Decided by:** the Lead Developer, who approved the build and its two dev
  dependencies on 29 November 2026. It overrules CLAUDE.md’s founding “no
  build step” rule.

## Context

sdf-cake’s app had 51 source modules (535,101 bytes, comments included,
measured in sdf-cake), so a cold load there made 51 module requests in
waterfalls of imports, besides the
stylesheet, the font and two Three.js files. GitHub Pages serves over HTTP/2
with `cache-control: max-age=600`.

## Decision

Rollup bundles `app/src/main.js` into two Terser-minified files in `docs/`,
`main.js` and `shaders.js`, with `three` external so it still loads through
the import map. The shaders are a parallel chunk, which the built
`index.html` preloads. `app/` is the source site, served unbuilt in
development; `docs/` is pure, committed build output, which GitHub Pages
publishes. Installed: `rollup` 4.69.0 and `@rollup/plugin-terser`
1.0.2, locked in `package-lock.json`.

## Alternatives considered

- **List every module as a
  [`<link rel="modulepreload">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload),
  with no build.** Needs no dependency, but ships every comment, and the
  list drifts from the imports. Rejected by the Lead Developer.
- **Stay as is.** Rejected: dozens of requests are the slowest part of a
  cold load.

## Consequences

- `docs/` is committed output, never edited by hand. The vendored files
  exist twice, in `app/vendor/` and `docs/vendor/` (860 KB each, measured
  in sdf-cake).
- The two files have fixed names, so for up to 10 minutes after a deploy a
  cached file may meet a fresh one. Left open for the Lead Developer.
- `node_modules/` is git-ignored: 9.9 MB in sdf-cake. npm’s registry (GitHub,
  United States) is used only when installing.
