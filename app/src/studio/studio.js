/**
 * @fileoverview
 * Studio Mode: the app as one window in an Immersive Interactive studio
 * Experience, twelve to a scene in a two-team race. The studio's bridge,
 * app/vendor/immersive/immersive-flexmagic.js, sends the window the values
 * of its Dynamic Message settings, `PAGE_CONTROLS`, and the window sends
 * back the steps its player has done. The window is a pure function of two
 * of those values, a shared `gameState` atom and its own `stepsDone` atom,
 * so it survives a reload. The helpers that read the values and choose a
 * scene are pure, so Node can run them.
 */

import { PAGE_CONTROLS } from "./controls.js";

/** The game states the template sets: before Start, and while playing. A
 * team's win is `a-won` or `b-won`. */
export const BOOT_STATE = "boot";
export const PLAY_STATE = "play";
/** The steps a player does: an object knocked down on each step scene. */
export const STEPS = 3;

/** The caption of a studio window while no game is under way. */
export const WAITING_CAPTION = {
  title: "Get ready...",
  beats: [{ text: "to save Father Chris-mas" }],
};
/** The caption of a studio window whose Steps Done atom is not picked. */
export const NOT_WIRED_CAPTION = {
  title: "Not wired",
  beats: [{ text: "No Steps Done atom is picked for this window." }],
};

// A win's game state: the team's letter, then `-won`.
const WINNER_PATTERN = /^([ab])-won$/;

/** #### Connects the studio's bridge, and tells whether this is Studio Mode
 * - Call it as the page loads, before any `await`: the studio sends the
 *   values once when the page has loaded, then only when they change, so a
 *   late connection misses them. The latest values are kept in `state`,
 *   and `onChange` takes the one listener told of each change, which may
 *   be set later.
 * - Studio Mode is on when the bridge finds the studio, which defines
 *   `window.vuplex`, at once or on `vuplexready`, or when the query string
 *   has `mode=studio`, for a test in a normal browser. There, `state`,
 *   `team`, `steps` and `debug` in the query string stand in for the
 *   studio's values, as `?mode=studio&state=play&team=b&steps=2`, and
 *   `debug=true` shows the debug panel, hidden by default.
 * - Reads the `ImmersiveFlexMagic` global the vendored bridge defines, the
 *   only place that does; with no bridge loaded, nothing is sent.
 * @param searchParams The page's query string, as `URLSearchParams`.
 * @returns `debugText`, giving the bridge's state and the last values in
 *   and out as lines, with `extra` lines appended; `isEmbedded`, telling
 *   whether the studio itself holds the page, rather than a browser with
 *   `mode=studio`; `isStudio`, telling whether Studio Mode is on;
 *   `onChange`, taking the listener; `send`,
 *   which writes the steps done and sends every value to the studio; and
 *   `state`, the latest values: `gameState`, `showDebug`, `stepsDone`,
 *   `null` while no atom is picked, and `team`.
 */
