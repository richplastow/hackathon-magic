/**
 * @fileoverview
 * Counts the uniform vectors a linked shader program uses, as the GLSL ES
 * 3.00 packing rules allot them, so start-up can show how close the
 * fragment shader sits to WebGL 2's guaranteed 224
 * (`MAX_FRAGMENT_UNIFORM_VECTORS`). Pure: it takes the list
 * `gl.getActiveUniform()` gives and touches no GL object, so Node can run
 * it.
 */

// The GL type numbers of the matrices, from the WebGL 2 specification's
// table of uniform types,
// https://registry.khronos.org/webgl/specs/latest/2.0/: the square
// ones, and the non-square `matCxR` ones, which take their C columns.
const MATRIX_COLUMNS = new Map([
  [0x8b5a, 2], // FLOAT_MAT2
  [0x8b5b, 3], // FLOAT_MAT3
  [0x8b5c, 4], // FLOAT_MAT4
  [0x8b65, 2], // FLOAT_MAT2x3
  [0x8b66, 2], // FLOAT_MAT2x4
  [0x8b67, 3], // FLOAT_MAT3x2
  [0x8b68, 3], // FLOAT_MAT3x4
  [0x8b69, 4], // FLOAT_MAT4x2
  [0x8b6a, 4], // FLOAT_MAT4x3
]);

// The GL type numbers of the samplers, from the same table. A sampler takes
// no uniform vector.
const SAMPLER_TYPES = new Set([
  0x8b5e, // SAMPLER_2D
  0x8b5f, // SAMPLER_3D
  0x8b60, // SAMPLER_CUBE
  0x8b62, // SAMPLER_2D_SHADOW
  0x8dc1, // SAMPLER_2D_ARRAY
  0x8dc4, // SAMPLER_2D_ARRAY_SHADOW
  0x8dc5, // SAMPLER_CUBE_SHADOW
  0x8dca, // INT_SAMPLER_2D
  0x8dcb, // INT_SAMPLER_3D
  0x8dcc, // INT_SAMPLER_CUBE
  0x8dcf, // INT_SAMPLER_2D_ARRAY
  0x8dd2, // UNSIGNED_INT_SAMPLER_2D
  0x8dd3, // UNSIGNED_INT_SAMPLER_3D
  0x8dd4, // UNSIGNED_INT_SAMPLER_CUBE
  0x8dd7, // UNSIGNED_INT_SAMPLER_2D_ARRAY
]);

/** #### Sums the uniform vectors of a list of active uniforms
 * - A `matCxR` element, square or not, takes its C columns; a sampler
 *   none; anything else, scalar or vector, one.
 * - Each lone scalar counts as a whole vector, so the sum errs high, never
 *   low.
 * @param uniforms Active uniforms, each its `size` (the array length, 1
 *   for a lone uniform) and its GL `type` number, as `gl.getActiveUniform()`
 *   gives them.
 * @returns The count of uniform vectors.
 */
export const uniformVectorsOf = (uniforms) => {
  let vectors = 0;
  for (const { size, type } of uniforms) {
    if (SAMPLER_TYPES.has(type)) continue;
    vectors += size * (MATRIX_COLUMNS.get(type) ?? 1);
  }
  return vectors;
};
