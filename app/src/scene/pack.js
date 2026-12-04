/**
 * @fileoverview
 * Packs a scene into the fixed layout of `scene/layout.js`, and works out
 * the cylinder that bounds a packed scene. Pure, so Node can run it.
 */

import {
  FLOATS_PER_SHAPE,
  SCENE_FLOATS,
  SHAPE_BLEND_METERS,
  SHAPE_BOB_METERS,
  SHAPE_SLOTS,
} from "./layout.js";

// The offsets of a slot's floats from its first: centre x, y and z, radius,
// then colour r, g and b and roughness.
const RADIUS_OFFSET = 3;
const COLOR_OFFSET = 4;
const ROUGHNESS_OFFSET = 7;
// The width of one `#rrggbb` channel in hex digits, its radix and its top.
const CHANNEL_HEX_DIGITS = 2;
const HEX_RADIX = 16;
const CHANNEL_MAX = 255;
// How far the bounding cylinder grows past the shapes, in metres: a shape
// bobs, and a smooth union swells by a quarter of its blend where two
// shapes meet, and by less than the whole blend however many meet.
const BOUND_PADDING_METERS = SHAPE_BOB_METERS + SHAPE_BLEND_METERS;

/** #### Packs a scene into `SCENE_FLOATS` floats, in the shared layout
 * - A slot the scene does not use copies shape `i mod count`, with radius
 *   0, so a surplus blob shrinks into a neighbour, not to the origin.
 * - Throws on a scene with no shape, or more than `SHAPE_SLOTS`.
 * @param scene A scene from `SCENES`: `id` and `shapes`.
 * @returns A new `Float32Array` of the scene's floats, in metres and sRGB.
 */
export const packScene = (scene) => {
  const { shapes } = scene;
  if (shapes.length < 1 || shapes.length > SHAPE_SLOTS) {
    throw new Error(
      `Scene "${scene.id}" has ${shapes.length} shapes, not 1-${SHAPE_SLOTS}`,
    );
  }
  const floats = new Float32Array(SCENE_FLOATS);
  for (let slot = 0; slot < SHAPE_SLOTS; slot++) {
    const isUsed = slot < shapes.length;
    const shape = shapes[slot % shapes.length];
    const start = slot * FLOATS_PER_SHAPE;
    floats.set(shape.centerMeters, start);
    floats[start + RADIUS_OFFSET] = isUsed ? shape.radiusMeters : 0;
    floats.set(channelsOf(shape.color), start + COLOR_OFFSET);
    floats[start + ROUGHNESS_OFFSET] = shape.roughness;
  }
  return floats;
};

/** #### Writes the cylinder round every shape of radius above 0, in place
 * - Centred on the Y axis, padded by the bob and the blend, so the march
 *   can skip the shapes outside it.
 * - All 0 when no shape has a radius above 0.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param bound The cylinder to write, mutated: `bottomMeters`,
 *   `radiusMeters` and `topMeters`.
 * @param floats A packed scene, `SCENE_FLOATS` long.
 * @returns The bound.
 */
export const writeSceneBound = (bound, floats) => {
  let bottomMeters = Infinity;
  let radiusMeters = 0;
  let topMeters = -Infinity;
  for (let slot = 0; slot < SHAPE_SLOTS; slot++) {
    const start = slot * FLOATS_PER_SHAPE;
    const shapeRadius = floats[start + RADIUS_OFFSET];
    if (!(shapeRadius > 0)) continue;
    const reach = shapeRadius + BOUND_PADDING_METERS;
    const y = floats[start + 1];
    bottomMeters = Math.min(bottomMeters, y - reach);
    topMeters = Math.max(topMeters, y + reach);
    radiusMeters = Math.max(
      radiusMeters,
      Math.hypot(floats[start], floats[start + 2]) + reach,
    );
  }
  const hasShape = radiusMeters > 0;
  bound.bottomMeters = hasShape ? bottomMeters : 0;
  bound.radiusMeters = radiusMeters;
  bound.topMeters = hasShape ? topMeters : 0;
  return bound;
};

/** Gives an sRGB `#rrggbb` string's r, g and b, each 0 to 1. */
const channelsOf = (hex) =>
  [0, 1, 2].map(
    (channel) =>
      parseInt(
        hex.slice(
          1 + channel * CHANNEL_HEX_DIGITS,
          1 + (channel + 1) * CHANNEL_HEX_DIGITS,
        ),
        HEX_RADIX,
      ) / CHANNEL_MAX,
  );
