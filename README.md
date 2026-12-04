# Hackathon Magic

Immersive Interactive Team A Hackathon, 4th December 2026

Animated 3D scenes rendered with signed distance functions, bootstrapped from
[sdf-cake](https://github.com/richplastow/sdf-cake)

- version: 0.0.1
- license: MIT
- author: Rich Plastow
- repository: <https://github.com/richplastow/hackathon-magic>
- homepage: <https://richplastow.com/hackathon-magic/>

## The game

Three steps, each an object to knock down with magic snowballs: a
Christmas pudding, a snowman and the blobby snowman. A step's caption asks
for a tap after a couple of seconds; the first press on the scene dismisses
it and starts play. From then on, pressing and holding the scene charges a
snowball at the bottom right, which grows to full size in two seconds, and
letting go throws it in a gentle arc at the centre of the view, where it
vanishes after two seconds. A snowball that hits a part of the object
strikes it: a big snowball, charged three quarters or more, knocks the
part away; a small one, a quarter or less, halves a whole part and knocks
away a halved one; one between knocks away a halved part, and a whole one
on a coin toss, else halves it. The rest close up on the axis; when the
last part goes, the next step comes. The pudding is one part, the snowman
two and the blobby snowman three. In Studio Mode each object waits far off
until play starts, then comes in swaying, so a throw must be timed.

## Usage

To run `index.html` locally, you'll need to use a web server:

```bash
open http://localhost:3333
npx serve app -p 3333
```

Use `ctrl+c` to stop the server.

## Build

`app/` is the source site, which runs unbuilt as above. `docs/` is the built
site that GitHub Pages publishes: Rollup and Terser bundle `app/src/` into
`docs/main.js` and `docs/shaders.js`, and the build copies the rest of the
site beside them. Never edit `docs/` by hand. To rebuild it, from the repo
root:

```bash
npm install
npm run build
open http://localhost:3334
npx serve docs -p 3334
```

[ADR 003](adr/003-rollup-build.md) records why.

## Studio Mode

The app also runs as a window in an Immersive Interactive studio
Experience, twelve to a scene in a two-team race: Studio Mode. There the
studio's values choose the scene, each step completed sends the steps done
back, the Menu button and both arrows go, so only the game moves a window
on, the caption grows, the scene fills the window, holding still with no
turntable, drag or zoom, the page is always in Dark Mode, and each change
of scene runs slowly. To try it in a browser, where a dark blue stands in
for the studio's scene, add `mode=studio` to the address, with the
studio's values after it:
`http://localhost:3333/?mode=studio&state=play&team=b&steps=2`, where
`state` is `boot`, `play`, `a-won` or `b-won`, and `debug=true` shows the
debug panel, hidden by default.

The studio takes one `.html` file, so a second build inlines everything,
Three.js included, into `studio/index.html`, with the Controls File beside
it as `studio/index.flexmagic.json`. Like `docs/`, `studio/` is committed
and never edited by hand:

```bash
npm run build:studio
```

[ADR 004](adr/004-studio-mode.md) records why.
