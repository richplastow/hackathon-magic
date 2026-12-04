/**
 * @fileoverview
 * Entry point: shows the scenes of src/scene/scenes.js one at a time, from
 * the scene the location hash names, or the first, with a welcome dialog on
 * a load whose hash names no scene. Raymarches the scene's shapes, lit by
 * the scene's lights, on a transparent canvas, and turns them slowly like a
 * turntable. A drag on the canvas turns and tilts the scene, pausing the
 * slow turn while held; the scroll wheel, a trackpad's scroll or pinch, a
 * touch screen's pinch, and a Cmd-drag up and down, or a Ctrl-drag off
 * Apple devices, zoom; a Shift-drag or a two-finger drag pans the view,
 * which may pass its limit only while held and springs back to it on
 * release; a double-click eases the drag's turn and tilt, the pan and the
 * zoom back to the view at load. The Previous and Next arrow buttons, and
 * Left and Right, walk the scenes, each scene's floats springing into the
 * next's, with the location hash kept in step; neither walks past either
 * end. Space stops and starts the turntable, and Escape hides and shows the
 * controls. T cycles the colour scheme, System, Light, Dark, kept in
 * `localStorage`. The round Menu button at the top left, H and ? open a
 * modal Help and Settings dialog, which X closes, holding the same three
 * settings, the colour scheme, the turntable and the controls, as toggles;
 * all that moves by itself is paused while it is open. Each scene's caption
 * shows once the welcome dialog has gone, and a prompt for Next shows on
 * the first scene until the visitor first changes scene. The camera stays
 * fitted to the scene.
 */

import {
  Group,
  MathUtils,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  Timer,
  WebGLRenderer,
} from "three";
import {
  distanceToFitSphereAbove,
  fitSphereOfBound,
  reservedRaiseOf,
  sceneRaiseOf,
} from "./camera/fit.js";
import { connectDrag } from "./input/drag.js";
import {
  clampPan,
  panMetersPerPixel,
  panView,
  startViewReset,
  stepViewReset,
  turnView,
  VIEW_ZOOM_LOG_PER_PIXEL,
  zoomView,
} from "./input/view.js";
import { connectZoom } from "./input/zoom.js";
import {
  createSceneMotion,
  retargetSceneMotion,
  stepSceneMotion,
} from "./motion/scene-motion.js";
import { CAMERA_SPRING, createSpring, stepSpring } from "./motion/spring.js";
import { uniformVectorsOf } from "./raymarch/uniform-budget.js";
import {
  isLightSchemeOf,
  loadColorSchemeMode,
  nextColorSchemeMode,
  saveColorSchemeMode,
  stepColorSchemeBlend,
} from "./scene/color-scheme.js";
import { createLights, setLightsForColorScheme } from "./scene/lights.js";
import { packScene } from "./scene/pack.js";
import { createRaymarchQuad } from "./scene/quad.js";
import {
  createRenderScaleState,
  createZoomState,
  drawnPixelRatioOf,
  renderScaleCeilingOf,
  START_RENDER_SCALE,
  stepLowestRatio,
  stepRenderScale,
} from "./scene/render-scale.js";
import { SCENES, sceneIndexForHash } from "./scene/scenes.js";
import { writeSceneUniforms } from "./sdf/scene.js";
import { connectCaption } from "./ui/caption.js";
import { connectControlsToggle } from "./ui/controls-toggle.js";
import { connectDialogs } from "./ui/dialogs.js";
import { connectFavicon } from "./ui/favicon.js";
import { connectHelpDialog } from "./ui/help-dialog.js";
import { connectKeys } from "./ui/keys.js";
import {
  createLoadingState,
  spinWaitSecondsOf,
  stepLoading,
} from "./ui/loading-timing.js";
import { connectPrompt } from "./ui/prompt.js";
import { connectSceneArrows } from "./ui/scene-arrows.js";
import { connectTooltip } from "./ui/tooltip.js";

