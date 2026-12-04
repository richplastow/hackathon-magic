/**
 * @fileoverview
 * Fits the camera to the scene: the sphere round its bounding cylinder,
 * the distance at which that sphere fills the view, and how far up the
 * view to raise it. Pure maths, with no DOM or GPU access.
 */

/** #### Returns the camera distance at which a sphere fills the view
 * - Ported from pureland-simulator's src/camera/fit.js.
 * - The sphere fills the view's smaller dimension, width or height.
 * - The sphere is centred on the camera's line of sight, so anything inside
 *   it stays in view however it moves within the sphere, towards the camera
 *   included.
 * @param aspect The view's width divided by its height.
 * @param fovDegrees The camera's vertical field of view, in degrees, as
 *   Three.js takes it.
 * @param radius The sphere's radius, in metres.
 * @returns The distance from the camera to the sphere's centre, in metres.
 */
export const distanceToFitSphere = (aspect, fovDegrees, radius) => {
  const verticalHalfRadians = (fovDegrees * Math.PI) / 360;
  const horizontalHalfRadians = Math.atan(
    Math.tan(verticalHalfRadians) * aspect,
  );

  // The view's edge is tangent to the sphere at that half-angle.
  return (
    radius / Math.sin(Math.min(verticalHalfRadians, horizontalHalfRadians))
  );
};

/** #### Works out the sphere round a scene's bounding cylinder, in place
 * - Centred on the Y axis half way between the bottom and the top, of
 *   radius the hypotenuse of the cylinder's radius and half its height.
 * - A cylinder of zero radius, a scene with no shape, gives a sphere of
 *   radius 0.
 * - Allocates nothing, so it is safe on the per-frame path.
 * @param bound The scene's cylinder: `bottomMeters`, `radiusMeters` and
 *   `topMeters`.
 * @param sphere The sphere to write, mutated: `centerMeters`, its height,
 *   and `radiusMeters`.
 * @returns The sphere.
 */
export const fitSphereOfBound = (bound, sphere) => {
  if (!(bound.radiusMeters > 0)) {
    sphere.centerMeters = 0;
    sphere.radiusMeters = 0;
    return sphere;
  }
  const halfHeightMeters = 0.5 * (bound.topMeters - bound.bottomMeters);
  sphere.centerMeters = 0.5 * (bound.bottomMeters + bound.topMeters);
  sphere.radiusMeters = Math.hypot(bound.radiusMeters, halfHeightMeters);
  return sphere;
};

/** #### Returns the camera distance at which a sphere fills the view above
 *   a band kept clear along its bottom
 * - As distanceToFitSphere(), but fitting the sphere into the view's top
 *   `1 - reserveShare` of its height, and all of its width: the vertical
 *   half-angle's tangent shrinks by that share, as a frustum's height at
 *   any distance does, and the horizontal half-angle is as it was.
 * @param aspect The view's width divided by its height.
 * @param fovDegrees The camera's vertical field of view, in degrees.
 * @param radius The sphere's radius, in metres.
 * @param reserveShare The share of the view's height kept clear along its
 *   bottom, unitless, from 0 up to but not including 1.
 * @returns The distance from the camera to the sphere's centre, in metres.
 */
export const distanceToFitSphereAbove = (
  aspect,
  fovDegrees,
  radius,
  reserveShare,
) => {
  const open = 1 - reserveShare;
  const verticalTan = Math.tan((fovDegrees * Math.PI) / 360);
  // A narrower field of view and a wider aspect that leave the horizontal
  // half-angle as it was.
  const openFovDegrees = (720 * Math.atan(verticalTan * open)) / (2 * Math.PI);
  return distanceToFitSphere(aspect / open, openFovDegrees, radius);
};

/** #### Returns how far up the view to raise the scene, in CSS pixels
 * - Raises it by `share` of the view's height, but never by more than the
 *   room above a sphere fitted to the view's width, half the height less
 *   the width, so a landscape view, whose fitted sphere fills its height,
 *   is not raised at all.
 * - For PerspectiveCamera's setViewOffset(), as its `y`: a positive value
 *   moves the view's window down, so the scene draws higher.
 * @param width The view's width, in CSS pixels.
 * @param height The view's height, in CSS pixels.
 * @param share The raise wanted, as a share of the view's height,
 *   unitless.
 * @returns The raise, in CSS pixels, 0 or more.
 */
export const sceneRaiseOf = (width, height, share) =>
  Math.min(share * height, Math.max(0.5 * (height - width), 0));

/** #### Returns how far up the view to raise the scene to sit centred above
 *   a band kept clear along its bottom, in CSS pixels
 * - Half the band's height, for setViewOffset()'s `y`, as sceneRaiseOf()
 *   gives. Not capped: distanceToFitSphereAbove() has already made room.
 * @param height The view's height, in CSS pixels.
 * @param reserveShare The share of the view's height kept clear along its
 *   bottom, unitless.
 * @returns The raise, in CSS pixels, 0 or more.
 */
export const reservedRaiseOf = (height, reserveShare) =>
  0.5 * reserveShare * height;
