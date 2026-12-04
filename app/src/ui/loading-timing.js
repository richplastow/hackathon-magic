/**
 * @fileoverview
 * Pure timing logic for the loading screen: how long the spinner must still
 * turn before the shader goes to the GPU, and when frames have run steadily
 * for long enough that the screen may fade. No DOM and no GPU.
 */

/** #### Returns the seconds the spinner must still turn before the compile
 * - Never negative: once the page is old enough, the wait is 0.
 * @param minSpinSeconds The least age the page must reach before the
 *   compile starts, in seconds.
 * @param nowSeconds The page's age now, in seconds.
 * @returns The seconds still to wait.
 */
export const spinWaitSecondsOf = ({ minSpinSeconds, nowSeconds }) =>
  Math.max(0, minSpinSeconds - nowSeconds);

/** #### Creates the loading screen's state, before any frame is drawn
 * @param holdSeconds How long frames must run steadily before the screen may
 *   fade, in seconds.
 * @param steadyFrameSeconds The longest frame that counts as steady, in
 *   seconds.
 * @returns The state, for stepLoading() to advance.
 */
export const createLoadingState = ({ holdSeconds, steadyFrameSeconds }) => ({
  heldSeconds: 0, // frames' own elapsed time since the steady frame
  holdSeconds,
  isFirstFrameDrawn: false,
  isSteady: false,
  steadyFrameSeconds,
});

/** #### Advances the loading state by one frame
 * - The first frame is never steady, as some GPUs stall on it.
 * - The first later frame under `steadyFrameSeconds` is the steady frame.
 *   The hold counts the elapsed seconds of the frames after it, and a slow
 *   frame in the hold neither restarts nor stops it.
 * - Allocates nothing, as it runs every frame.
 * @param state The state from createLoadingState(), changed in place.
 * @param deltaSeconds The seconds since the previous frame.
 * @returns Whether the loading screen may fade.
 */
export const stepLoading = (state, deltaSeconds) => {
  if (!state.isFirstFrameDrawn) {
    state.isFirstFrameDrawn = true;
    return false;
  }
  if (!state.isSteady) {
    state.isSteady = deltaSeconds < state.steadyFrameSeconds;
  } else {
    state.heldSeconds += deltaSeconds;
  }
  return state.isSteady && state.heldSeconds >= state.holdSeconds;
};