const CAMERA_ELEVATION_RADIANS = MathUtils.degToRad(22); // above the horizontal
// How far up the view an uncaptioned scene sits, as a share of the view's
// height, unitless, to leave the toolbar below it more room.
// sceneRaiseOf() caps it where the view has no room above the scene.
const SCENE_RAISE_SHARE = 0.1;
// The share of the view's height, from its bottom, that a captioned scene
// keeps clear for the caption and the toolbar, unitless: the scene is
// fitted into the rest, and centred in it, so a wide or square view shrinks
// it rather than lets the caption cover it. At 0.2, centring raises it by a
// tenth of the height, as SCENE_RAISE_SHARE does where the view is narrow
// enough for no shrinking.
const CAPTION_RESERVE_SHARE = 0.2;
// How much further up a captioned scene lifts in a view as square as 2:3
// or squarer, as a share of the view's height, unitless, since there the
// scene is shrunk to fit above the caption and still looks low. A narrower
// view is already framed as wanted. A first guess, to tune by eye.
const CAPTION_LIFT_SHARE = 0.03;
// The narrowest view, as width over height, that gets the lift: 2:3.
const CAPTION_LIFT_MIN_ASPECT = 2 / 3;
// How long frames must run steadily before the loading screen fades, in
// seconds, so the spinner is seen turning on after the stall.
const LOADING_HOLD_AFTER_FRAMES_SECONDS = 0.5;
// The page's age, in seconds, before the shader goes to the GPU, so the
// spinner is seen turning first: mobile GPUs freeze briefly on a compile.
const LOADING_MIN_SPIN_SECONDS = 0.8;
// The longest frame, in seconds, that counts as the GPU keeping up: the
// hold above starts only once a frame after the first comes this soon,
// as some GPUs stall for seconds on the first draw, which would otherwise
// use up the fade unseen.
const LOADING_STEADY_FRAME_SECONDS = 0.25;
const CAMERA_FAR_METERS = 10;
const CAMERA_FOV_DEGREES = 35; // vertical; Three.js takes degrees
const CAMERA_NEAR_METERS = 0.01;
const MILLISECONDS_PER_SECOND = 1000;
// Where the scene's clock wraps back to 0, in seconds, so a 32-bit float in
// the shader keeps its precision. A whole number of the shapes' bobs, so
// the wrap shows no jump.
const SCENE_CLOCK_WRAP_SECONDS = 3600;
// How much larger than the sphere round the scene the camera fits,
// unitless, so the scene never touches the view's edge.
const FIT_MARGIN = 1.15;
// The least radius of the sphere the camera fits, in metres, so a small
// scene looks small rather than filling the view as a large one does.
const MIN_FIT_RADIUS_METERS = 0.1;
const FULL_TURN_RADIANS = 2 * Math.PI;
// The slow turn of the turntable while nothing holds it: a lap in 30 s.
const IDLE_TURN_RADIANS_PER_SECOND = MathUtils.degToRad(12);
// How long Space takes to ease the slow turn to a stop, or back up to
// speed, in seconds.
const TURNTABLE_EASE_SECONDS = 0.3;
// The zoom's limits, as multiples of the fitted distance, unitless: near
// enough to see a surface's detail, and far enough to see the scene small
// in the view. First guesses, to tune by eye.
const MAX_ZOOM_RATIO = 3;
const MIN_ZOOM_RATIO = 0.375;
// The pan's limit, as a multiple of the radius of the sphere the camera
// fits round the scene, unitless: the view's centre never passes the
// scene's edge, on any scene.
const PAN_LIMIT_RATIO = 1;
// Whether the render scale adapts to the frame time. When false, it holds
// at START_RENDER_SCALE, capped at the ceiling, so a frame-time
// measurement compares like with like.
const IS_RENDER_SCALE_ADAPTIVE = true;
// Caps the render scale's ceiling, in drawing-buffer pixels per reference
// CSS pixel (the CSS pixel at 100 % browser zoom), on high-density
// screens: the shader runs once per pixel, so a device pixel ratio of 3
// costs over twice the work of 2, for detail the eye barely sees. The
// adaptive render scale climbs towards the ceiling only while frames stay
// fast.
const MAX_PIXEL_RATIO = 2;

// The tilt stops where the view looks straight down or straight up the
// scene's vertical axis. Past either limit, a drag right would carry the
// scene's near surface left.
const MAX_PITCH_RADIANS = Math.PI / 2 - CAMERA_ELEVATION_RADIANS;
const MIN_PITCH_RADIANS = -(Math.PI / 2 + CAMERA_ELEVATION_RADIANS);
const MAX_ZOOM_LOG = Math.log(MAX_ZOOM_RATIO);
const MIN_ZOOM_LOG = Math.log(MIN_ZOOM_RATIO);

const canvas = document.querySelector("canvas.scene");
const controls = document.querySelector(".controls");
const favicon = connectFavicon(document.querySelector("link[rel=icon]"));

// An `alpha` canvas clears to transparent, so the page shows through where
// the shader draws nothing. Antialiasing stays off: it smooths only the
// edges of triangles, and the quad's lie off screen.
const renderer = new WebGLRenderer({ alpha: true, antialias: false, canvas });
renderer.toneMapping = NeutralToneMapping;

