/**
 * @fileoverview
 * The settings the studio shows for the window, under Dynamic Message, in
 * the shape `app/vendor/immersive/immersive-flexmagic.js` turns into a
 * Controls File. Names are permanent: renaming one means picking the page
 * again in every draggable that uses it.
 */

/** #### The window's Dynamic Message settings
 * - `team` colours nothing here, but says whether a win is this window's.
 * - `gameState` is an atom expression the template owns: `boot`, `play`,
 *   `a-won` or `b-won`. The same expression in every window.
 * - `stepsDone` is the window's own int atom, 0 to 3, the only value the
 *   page writes. A different atom in every window.
 * - `showDebug` shows the bridge's state and the last values in and out.
 */
export const PAGE_CONTROLS = {
  id: "hackathon-team-a-minigame-v2",
  title: "Team Minigame",
  group: "Team Minigame",

  controls: {
    team: {
      label: "Team",
      default: "a",
      choices: { a: "Team A", b: "Team B" },
    },
    gameState: { label: "Game State", atom: "expression", valueType: "string" },
    stepsDone: { label: "Steps Done Atom", atom: "picker", valueType: "int" },
    showDebug: { label: "Show Debug", default: false },
  },
};
