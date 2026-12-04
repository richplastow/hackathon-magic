/**
 * @fileoverview
 * The scene's signed distance field, a smooth union of bobbing spheres, as
 * a GLSL chunk, the uniforms it reads, and the writers that copy a scene's
 * live values, its shape flags and the magic snowball into them. A hard
 * shape joins by a plain minimum, crisp; a spotted one wears a texture of
 * round spots, and a capped one a round cap over its top; a cool one has
 * its shadows tinted cool. The magic snowball is one more hard sphere,
 * outside the slots, in the snowball material.
 */

import {
  FLOATS_PER_SHAPE,
  SCENE_VECTORS,
  SHAPE_BLEND_METERS,
  SHAPE_BOB_HERTZ,
  SHAPE_BOB_METERS,
  SHAPE_BOB_PHASE_TURNS,
  SHAPE_SLOTS,
  SNOWBALL_COLOR,
  SNOWBALL_ROUGHNESS,
  VECTORS_PER_SHAPE,
  shapeCountOf,
} from "../scene/layout.js";
import { channelsOf, isSceneTextured } from "../scene/pack.js";
import { toGlslFloat } from "./literals.js";

// The spot texture: this many round spots on a spotted shape, each of this
// angular radius about the shape's centre, in radians, with an edge this
// wide beyond it, in radians, spread round the shape's axis by the golden
// angle a spot and evenly in polar angle between a margin from either
// pole. The same spots on every spotted shape, so a bigger shape wears
// bigger spots.
const SPOT_COUNT = 7;
const SPOT_RADIUS_RADIANS = 0.5 / 3;
const SPOT_EDGE_RADIANS = 0.05;
// The edge's width in the cosine, which the shader compares.
const SPOT_EDGE_COSINE =
  Math.cos(SPOT_RADIUS_RADIANS) -
  Math.cos(SPOT_RADIUS_RADIANS + SPOT_EDGE_RADIANS);
const SPOT_TURN_RADIANS = Math.PI * (3 - Math.sqrt(5));
const SPOT_POLAR_MARGIN_RADIANS = Math.PI / 4;
// The cap texture: one round patch over a capped shape's top, of this
// angular radius about the shape's centre from straight up, in radians,
// with an edge this wide beyond it, and this roughness, lower than the
// shape's, as icing is glossier than a pudding. First guesses, to tune by
// eye.
const CAP_RADIUS_RADIANS = 0.9;
const CAP_EDGE_RADIANS = 0.08;
const CAP_EDGE_COSINE =
  Math.cos(CAP_RADIUS_RADIANS) -
  Math.cos(CAP_RADIUS_RADIANS + CAP_EDGE_RADIANS);
const CAP_ROUGHNESS = 0.45;
// The cool shadow tint: a linear multiplier on the indirect light, which
// is all that lights a shadow, towards cyan and blue.
const COOL_SHADOW_TINT = [0.55, 0.85, 1];
const coolShadowTintGlsl = COOL_SHADOW_TINT.map(toGlslFloat).join(", ");
// The magic snowball's sRGB colour and roughness, as one GLSL vector.
const snowballLookGlsl = [...channelsOf(SNOWBALL_COLOR), SNOWBALL_ROUGHNESS]
  .map(toGlslFloat)
  .join(", ");

/** The spots' unit directions from a shape's centre, as a GLSL array
 * constructor. */
