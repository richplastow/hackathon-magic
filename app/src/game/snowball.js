/**
 * @fileoverview
 * The magic snowball: charged up by a press, which grows it at the bottom
 * right of the view, thrown on release along a gentle arc to the view's
 * centre at the scene's depth, and gone when its flight ends or when it
 * hits a part of the step's object, which the hit test finds. What the
 * hit does to the part depends on how far the snowball was charged: a
 * big one knocks the part away, a small one only halves a whole part, and
 * one between does either, by chance. Pure maths in the camera's own
 * space, right, up and out of the screen, so Node can run it;
 * src/main.js takes the result into the world.
 */

import { FLOATS_PER_SHAPE } from "../scene/layout.js";

/** The snowball's phases: none, growing under a press, and thrown. */
export const CHARGING_PHASE = "charging";
export const FLYING_PHASE = "flying";
export const NO_PHASE = "none";
/** How long a press takes to charge the snowball to its full radius, in
 * seconds, and how long its flight lasts. */
export const CHARGE_SECONDS = 2;
export const FLIGHT_SECONDS = 2;
/** How far from the camera the snowball charges, as a share of the
 * camera's distance from the scene, unitless: half way, in front of
 * everything, however far the camera stands. */
export const CHARGE_DEPTH_SHARE = 0.5;

// The snowball's full radius, as a share of its depth from the camera,
// unitless, so it looks the same size at any depth: 0.06 is an angular
// radius of 3.4 degrees, a fifth of the view's height at the 35 degree
// field of view. A first guess, to tune by eye.
const RADIUS_PER_DEPTH = 0.06;
// The least between the snowball and the view's edge while it charges, as
// a share of its full radius, unitless.
const CORNER_CLEARANCE_SHARE = 0.25;
// How high the flight's arc lifts the snowball above the straight line of
// its throw, at its middle, as a share of the throw's length, unitless.
// First guess, to tune by eye.
const ARC_HEIGHT_SHARE = 0.15;
// How far a snowball may miss a shape and still hit it, as a share of the
// shape's radius, unitless: a hit is very forgiving, so a glancing pass or
// a near miss counts. At 1, a snowball passing a whole radius clear of the
// shape's surface still hits. A first guess, to tune by eye.
const HIT_SLACK_SHARE = 1;
// How far charged a snowball counts as big, which knocks any part away,
// and as small, which only halves a whole part, as shares of the full
// charge, unitless; between the two, a whole part is halved or knocked
// away by a coin toss. First guesses, to tune by feel.
const BIG_CHARGE_SHARE = 0.75;
const SMALL_CHARGE_SHARE = 0.25;
/** The scale a whole part shrinks to when a hit halves it, unitless. */
export const HALF_PART_SCALE = 0.5;

// The projection matrix's elements, column-major as Three.js keeps them,
// that give the frustum's edges: 2n / (r - l), (r + l) / (r - l),
// 2n / (t - b) and (t + b) / (t - b), as Matrix4.makePerspective() writes
// them, where l, r, t and b are the view's edges at the near plane, n.
const X_SCALE_ELEMENT = 0;
const X_OFFSET_ELEMENT = 8;
const Y_SCALE_ELEMENT = 5;
const Y_OFFSET_ELEMENT = 9;

/** #### Creates a snowball, with none charging or flying
 * @returns The snowball: `phase`; `seconds`, how long it has charged or
 *   flown; `radiusMeters`, and `fullRadiusMeters`, the radius a full
 *   charge reaches at its depth; `chargeShare`, how far it was charged
 *   when thrown, 0 to 1; its centre in the camera's space, `xMeters`,
 *   `yMeters` and `zMeters`; `arcMeters`, its flight's lift; and the
 *   flight's start and end, `fromXMeters` to `toZMeters`.
 */
export const createSnowball = () => ({
  arcMeters: 0,
  chargeShare: 0,
  fromXMeters: 0,
  fromYMeters: 0,
  fromZMeters: 0,
  fullRadiusMeters: 0,
  phase: NO_PHASE,
  radiusMeters: 0,
  seconds: 0,
  toXMeters: 0,
  toYMeters: 0,
  toZMeters: 0,
  xMeters: 0,
  yMeters: 0,
  zMeters: 0,
});

