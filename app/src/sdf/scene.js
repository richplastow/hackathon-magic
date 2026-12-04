/**
 * @fileoverview
 * The scene's signed distance field, a smooth union of bobbing spheres, as
 * a GLSL chunk, the uniforms it reads, and the writer that copies a scene's
 * live values into them.
 */

import {
  FLOATS_PER_SHAPE,
  SCENE_VECTORS,
  SHAPE_BLEND_METERS,
  SHAPE_BOB_HERTZ,
  SHAPE_BOB_METERS,
  SHAPE_BOB_PHASE_TURNS,
  SHAPE_SLOTS,
  VECTORS_PER_SHAPE,
  shapeCountOf,
} from "../scene/layout.js";
import { toGlslFloat } from "./literals.js";

/** #### The GLSL chunk of the scene's field
 * - Needs the primitives chunk, src/sdf/primitives.js, and Three.js's
 *   `common` chunk, for `PI2`, pasted before it, and calls
 *   sRGBTransferEOTF(), which Three.js prepends to every fragment shader.
 * - Reads the uniforms createSceneUniforms() declares, so a change to any
 *   of them reshapes or recolours the scene with no new shader.
 * - sceneFieldOf() returns the distance in metres, negative inside a
 *   shape, and the material id of the nearest shape, its slot, which the
 *   other lookups map to the surface's albedo, roughness and so on. It
 *   leaves out the slot `hidden` names, or nothing for `HIDE_NONE`, so a
 *   ray refracted into a translucent shape can march to what lies beneath.
 * - Each slot holds two vectors of `sceneParams`: its centre and radius,
 *   in metres, then its sRGB colour, 0 to 1, and its roughness, 0 to 1. A
 *   slot of radius 0 or less is skipped, as a point in the smooth union
 *   would still swell a surface within the blend of it.
 */
export const sceneChunk = /* glsl */ `
  // Two vectors a slot, as src/scene/layout.js packs them.
  uniform vec4 sceneParams[${SCENE_VECTORS}];
  // One more than the highest slot of radius above 0, so never negative.
  uniform int shapeCount;
  // The cylinder on the Y axis that bounds every shape, already padded:
  // its bottom, radius and top, in metres. A radius of 0 holds nothing.
  uniform vec3 sceneBound;
  // The clock each shape bobs on, in seconds.
  uniform float sceneSeconds;

  const int SHAPE_SLOTS = ${SHAPE_SLOTS};
  const int VECTORS_PER_SHAPE = ${VECTORS_PER_SHAPE};
  const float SHAPE_BLEND_METERS = ${toGlslFloat(SHAPE_BLEND_METERS)};
  const float SHAPE_BOB_METERS = ${toGlslFloat(SHAPE_BOB_METERS)};
  const float SHAPE_BOB_HERTZ = ${toGlslFloat(SHAPE_BOB_HERTZ)};
  const float SHAPE_BOB_PHASE_TURNS = ${toGlslFloat(SHAPE_BOB_PHASE_TURNS)};
  // What sceneFieldOf() hides: nothing, or a shape's slot.
  const int HIDE_NONE = -1;
  // The share of the field's distance the march steps, unitless: the
  // smooth union of exact spheres never overestimates, so the whole of it.
  const float SCENE_STEP_FACTOR = 1.0;

  // The centre of the slot's shape, in metres, bobbed up and down on
  // sceneSeconds, each slot a fixed share of a cycle behind the one before.
  // The cycles are taken by fract() before the sine, so a long-running
  // clock keeps its precision.
  vec3 shapeCenterOf(int slot) {
    float turns = fract(
      SHAPE_BOB_HERTZ * sceneSeconds + SHAPE_BOB_PHASE_TURNS * float(slot)
    );
    return sceneParams[slot * VECTORS_PER_SHAPE].xyz +
      vec3(0.0, SHAPE_BOB_METERS * sin(PI2 * turns), 0.0);
  }

  // The distance from p to the slot's shape, a sphere, in metres.
  float shapeDistanceOf(vec3 p, int slot) {
    return sphereDistance(
      p - shapeCenterOf(slot),
      sceneParams[slot * VECTORS_PER_SHAPE].w
    );
  }

  // The scene's field: the smooth union of every shape of radius above 0
  // but the hidden one, by iq's quadratic smooth minimum,
  // https://iquilezles.org/articles/smin/, with the nearest shape's slot as
  // the material id. A shadow ray reads the same field.
  vec2 sceneFieldOf(vec3 p, int hidden, bool isShadowRay) {
    float field = NO_SURFACE_METERS;
    float nearest = NO_SURFACE_METERS;
    float materialId = 0.0;
    for (int slot = 0; slot < SHAPE_SLOTS; slot++) {
      if (slot >= shapeCount) break;
      if (sceneParams[slot * VECTORS_PER_SHAPE].w <= 0.0) continue;
      if (slot == hidden) continue;
      float d = shapeDistanceOf(p, slot);
      if (d < nearest) {
        nearest = d;
        materialId = float(slot);
      }
      field = smoothMinDistance(field, d, SHAPE_BLEND_METERS);
    }
    return vec2(field, materialId);
  }

  // The shapes' sRGB colours and roughnesses at the point, each weighted
  // by how far within SHAPE_BLEND_METERS of its surface the point lies, so
  // a join blends with no seam. Where no shape is that close, the material
  // id's own slot.
  vec4 shapeLookOf(float materialId, vec3 point) {
    vec4 sum = vec4(0.0);
    float weights = 0.0;
    for (int slot = 0; slot < SHAPE_SLOTS; slot++) {
      if (slot >= shapeCount) break;
      if (sceneParams[slot * VECTORS_PER_SHAPE].w <= 0.0) continue;
      float weight = max(
        SHAPE_BLEND_METERS - shapeDistanceOf(point, slot),
        0.0
      );
      sum += weight * sceneParams[slot * VECTORS_PER_SHAPE + 1];
      weights += weight;
    }
    if (weights <= 0.0) {
      return sceneParams[int(materialId + 0.5) * VECTORS_PER_SHAPE + 1];
    }
    return sum / weights;
  }

  // The linear albedo at the point, from the blended sRGB colour.
  vec3 sceneAlbedoOf(float materialId, vec3 point) {
    return sRGBTransferEOTF(
      vec4(shapeLookOf(materialId, point).rgb, 1.0)
    ).rgb;
  }

  // The roughness at the point, 0 to 1, blended as the albedo is.
  float sceneRoughnessOf(float materialId, vec3 point) {
    return shapeLookOf(materialId, point).a;
  }

  // No shape is a metal.
  float sceneMetalnessOf(float materialId) {
    return 0.0;
  }

  // How far a material's back light and sheen are filtered to magenta, 0
  // to 1: none for any shape.
  float sceneRimMagentaOf(float materialId) {
    return 0.0;
  }

  // The ambient occlusion at the point, 0 fully occluded to 1 open: none.
  float sceneOcclusionOf(float materialId, vec3 normal, vec3 point) {
    return 1.0;
  }

  // How much light passes through a material, 0 opaque to 1 clear: no
  // shape is translucent, so the second pass never runs.
  float sceneTranslucencyOf(float materialId) {
    return 0.0;
  }

  // A translucent material's thickness, in metres, and how far its
  // refracted ray reaches: none, as no shape is translucent.
  float sceneThicknessOf(float materialId) {
    return 0.0;
  }
`;

