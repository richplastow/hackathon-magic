/**
 * @fileoverview
 * Builds the Studio build in `studio/`: one `index.html` holding the whole
 * app, for uploading to an Alchemy Draggable in an Immersive Interactive
 * studio Experience, which takes a single `.html` file and refuses a page
 * that loads files from its own folder. Rollup bundles `app/src/main.js`
 * with the vendored Three.js, which the import map resolves in the other
 * build, into one chunk, which Terser minifies; the page then takes the
 * chunk, the stylesheet with the font as a `data:` address, the studio's
 * bridge script and the Controls File inline, in place of the tags that
 * load them. Beside it goes `index.flexmagic.json`, the Controls File on
 * its own. Run it with `npm run build:studio`.
 */

import terser from "@rollup/plugin-terser";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { PAGE_CONTROLS } from "./app/src/studio/controls.js";

const APP_DIR = resolve("app");
const STUDIO_DIR = resolve("studio");
const BRIDGE_PATH = resolve(APP_DIR, "vendor/immersive/immersive-flexmagic.js");
const FONT_PATH = resolve(
  APP_DIR,
  "vendor/fonts/quicksand/quicksand-latin.woff2",
);
const THREE_PATH = resolve(APP_DIR, "vendor/three/build/three.module.js");
// The stylesheet's address for the font, and the tags the source page
// loads its parts with, each replaced by the part itself.
const FONT_URL = 'url("../vendor/fonts/quicksand/quicksand-latin.woff2")';
const STYLESHEET_TAG = '<link rel="stylesheet" href="styles/main.css" />';
const BRIDGE_TAG =
  '<script src="vendor/immersive/immersive-flexmagic.js"></script>';
const SOURCE_SCRIPT_TAG = '<script type="module" src="src/main.js"></script>';
// The tags the page no longer needs: the font's preload and the import map.
const PRELOAD_PATTERN = /\n\s*<link\s+rel="preload"[\s\S]*?\/>/;
const IMPORT_MAP_PATTERN = /\n\s*<script type="importmap">[\s\S]*?<\/script>/;
// Text that ends an inline script or stylesheet early, or that a browser
// treats specially inside a script.
const UNSAFE_IN_SCRIPT = ["</script", "<!--"];
const UNSAFE_IN_STYLE = ["</style"];
// A `src` or `href` that still loads a local file: one with no scheme, so
// neither a full address nor a `data:` one, and not a fragment.
const LOCAL_LOAD_PATTERN = /\s(?:src|href)="(?!(?:[a-z][a-z0-9+.-]*:|#))/i;
const LOCAL_LOAD_CONTEXT_LENGTH = 80;
const JSON_INDENT = 2;

// The bridge script's source, which goes into the page, and the Controls
// File it makes from the settings. The script is a classic script with a
// CommonJS export, which this module package cannot `require`, so it runs
// in its own context, given the `module` it exports through.
const bridgeSource = readFileSync(BRIDGE_PATH, "utf8");
const bridgeContext = { module: { exports: {} } };
runInNewContext(bridgeSource, bridgeContext, { filename: BRIDGE_PATH });
const schema = bridgeContext.module.exports.toSchema(PAGE_CONTROLS);

/** Replaces the one occurrence of `from` in `text` with `to`, taken as it
 * is, with no replacement patterns. Throws when `from` is missing. */
const replaceOnce = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`The page has no ${from}`);
  return text.replace(from, () => to);
};

/** Throws when a part holds text that would break the tag it goes in. */
const checkInline = (name, text, unsafeTexts) => {
  for (const unsafe of unsafeTexts) {
    if (text.includes(unsafe)) {
      throw new Error(`The ${name} holds ${unsafe}, so it cannot go inline`);
    }
  }
};

/** Returns the Studio page: the source page with its parts inline. Throws
 * when the source page lacks a tag it expects, when a part cannot go
 * inline, or when the page would still load a local file. */
const studioPageOf = (code) => {
  const font = readFileSync(FONT_PATH).toString("base64");
  const css = replaceOnce(
    readFileSync(resolve(APP_DIR, "styles/main.css"), "utf8"),
    FONT_URL,
    `url("data:font/woff2;base64,${font}")`,
  );
  const json = JSON.stringify(schema);
  checkInline("bundle", code, UNSAFE_IN_SCRIPT);
  checkInline("bridge script", bridgeSource, UNSAFE_IN_SCRIPT);
  checkInline("Controls File", json, UNSAFE_IN_SCRIPT);
  checkInline("stylesheet", css, UNSAFE_IN_STYLE);

  let html = readFileSync(resolve(APP_DIR, "index.html"), "utf8");
  if (!PRELOAD_PATTERN.test(html) || !IMPORT_MAP_PATTERN.test(html)) {
    throw new Error("app/index.html has no font preload or no import map");
  }
  html = html.replace(PRELOAD_PATTERN, "").replace(IMPORT_MAP_PATTERN, "");
  html = replaceOnce(html, STYLESHEET_TAG, `<style>\n${css}\n    </style>`);
  html = replaceOnce(
    html,
    BRIDGE_TAG,
    `<script type="application/json" id="flexmagic">${json}</script>\n` +
      `    <script>\n${bridgeSource}\n    </script>`,
  );
  html = replaceOnce(
    html,
    SOURCE_SCRIPT_TAG,
    `<script type="module">\n${code}\n    </script>`,
  );
  const local = LOCAL_LOAD_PATTERN.exec(html);
  if (local !== null) {
    const context = html.slice(
      local.index,
      local.index + LOCAL_LOAD_CONTEXT_LENGTH,
    );
    throw new Error(`The Studio page still loads a local file: ${context}`);
  }
  return html;
};

/** A plugin that resolves `three` to the vendored build, so it is bundled,
 * then writes the page from the one chunk instead of emitting it. */
const studioPage = () => ({
  name: "studio-page",
  resolveId: (source) => (source === "three" ? THREE_PATH : null),
  generateBundle(_options, bundle) {
    const outputs = Object.values(bundle);
    if (outputs.length !== 1 || outputs[0].type !== "chunk") {
      throw new Error("The Studio build must be one chunk");
    }
    const [chunk] = outputs;
    const page = studioPageOf(chunk.code);
    delete bundle[chunk.fileName];
    mkdirSync(STUDIO_DIR, { recursive: true });
    writeFileSync(resolve(STUDIO_DIR, "index.html"), page);
    writeFileSync(
      resolve(STUDIO_DIR, "index.flexmagic.json"),
      `${JSON.stringify(schema, null, JSON_INDENT)}\n`,
    );
  },
});

export default {
  input: resolve(APP_DIR, "src/main.js"),
  output: {
    dir: STUDIO_DIR,
    entryFileNames: "bundle.js",
    format: "es",
  },
  plugins: [terser(), studioPage()],
};
