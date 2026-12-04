/**
 * @fileoverview
 * The fixed layout of a packed scene, which the field's GLSL templates in,
 * the tuning numbers JavaScript and GLSL share, and the count of shape slots
 * a packed scene uses, which the field's loops stop at.
 */

// The most shapes a scene can hold: the length of every loop over shapes.
export const SHAPE_SLOTS = 24;
// The uniform vectors one shape takes: centre and radius, then colour and
// roughness.
export const VECTORS_PER_SHAPE = 2;
// The floats one shape takes, four a vector.
export const FLOATS_PER_SHAPE = VECTORS_PER_SHAPE * 4;
// The length of the `sceneParams` uniform array, in `vec4`s.
export const SCENE_VECTORS = SHAPE_SLOTS * VECTORS_PER_SHAPE;
// The floats in one packed scene.
export const SCENE_FLOATS = SCENE_VECTORS * 4;

// The smooth union's blend radius, in metres.
export const SHAPE_BLEND_METERS = 0.03;
// How far each shape bobs up and down, in metres.
export const SHAPE_BOB_METERS = 0.004;
// How often each shape bobs, in cycles a second.
export const SHAPE_BOB_HERTZ = 0.5;
// How far each slot's bob lags the one before, in whole cycles.
export const SHAPE_BOB_PHASE_TURNS = 0.125;

// The snowball material, which the step scenes' snowman and the shader's
// magic snowball share: near white, rough, with shadows the shader tints
// cool. An sRGB `#rrggbb` string, and a roughness from 0 to 1.
export const SNOWBALL_COLOR = "#f4f9ff";
export const SNOWBALL_ROUGHNESS = 0.9;

/** #### Counts the shape slots in use, up to the highest of radius above 0
 * - A slot of radius 0 below a larger one still counts, as the loops that
 *   stop at the count must reach the larger slot.
 * @param floats A packed scene, `SCENE_FLOATS` long, radii in metres.
 * @returns One more than the highest slot of radius above 0, or 0 for none.
 */
export const shapeCountOf = (floats) => {
  let count = 0;
  for (let slot = 0; slot < SHAPE_SLOTS; slot++) {
    if (floats[slot * FLOATS_PER_SHAPE + 3] > 0) count = slot + 1;
  }
  return count;
};
