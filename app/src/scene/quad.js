/**
 * @fileoverview
 * The full-screen quad that the raymarching shader draws on: the only
 * geometry in the scene.
 */

import {
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from "three";
import { raymarchFragmentShader } from "../raymarch/fragment.js";
import { quadVertexShader } from "../raymarch/vertex.js";
import { createSceneUniforms } from "../sdf/scene.js";

const QUAD_SIZE_CLIP = 2; // the quad spans clip space, -1 to 1

/** #### Creates the full-screen quad, lit by the scene's lights
 * - Its ShaderMaterial has `lights: true`, so each frame the renderer fills
 *   the light uniforms that UniformsLib.lights declares from the scene's
 *   lights, and `dfgLUT`, the lookup texture Three.js's physical shading
 *   reads, from its own. `sheenTint`, a linear colour that
 *   setLightsForColorScheme() writes each frame, tints the sheen, and
 *   `grazingDim`, which it also writes, dims the sheen and back light
 *   where a surface is seen edge-on, and `colorSchemeBlend`, which it
 *   writes too, fades the vignette. `viewportAspect`, the canvas's width
 *   over its height, is written by resize() in src/main.js. The material
 *   has `dithering: true`, so the vignette's bands do not step.
 * - UniformsUtils.merge() clones each Color, matrix, vector and texture it
 *   is given, those in an array included, but passes a Float32Array by
 *   reference. The camera's two matrices, which the shader must read live,
 *   are therefore added after the merge by reference, as the camera
 *   updates both in place; and a scene is written into the material's own
 *   `uniforms`, never into the object createSceneUniforms() returned.
 * - The quad is never frustum culled: its corners are clip-space corners,
 *   which Three.js would otherwise test against the camera's frustum as if
 *   they were world positions.
 * @param camera The PerspectiveCamera whose rays the shader marches.
 * @returns The Mesh, to add to the scene.
 */
export const createRaymarchQuad = (camera) => {
  const uniforms = UniformsUtils.merge([
    UniformsLib.lights,
    { colorSchemeBlend: { value: 0 } },
    { dfgLUT: { value: null } },
    { grazingDim: { value: 0 } },
    { sheenTint: { value: new Color() } },
    { viewportAspect: { value: 1 } },
    createSceneUniforms(),
  ]);
  uniforms.cameraProjectionMatrixInverse = {
    value: camera.projectionMatrixInverse,
  };
  uniforms.cameraWorldMatrix = { value: camera.matrixWorld };

  const material = new ShaderMaterial({
    dithering: true,
    fragmentShader: raymarchFragmentShader,
    lights: true,
    uniforms,
    vertexShader: quadVertexShader,
  });
  const quad = new Mesh(
    new PlaneGeometry(QUAD_SIZE_CLIP, QUAD_SIZE_CLIP),
    material,
  );
  quad.frustumCulled = false;
  return quad;
};
