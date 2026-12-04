# Immersive Interactive studio bridge, vendored

This folder holds `immersive-flexmagic.js`, the script that lets a web page
talk to an Immersive Interactive studio Experience from inside an Alchemy
Draggable: through Vuplex in the desktop player, and through the studio's
own frame in the browser. It is copied unchanged from the
`Project-Alchemy-Web-Templates` repo, `shared/immersive-flexmagic.js`, and
[ADR 004](../../../adr/004-studio-mode.md) records why. The app loads it
as a classic script before its module, in both the source site and the
single-file Studio build, and `app/src/studio/studio.js` is the only
module that reads the `ImmersiveFlexMagic` global it defines.

The file is stored as copied, so its lines exceed this repo's 80 columns;
the 80-column check skips `app/vendor/`.

## Files

- `immersive-flexmagic.js`
  - From: `Project-Alchemy-Web-Templates`, `shared/immersive-flexmagic.js`,
    at commit `3123d21` (4 December 2026)
  - Size: 7,048 bytes
  - SHA-256:
    `21a4969a3a898eaa4e13d29b4a37ee1401a651222c62ca8be47efddad00ce896`
