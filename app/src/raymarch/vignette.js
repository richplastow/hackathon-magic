/**
 * @fileoverview
 * The squircle vignette, as GLSL for the raymarch fragment shader: its
 * weight at a pixel, the exposure and glow it applies to the scene, and the
 * premultiplied backdrop colour that vignettes the page behind a transparent
 * canvas.
 */

/** #### The vignette's GLSL chunk, for the raymarch fragment shader
 * - Needs `colorSchemeBlend` and `viewportAspect` declared before it, and
 *   `<common>` and `<dithering_pars_fragment>` included before it, as
 *   src/raymarch/fragment.js does.
 * - The vignette is a photographic darkening in Light Mode and a reddish
 *   glow in Dark Mode, and fades between the two with the colour scheme
 *   blend. The scene takes it as `colour * exposure + glow` in linear light.
 *   The canvas stays transparent, so where a ray misses the scene,
 *   vignetteBackdrop() outputs the premultiplied colour that, composited over
 *   the assumed page colour, gives the vignetted page.
 */
export const vignetteChunk = /* glsl */ `
  // The vignette's tuning values, to tune by eye. The band's width, and the
  // corner radius of the box it hugs, in half the viewport's short side.
  const float VIGNETTE_WIDTH = 0.4;
  const float VIGNETTE_CORNER_RADIUS = 0.5;
  // How far the band's outer edge lies beyond the viewport's edge, in half
  // the viewport's short side: 0.0 puts full strength at the viewport's
  // edge, and more pushes the band outwards, so less of it shows and what
  // shows hugs the edges. One per scheme, blended like the strengths.
  const float LIGHT_MODE_VIGNETTE_OUTSET = 0.0;
  const float DARK_MODE_VIGNETTE_OUTSET = 0.15;
  // Light Mode's exposure at the band's edge, a linear multiplier, unitless.
  const float LIGHT_MODE_VIGNETTE_EDGE_EXPOSURE = 0.75;
  // Dark Mode's glow at the band's edge, linear radiance added.
  const vec3 DARK_MODE_VIGNETTE_GLOW = vec3(0.004, 0.002, 0.002);

  // The page's colour in each scheme, sRGB, unitless: #181818 and #eeeeee,
  // as --page-color in styles/main.css sets them. CSS cannot read a GLSL
  // constant, so that custom property names this file in its comment, and
  // the two copies are changed together. Both stay below 1.0, so
  // vignetteBackdrop() may divide by 1.0 minus either.
  const vec3 DARK_PAGE_COLOR_SRGB = vec3(24.0 / 255.0);
  const vec3 LIGHT_PAGE_COLOR_SRGB = vec3(238.0 / 255.0);

  // The vignette's weight at a pixel, from 0.0 beyond the band to 1.0 at its
  // outer edge: a smoothstep over the rounded-box distance from the pixel to
  // an inner box, in half the viewport's short side. The inner box lies
  // VIGNETTE_WIDTH inside the band's outer edge, which lies the scheme's
  // outset beyond the viewport's edge, with the corner radius clamped to its
  // short half-size so it stays valid. So the band is as wide in pixels
  // along every edge and stays at its peak in the corners; at an outset of
  // 0.0 it reaches 1.0 at the middle of each edge. The rounded box is iq's,
  // from https://iquilezles.org/articles/distfunctions2d/.
  float vignetteWeight(vec2 ndc) {
    vec2 viewportHalf = vec2(viewportAspect, 1.0) / min(viewportAspect, 1.0);
    float outset = mix(
      DARK_MODE_VIGNETTE_OUTSET,
      LIGHT_MODE_VIGNETTE_OUTSET,
      colorSchemeBlend
    );
    vec2 innerHalf = viewportHalf - VIGNETTE_WIDTH + outset;
    float radius = min(VIGNETTE_CORNER_RADIUS, min(innerHalf.x, innerHalf.y));
    vec2 q = abs(ndc) * viewportHalf - innerHalf + radius;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
    return smoothstep(0.0, VIGNETTE_WIDTH, d);
  }

  // The linear multiplier at weight t: 1.0 in the middle, falling towards
  // LIGHT_MODE_VIGNETTE_EDGE_EXPOSURE as the weight and the blend rise.
  float vignetteExposure(float t) {
    return mix(1.0, LIGHT_MODE_VIGNETTE_EDGE_EXPOSURE, t * colorSchemeBlend);
  }

  // The linear radiance added at weight t, rising to DARK_MODE_VIGNETTE_GLOW
  // as the weight rises and the blend falls.
  vec3 vignetteGlow(float t) {
    return DARK_MODE_VIGNETTE_GLOW * t * (1.0 - colorSchemeBlend);
  }

  // The premultiplied colour for a pixel where the ray misses the scene.
  // Beyond the band it is vec4(0.0), so the page shows through unchanged.
  // Inside it, the target is the assumed page colour, linearised, exposed
  // and glowed, then encoded to sRGB and dithered: te. The canvas
  // premultiplies, so its colour must not exceed its alpha, which the WebGL
  // spec leaves undefined otherwise. So the alpha is the least that holds
  // both bounds, for each channel c: 1.0 - te / page keeps the colour at or
  // above 0.0 (a darkening), and (te - page) / (1.0 - page) keeps it at or
  // below the alpha (a glow). The colour is then te - (1.0 - alpha) * page,
  // and composited over the page it equals te exactly. The clamps absorb
  // rounding. These paths skip tone mapping: the page is a display colour.
  vec4 vignetteBackdrop(vec2 ndc) {
    float t = vignetteWeight(ndc);
    if (t <= 0.0) return vec4(0.0);
    vec3 page = mix(
      DARK_PAGE_COLOR_SRGB,
      LIGHT_PAGE_COLOR_SRGB,
      colorSchemeBlend
    );
    vec3 targetLinear =
      sRGBTransferEOTF(vec4(page, 1.0)).rgb * vignetteExposure(t) +
      vignetteGlow(t);
    vec3 te = sRGBTransferOETF(vec4(targetLinear, 1.0)).rgb;
    #ifdef DITHERING
      te = dithering(te);
    #endif
    te = clamp(te, 0.0, 1.0);
    vec3 needed = max(1.0 - te / page, (te - page) / (1.0 - page));
    float alpha = clamp(max(needed.x, max(needed.y, needed.z)), 0.0, 1.0);
    return vec4(clamp(te - (1.0 - alpha) * page, 0.0, alpha), alpha);
  }
`;
