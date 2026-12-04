/**
 * @fileoverview
 * The fragment shader that raymarches the scene's field from the camera and
 * shades the surface it hits with Three.js's physical shading chunks, lit
 * by the scene's lights.
 */

import { primitivesChunk } from "../sdf/primitives.js";
import { sceneChunk } from "../sdf/scene.js";
import { vignetteChunk } from "./vignette.js";

/** #### The fragment shader of the full-screen quad
 * - Three.js prepends `viewMatrix`, `cameraPosition`, tone mapping and the
 *   output colour space. `cameraWorldMatrix` and
 *   `cameraProjectionMatrixInverse` come from src/scene/quad.js, and the
 *   light uniforms from the scene's lights, as the material has
 *   `lights: true`.
 * - The field and its materials come from src/sdf/scene.js, through its
 *   scene*Of() lookups, so a new scene changes that file, not this one.
 * - The shading mirrors Three.js's own lights_fragment_begin chunk, which
 *   cannot be included as it reads a mesh's varyings: the hit point and
 *   normal found by marching are converted to view space, where Three.js
 *   keeps its lights, and handed to the same RE_Direct(),
 *   RE_IndirectDiffuse() and indirect specular chunk that
 *   MeshStandardMaterial uses. Only the first directional light, the key
 *   light, is shadowed by a march; the others are unshadowed. The indirect
 *   specular takes a procedural environment, not a map.
 * - Where a ray misses the scene the canvas stays transparent, so the page
 *   shows through: the fragment is the vignette's backdrop, which is 0
 *   beyond the band and, within it, the premultiplied colour that vignettes
 *   the assumed page colour (src/raymarch/vignette.js). The scene takes the
 *   same vignette as an exposure and a glow, before tone mapping.
 * - A ray that hits a translucent shape is refracted into it and marched a
 *   short way, without it, to what lies beneath, which is shaded as any
 *   hit, absorbed by Beer–Lambert over the path through the shape, and
 *   weighted by Schlick's Fresnel term.
 */