const spotDirectionsGlsl = () => {
  const polarSpan = Math.PI - 2 * SPOT_POLAR_MARGIN_RADIANS;
  const directions = Array.from({ length: SPOT_COUNT }, (_, index) => {
    const polar =
      SPOT_POLAR_MARGIN_RADIANS + (polarSpan * (index + 0.5)) / SPOT_COUNT;
    const turn = index * SPOT_TURN_RADIANS;
    return [
      Math.sin(polar) * Math.sin(turn),
      Math.cos(polar),
      Math.sin(polar) * Math.cos(turn),
    ]
      .map(toGlslFloat)
      .join(", ");
  });
  return `vec3[${SPOT_COUNT}](${directions
    .map((direction) => `vec3(${direction})`)
    .join(", ")})`;
};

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
 * - The flag masks, a bit a slot, mark the hard slots, which join the
 *   field by a plain minimum and keep their own colour, unblended; the
 *   spotted slots, whose colour mixes to `spotColor` on the spots, and the
 *   capped slots, whose colour mixes to `capColor` over the top, both by
 *   `spotShare`; and the cool slots, whose sceneShadowTintOf() is the
 *   cool tint.
 * - The magic snowball, `snowball`, is one more sphere, hard, in the
 *   snowball material and cool, with the material id `SNOWBALL_ID`, past
 *   every slot; none while its radius is 0 or less.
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
  // The flag masks, bit i for slot i, as src/scene/pack.js packs them.
  uniform int cappedSlots;
  uniform int coolSlots;
  uniform int hardSlots;
  uniform int spottedSlots;
  // How far the spots and the caps have come in, 0 none to 1 full, and
  // their sRGB colours.
  uniform float spotShare;
  uniform vec3 capColor;
  uniform vec3 spotColor;
  // The magic snowball: its centre, in metres, and its radius, 0 or less
  // for none.
  uniform vec4 snowball;

  const int SPOT_COUNT = ${SPOT_COUNT};
  const vec3 SPOT_DIRECTIONS[${SPOT_COUNT}] = ${spotDirectionsGlsl()};
  const float SPOT_COSINE = ${toGlslFloat(Math.cos(SPOT_RADIUS_RADIANS))};
  const float SPOT_EDGE_COSINE = ${toGlslFloat(SPOT_EDGE_COSINE)};
  const float CAP_COSINE = ${toGlslFloat(Math.cos(CAP_RADIUS_RADIANS))};
  const float CAP_EDGE_COSINE = ${toGlslFloat(CAP_EDGE_COSINE)};
  const float CAP_ROUGHNESS = ${toGlslFloat(CAP_ROUGHNESS)};
  const vec3 COOL_SHADOW_TINT = vec3(${coolShadowTintGlsl});
  const int SHAPE_SLOTS = ${SHAPE_SLOTS};
  // The snowball's material id, past every slot, and its sRGB colour and
  // roughness.
  const int SNOWBALL_ID = SHAPE_SLOTS;
  const vec4 SNOWBALL_LOOK = vec4(${snowballLookGlsl});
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

  // Whether a flag mask has the slot's bit.
  bool slotHas(int mask, int slot) {
    return ((mask >> slot) & 1) == 1;
  }

  // The scene's field: the smooth union of every soft shape of radius
  // above 0 but the hidden one, by iq's quadratic smooth minimum,
  // https://iquilezles.org/articles/smin/, and the plain union of the hard
  // ones, the magic snowball among them, the two joined by a plain
  // minimum, with the nearest shape's slot, or SNOWBALL_ID, as the
  // material id. A shadow ray reads the same field.
  vec2 sceneFieldOf(vec3 p, int hidden, bool isShadowRay) {
    float softField = NO_SURFACE_METERS;
    float hardField = NO_SURFACE_METERS;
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
      if (slotHas(hardSlots, slot)) hardField = min(hardField, d);
      else softField = smoothMinDistance(softField, d, SHAPE_BLEND_METERS);
    }
    if (snowball.w > 0.0) {
      float d = sphereDistance(p - snowball.xyz, snowball.w);
      if (d < nearest) materialId = float(SNOWBALL_ID);
      hardField = min(hardField, d);
    }
    return vec2(min(softField, hardField), materialId);
  }

  // How far a point on a shape's surface lies within a spot, 0 outside to
  // 1 inside, from its unit direction from the shape's centre: the nearest
  // spot's smoothstep over its edge.
  float spotShareAt(vec3 direction) {
    float share = 0.0;
    for (int spot = 0; spot < SPOT_COUNT; spot++) {
      float facing = dot(direction, SPOT_DIRECTIONS[spot]);
      share = max(
        share,
        smoothstep(SPOT_COSINE - SPOT_EDGE_COSINE, SPOT_COSINE, facing)
      );
    }
    return share;
  }

  // A slot's sRGB colour and roughness at the point: its own, mixed to
  // the spot colour on a spotted slot's spots, and to the cap colour and
  // CAP_ROUGHNESS over a capped slot's top, where the direction from its
  // centre is within CAP_COSINE of straight up, smoothstepped over the
  // edge, both by spotShare. The cap goes over the spots.
  vec4 slotLookOf(int slot, vec3 point) {
    vec4 look = sceneParams[slot * VECTORS_PER_SHAPE + 1];
    bool isSpotted = slotHas(spottedSlots, slot);
    bool isCapped = slotHas(cappedSlots, slot);
    if (!isSpotted && !isCapped) return look;
    vec3 direction = normalize(point - shapeCenterOf(slot));
    if (isSpotted) {
      look.rgb = mix(look.rgb, spotColor, spotShare * spotShareAt(direction));
    }
    if (isCapped) {
      float share = spotShare * smoothstep(
        CAP_COSINE - CAP_EDGE_COSINE,
        CAP_COSINE,
        direction.y
      );
      look.rgb = mix(look.rgb, capColor, share);
      look.a = mix(look.a, CAP_ROUGHNESS, share);
    }
    return look;
  }

  // The shapes' sRGB colours and roughnesses at the point, each soft shape
  // weighted by how far within SHAPE_BLEND_METERS of its surface the point
  // lies, so a join blends with no seam. A hard material is its own slot's
  // look, unblended, and the hard shapes blend into nothing; the snowball
  // is its own look. Where no soft shape is that close, the material id's
  // own slot.
  vec4 shapeLookOf(float materialId, vec3 point) {
    int own = int(materialId + 0.5);
    if (own == SNOWBALL_ID) return SNOWBALL_LOOK;
    if (slotHas(hardSlots, own)) return slotLookOf(own, point);
    vec4 sum = vec4(0.0);
    float weights = 0.0;
    for (int slot = 0; slot < SHAPE_SLOTS; slot++) {
      if (slot >= shapeCount) break;
      if (sceneParams[slot * VECTORS_PER_SHAPE].w <= 0.0) continue;
      if (slotHas(hardSlots, slot)) continue;
      float weight = max(
        SHAPE_BLEND_METERS - shapeDistanceOf(point, slot),
        0.0
      );
      if (weight <= 0.0) continue;
      sum += weight * slotLookOf(slot, point);
      weights += weight;
    }
    if (weights <= 0.0) return slotLookOf(own, point);
    return sum / weights;
  }

  // The tint on the indirect light at a material, which is all that lights
  // its shadows: cool on a cool slot and on the snowball, none on the rest.
  vec3 sceneShadowTintOf(float materialId) {
    int own = int(materialId + 0.5);
    return own == SNOWBALL_ID || slotHas(coolSlots, own)
      ? COOL_SHADOW_TINT
      : vec3(1.0);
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
  // The caps' sRGB colour.
  capColor: { value: new Float32Array(3) },
  // The flag masks, bit i for slot i.
  cappedSlots: { value: 0 },
  coolSlots: { value: 0 },
  hardSlots: { value: 0 },
  // The bounding cylinder's bottom, radius and top, in metres.
  sceneBound: { value: new Float32Array(3) },
  // Every slot's centre and radius, in metres, then sRGB colour and
  // roughness.
  sceneParams: { value: new Float32Array(SCENE_VECTORS * 4) },
  sceneSeconds: { value: 0 },
  shapeCount: { value: 0 },
  // The magic snowball's centre and radius, in metres: none at 0.
  snowball: { value: new Float32Array(4) },
  // The spots' sRGB colour, and how far they and the caps have come in, 0
  // to 1.
  spotColor: { value: new Float32Array(3) },
  spotShare: { value: 0 },
  spottedSlots: { value: 0 },
});