const scene = new Scene();
const camera = new PerspectiveCamera(
  CAMERA_FOV_DEGREES,
  1, // replaced by the canvas's aspect before the first frame
  CAMERA_NEAR_METERS,
  CAMERA_FAR_METERS,
);
// Raised above the rig's centre on the +Z side, looking down at it.
camera.rotation.x = -CAMERA_ELEVATION_RADIANS;

// The camera and the lights ride one rig, which turns round the scene by
// the inverse of the scene's turn, so the field stays put in the shader and
// the march costs nothing more, yet the picture is the scene turning under
// lights that keep their place beside the viewer.
const rig = new Group();
const lights = createLights();
// The key, back, metal and metal fill lights are directional indices 0, 1,
// 2 and 3.
rig.add(
  camera,
  lights.key,
  lights.back,
  lights.metal,
  lights.metalFill,
  lights.fill,
);
const quad = createRaymarchQuad(camera);
scene.add(rig, quad);

// Light Mode lights the scene brighter and flatter than Dark Mode. The mode,
// System, Light or Dark, is the one kept in `localStorage`, read here, before
// the shader compiles, and written to `<html>` as `data-color-scheme`, which
// the page's CSS turns into `color-scheme`; System follows the preferred
// scheme live. The blend starts at its scheme, so the page loads with no
// fade, and a switch fades it over COLOR_SCHEME_TRANSITION_SECONDS in the
// animation loop.
const darkScheme = matchMedia("(prefers-color-scheme: dark)");
let colorSchemeMode = loadColorSchemeMode(() => localStorage);
document.documentElement.dataset.colorScheme = colorSchemeMode;
// The phone's address bar takes the page's own background colour, which
// `--page-color` sets, so the CSS stays its one source. Computed style is
// read only here, on a scheme change, never per frame.
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const syncThemeColor = () => {
  themeColorMeta.content = getComputedStyle(document.body).backgroundColor;
};
syncThemeColor();
let isLightScheme = isLightSchemeOf(colorSchemeMode, darkScheme.matches);
let colorSchemeBlend = isLightScheme ? 1 : 0; // 0 Dark Mode to 1 Light Mode
darkScheme.addEventListener("change", (event) => {
  isLightScheme = isLightSchemeOf(colorSchemeMode, event.matches);
  syncThemeColor();
});
setLightsForColorScheme(lights, colorSchemeBlend, quad.material.uniforms);

/** #### Sets the colour scheme's mode
 * - Writes the mode to `<html>` and to `localStorage`, which may fail
 *   silently, so the choice then holds for the session only. The lights
 *   fade to the new scheme in the animation loop.
 * @param mode The mode, `"system"`, `"light"` or `"dark"`.
 */
const setColorSchemeMode = (mode) => {
  colorSchemeMode = mode;
  document.documentElement.dataset.colorScheme = colorSchemeMode;
  isLightScheme = isLightSchemeOf(colorSchemeMode, darkScheme.matches);
  syncThemeColor();
  saveColorSchemeMode(() => localStorage, colorSchemeMode);
};

/** Steps the colour scheme's mode: System, Light, Dark, System. */
const cycleColorScheme = () => {
  setColorSchemeMode(nextColorSchemeMode(colorSchemeMode));
};

/** #### Compiles the shader before the first frame, and logs its budget
 * - First waits until the page is `LOADING_MIN_SPIN_SECONDS` old, if it is
 *   not already, so the spinner is seen turning before a compile that may
 *   freeze the page. The wait is a deliberate delay.
 * - Waits for the compile and link through Three.js's compileAsync(),
 *   which polls without blocking the page where the browser offers
 *   KHR_parallel_shader_compile, so the loading screen's spinner turns.
 * - Logs the fragment uniform vectors the program uses beside the
 *   device's limit, and the time the compile and link took, in
 *   milliseconds, with `console.warn()` when the count is over. Where the
 *   program failed to link, Three.js has logged its own error and nothing
 *   can be listed, so it logs nothing.
 * @returns Whether the program linked.
 */
const compileShader = async () => {
  const spinWaitSeconds = spinWaitSecondsOf({
    minSpinSeconds: LOADING_MIN_SPIN_SECONDS,
    nowSeconds: performance.now() / MILLISECONDS_PER_SECOND,
  });
  if (spinWaitSeconds > 0) {
    // A deliberate delay, not a workaround: it lets the spinner turn.
    await new Promise((resolve) => {
      setTimeout(resolve, spinWaitSeconds * MILLISECONDS_PER_SECOND);
    });
  }
  const startMs = performance.now();
  await renderer.compileAsync(scene, camera);
  const gl = renderer.getContext();
  const { program } = renderer.info.programs[0];
  // Reading the link status waits for any link still under way.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  const compileMs = Math.round(performance.now() - startMs);
  const uniforms = [];
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let index = 0; index < count; index++) {
    uniforms.push(gl.getActiveUniform(program, index));
  }
  const vectors = uniformVectorsOf(uniforms);
  const limit = renderer.capabilities.maxFragmentUniforms;
  const message =
    `Fragment uniforms: ${vectors} of ${limit} vectors; ` +
    `compiled and linked in ${compileMs} ms`;
  if (vectors > limit) console.warn(message);
  else console.info(message);
  return true;
};