export const raymarchFragmentShader = /* glsl */ `
  #include <common>
  #include <lights_pars_begin>
  #include <lights_physical_pars_fragment>
  #include <dithering_pars_fragment>

  uniform mat4 cameraProjectionMatrixInverse;
  uniform mat4 cameraWorldMatrix;
  // The colour scheme blend, 0 for Dark Mode to 1 for Light Mode, written by
  // setLightsForColorScheme(), and the viewport's width over its height,
  // written on resize.
  uniform float colorSchemeBlend;
  uniform float viewportAspect;

  varying vec2 vNdc;

  // The march: its most steps, and how close to the surface, in metres,
  // counts as hitting it. It ends where its ray leaves the bound.
  //
  // A ray that runs almost parallel to a flat face, or grazes a curved one,
  // crawls: every step is the ray's own offset from that face, a few
  // tenths of a millimetre, so it needs one step per offset along the
  // whole scene, not the handful a head-on ray needs. At 96 steps such a
  // ray ran out and its fragment was discarded, which showed the page
  // through the scene. Measured on flat faces seen edge-on, up to 888
  // steps were needed; 1024 holds that with a margin. Only a crawling ray
  // pays for the steps, so the mean stays a few steps a pixel. The cap
  // scales with the frame's height in pixels, since the offset a ray
  // crawls at is about a pixel's footprint. A longer loop is also a
  // compile risk that only the browser settles: a driver may take longer
  // to compile it, or refuse it.
  const int MAX_MARCH_STEPS = 1024;
  const float SURFACE_EPSILON_METERS = 0.0001;
  // The offset either side of a hit point over which the normal is read.
  const float NORMAL_EPSILON_METERS = 0.0005;
  // The shadow march towards a light: its most steps, and how far it goes.
  const int MAX_SHADOW_STEPS = 48;
  const float SHADOW_MAX_DISTANCE_METERS = 0.5;
  // iq's light size, unitless: the penumbra's width per metre from the
  // caster. 0.027 spans a shadow edge's 10 to 90 % over the same width as
  // the linear form at a softness of 24 did: 0.8 / (24 * 1.2168).
  const float SHADOW_LIGHT_SIZE = 0.027;
  // How far along the normal the shadow march starts, in metres: ten times
  // SURFACE_EPSILON_METERS, so the start clears the surface even where the
  // light grazes it.
  const float SHADOW_NORMAL_OFFSET_METERS = 0.001;
  // The least and most a shadow step moves, in metres: iq's 0.005 and 0.5
  // scaled to shadows that reach 0.5 m. The least bounds a crawl along a
  // face, at MAX_SHADOW_STEPS, to 24 mm, past the bound's margin; the most
  // keeps the samples dense enough not to step over a penumbra's darkest
  // point.
  const float SHADOW_MIN_STEP_METERS = 0.0005;
  const float SHADOW_MAX_STEP_METERS = 0.025;
  // How far the shadow march's bound passes the scene's, in metres, so it
  // can end where its ray leaves the bound and still shade exactly as one
  // that runs its full distance. iq's soft shadow takes the least of
  // h / (SHADOW_LIGHT_SIZE * t) along the ray, so a ray passing near the
  // scene darkens even outside its cylinder. Every shape lies inside the
  // cylinder, so outside the cylinder grown by this margin h is at least
  // the margin; with t at most SHADOW_MAX_DISTANCE_METERS, the term is
  // then at least 1, and cannot lower the share. 13.5 mm.
  const float SHADOW_BOUND_MARGIN_METERS =
    SHADOW_LIGHT_SIZE * SHADOW_MAX_DISTANCE_METERS;
  // The least a ray's direction may move along an axis, or across it, for
  // the cylinder test to divide by that movement: unitless, as the
  // direction is a unit vector. A ray that moves less is taken as level
  // with the axis's slab, or parallel to the axis; with the padding the
  // scene's bound carries, no march reaches far enough for the difference
  // to show.
  const float MIN_SPAN_DIRECTION = 1e-6;
  // The span of a ray that misses a bound, in metres: an exit behind the
  // ray's origin.
  const vec2 NO_SPAN_METERS = vec2(-1.0);
  // A physical material's least roughness, as Three.js's own shading sets
  // it, so a light always shows a highlight.
  const float MIN_ROUGHNESS = 0.045;
  // A dielectric's specular colour at normal incidence, 4% of the light,
  // as lights_physical_fragment sets it without an IOR.
  const vec3 DIELECTRIC_SPECULAR_COLOR = vec3(0.04);
  // A translucent shape's index of refraction, unitless: a tuning value a
  // little over water's 1.333. Not measured.
  const float TRANSLUCENT_IOR = 1.35;
  // Its reflectance at normal incidence, unitless, from the IOR against
  // air: ((n - 1) / (n + 1))^2, about 0.022, Schlick's F0,
  // https://en.wikipedia.org/wiki/Schlick%27s_approximation.
  const float TRANSLUCENT_F0 =
    ((TRANSLUCENT_IOR - 1.0) / (TRANSLUCENT_IOR + 1.0)) *
    ((TRANSLUCENT_IOR - 1.0) / (TRANSLUCENT_IOR + 1.0));
  // The march from a translucent shape's surface to what lies beneath it:
  // its most steps, and how far it goes, as a multiple of its reach, the
  // shape's thickness, unitless. A refracted ray leaves the surface no more
  // than 48 degrees from the inward normal, so it meets what lies beneath
  // well within this, in a few steps; one that does not is shaded opaque.
  const int TRANSLUCENT_MARCH_STEPS = 32;
  const float TRANSLUCENT_MAX_DISTANCE_PER_THICKNESS = 4.0;
  // The least of a translucent shape colour's channels taken as its
  // transmittance through one thickness, unitless, so its logarithm stays
  // finite.
  const float TRANSLUCENT_MIN_TRANSMITTANCE = 0.001;

  ${primitivesChunk}
  ${sceneChunk}
  ${vignetteChunk}

  // Where a ray stops: how far along it, in metres, which material it met,
  // and whether it hit at all.
  struct Hit {
    float distanceMeters;
    float materialId;
    bool isHit;
  };

  // How far along the ray, in metres, it enters and leaves the cylinder on
  // the Y axis from the bottom to the top of the radius: the slab in y
  // intersected with the quadratic in xz, after iq's capped-cylinder
  // intersector, https://iquilezles.org/articles/intersectors/. A ray
  // parallel to the axis takes the slab's test alone, and one level with
  // the slab the quadratic's alone, so neither divides by zero. A span
  // that starts behind the ray's origin starts at 0.0, as for a ray from
  // inside the cylinder. A span that ends behind it, a cylinder of zero
  // radius, and a ray that misses give NO_SPAN_METERS.
  vec2 cylinderSpan(
    float bottom,
    vec3 direction,
    vec3 origin,
    float radius,
    float top
  ) {
    if (radius <= 0.0) return NO_SPAN_METERS;
    // Unbounded until a test bounds them, as one always does: a unit
    // direction cannot be both level with the slab and parallel to the axis.
    float entryMeters = -NO_SURFACE_METERS;
    float exitMeters = NO_SURFACE_METERS;

    // The slab in y.
    if (abs(direction.y) >= MIN_SPAN_DIRECTION) {
      float toBottom = (bottom - origin.y) / direction.y;
      float toTop = (top - origin.y) / direction.y;
      entryMeters = min(toBottom, toTop);
      exitMeters = max(toBottom, toTop);
    } else if (origin.y < bottom || origin.y > top) {
      return NO_SPAN_METERS;
    }

    // The quadratic in xz: |origin.xz + t * direction.xz| = radius.
    float a = dot(direction.xz, direction.xz);
    float b = dot(origin.xz, direction.xz);
    float c = dot(origin.xz, origin.xz) - radius * radius;
    if (a >= MIN_SPAN_DIRECTION * MIN_SPAN_DIRECTION) {
      float h = b * b - a * c;
      if (h < 0.0) return NO_SPAN_METERS;
      h = sqrt(h);
      entryMeters = max(entryMeters, (-b - h) / a);
      exitMeters = min(exitMeters, (-b + h) / a);
    } else if (c > 0.0) {
      return NO_SPAN_METERS;
    }

    if (exitMeters < max(entryMeters, 0.0)) return NO_SPAN_METERS;
    return vec2(max(entryMeters, 0.0), exitMeters);
  }

  // How far along the ray, in metres, it enters and leaves the scene's
  // bound, sceneBound's cylinder grown in radius and at both ends by the
  // margin, or NO_SPAN_METERS where it misses. A cylinder of zero radius,
  // a scene with no shape, is never grown, so it stays a miss.
  vec2 boundSpan(vec3 direction, float marginMeters, vec3 origin) {
    float margin = sceneBound.y > 0.0 ? marginMeters : 0.0;
    return cylinderSpan(
      sceneBound.x - margin,
      direction,
      origin,
      sceneBound.y + margin,
      sceneBound.z + margin
    );
  }

  // The share of a light that reaches p, from 0.0 in full shadow to 1.0 in
  // none, by marching towards the light from just off the surface, along
  // its unit normal: iq's clamped-step soft shadow,
  // https://iquilezles.org/articles/rmshadows/. The hit point lies within
  // SURFACE_EPSILON_METERS of the surface, so a start along the light
  // alone can still lie within it where the light grazes the surface, and
  // shadow the point itself. The share is the least of h / (w * t), which
  // turns negative inside a caster: the ray carries on through it, so the
  // inner penumbra shades smoothly rather than in bands where samples miss
  // its darkest point between steps, and nothing ends on a hit. Each step
  // is clamped, so the march neither crawls along a face nor skips a thin
  // caster, and it ends once the shadow is full. The share from -1 to 1 is
  // then remapped by a smoothstep to 0 to 1. The march also ends where its
  // ray, measured from its own start, leaves the bound grown by
  // SHADOW_BOUND_MARGIN_METERS, past which nothing can lower the share, or
  // at SHADOW_MAX_DISTANCE_METERS. What lies beneath a translucent shape is
  // shadowed with what sceneFieldOf() hides left out, as that shape would
  // otherwise hide it from every light. The field is read as a shadow
  // ray's.
  float lightShareAt(
    vec3 directionToLight,
    int hidden,
    vec3 normal,
    vec3 p
  ) {
    vec3 origin = p + normal * SHADOW_NORMAL_OFFSET_METERS;
    float endMeters = min(
      boundSpan(directionToLight, SHADOW_BOUND_MARGIN_METERS, origin).y,
      SHADOW_MAX_DISTANCE_METERS
    );
    float share = 1.0;
    float t = SHADOW_MIN_STEP_METERS;
    for (int i = 0; i < MAX_SHADOW_STEPS; i++) {
      float h = sceneFieldOf(origin + directionToLight * t, hidden, true).x;
      share = min(share, h / (SHADOW_LIGHT_SIZE * t));
      t += clamp(h, SHADOW_MIN_STEP_METERS, SHADOW_MAX_STEP_METERS);
      if (share < -1.0 || t > endMeters) break;
    }
    share = max(share, -1.0);
    return 0.25 * (1.0 + share) * (1.0 + share) * (2.0 - share);
  }

  // Marches the ray from the start distance until it hits the scene, runs
  // out of steps or passes the end distance, stepping SCENE_STEP_FACTOR
  // times the field, with what is hidden left out, as sceneFieldOf() reads
  // the field. Both of main()'s passes march through its one call site.
  Hit march(
    vec3 origin,
    vec3 direction,
    float startMeters,
    float endMeters,
    int hidden,
    int maxSteps
  ) {
    Hit hit = Hit(startMeters, 0.0, false);
    for (int i = 0; i < maxSteps; i++) {
      vec2 field = sceneFieldOf(
        origin + direction * hit.distanceMeters,
        hidden,
        false
      );
      if (field.x < SURFACE_EPSILON_METERS) {
        hit.materialId = field.y;
        hit.isHit = true;
        break;
      }
      hit.distanceMeters += SCENE_STEP_FACTOR * field.x;
      if (hit.distanceMeters > endMeters) break;
    }
    return hit;
  }

  // The surface's unit normal at p, from four field reads at the corners
  // of a tetrahedron: iq's technique,
  // https://iquilezles.org/articles/normalsSDF/. With what is hidden left
  // out, as sceneFieldOf() reads the field. The loop starts at a zero the
  // compiler cannot prove, as shapeCount is never negative, so it cannot
  // unroll the loop and inline the field four times, which crashes some
  // WebGL shader compilers (the same article, "An important implementation
  // detail"). Corner i is (1,-1,-1), (-1,-1,1), (-1,1,-1), then (1,1,1).
  vec3 normalAt(vec3 p, int hidden) {
    const float e = NORMAL_EPSILON_METERS;
    vec3 sum = vec3(0.0);
    for (int i = min(shapeCount, 0); i < 4; i++) {
      vec3 k = 2.0 * vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) - 1.0;
      sum += k * sceneFieldOf(p + k * e, hidden, false).x;
    }
    return normalize(sum);
  }

  // The world-space direction of the ray through the fragment: the far
  // plane's point in view space, by the inverse projection, turned into the
  // world by the camera's world matrix.
  vec3 rayDirectionAt(vec2 ndc) {
    vec4 farView = cameraProjectionMatrixInverse * vec4(ndc, 1.0, 1.0);
    vec3 directionView = farView.xyz / farView.w;
    return normalize((cameraWorldMatrix * vec4(directionView, 0.0)).xyz);
  }

  // The environment a reflected ray sees, as radiance: the hemisphere
  // light's sky and ground mixed by the ray's height along its direction,
  // blurred towards their mean by the roughness, plus a soft window along
  // the first directional light's direction, the key light. The ray and
  // both directions are in view space, where Three.js keeps its lights, so
  // they ride the rig with the camera. The window's radiance does not
  // follow the fill's intensity. The whole radiance takes the colour scheme's
  // sheen tint, a linear colour. First guesses, to tune by eye.
  uniform vec3 sheenTint;
  // The share of the sheen and the back light taken away where a surface is
  // seen edge-on, written by setLightsForColorScheme(): Fresnel flares them
  // there, which a red Dark Mode tint makes glaring. The power keeps the dim
  // to grazing views: 3% of it applies at 60 degrees from face-on, 22% at
  // 75 and 63% at 85.
  uniform float grazingDim;
  const float GRAZING_DIM_POWER = 5.0; // pow() exponent, unitless
  const float ENVIRONMENT_WINDOW_RADIANCE = 1.5; // unitless, white
  const float ENVIRONMENT_WINDOW_SHARPNESS = 8.0; // pow() exponent, unitless

  // A metal keeps this share of the sheen and the back light, which would
  // otherwise flatten its metallic look, scaled by its metalness.
  const float METAL_SHEEN_SHARE = 0.05; // unitless

  // The filter, linear and unitless, that a material with a rim magenta of
  // 1 puts on the back light and the sheen: it keeps the red, takes most
  // of the green and some of the blue, so a yellow-orange rim turns
  // red-magenta, while the deep red of Dark Mode barely changes. A smaller
  // rim magenta mixes it in from white. First guess, to tune by eye.
  const vec3 RIM_MAGENTA_FILTER = vec3(1.2, 0.5, 0.85);

  vec3 environmentRadianceAt(vec3 reflected, float roughness) {
    vec3 radiance = vec3(0.0);
    #if NUM_HEMI_LIGHTS > 0
      HemisphereLight sky = hemisphereLights[0];
      vec3 mirror = mix(
        sky.groundColor,
        sky.skyColor,
        0.5 * dot(reflected, sky.direction) + 0.5
      );
      vec3 mean = 0.5 * (sky.skyColor + sky.groundColor);
      radiance += mix(mirror, mean, roughness);
    #endif
    #if NUM_DIR_LIGHTS > 0
      radiance += ENVIRONMENT_WINDOW_RADIANCE * pow(
        max(dot(reflected, directionalLights[0].direction), 0.0),
        ENVIRONMENT_WINDOW_SHARPNESS
      );
    #endif
    return radiance * sheenTint;
  }

  // The light a surface point reflects towards the viewer, split as
  // Three.js's ReflectedLight: the material at it, as
  // lights_physical_fragment builds it for a mesh without maps, from the
  // scene*Of() lookups, lit by each directional light, shadowed by the
  // scene, and by the ambient and hemisphere lights, with the indirect
  // light scaled by sceneOcclusionOf(). It takes the material id, the unit
  // normal and the point in the world, the unit direction from the point
  // towards the viewer, and what the scene's shadows leave out, as
  // sceneFieldOf() takes it.
  ReflectedLight shadeAt(
    float materialId,
    vec3 normal,
    vec3 point,
    vec3 toViewer,
    int hidden
  ) {
    float occlusion = sceneOcclusionOf(materialId, normal, point);
    vec3 albedo = sceneAlbedoOf(materialId, point);
    float metalness = sceneMetalnessOf(materialId);
    float sheenShare = mix(1.0, METAL_SHEEN_SHARE, metalness);
    PhysicalMaterial material;
    material.diffuseColor = albedo;
    material.diffuseContribution = albedo * (1.0 - metalness);
    material.metalness = metalness;
    material.roughness = clamp(
      sceneRoughnessOf(materialId, point),
      MIN_ROUGHNESS,
      1.0
    );
    material.specularColor = DIELECTRIC_SPECULAR_COLOR;
    material.specularColorBlended = mix(
      DIELECTRIC_SPECULAR_COLOR,
      albedo,
      metalness
    );
    material.specularF90 = 1.0;
    material.dispersion = 0.0;

    // The geometry in view space, where Three.js keeps its lights, as
    // lights_fragment_begin takes it from a mesh's varyings.
    vec3 geometryPosition = (viewMatrix * vec4(point, 1.0)).xyz;
    vec3 geometryNormal = transformDirection(normal, viewMatrix);
    vec3 geometryViewDir = transformDirection(toViewer, viewMatrix);
    vec3 geometryClearcoatNormal = vec3(0.0);

    // The multiple-scattering terms, as lights_fragment_begin fills them
    // under STANDARD from the DFG lookup texture.
    float dotNV = saturate(dot(geometryNormal, geometryViewDir));
    float grazingShare =
      1.0 - grazingDim * pow(1.0 - dotNV, GRAZING_DIM_POWER);
    // The back light's share: the metal's sheen share and the grazing
    // share.
    float backShare = sheenShare * grazingShare;
    // The back light's and the sheen's filter, for a material that rims
    // magenta.
    vec3 rimFilter = mix(
      vec3(1.0),
      RIM_MAGENTA_FILTER,
      sceneRimMagentaOf(materialId)
    );
    material.dfg = texture2D(dfgLUT, vec2(material.roughness, dotNV)).rg;
    float singleScatterEnergy = material.dfg.x + material.dfg.y;
    material.multiScatteringCompensation =
      1.0 + material.specularColorBlended * (1.0 / singleScatterEnergy - 1.0);

    ReflectedLight reflectedLight =
      ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    IncidentLight directLight;
    vec3 directionToLight;
    vec3 share; // declared here: an unrolled loop body has no block of its own

    // Each directional light, shadowed by the scene itself, along the light
    // turned back into the world.
    #if NUM_DIR_LIGHTS > 0
      DirectionalLight directionalLight;
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        directionalLight = directionalLights[i];
        getDirectionalLightInfo(directionalLight, directLight);
        directionToLight = transformDirectionByInverseViewMatrix(
          directLight.direction,
          viewMatrix
        );
        // Only the first light, the key, marches a shadow. A face turned
        // from it marches none: RE_Direct_Physical(), which RE_Direct()
        // names, scales the light by saturate(dotNL), 0 there, so its
        // share changes nothing. The second, the back light, takes its own
        // share instead, filtered by the rim magenta, and the third and
        // fourth, the metal lights, the metalness itself, so only a metal
        // sees them. RE_Direct_Physical() scales every term it adds by the
        // light's colour, 0 at a share of 0, so the metal lights' RE_Direct()
        // is skipped where the metalness is 0, and adds nothing there.
        share = backShare * rimFilter;
        if (UNROLLED_LOOP_INDEX >= 2) share = vec3(metalness);
        if (UNROLLED_LOOP_INDEX == 0) {
          share = vec3(
            dot(normal, directionToLight) > 0.0
              ? lightShareAt(directionToLight, hidden, normal, point)
              : 0.0
          );
        }
        directLight.color *= share;
        if (UNROLLED_LOOP_INDEX < 2 || metalness > 0.0) {
          RE_Direct(
            directLight,
            geometryPosition,
            geometryNormal,
            geometryViewDir,
            geometryClearcoatNormal,
            material,
            reflectedLight
          );
        }
      }
      #pragma unroll_loop_end
    #endif

    // The ambient and hemisphere lights, as diffuse irradiance, which is
    // all that lights a surface turned from the key or in its shadow, so
    // the material's shadow tint, sceneShadowTintOf(), goes on it.
    vec3 irradiance = getAmbientLightIrradiance(ambientLightColor);
    #if NUM_HEMI_LIGHTS > 0
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_HEMI_LIGHTS; i++) {
        irradiance += getHemisphereLightIrradiance(
          hemisphereLights[i],
          geometryNormal
        );
      }
      #pragma unroll_loop_end
    #endif
    irradiance *= sceneShadowTintOf(materialId);
    RE_IndirectDiffuse(
      irradiance,
      geometryPosition,
      geometryNormal,
      geometryViewDir,
      geometryClearcoatNormal,
      material,
      reflectedLight
    );

    // The environment as indirect specular. The hemisphere's irradiance
    // has gone to the diffuse term above, so this takes an irradiance and
    // a clearcoat radiance of 0, and adds the radiance times the single
    // scattering alone.
    RE_IndirectSpecular(
      rimFilter * sheenShare * grazingShare * environmentRadianceAt(
        reflect(-geometryViewDir, geometryNormal),
        material.roughness
      ),
      vec3(0.0),
      vec3(0.0),
      geometryPosition,
      geometryNormal,
      geometryViewDir,
      geometryClearcoatNormal,
      material,
      reflectedLight
    );

    // The occlusion, applied once both indirect terms are in, as
    // Three.js's aomap_fragment chunk applies an occlusion map: the
    // diffuse scaled by the occlusion, the specular by
    // computeSpecularOcclusion(), from lights_physical_pars_fragment.
    if (occlusion < 1.0) {
      reflectedLight.indirectDiffuse *= occlusion;
      reflectedLight.indirectSpecular *= computeSpecularOcclusion(
        dotNV,
        occlusion,
        material.roughness
      );
    }
    return reflectedLight;
  }

  // The sum of a ReflectedLight's four terms.
  vec3 totalOf(ReflectedLight light) {
    return light.directDiffuse + light.directSpecular +
      light.indirectDiffuse + light.indirectSpecular;
  }

  // The light leaving a translucent shape towards the viewer. It takes the
  // shape's own shading, the light leaving what lies beneath it, the ray's
  // unit direction, the hit's unit normal, the shape's colour, its
  // thickness and the refracted path's length through it, in metres, and
  // its translucency, 0 to 1. main()'s second pass refracts the ray into
  // the shape by TRANSLUCENT_IOR and marches it, with the shape hidden, to
  // what lies beneath, which is shaded as any hit and absorbed here by
  // Beer–Lambert over the path, T = exp(-sigma * length),
  // https://en.wikipedia.org/wiki/Beer%E2%80%93Lambert_law. Sigma, per
  // metre and per channel, makes the colour its transmittance through one
  // thickness, scaled by 1 - translucency, so 0 absorbs as the colour and
  // 1 not at all: sigma = -ln(colour) / thickness * (1 - tr). What lies
  // beneath is weighted by 1 - Fresnel, Three.js's F_Schlick() with
  // TRANSLUCENT_F0, and the shape's own diffuse by 1 - translucency; its
  // specular stays whole. The light reaching what lies beneath is not
  // absorbed, and a path that leaves the shape, past its edge, counts as
  // inside it.
  vec3 throughTranslucent(
    ReflectedLight surface,
    vec3 beneathLight,
    vec3 direction,
    vec3 normal,
    vec3 shapeColor,
    float thicknessMeters,
    float pathMeters,
    float translucency
  ) {
    float thickness = max(thicknessMeters, SURFACE_EPSILON_METERS);
    vec3 absorptionPerMeter =
      -log(max(shapeColor, vec3(TRANSLUCENT_MIN_TRANSMITTANCE))) /
      thickness * (1.0 - translucency);
    vec3 transmittance = exp(-absorptionPerMeter * pathMeters);
    float fresnel = F_Schlick(
      TRANSLUCENT_F0,
      1.0,
      saturate(dot(normal, -direction))
    );
    // Scale the light from beneath by the translucency too, so a shape
    // whose translucency springs towards 0 fades smoothly to opaque.
    return surface.directSpecular + surface.indirectSpecular +
      (1.0 - translucency) *
        (surface.directDiffuse + surface.indirectDiffuse) +
      translucency * (1.0 - fresnel) * transmittance * beneathLight;
  }

  void main() {
    vec3 rayOrigin = cameraPosition;
    vec3 rayDirection = rayDirectionAt(vNdc);

    // A ray that misses the scene's bound never marches, and one that
    // meets it marches only from its entry to just past its exit.
    vec2 spanMeters = boundSpan(rayDirection, 0.0, rayOrigin);
    if (spanMeters.y < 0.0) {
      gl_FragColor = vignetteBackdrop(vNdc);
      return;
    }

    // Two passes, so the march, the normal and the shading each have one
    // call site: a driver inlines a function at every call, and a copy of
    // each per pass makes a shader slow to compile, or one that crashes
    // some mobile compilers. Pass 0 marches from the camera and shades the
    // hit. Pass 1 runs only beneath a translucent shape: it marches the
    // refracted ray, with the shape hidden, at most
    // TRANSLUCENT_MAX_DISTANCE_PER_THICKNESS reaches, and shades what lies
    // beneath; where it meets nothing, the shape shades opaque. The loop
    // starts at a zero the compiler cannot prove, as in normalAt(), so it
    // is never unrolled.
    vec3 origin = rayOrigin;
    vec3 direction = rayDirection;
    float startMeters = spanMeters.x;
    float endMeters = spanMeters.y;
    int hidden = HIDE_NONE;
    int maxSteps = MAX_MARCH_STEPS;
    ReflectedLight surface =
      ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec3 surfaceNormal = vec3(0.0);
    vec3 shapeColor = vec3(0.0);
    float thicknessMeters = 0.0;
    float translucency = 0.0;
    vec3 outgoingLight = vec3(0.0);
    for (int pass = min(shapeCount, 0); pass < 2; pass++) {
      Hit hit = march(
        origin,
        direction,
        startMeters,
        endMeters,
        hidden,
        maxSteps
      );
      if (!hit.isHit) {
        if (pass == 0) {
          gl_FragColor = vignetteBackdrop(vNdc);
          return;
        }
        break;
      }
      vec3 point = origin + direction * hit.distanceMeters;

      vec3 normal = normalAt(point, hidden);
      ReflectedLight light = shadeAt(
        hit.materialId,
        normal,
        point,
        -direction,
        hidden
      );
      if (pass == 1) {
        outgoingLight = throughTranslucent(
          surface,
          totalOf(light),
          rayDirection,
          surfaceNormal,
          shapeColor,
          thicknessMeters,
          hit.distanceMeters,
          translucency
        );
        break;
      }
      surface = light;
      surfaceNormal = normal;
      outgoingLight = totalOf(light);

      // Only a hit on a translucent shape runs the second pass, which
      // hides that shape's slot, and reaches as far as its thickness.
      translucency = sceneTranslucencyOf(hit.materialId);
      if (translucency <= 0.0) break;
      shapeColor = sceneAlbedoOf(hit.materialId, point);
      thicknessMeters = sceneThicknessOf(hit.materialId);
      origin = point;
      direction = refract(rayDirection, normal, 1.0 / TRANSLUCENT_IOR);
      startMeters = 0.0;
      endMeters = TRANSLUCENT_MAX_DISTANCE_PER_THICKNESS *
        max(thicknessMeters, SURFACE_EPSILON_METERS);
      hidden = int(hit.materialId + 0.5);
      maxSteps = TRANSLUCENT_MARCH_STEPS;
    }
    float vignette = vignetteWeight(vNdc);
    gl_FragColor = vec4(
      outgoingLight * vignetteExposure(vignette) + vignetteGlow(vignette),
      1.0
    );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }
`;
