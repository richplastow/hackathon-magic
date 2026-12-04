/**
 * @fileoverview
 * The scene's motion: one spring a packed float, so any scene springs into
 * any other, and the live values and bounding cylinder the shader reads.
 * Pure, so Node can run it.
 */

import { FLOATS_PER_SHAPE, SCENE_FLOATS } from "../scene/layout.js";
import { writeSceneBound } from "../scene/pack.js";
import {
  COLOR_SPRING,
  LENGTH_SPRING,
  STACK_SPRING,
  createSpring,
  stepSpring,
} from "./spring.js";

// The offsets, in a slot, of the height and the radius.
const HEIGHT_OFFSET = 1;
const RADIUS_OFFSET = 3;

/** #### Creates a scene's motion, at rest on a packed scene
 * - Holds one spring a float, on a preset by what the float is: x, z and
 *   radius on `LENGTH_SPRING`, y on `STACK_SPRING`, so blobs bounce as
 *   they land, and colour and roughness on `COLOR_SPRING`.
 * @param floats A packed scene, `SCENE_FLOATS` long.
 * @returns The motion: `bound`, the live bounding cylinder, `springs`, and
 *   `values`, the live floats, both kept up to date.
 */
export const createSceneMotion = (floats) => {
  const motion = {
    bound: { bottomMeters: 0, radiusMeters: 0, topMeters: 0 },
    springs: Array.from({ length: SCENE_FLOATS }, (_, index) =>
      createSpring(floats[index]),
    ),
    values: new Float32Array(floats),
  };
  writeSceneBound(motion.bound, motion.values);
  return motion;
};

/** #### Aims every spring at a new packed scene, in place
 * - Carries on from each float's value and velocity, so a retarget mid
 *   transition is smooth.
 * - Under Reduced Motion, snaps every spring to its target and writes
 *   `values` and `bound` at once.
 * @param motion The motion, mutated.
 * @param floats The packed scene to move to, `SCENE_FLOATS` long.
 * @param options `reducedMotion`, whether to snap.
 */
export const retargetSceneMotion = (motion, floats, { reducedMotion }) => {
  const { springs, values } = motion;
  for (let index = 0; index < SCENE_FLOATS; index++) {
    const spring = springs[index];
    spring.target = floats[index];
    if (reducedMotion) {
      spring.value = spring.target;
      spring.velocity = 0;
      values[index] = spring.value;
    }
  }
  if (reducedMotion) writeSceneBound(motion.bound, values);
};

/** #### Steps every spring and writes `values` and `bound`, in place
 * - A radius that targets 0 stops at 0 the step it reaches or passes 0,
 *   rather than ringing about 0, which would redraw a vanished blob.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param motion The motion, mutated.
 * @param deltaSeconds The time step, in seconds.
 */
export const stepSceneMotion = (motion, deltaSeconds) => {
  const { springs, values } = motion;
  for (let index = 0; index < SCENE_FLOATS; index++) {
    const spring = springs[index];
    const offset = index % FLOATS_PER_SHAPE;
    if (offset === HEIGHT_OFFSET) {
      stepSpring(spring, STACK_SPRING, deltaSeconds);
    } else if (offset === RADIUS_OFFSET) {
      stepSpring(spring, LENGTH_SPRING, deltaSeconds);
      if (spring.target === 0 && spring.value <= 0) {
        spring.value = 0;
        spring.velocity = 0;
      }
    } else if (offset < RADIUS_OFFSET) {
      stepSpring(spring, LENGTH_SPRING, deltaSeconds);
    } else {
      stepSpring(spring, COLOR_SPRING, deltaSeconds);
    }
    values[index] = spring.value;
  }
  writeSceneBound(motion.bound, values);
};