/** Swaps the loading screen's spinner for its apology, for good. */
const showLoadFailure = () => {
  loading.dataset.failed = "";
};

// The loading screen covers the page until frames come steadily, and
// nothing below runs, no listener or dialog, until the shader has
// compiled. A device whose GPU loses the context while compiling, or whose
// driver fails to link the shader, keeps the screen, with its apology, and
// never starts the animation loop.
const loading = document.querySelector(".loading");
let isLoading = true;
const loadingState = createLoadingState({
  holdSeconds: LOADING_HOLD_AFTER_FRAMES_SECONDS,
  steadyFrameSeconds: LOADING_STEADY_FRAME_SECONDS,
});
canvas.addEventListener("webglcontextlost", () => {
  if (isLoading) showLoadFailure();
});
const isShaderLinked = await compileShader();
if (!isShaderLinked) showLoadFailure();

// Every scene, packed once, so a change of scene allocates nothing.
const PACKED_SCENES = SCENES.map(packScene);

// The scene the hash names, in motion from load: its values are written
// into the material's own uniforms every frame. A load whose hash names no
// scene shows the welcome dialog, until its Start button or the first
// change of scene; the prompt for Next shows on the first scene from then
// until the visitor first changes scene.
let sceneIndex = sceneIndexForHash(location.hash, SCENES);
let isWelcomeShown = !SCENES.some(({ id }) => location.hash === `#${id}`);
let hasChangedScene = false;
const motion = createSceneMotion(PACKED_SCENES[sceneIndex]);

// The camera's distance from the rig, before the zoom, and the rig's
// height, each springing to fit the sphere round the scene's bounding
// cylinder. The rig sits on the scene's axis at the sphere's centre, so
// the camera looks at it and the turn is about the axis. Both jump to
// their targets on the first frame, and after a change under reduced
// motion.
const cameraDistance = createSpring(0);
const rigHeight = createSpring(0);
// The scene's raise up the view, as a share of its height, unitless, which
// springs between a captioned scene's and an uncaptioned one's.
const sceneRaise = createSpring(0);
// The share of the view's height kept clear along its bottom, a spring so
// a scene change eases it, 0 or `CAPTION_RESERVE_SHARE`.
const bottomReserve = createSpring(0);
// The extra lift of a captioned scene in a square or wide view, as a share
// of the view's height, a spring so a resize across the aspect eases it.
const captionLift = createSpring(0);
const sphere = { centerMeters: 0, radiusMeters: 0 };
let isCameraJumping = true;

// The view a drag, a zoom, a pan and a double-click change, and its ease
// back to the view at load; done at load. The pan is the camera's offset in
// its own plane, in metres at the scene's depth: right and up.
const view = {
  panXMeters: 0,
  panYMeters: 0,
  pitchRadians: 0,
  yawRadians: 0,
  zoomLog: 0,
};
const viewReset = {
  fromPanXMeters: 0,
  fromPanYMeters: 0,
  fromPitchRadians: 0,
  fromYawRadians: 0,
  fromZoomLog: 0,
  progress: 1,
};
// The pan springs back to its limit, towards the clamped pan, kept apart
// from `view` so the view may pass the limit while held. The clamped pan is
// a scratch object, so the per-frame path allocates nothing.
const panXSpring = createSpring(0);
const panYSpring = createSpring(0);
const clampedPan = { panXMeters: 0, panYMeters: 0 };

// With reduced motion, the turntable holds still instead of turning slowly;
// a drag still turns it.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let idleYawRadians = 0; // the slow turn's share of the scene's yaw
let isHeld = false; // a press holds the scene, which pauses the slow turn
let isTurntableOn = true; // Space stops and starts the slow turn
// How far the slow turn is through its ease, 0 stopped to 1 at full speed,
// linear in time.
let turntableShare = 1;

/** #### Sets the controls, the dialog, the prompt and the caption to suit
 *   the current scene
 * - Previous is disabled on the first scene and Next on the last.
 * - The welcome dialog shows until dismissed, and the caption only once it
 *   has gone; the prompt for Next shows on the first scene, once the
 *   welcome has gone, until the visitor first changes scene.
 */
