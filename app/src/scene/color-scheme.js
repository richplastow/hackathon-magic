/**
 * @fileoverview
 * The colour scheme: its mode, System, Light or Dark, kept in
 * `localStorage`, and the lighting blend towards it. Pure maths and storage
 * helpers with no Three.js, so node can run them.
 */

// The `localStorage` key that holds the colour scheme's mode.
export const COLOR_SCHEME_STORAGE_KEY = "hackathon-magic-color-scheme";

// The modes, in the order the cycle visits them: System follows the
// operating system's `prefers-color-scheme`, and Light and Dark override it.
const COLOR_SCHEME_MODES = ["system", "light", "dark"];

// How long a switch of scheme takes to fade the lights, in seconds.
export const COLOR_SCHEME_TRANSITION_SECONDS = 0.3;

/** #### Steps the lighting blend one frame towards its scheme
 * - Moves linearly, at the rate of a full 0 to 1 over
 *   `COLOR_SCHEME_TRANSITION_SECONDS`, and never overshoots.
 * @param blend The blend now, 0 for Dark Mode to 1 for Light Mode.
 * @param deltaSeconds The time elapsed since the last frame, in seconds.
 * @param isLight Whether the page is in Light Mode.
 * @returns The blend after the step, from 0 to 1.
 */
export const stepColorSchemeBlend = (blend, deltaSeconds, isLight) => {
  const step = deltaSeconds / COLOR_SCHEME_TRANSITION_SECONDS;
  return isLight ? Math.min(blend + step, 1) : Math.max(blend - step, 0);
};

/** #### Tells whether a mode lights the page as Light Mode
 * @param mode The mode, `"system"`, `"light"` or `"dark"`.
 * @param prefersDark Whether the operating system prefers a dark scheme,
 *   which only System follows.
 * @returns True for Light Mode.
 */
export const isLightSchemeOf = (mode, prefersDark) =>
  mode === "system" ? !prefersDark : mode === "light";

/** #### Reads the colour scheme's mode from storage
 * - Takes a function that returns the storage, so a browser that throws on
 *   the access, as one blocking site data does, is reached inside the
 *   `try`.
 * - Falls back to `"system"` when the storage is unavailable, throws,
 *   holds nothing or holds any other value. Logs nothing, as an
 *   unavailable store is a designed case.
 * @param getStorage A function that returns the storage, such as
 *   `() => localStorage`.
 * @returns The mode, `"system"`, `"light"` or `"dark"`.
 */
export const loadColorSchemeMode = (getStorage) => {
  try {
    const stored = getStorage().getItem(COLOR_SCHEME_STORAGE_KEY);
    return COLOR_SCHEME_MODES.includes(stored) ? stored : "system";
  } catch {
    return "system";
  }
};

/** #### Gives the mode after another in the cycle
 * - Runs System, Light, Dark, then System again.
 * @param mode The mode now, `"system"`, `"light"` or `"dark"`.
 * @returns The next mode.
 */
export const nextColorSchemeMode = (mode) =>
  COLOR_SCHEME_MODES[
    (COLOR_SCHEME_MODES.indexOf(mode) + 1) % COLOR_SCHEME_MODES.length
  ];

/** #### Writes the colour scheme's mode to storage
 * - Takes a function that returns the storage, as loadColorSchemeMode()
 *   does. Logs nothing on a failure.
 * @param getStorage A function that returns the storage, such as
 *   `() => localStorage`.
 * @param mode The mode to keep, `"system"`, `"light"` or `"dark"`.
 * @returns False if the write failed, so the cycle carries on for the
 *   session only.
 */
export const saveColorSchemeMode = (getStorage, mode) => {
  try {
    getStorage().setItem(COLOR_SCHEME_STORAGE_KEY, mode);
    return true;
  } catch {
    return false;
  }
};
