/**
 * @fileoverview
 * The adaptive render scale: a pure controller that keeps the frame time
 * between about 28 and about 55 fps by lowering the drawing buffer's
 * pixels per CSS pixel when frames are slow, as far as a tenth of a pixel,
 * and raising it, as a trial, when they hold at 55 fps or better. It
 * imports nothing and touches no renderer, so Node can run it, and it
 * allocates nothing after its state is made.
 */

// The frame time at and under which the scale may rise, in seconds: 55 fps,
// a margin under the display's 60 fps, as a frame never comes faster than
// the display.
const FAST_FRAME_SECONDS = 1 / 55;
// The time constant of the frame time's exponential moving average, in
// seconds.
const FRAME_TIME_SMOOTHING_SECONDS = 0.5;
// The longest frame time that counts, in seconds, so one hitch, as a first
// draw or a tab coming back, cannot spike the average.
const MAX_MEASURED_FRAME_SECONDS = 0.25;
// How long a raise pauses after a failed trial, in seconds.
const RAISE_BACKOFF_SECONDS = 30;
// How long the frame time must stay fast before the scale rises, in
// seconds.
const RAISE_HOLD_SECONDS = 3;
// The share of the computed lower scale that a drop takes, unitless, so
// every drop is at least a tenth and lands over 30 fps rather than on it.
const RENDER_SCALE_MARGIN = 0.9;
// What a raise multiplies the scale by, unitless.
const RENDER_SCALE_RAISE_FACTOR = 1.1;
// How long the controller waits after a change, and at the start, before
// it judges, in seconds.
const RENDER_SCALE_SETTLE_SECONDS = 0.5;
// The frame time past which the scale drops, in seconds: 28 fps, a margin
// under the 30 fps aimed at, so a web view that caps frames at 30 fps,
// whose frame times jitter about a thirtieth, never reads as slow and
// drops the scale for nothing. The drop itself aims at 30 fps.
const SLOW_FRAME_SECONDS = 1 / 28;
const TARGET_FRAME_SECONDS = 1 / 30;

/** The least render scale, in drawing-buffer pixels per reference CSS
 * pixel: a tenth, so a 500 pixel studio window draws 50 pixels across, as
 * a frame rate in the room counts for more than detail. */
export const MIN_RENDER_SCALE = 0.1;
/** The render scale the app starts at, in pixels per reference CSS pixel. */
export const START_RENDER_SCALE = 1;

/** #### Creates the zoom state, which remembers the reference ratio
 * - The reference ratio is the lowest `devicePixelRatio` seen, taken as the
 *   ratio at 100 % browser zoom. The CSS pixel at that ratio is the
 *   reference CSS pixel, which the render scale's units count.
 * @param ratio The device pixel ratio at load.
 * @returns The state, for stepLowestRatio().
 */
export const createZoomState = (ratio) => ({ lowestRatio: ratio });

/** #### Lowers the reference ratio to a new low, in place
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param ratio The device pixel ratio now.
 * @param state The state, as createZoomState() made it.
 * @returns The factor `ratio / previous` to multiply the render scale by
 *   when the ratio is a new low, so a zoom out keeps the same share of the
 *   device's pixels, else 1.
 */
export const stepLowestRatio = (ratio, state) => {
  if (ratio >= state.lowestRatio) return 1;
  const factor = ratio / state.lowestRatio;
  state.lowestRatio = ratio;
  return factor;
};

/** #### Gives the render scale's ceiling
 * @param lowestRatio The reference ratio, as the zoom state holds it.
 * @param maxRatio The cap, in drawing-buffer pixels per reference CSS pixel.
 * @returns The smaller of the two, in pixels per reference CSS pixel.
 */
export const renderScaleCeilingOf = (lowestRatio, maxRatio) =>
  Math.min(lowestRatio, maxRatio);

/** #### Gives the pixel ratio to draw at, per actual CSS pixel
 * @param lowestRatio The reference ratio, as the zoom state holds it.
 * @param ratio The device pixel ratio now.
 * @param scale The render scale, in pixels per reference CSS pixel.
 * @returns The ratio that `renderer.setPixelRatio()` takes.
 */