const showSceneState = () => {
  arrows.setPreviousDisabled(sceneIndex === 0);
  arrows.setNextDisabled(sceneIndex === SCENES.length - 1);
  dialogs.showDialog(isWelcomeShown ? "welcome" : null);
  scenePrompt.showPrompt(
    !isWelcomeShown && !hasChangedScene && sceneIndex === 0 ? "next" : null,
  );
  caption.showCaption(isWelcomeShown ? null : SCENES[sceneIndex].caption, 0);
};

/** #### Starts the transition to a scene, and writes its id as the hash
 * - Retargets the motion from where it is, so every float carries on from
 *   its value and velocity; under reduced motion the scene and the camera
 *   go straight to the new fit.
 * - A change of scene dismisses the welcome dialog and ends the prompt.
 * - Blends the favicon to the scene's colour.
 * @param index The scene's index in `SCENES`.
 */
const goToScene = (index) => {
  if (index !== sceneIndex) {
    hasChangedScene = true;
    isWelcomeShown = false;
  }
  sceneIndex = index;
  favicon.retarget(SCENES[sceneIndex]);
  retargetSceneMotion(motion, PACKED_SCENES[sceneIndex], {
    reducedMotion: reducedMotion.matches,
  });
  isCameraJumping ||= reducedMotion.matches;
  showSceneState();
  writeHash();
};

/** Goes to the next scene, doing nothing on the last. */
const goNext = () => {
  if (sceneIndex < SCENES.length - 1) goToScene(sceneIndex + 1);
};

/** Goes to the previous scene, doing nothing on the first. */
const goPrevious = () => {
  if (sceneIndex > 0) goToScene(sceneIndex - 1);
};

/** #### Writes the current scene's id as the location hash
 * - The first scene writes the bare path, with no `#`, so a load on an
 *   unknown hash, which names the first scene, drops it.
 * - Uses history.replaceState(), which adds no history entry and fires no
 *   `hashchange`, so browser Back leaves the app.
 */
const writeHash = () => {
  history.replaceState(
    null,
    "",
    sceneIndex === 0
      ? location.pathname + location.search
      : `#${SCENES[sceneIndex].id}`,
  );
};

/** #### Places the rig and the camera to show the view
 * - The rig stands at its sprung height, and the camera at its sprung
 *   distance times the zoom, offset by the pan along the camera's own
 *   right and up axes: the camera has a fixed rotation of −elevation about
 *   X, so its right is the rig's X, and its up is
 *   `(0, cos(elevation), −sin(elevation))`. The look direction does not
 *   change, so a pan slides the view in its plane and neither zooms nor
 *   turns it, and the rig carries the offset round with the turn.
 * - The scene's turn is its yaw about its vertical axis, then its pitch
 *   towards the viewer, as pureland-simulator's paper turns: Euler angles
 *   `(pitch, yaw, 0)` in the order `XYZ`. The rig takes the inverse,
 *   `(−pitch, −yaw, 0)` in the order `YXZ`.
 * - Allocates nothing, so it is safe on the per-frame path.
 */
const placeView = () => {
  rig.position.y = rigHeight.value;
  rig.rotation.set(
    -view.pitchRadians,
    -(view.yawRadians + idleYawRadians),
    0,
    "YXZ",
  );
  const distanceMeters = cameraDistance.value * Math.exp(view.zoomLog);
  const sinElevation = Math.sin(CAMERA_ELEVATION_RADIANS);
  const cosElevation = Math.cos(CAMERA_ELEVATION_RADIANS);
  camera.position.set(
    view.panXMeters,
    distanceMeters * sinElevation + view.panYMeters * cosElevation,
    distanceMeters * cosElevation - view.panYMeters * sinElevation,
  );
};

/** #### Pans the view by a drag, cancelling a reset under way where it is
 * - One CSS pixel moves the view by panMetersPerPixel() at the camera's
 *   distance now, zoom included, so the scene follows the pointer.
 * @param deltaXPixels The drag's change to the right, in CSS pixels.
 * @param deltaYPixels The drag's change downwards, in CSS pixels.
 */
const panBy = (deltaXPixels, deltaYPixels) => {
  viewReset.progress = 1;
  const metersPerPixel = panMetersPerPixel(
    cameraDistance.value * Math.exp(view.zoomLog),
    CAMERA_FOV_DEGREES,
    camera.view.fullHeight,
  );
  panView(deltaXPixels, deltaYPixels, metersPerPixel, view);
};

