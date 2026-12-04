/**
 * @fileoverview
 * The tab's favicon: owns the page's `<link rel="icon">` and draws it as a
 * circle of the current colour, an SVG `data:` URL, only when
 * favicon-color.js says a redraw is due.
 */

import {
  createFaviconState,
  faviconColorOf,
  faviconHexOf,
  retargetFavicon,
  stepFavicon,
} from "./favicon-color.js";

// The circle's SVG, with the colour left to fill in: a 16 by 16 view box,
// the circle filling it.
const CIRCLE_SVG_HEAD =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'>" +
  "<circle cx='8' cy='8' r='8' fill='";
const CIRCLE_SVG_TAIL = "'/></svg>";

/** #### Connects the favicon, giving it a scene to follow
 * - The `<link>` starts white, as `index.html` sets it, so the first redraw
 *   comes only with the first change of colour.
 * @param link The page's `<link rel="icon">` element.
 * @returns `retarget(scene)`, which blends the favicon to a scene's
 *   colour, or to white for `null`; and `step(deltaSeconds)`, which the
 *   animation loop calls every frame.
 */
export const connectFavicon = (link) => {
  // The page's own `<link>` is white, the colour of a page with no scene.
  const state = createFaviconState(faviconColorOf(null));
  return {
    retarget: (scene) => retargetFavicon(faviconColorOf(scene), state),
    step: (deltaSeconds) => {
      if (!stepFavicon(deltaSeconds, state)) return;
      link.href =
        "data:image/svg+xml," +
        encodeURIComponent(
          CIRCLE_SVG_HEAD + faviconHexOf(state) + CIRCLE_SVG_TAIL,
        );
    },
  };
};