/** #### Creates the scene's uniforms, empty until a scene is written in
 * - Each is a number or a Float32Array, never a Three.js object, so Node
 *   can import the shader. UniformsUtils.merge() passes a Float32Array by
 *   reference.
 * - Every value starts at zero, which draws nothing, as the bound's radius
 *   and `shapeCount` are 0: writeSceneUniforms() fills them.
 * @returns The uniforms, keyed by the names the chunk declares.
 */
export const createSceneUniforms = () => ({
  // The bounding cylinder's bottom, radius and top, in metres.
  sceneBound: { value: new Float32Array(3) },
  // Every slot's centre and radius, in metres, then sRGB colour and
  // roughness.
  sceneParams: { value: new Float32Array(SCENE_VECTORS * 4) },
  sceneSeconds: { value: 0 },
  shapeCount: { value: 0 },
});

/** #### Copies a scene's live values into the scene's uniforms, in place
 * - Writes into the arrays the uniforms already hold, so it must be given
 *   the material's own `uniforms`.
 * - Clamps each radius at 0, since an underdamped spring can pass through
 *   0, and derives `shapeCount` from the clamped radii.
 * - Leaves `sceneSeconds`, which src/main.js advances.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param uniforms The material's uniforms, as createSceneUniforms() made
 *   them and UniformsUtils.merge() copied them.
 * @param motion The scene's motion, as src/motion/scene-motion.js keeps it:
 *   `values`, a packed scene, and `bound`, its padded cylinder in metres.
 */
export const writeSceneUniforms = (uniforms, motion) => {
  const { bound, values } = motion;
  const params = uniforms.sceneParams.value;
  params.set(values);
  for (let slot = 0; slot < SHAPE_SLOTS; slot++) {
    const radius = slot * FLOATS_PER_SHAPE + 3;
    params[radius] = Math.max(params[radius], 0);
  }
  uniforms.shapeCount.value = shapeCountOf(params);

  const sceneBound = uniforms.sceneBound.value;
  sceneBound[0] = bound.bottomMeters;
  sceneBound[1] = bound.radiusMeters;
  sceneBound[2] = bound.topMeters;
};
