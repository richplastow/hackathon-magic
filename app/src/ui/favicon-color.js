/**
 * @fileoverview
 * The favicon's colour logic: which colour a scene gives it, and a blend
 * between colours that says when a redraw is due. Pure, with no DOM, so
 * Node can run it, and stepFavicon() allocates nothing, so it is safe on
 * the per-frame path.
 */

// How long the favicon takes to blend to a new colour, in seconds.
export const FAVICON_BLEND_SECONDS = 0.6;
// The most redraws the favicon takes, per second: browsers repaint the tab
// on every change.
export const FAVICON_MAX_REDRAWS_PER_SECOND = 10;

// The colour on a page with no scene, as an sRGB `#rrggbb` string.
const NO_SCENE_HEX = "#ffffff";
// The sRGB `#rrggbb` string's channel width, in hex digits, and the radix.
const CHANNEL_HEX_DIGITS = 2;
const HEX_RADIX = 16;

/** #### Gives the favicon's colour for a scene, as sRGB `#rrggbb`
 * - The colour of the scene's first shape.
 * - `null`, for a page with no scene, gives white.
 * @param scene A scene from `SCENES`, or `null`.
 * @returns An sRGB `#rrggbb` string.
 */
export const faviconColorOf = (scene) =>
  scene === null ? NO_SCENE_HEX : scene.shapes[0].color;

/** #### Creates the favicon's blend state, settled on a colour
 * - `isDirty` is true while a redraw is owed, and `sinceDrawSeconds` counts
 *   from the last redraw.
 * @param hex An sRGB `#rrggbb` string.
 * @returns The state, its fields in A-Z order, for stepFavicon().
 */
export const createFaviconState = (hex) => {
  const [r, g, b] = channelsOf(hex);
  return {
    fromB: b,
    fromG: g,
    fromR: r,
    isDirty: false,
    progress: 1,
    sinceDrawSeconds: 0,
    toB: b,
    toG: g,
    toR: r,
  };
};

/** #### Gives the colour the favicon shows now, as sRGB `#rrggbb`
 * - Allocates a string, so call it only when stepFavicon() returns true.
 * @param state The state, as createFaviconState() made it.
 * @returns An sRGB `#rrggbb` string, rounded to whole channels.
 */
export const faviconHexOf = (state) =>
  "#" +
  [
    state.fromR + (state.toR - state.fromR) * state.progress,
    state.fromG + (state.toG - state.fromG) * state.progress,
    state.fromB + (state.toB - state.fromB) * state.progress,
  ]
    .map((channel) =>
      Math.round(channel)
        .toString(HEX_RADIX)
        .padStart(CHANNEL_HEX_DIGITS, "0"),
    )
    .join("");

/** #### Starts a blend to a new colour, from the colour now shown, in place
 * @param hex The new colour, an sRGB `#rrggbb` string.
 * @param state The state, as createFaviconState() made it.
 */
export const retargetFavicon = (hex, state) => {
  const [r, g, b] = channelsOf(hex);
  const { progress } = state;
  state.fromR += (state.toR - state.fromR) * progress;
  state.fromG += (state.toG - state.fromG) * progress;
  state.fromB += (state.toB - state.fromB) * progress;
  state.toR = r;
  state.toG = g;
  state.toB = b;
  state.progress = 0;
  state.isDirty = true;
};

/** #### Advances the blend by one frame, in place
 * - Keeps `isDirty` until a redraw at full progress, so the final colour
 *   is always drawn.
 * - Allocates nothing.
 * @param deltaSeconds The time since the last frame, in seconds.
 * @param state The state, as createFaviconState() made it.
 * @returns True when a redraw is due: the colour has changed, and at least
 *   `1 / FAVICON_MAX_REDRAWS_PER_SECOND` has passed since the last.
 */
export const stepFavicon = (deltaSeconds, state) => {
  state.sinceDrawSeconds += deltaSeconds;
  if (state.progress < 1) {
    state.progress = Math.min(
      state.progress + deltaSeconds / FAVICON_BLEND_SECONDS,
      1,
    );
  }
  if (
    !state.isDirty ||
    state.sinceDrawSeconds < 1 / FAVICON_MAX_REDRAWS_PER_SECOND
  ) {
    return false;
  }
  state.sinceDrawSeconds = 0;
  state.isDirty = state.progress < 1;
  return true;
};

// Gives an sRGB `#rrggbb` string's red, green and blue, each 0 to 255.
const channelsOf = (hex) => [
  parseInt(hex.slice(1, 3), HEX_RADIX),
  parseInt(hex.slice(3, 5), HEX_RADIX),
  parseInt(hex.slice(5, 7), HEX_RADIX),
];