/** Zooms the view, cancelling a reset under way where it is. */
const zoomBy = (deltaZoomLog) => {
  viewReset.progress = 1;
  zoomView(deltaZoomLog, MAX_ZOOM_LOG, MIN_ZOOM_LOG, view);
};

/** #### Offsets the camera's view downwards by the scene's raise
 * - An off-centre frustum, so the scene draws higher while it still turns
 *   and zooms about its own centre.
 * - Sets the camera's aspect, and updates its inverse projection, which
 *   the quad reads by reference. Allocates nothing.
 * @param width The view's width, in CSS pixels.
 * @param height The view's height, in CSS pixels.
 */
const offsetView = (width, height) => {
  camera.setViewOffset(
    width,
    height,
    0,
    sceneRaiseOf(width, height, sceneRaise.value) +
      reservedRaiseOf(height, bottomReserve.value) +
      captionLift.value * height,
    width,
    height,
  );
};

const renderScaleState = createRenderScaleState(START_RENDER_SCALE);
// The reference ratio, held from the first read, then lowered by each new
// low: the ratio at 100 % browser zoom, as far as the page can tell.
let zoomState = null;

// Reads the device pixel ratio, the only place that does, and steps the
// zoom state with it. A new low also scales the render scale by the same
// factor, so a zoom out keeps its share of the device's pixels.
const readPixelRatio = () => {
  const ratio = window.devicePixelRatio;
  if (zoomState === null) zoomState = createZoomState(ratio);
  const factor = stepLowestRatio(ratio, zoomState);
  if (factor !== 1) renderScaleState.scale *= factor;
  return ratio;
};

// The render scale's ceiling, in pixels per reference CSS pixel: the
// reference ratio, capped. Call it after readPixelRatio().
const renderScaleCeilingNow = () =>
  renderScaleCeilingOf(zoomState.lowestRatio, MAX_PIXEL_RATIO);

const loadPixelRatio = readPixelRatio();
renderScaleState.scale = Math.min(
  renderScaleState.scale,
  renderScaleCeilingNow(),
);
// The pixel ratio the renderer draws at, in pixels per CSS pixel.
let drawnPixelRatio = drawnPixelRatioOf(
  zoomState.lowestRatio,
  loadPixelRatio,
  renderScaleState.scale,
);

/** Fits the camera and the renderer to the canvas's size, in CSS pixels. */
const resize = (width, height) => {
  offsetView(width, height);
  const ratio = readPixelRatio();
  drawnPixelRatio = drawnPixelRatioOf(
    zoomState.lowestRatio,
    ratio,
    Math.min(renderScaleState.scale, renderScaleCeilingNow()),
  );
  renderer.setPixelRatio(drawnPixelRatio);
  // CSS sizes the canvas, so Three.js must not set its style.
  renderer.setSize(width, height, false);
  quad.material.uniforms.viewportAspect.value = width / height;
};

resize(canvas.clientWidth, canvas.clientHeight);
new ResizeObserver(([entry]) => {
  resize(entry.contentRect.width, entry.contentRect.height);
}).observe(canvas);

// A drag turns the scene; with Shift held it pans the view, and with the
// modifier held, Cmd on Apple devices and Ctrl on others, it zooms by its up
// and down, Shift winning over the modifier. Each cancels a reset under way
// where it is. A pinch zooms by the fingers' spread, so the scene keeps pace
// with them, and pans by their midpoint's move.
connectDrag(canvas, {
  onDrag: (deltaXPixels, deltaYPixels, isModified, isShifted) => {
    if (isShifted) {
      panBy(deltaXPixels, deltaYPixels);
      return;
    }
    if (isModified) {
      zoomBy(deltaYPixels * VIEW_ZOOM_LOG_PER_PIXEL);
      return;
    }
    viewReset.progress = 1;
    turnView(
      deltaXPixels,
      deltaYPixels,
      MAX_PITCH_RADIANS,
      MIN_PITCH_RADIANS,
      view,
    );
  },
  onHold: () => {
    isHeld = true;
  },
  onPinch: (spreadRatio, midDeltaXPixels, midDeltaYPixels) => {
    zoomBy(-Math.log(spreadRatio));
    panBy(midDeltaXPixels, midDeltaYPixels);
  },
  onRelease: () => {
    isHeld = false;
  },
});
connectZoom(canvas, zoomBy);
canvas.addEventListener("dblclick", () => startViewReset(viewReset, view));

