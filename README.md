# Hackathon Magic

Immersive Interactive Team A Hackathon, 4th December 2026

Animated 3D scenes rendered with signed distance functions, bootstrapped from
[sdf-cake](https://github.com/richplastow/sdf-cake)

- version: 0.0.1
- license: MIT
- author: Rich Plastow
- repository: <https://github.com/richplastow/hackathon-magic>
- homepage: <https://richplastow.com/hackathon-magic/>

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