export const connectStudio = ({ searchParams }) => {
  const bridge = globalThis.ImmersiveFlexMagic ?? null;
  const state = {
    ...defaultsOf(PAGE_CONTROLS),
    gameState: BOOT_STATE,
    stepsDone: 0,
  };
  const debug = {
    bridge: bridge === null ? "no bridge script" : "waiting",
    lastIn: null,
    lastOut: null,
    received: 0,
    source: "defaults",
  };
  let isStudio =
    searchParams.get("mode") === "studio" || globalThis.vuplex !== undefined;
  let listener = () => {};

  const apply = (values, source) => {
    Object.assign(state, studioStateOf(values, state));
    debug.lastIn = values;
    debug.source = source;
    listener();
  };

  // The query string's values, those it has, stand in for the studio's.
  const queryValues = Object.entries({
    gameState: searchParams.get("state"),
    showDebug: searchParams.get("debug"),
    stepsDone: searchParams.get("steps"),
    team: searchParams.get("team"),
  }).filter(([, value]) => value !== null);
  if (queryValues.length > 0) {
    apply(Object.fromEntries(queryValues), "query string");
  }

  bridge?.connect({
    onReady: () => {
      debug.bridge = "ready";
      if (globalThis.vuplex !== undefined) isStudio = true;
      listener();
    },
    onValues: (values) => {
      debug.received += 1;
      apply(values, "studio");
    },
  });

  return {
    debugText: (extra) =>
      [
        `bridge: ${debug.bridge}  received: ${debug.received}  ` +
          `from: ${debug.source}`,
        `team: ${state.team}  gameState: ${JSON.stringify(state.gameState)}` +
          `  stepsDone: ${JSON.stringify(state.stepsDone)}`,
        ...extra,
        `last in:  ${JSON.stringify(debug.lastIn)}`,
        `last out: ${JSON.stringify(debug.lastOut)}`,
      ].join("\n"),
    isEmbedded: () => globalThis.vuplex !== undefined,
    isStudio: () => isStudio,
    onChange: (onChange) => {
      listener = onChange;
    },
    send: (stepsDone) => {
      state.stepsDone = stepsDone;
      // Every value goes, as the studio replaces the whole set; it ignores
      // the expression and writes the picker into its atom.
      const values = { ...state };
      debug.lastOut = { ...values, sent: bridge?.send(values) ?? false };
    },
    state,
  };
};

/** #### Reads the values the studio sends into a new state
 * - A value of the wrong kind never breaks the page: an unknown team is
 *   `a`, the game state is lower-cased and trimmed, and the steps done are
 *   rounded and clamped to 0 to `STEPS`. A picker with no atom chosen
 *   arrives as `null`, which is kept, so the window can say so.
 * - Pure: reads only its arguments, so Node can run it.
 * @param values The values, keyed by setting name; any may be missing.
 * @param state The state before, which a missing value keeps.
 * @returns The state after.
 */
export const studioStateOf = (values, state) => {
  const next = { ...state };
  if ("team" in values) next.team = values.team === "b" ? "b" : "a";
  if ("gameState" in values) {
    next.gameState = String(values.gameState ?? "")
      .trim()
      .toLowerCase();
  }
  if ("stepsDone" in values) {
    const stepsDone = Math.round(Number(values.stepsDone) || 0);
    next.stepsDone =
      values.stepsDone === null || values.stepsDone === undefined
        ? null
        : Math.max(0, Math.min(STEPS, stepsDone));
  }
  if ("showDebug" in values) {
    next.showDebug = values.showDebug === true || values.showDebug === "true";
  }
  return next;
};

/** #### Chooses the scene a studio state means
 * - A win shows the star to the winning team and the cross to the other;
 *   a game not under way shows the first scene; a game under way shows the
 *   scene the steps done have reached, up to the tick.
 * - Pure: reads only its arguments, so Node can run it.
 * @param state The state, as studioStateOf() gives it.
 * @param indices `crossIndex`, `starIndex` and `tickIndex`, the result
 *   scenes' indices in `SCENES`.
 * @returns The scene's index.
 */
export const studioSceneIndexOf = (
  state,
  { crossIndex, starIndex, tickIndex },
) => {
  const winner = winnerOf(state.gameState);
  if (winner !== null) return winner === state.team ? starIndex : crossIndex;
  if (state.gameState !== PLAY_STATE) return 0;
  return Math.min(state.stepsDone ?? 0, tickIndex);
};

/** #### Names the team a game state says has won
 * @param gameState The game state, such as `a-won`.
 * @returns `"a"`, `"b"`, or `null` when no team has won.
 */
export const winnerOf = (gameState) =>
  WINNER_PATTERN.exec(gameState)?.[1] ?? null;

/** Gives each setting's `default`, leaving out the atoms, which have
 * none. */
const defaultsOf = (page) =>
  Object.fromEntries(
    Object.entries(page.controls).flatMap(([id, control]) =>
      control.default === undefined ? [] : [[id, control.default]],
    ),
  );