/** #### Writes a scene's shape flags into the scene's uniforms, in place
 * - The cool and hard masks are the scene's. The spotted and capped masks
 *   and their colours are the scene's only when it has a texture, spots
 *   or a cap, as isSceneTextured() in src/scene/pack.js tells: a scene
 *   with none keeps the last scene's, so its texture can fade out, by
 *   `spotShare`, which src/main.js springs, on the shapes it was on.
 * @param uniforms The material's uniforms, as createSceneUniforms() made
 *   them and UniformsUtils.merge() copied them.
 * @param flags The scene's flags, as sceneFlagsOf() in src/scene/pack.js
 *   gives them.
 */
export const writeSceneFlags = (uniforms, flags) => {
  uniforms.coolSlots.value = flags.coolShadow;
  uniforms.hardSlots.value = flags.hard;
  if (!isSceneTextured(flags)) return;
  uniforms.cappedSlots.value = flags.capped;
  uniforms.capColor.value.set(flags.capColor);
  uniforms.spottedSlots.value = flags.spotted;
  uniforms.spotColor.value.set(flags.spotColor);
};

/** #### Writes the magic snowball into the scene's uniforms, in place
 * - Call it after writeSceneUniforms(): it grows the bound the march runs
 *   within to hold the snowball, which lies outside the scene's own
 *   cylinder while it charges. A radius of 0 or less writes none, and
 *   leaves the bound.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param uniforms The material's uniforms, as createSceneUniforms() made
 *   them and UniformsUtils.merge() copied them.
 * @param xMeters The snowball's centre in the world, in metres.
 * @param yMeters The snowball's centre in the world, in metres.
 * @param zMeters The snowball's centre in the world, in metres.
 * @param radiusMeters The snowball's radius, in metres.
 */
export const writeSnowball = (
  uniforms,
  xMeters,
  yMeters,
  zMeters,
  radiusMeters,
) => {
  const snowball = uniforms.snowball.value;
  snowball[0] = xMeters;
  snowball[1] = yMeters;
  snowball[2] = zMeters;
  snowball[3] = radiusMeters;
  if (!(radiusMeters > 0)) return;
  const bound = uniforms.sceneBound.value;
  const reach = Math.hypot(xMeters, zMeters) + radiusMeters;
  if (bound[1] > 0) {
    bound[0] = Math.min(bound[0], yMeters - radiusMeters);
    bound[1] = Math.max(bound[1], reach);
    bound[2] = Math.max(bound[2], yMeters + radiusMeters);
  } else {
    bound[0] = yMeters - radiusMeters;
    bound[1] = reach;
    bound[2] = yMeters + radiusMeters;
  }
};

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