export const drawnPixelRatioOf = (lowestRatio, ratio, scale) =>
  (scale * ratio) / lowestRatio;

/** #### Creates the controller's state, already settling
 * - `trialFromScale` is 0 when no raise is on trial, and
 *   `smoothedFrameSeconds` is 0 until a frame has been measured.
 * @param scale The starting render scale, in pixels per reference CSS
 *   pixel.
 * @returns The state, its fields in A-Z order, for stepRenderScale().
 */
export const createRenderScaleState = (scale) => ({
  backoffSeconds: 0,
  holdSeconds: 0,
  scale,
  settleSeconds: RENDER_SCALE_SETTLE_SECONDS,
  smoothedFrameSeconds: 0,
  trialFromScale: 0,
});

/** #### Steps the render scale by one frame, in place
 * - Clamps the frame time, smooths it, and counts the backoff and settle
 *   timers down, every frame.
 * - Brings a scale above the ceiling down to it at once.
 * - Judges only once settled: reverts a failed raise, lowers the scale
 *   from the square root of the frame-time ratio, as the cost goes with
 *   the square of the scale, and raises it after the hold.
 * - Any change to the scale restarts settling and the average.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param state The state, as createRenderScaleState() made it.
 * @param ceiling The greatest render scale, in pixels per reference CSS
 *   pixel.
 * @param deltaSeconds The time since the last frame, in seconds.
 * @returns The same state, with `scale` the render scale to draw at.
 */
export const stepRenderScale = (state, ceiling, deltaSeconds) => {
  const seconds = Math.min(deltaSeconds, MAX_MEASURED_FRAME_SECONDS);
  state.smoothedFrameSeconds =
    state.smoothedFrameSeconds === 0
      ? seconds
      : state.smoothedFrameSeconds +
        Math.min(seconds / FRAME_TIME_SMOOTHING_SECONDS, 1) *
          (seconds - state.smoothedFrameSeconds);
  state.backoffSeconds = Math.max(state.backoffSeconds - seconds, 0);
  state.settleSeconds = Math.max(state.settleSeconds - seconds, 0);

  if (state.scale > ceiling) {
    state.trialFromScale = 0;
    return changeScale(state, ceiling);
  }
  if (state.settleSeconds > 0) return state;

  if (state.trialFromScale > 0) {
    if (state.smoothedFrameSeconds > FAST_FRAME_SECONDS) {
      state.backoffSeconds = RAISE_BACKOFF_SECONDS;
      const revertTo = state.trialFromScale;
      state.trialFromScale = 0;
      return changeScale(state, revertTo);
    }
    state.trialFromScale = 0;
  }

  if (state.smoothedFrameSeconds > SLOW_FRAME_SECONDS) {
    return changeScale(
      state,
      Math.max(
        state.scale *
          Math.sqrt(TARGET_FRAME_SECONDS / state.smoothedFrameSeconds) *
          RENDER_SCALE_MARGIN,
        MIN_RENDER_SCALE,
      ),
    );
  }

  if (state.smoothedFrameSeconds <= FAST_FRAME_SECONDS) {
    state.holdSeconds += seconds;
  } else {
    state.holdSeconds = 0;
  }
  if (
    state.holdSeconds >= RAISE_HOLD_SECONDS &&
    state.backoffSeconds <= 0 &&
    state.scale < ceiling
  ) {
    state.trialFromScale = state.scale;
    return changeScale(
      state,
      Math.min(state.scale * RENDER_SCALE_RAISE_FACTOR, ceiling),
    );
  }
  return state;
};

// Sets the scale, and restarts the hold, the settling and the average.
const changeScale = (state, scale) => {
  state.holdSeconds = 0;
  state.scale = scale;
  state.settleSeconds = RENDER_SCALE_SETTLE_SECONDS;
  state.smoothedFrameSeconds = 0;
  return state;
};