// Checks the Help and Settings modal's radios for the app's settings.
const syncHelpDialog = () => {
  helpDialog.sync({
    controlsShown: controlsToggle.areControlsShown(),
    schemeMode: colorSchemeMode,
    turntableOn: isTurntableOn,
  });
};
connectKeys({
  isModalOpen: () => helpDialog.isOpen(),
  onDismiss: () => helpDialog.close(),
  onHelp: () => helpDialog.open(),
  onLeft: () => {
    arrows.pressPrevious();
    goPrevious();
  },
  onRight: () => {
    arrows.pressNext();
    goNext();
  },
  onSchemeCycle: () => {
    cycleColorScheme();
    syncHelpDialog();
  },
  onSpace: () => {
    isTurntableOn = !isTurntableOn;
    syncHelpDialog();
  },
});
const tooltip = connectTooltip(controls);
// The same test the CSS uses to show a prompt's touch wording.
const touchScreen = matchMedia("(hover: none) and (pointer: coarse)");
// The Help and Settings modal's radios call the same code as their keys.
const helpDialog = connectHelpDialog({
  isTouch: () => touchScreen.matches,
  onClose: tooltip.hide,
  onControlsChange: (shown) => controlsToggle.setControlsShown(shown),
  onOpen: tooltip.hide,
  onSchemeChange: setColorSchemeMode,
  onTurntableChange: (on) => {
    isTurntableOn = on;
  },
  tooltip,
});
const arrows = connectSceneArrows(controls, {
  isTouch: () => touchScreen.matches,
  onNext: goNext,
  onPrevious: goPrevious,
  tooltip,
});
// The welcome dialog's Start button dismisses it, leaving the scene as it
// is.
const dialogs = connectDialogs({
  onButton: () => {
    isWelcomeShown = false;
    showSceneState();
  },
});
const scenePrompt = connectPrompt();
const caption = connectCaption();
favicon.retarget(SCENES[sceneIndex]);
showSceneState();
writeHash();
const controlsToggle = connectControlsToggle({ onChange: syncHelpDialog });
syncHelpDialog();
// The viewer editing the hash in the URL starts a transition to the scene
// it names; history.replaceState() fires no `hashchange`, so the app's own
// writes never reach here.
window.addEventListener("hashchange", () => {
  goToScene(sceneIndexForHash(location.hash, SCENES));
});

/** #### Springs the pan back to its limit while nothing holds the view
 * - The limit is `PAN_LIMIT_RATIO` times the fitted sphere's radius, so it
 *   follows the scene: a pan beyond a shrinking scene's limit eases in.
 * - Runs only while no press holds the scene and no reset runs, and
 *   mirrors the view's pan into the springs every frame, so a drag, a pan
 *   and a reset own the pan the rest of the time, and a hold passes the
 *   limit freely. Uses `CAMERA_SPRING`.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param deltaSeconds The time elapsed since the last frame, in seconds.
 */
const stepPanSnapback = (deltaSeconds) => {
  clampPan(clampedPan, PAN_LIMIT_RATIO * sphere.radiusMeters, view);
  panXSpring.value = view.panXMeters;
  panYSpring.value = view.panYMeters;
  panXSpring.target = clampedPan.panXMeters;
  panYSpring.target = clampedPan.panYMeters;
  if (isHeld || viewReset.progress < 1) {
    panXSpring.velocity = 0;
    panYSpring.velocity = 0;
    return;
  }
  stepSpring(panXSpring, CAMERA_SPRING, deltaSeconds);
  stepSpring(panYSpring, CAMERA_SPRING, deltaSeconds);
  view.panXMeters = panXSpring.value;
  view.panYMeters = panYSpring.value;
};

/** #### Steps the camera's springs towards the fit of the scene's values
 * - The distance fits the sphere round the bounding cylinder, grown by
 *   `FIT_MARGIN`, to the canvas's aspect; the rig's height is the
 *   sphere's centre; the scene's raise is the scene's, and offsets the
 *   view.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param deltaSeconds The time elapsed since the last frame, in seconds.
 */