/** #### Starts charging a snowball, from no radius
 * - Does nothing while one charges or flies: none can be charged while
 *   one is in the air.
 * @param snowball The snowball, mutated.
 */
export const startCharge = (snowball) => {
  if (snowball.phase !== NO_PHASE) return;
  snowball.phase = CHARGING_PHASE;
  snowball.seconds = 0;
  snowball.radiusMeters = 0;
};

/** #### Throws a charging snowball, at whatever radius it has reached
 * - Its flight runs from where it is to the end given, over
 *   `FLIGHT_SECONDS`, lifted by its arc, and it keeps the share of the
 *   full charge it reached, for the hit. Does nothing unless one charges.
 * @param snowball The snowball, mutated.
 * @param toXMeters The flight's end in the camera's space, in metres.
 * @param toYMeters The flight's end in the camera's space, in metres.
 * @param toZMeters The flight's end in the camera's space, in metres.
 */
export const throwSnowball = (snowball, toXMeters, toYMeters, toZMeters) => {
  if (snowball.phase !== CHARGING_PHASE) return;
  snowball.phase = FLYING_PHASE;
  snowball.chargeShare =
    snowball.fullRadiusMeters > 0
      ? snowball.radiusMeters / snowball.fullRadiusMeters
      : 0;
  snowball.seconds = 0;
  snowball.fromXMeters = snowball.xMeters;
  snowball.fromYMeters = snowball.yMeters;
  snowball.fromZMeters = snowball.zMeters;
  snowball.toXMeters = toXMeters;
  snowball.toYMeters = toYMeters;
  snowball.toZMeters = toZMeters;
  snowball.arcMeters =
    ARC_HEIGHT_SHARE *
    Math.hypot(
      toXMeters - snowball.xMeters,
      toYMeters - snowball.yMeters,
      toZMeters - snowball.zMeters,
    );
};

/** #### Ends a snowball, charging or flying, at once
 * @param snowball The snowball, mutated.
 */
export const cancelSnowball = (snowball) => {
  snowball.phase = NO_PHASE;
  snowball.radiusMeters = 0;
};

/** #### Tells whether a flying snowball has reached its flight's end
 * - True on the frame that puts it at the end, so the caller can test
 *   that last place for a hit before it cancels the snowball.
 * @param snowball The snowball.
 */
export const isFlightOver = (snowball) =>
  snowball.phase === FLYING_PHASE && snowball.seconds >= FLIGHT_SECONDS;

/** #### Advances a snowball one frame, in place
 * - Charging, it grows from 0 to `RADIUS_PER_DEPTH` of its depth over
 *   `CHARGE_SECONDS`, and sits at the view's bottom right corner at that
 *   depth, wholly within the view by `CORNER_CLEARANCE_SHARE`: its centre
 *   lies inside the frustum's right and bottom planes by its radius and
 *   the clearance, which the projection's edges give, view offset and
 *   all. It is placed afresh each frame, so it follows a resize or a zoom.
 * - Flying, it moves from its start to its end, linearly in time over
 *   `FLIGHT_SECONDS`, lifted by its arc as a half sine, and stays at the
 *   end, flying, until the caller cancels it: isFlightOver() says when,
 *   so the end can be tested for a hit first.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param snowball The snowball, mutated.
 * @param deltaSeconds The time elapsed since the last frame, in seconds.
 * @param depthMeters How far from the camera it charges, in metres.
 * @param projection The camera's projection matrix's elements,
 *   column-major.
 */
