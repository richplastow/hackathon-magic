/**
 * @fileoverview
 * GLSL distance functions and operators, as a chunk a scene's field needs
 * pasted before it. Every function takes the sampled point first, as the
 * articles it follows do, then its other arguments A-Z, and returns a
 * distance in metres that never overestimates the true one.
 */

/** #### The GLSL chunk of distance primitives and operators
 * - Each formula follows one of Inigo Quilez's articles, on distance
 *   functions, https://iquilezles.org/articles/distfunctions/, or on 2D
 *   distance functions, https://iquilezles.org/articles/distfunctions2d/,
 *   and the comment beside it names the function there.
 * - A primitive's distance is exact, but for the ellipsoid's. An
 *   operator's, and the ellipsoid's, is a bound, which can underestimate
 *   the distance but never overestimate it, so a march that steps by it
 *   never crosses a surface.
 * - The segment and the cone divide by a squared length that can be 0, as
 *   for a shape of zero height or a cone that has no height;
 *   each divisor is held at `MIN_DIVISOR_METERS_SQUARED` or more, so the
 *   distance stays exact to the point or disc the shape becomes, never
 *   NaN.
 * - Ends with the integer hash that fields share.
 */
export const primitivesChunk = /* glsl */ `
  // The least a squared length may be as a divisor, in square metres: a
  // micrometre squared, which errs by at most a micrometre elsewhere.
  const float MIN_DIVISOR_METERS_SQUARED = 1e-12;
  // The distance a field returns for a part it skips, in metres: far past
  // the reach of any march, so the part never draws.
  const float NO_SURFACE_METERS = 1e3;

  // The distance to a box centred on the origin, of the given half extents
  // along x, y and z: iq's sdBox, exact.
  float boxDistance(vec3 p, vec3 halfExtents) {
    vec3 q = abs(p) - halfExtents;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
  }

  // The distance to a cone on the Y axis with its tip cut off, centred on
  // the origin, of the given bottom and top radii and half height: iq's
  // sdCappedCone, exact, with its divisor guarded. It takes the point in
  // the plane of revolution, q, its distance from the Y axis and its
  // height, which the caller works out once for every part it samples.
  float cappedConeDistance(
    vec2 q,
    float bottomRadius,
    float halfHeight,
    float topRadius
  ) {
    vec2 k1 = vec2(topRadius, halfHeight);
    vec2 k2 = vec2(topRadius - bottomRadius, 2.0 * halfHeight);
    vec2 ca = vec2(
      q.x - min(q.x, q.y < 0.0 ? bottomRadius : topRadius),
      abs(q.y) - halfHeight
    );
    float along = dot(k1 - q, k2) /
      max(dot(k2, k2), MIN_DIVISOR_METERS_SQUARED);
    vec2 cb = q - k1 + k2 * clamp(along, 0.0, 1.0);
    float s = cb.x < 0.0 && ca.y < 0.0 ? -1.0 : 1.0;
    return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
  }

  // The distance to a cylinder on the Y axis, centred on the origin, of the
  // given radius and half height: iq's sdCappedCylinder.
  float cappedCylinderDistance(vec3 p, float halfHeight, float radius) {
    vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(radius, halfHeight);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
  }

  // The distance to an ellipsoid centred on the origin, of the given radii
  // along x, y and z: iq's sdEllipsoid, which the article marks a bound,
  // not exact: it can underestimate the distance away from the surface,
  // but is zero on it, so it needs no step factor. The divisor is guarded
  // at the centre, where it is 0.
  float ellipsoidDistance(vec3 p, vec3 radii) {
    float k0 = length(p / radii);
    float k1 = length(p / (radii * radii));
    return k0 * (k0 - 1.0) / max(k1, MIN_DIVISOR_METERS_SQUARED);
  }

  // The capped cone with its edges rounded off by the rounding, which keeps
  // its height, and its radii where its side is upright: iq's opRound on a
  // smaller capped cone, exact. It takes q, as cappedConeDistance() does.
  float roundedCappedConeDistance(
    vec2 q,
    float bottomRadius,
    float halfHeight,
    float rounding,
    float topRadius
  ) {
    return cappedConeDistance(
      q,
      bottomRadius - rounding,
      halfHeight - rounding,
      topRadius - rounding
    ) - rounding;
  }

  // The capped cylinder with its edges rounded off by the rounding, which
  // keeps its radius and height: iq's opRound on a smaller cylinder.
  float roundedCylinderDistance(
    vec3 p,
    float halfHeight,
    float radius,
    float rounding
  ) {
    return cappedCylinderDistance(
      p,
      halfHeight - rounding,
      radius - rounding
    ) - rounding;
  }

  // The union of two distances, a and b, with the crease where they meet
  // filled by a fillet the blend wide, in metres: iq's quadratic polynomial
  // smooth minimum, https://iquilezles.org/articles/smin/. It differs from
  // min() only where the two lie within the blend of each other, and there
  // reads up to a quarter of the blend less. Its gradient is a weighted
  // mean of the two inputs', so it is a bound and needs no step factor. The
  // blend must be above 0.
  float smoothMinDistance(float a, float b, float blend) {
    float h = max(blend - abs(a - b), 0.0) / blend;
    return min(a, b) - 0.25 * blend * h * h;
  }

  // The intersection of two distances, a and b, with the edge where they
  // meet rounded off over the blend, in metres: iq's quadratic polynomial
  // smooth maximum, the smooth minimum of the two negated, negated,
  // https://iquilezles.org/articles/smin/. It reads up to a quarter of the
  // blend more than max(), never less, and is a bound for the same reason
  // the smooth minimum is. The blend must be above 0.
  float smoothMaxDistance(float a, float b, float blend) {
    return -smoothMinDistance(-a, -b, blend);
  }

  // The distance to a segment between two points in 2D: iq's sdSegment,
  // exact, with its divisor guarded.
  float segmentDistance(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(
      dot(pa, ba) / max(dot(ba, ba), MIN_DIVISOR_METERS_SQUARED),
      0.0,
      1.0
    );
    return length(pa - ba * h);
  }

  // The distance to a sphere centred on the origin, of the given radius:
  // iq's sdSphere, exact.
  float sphereDistance(vec3 p, float radius) {
    return length(p) - radius;
  }

  // The distance to what is left of a shape once a cut is taken from it:
  // iq's opSubtraction, a bound.
  float subtractDistance(float cut, float from) {
    return max(-cut, from);
  }

  // The distance to a capsule on the Y axis, from the origin up to the
  // height, of the given radius: iq's sdVerticalCapsule, exact.
  float verticalCapsuleDistance(vec3 p, float height, float radius) {
    p.y -= clamp(p.y, 0.0, height);
    return length(p) - radius;
  }

  // The distance to a solid wedge about +X in the xz plane, the half angle
  // each side of +X, extruded along the Y axis: iq's sdPie,
  // https://iquilezles.org/articles/distfunctions2d/, with no radius to
  // cut it, exact. Behind the apex it is the distance to the Y axis, so a
  // wedge however thin never stops a ray short of it, as a max of two
  // half-spaces would. The extrusion ignores height, so it takes the
  // point's x and z alone, as xz.
  float wedgeDistance(vec2 xz, float halfAngle) {
    // The point in sdPie's plane, folded onto one side of the wedge's axis.
    vec2 q = vec2(abs(xz.y), xz.x);
    vec2 c = vec2(sin(halfAngle), cos(halfAngle));
    float m = length(q - c * max(dot(q, c), 0.0));
    return m * sign(c.y * q.x - c.x * q.y);
  }

  // Chris Wellons's lowbias32 integer hash,
  // https://nullprogram.com/blog/2018/07/31/, as a field can use for a seed.
  uint lowbias32(uint x) {
    x ^= x >> 16;
    x *= 0x7feb352du;
    x ^= x >> 15;
    x *= 0x846ca68bu;
    x ^= x >> 16;
    return x;
  }

  // The next hash of a sequence, and a number from 0 up to 1 from a hash.
  uint nextHash(uint hash) {
    return lowbias32(hash + 0x9e3779b9u);
  }
  float unitOfHash(uint hash) {
    return float(hash >> 8u) / 16777216.0;
  }
`;