const stepCameraFit = (deltaSeconds) => {
  fitSphereOfBound(motion.bound, sphere);
  // A captioned scene keeps a band clear along the bottom and fits the
  // scene above it; others raise it by a share, which a narrow view caps.
  const isCaptioned = SCENES[sceneIndex].caption !== null;
  bottomReserve.target = isCaptioned ? CAPTION_RESERVE_SHARE : 0;
  captionLift.target =
    isCaptioned && camera.aspect >= CAPTION_LIFT_MIN_ASPECT
      ? CAPTION_LIFT_SHARE
      : 0;
  cameraDistance.target = distanceToFitSphereAbove(
    camera.aspect,
    CAMERA_FOV_DEGREES,
    FIT_MARGIN * Math.max(sphere.radiusMeters, MIN_FIT_RADIUS_METERS),
    bottomReserve.target,
  );
  rigHeight.target = sphere.centerMeters;
  sceneRaise.target = isCaptioned ? 0 : SCENE_RAISE_SHARE;
  if (isCameraJumping) {
    isCameraJumping = false;
    cameraDistance.value = cameraDistance.target;
    cameraDistance.velocity = 0;
    rigHeight.value = rigHeight.target;
    rigHeight.velocity = 0;
    sceneRaise.value = sceneRaise.target;
    sceneRaise.velocity = 0;
    bottomReserve.value = bottomReserve.target;
    bottomReserve.velocity = 0;
    captionLift.value = captionLift.target;
    captionLift.velocity = 0;
  } else {
    stepSpring(cameraDistance, CAMERA_SPRING, deltaSeconds);
    stepSpring(rigHeight, CAMERA_SPRING, deltaSeconds);
    stepSpring(sceneRaise, CAMERA_SPRING, deltaSeconds);
    stepSpring(bottomReserve, CAMERA_SPRING, deltaSeconds);
    stepSpring(captionLift, CAMERA_SPRING, deltaSeconds);
  }
  offsetView(camera.view.fullWidth, camera.view.fullHeight);
};

const timer = new Timer();
timer.connect(document); // no jump after the tab is hidden and shown again
const renderFrame = (timestampMs) => {
  timer.update(timestampMs);
  const deltaSeconds = timer.getDelta();
  // The Help and Settings modal pauses all that moves by itself: the colour
  // scheme's blend, the favicon, the render scale and the loading screen
  // keep real time, so a change made in the modal still shows behind it.
  const pausedDeltaSeconds = helpDialog.isOpen() ? 0 : deltaSeconds;
  const easeStep = pausedDeltaSeconds / TURNTABLE_EASE_SECONDS;
  turntableShare = isTurntableOn
    ? Math.min(turntableShare + easeStep, 1)
    : Math.max(turntableShare - easeStep, 0);
  if (!reducedMotion.matches && !isHeld) {
    // Turns the scene clockwise, seen from above, at a speed eased in and
    // out by smoothstep as Space stops and starts it.
    const s = turntableShare;
    const turnRadians =
      IDLE_TURN_RADIANS_PER_SECOND * s * s * (3 - 2 * s) * pausedDeltaSeconds;
    idleYawRadians = (idleYawRadians - turnRadians) % FULL_TURN_RADIANS;
  }
  // The scene's clock runs even while the scene is held, and stands still
  // under reduced motion, as the turntable does.
  if (!reducedMotion.matches) {
    const sceneSeconds = quad.material.uniforms.sceneSeconds;
    sceneSeconds.value =
      (sceneSeconds.value + pausedDeltaSeconds) % SCENE_CLOCK_WRAP_SECONDS;
  }
  colorSchemeBlend = stepColorSchemeBlend(
    colorSchemeBlend,
    deltaSeconds,
    isLightScheme,
  );
  setLightsForColorScheme(lights, colorSchemeBlend, quad.material.uniforms);
  favicon.step(deltaSeconds);
  stepSceneMotion(motion, pausedDeltaSeconds);
  writeSceneUniforms(quad.material.uniforms, motion);
  stepCameraFit(pausedDeltaSeconds);
  stepViewReset(pausedDeltaSeconds, viewReset, view);
  stepPanSnapback(pausedDeltaSeconds);
  placeView();
  // The render scale follows the frame time once the loading screen has
  // begun to fade, so the first draw's stall never counts. Setting the
  // pixel ratio resizes, and so clears, the canvas, so it comes before the
  // frame is drawn.
  const pixelRatio = readPixelRatio();
  const renderScaleCeiling = renderScaleCeilingNow();
  if (!IS_RENDER_SCALE_ADAPTIVE) {
    renderScaleState.scale = Math.min(START_RENDER_SCALE, renderScaleCeiling);
  } else if (!isLoading) {
    stepRenderScale(renderScaleState, renderScaleCeiling, deltaSeconds);
  }
  const nextPixelRatio = drawnPixelRatioOf(
    zoomState.lowestRatio,
    pixelRatio,
    Math.min(renderScaleState.scale, renderScaleCeiling),
  );
  if (nextPixelRatio !== drawnPixelRatio) {
    drawnPixelRatio = nextPixelRatio;
    renderer.setPixelRatio(nextPixelRatio);
  }
  renderer.render(scene, camera);
  if (isLoading && stepLoading(loadingState, deltaSeconds)) {
    isLoading = false;
    loading.dataset.loaded = "";
  }
};
if (isShaderLinked) renderer.setAnimationLoop(renderFrame);