export const stepSnowball = (
  snowball,
  deltaSeconds,
  depthMeters,
  projection,
) => {
  if (snowball.phase === NO_PHASE) return;
  snowball.seconds += Math.max(deltaSeconds, 0);
  if (snowball.phase === CHARGING_PHASE) {
    const fullRadius = RADIUS_PER_DEPTH * depthMeters;
    snowball.fullRadiusMeters = fullRadius;
    snowball.radiusMeters =
      fullRadius * Math.min(snowball.seconds / CHARGE_SECONDS, 1);
    const inset = snowball.radiusMeters + CORNER_CLEARANCE_SHARE * fullRadius;
    // The frustum's right and bottom edges, as x and y over the depth, and
    // the inset along each plane's normal taken off the edge at this depth.
    const tanRight =
      (projection[X_OFFSET_ELEMENT] + 1) / projection[X_SCALE_ELEMENT];
    const tanBottom =
      (projection[Y_OFFSET_ELEMENT] - 1) / projection[Y_SCALE_ELEMENT];
    snowball.xMeters = depthMeters * tanRight - inset * Math.hypot(1, tanRight);
    snowball.yMeters =
      depthMeters * tanBottom + inset * Math.hypot(1, tanBottom);
    snowball.zMeters = -depthMeters;
    return;
  }
  const progress = Math.min(snowball.seconds / FLIGHT_SECONDS, 1);
  const lift = snowball.arcMeters * Math.sin(Math.PI * progress);
  snowball.xMeters =
    snowball.fromXMeters +
    (snowball.toXMeters - snowball.fromXMeters) * progress;
  snowball.yMeters =
    snowball.fromYMeters +
    (snowball.toYMeters - snowball.fromYMeters) * progress +
    lift;
  snowball.zMeters =
    snowball.fromZMeters +
    (snowball.toZMeters - snowball.fromZMeters) * progress;
};

/** #### Finds the part of the step's object a snowball has hit, if any
 * - A hit is the snowball's sphere coming within `HIT_SLACK_SHARE` of a
 *   shape's radius of a shape of a part still there, its sphere or a
 *   decoration, at the shape's live centre and radius: overlapping it, or
 *   nearly; the deepest overlap wins. A shape of radius 0 or less is
 *   skipped.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param centerMeters The snowball's centre in the world, as `x`, `y` and
 *   `z`, in metres.
 * @param partScales Each part's scale, by part index, 0 once knocked away.
 * @param partOfShape The part each shape belongs to, by shape index, as
 *   partOfShapesOf() in src/scene/parts.js gives it.
 * @param radiusMeters The snowball's radius, in metres.
 * @param values The scene's live floats, packed as src/scene/layout.js
 *   lays them out, in metres.
 * @returns The part's index, or -1 for no hit.
 */
export const hitPartOf = (
  centerMeters,
  partScales,
  partOfShape,
  radiusMeters,
  values,
) => {
  let hit = -1;
  let deepest = 0;
  for (let shape = 0; shape < partOfShape.length; shape++) {
    const part = partOfShape[shape];
    if (!(partScales[part] > 0)) continue;
    const start = shape * FLOATS_PER_SHAPE;
    const shapeRadius = values[start + 3];
    if (!(shapeRadius > 0)) continue;
    // The overlap as a share of the shape's reach, so a small shape hit
    // square on wins over a big one brushed by its slack.
    const reach = shapeRadius * (1 + HIT_SLACK_SHARE) + radiusMeters;
    const gap =
      (Math.hypot(
        values[start] - centerMeters.x,
        values[start + 1] - centerMeters.y,
        values[start + 2] - centerMeters.z,
      ) -
        reach) /
      reach;
    if (gap < deepest) {
      deepest = gap;
      hit = part;
    }
  }
  return hit;
};

/** #### Gives the scale a hit part takes, from the snowball's charge
 * - A snowball charged to `BIG_CHARGE_SHARE` or more knocks the part
 *   away, whole or not. One charged to `SMALL_CHARGE_SHARE` or less
 *   knocks away a part already halved, and halves a whole one. One
 *   between knocks away a halved part, and a whole one on a coin toss,
 *   else halves it.
 * - Pure: reads only its arguments, so Node can run it.
 * @param chargeShare How far the snowball was charged when thrown, 0 to 1.
 * @param partScale The part's scale before the hit, 1 whole.
 * @param random Gives a number from 0 up to 1, as Math.random() does.
 * @returns The part's scale after the hit: 0, or `HALF_PART_SCALE`.
 */
export const strikeScaleOf = (chargeShare, partScale, random) => {
  if (chargeShare >= BIG_CHARGE_SHARE) return 0;
  if (partScale < 1) return 0;
  if (chargeShare <= SMALL_CHARGE_SHARE) return HALF_PART_SCALE;
  return random() < 0.5 ? 0 : HALF_PART_SCALE;
};
