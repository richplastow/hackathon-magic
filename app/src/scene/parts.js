/**
 * @fileoverview
 * The parts of a step's object: its main spheres, stacked up the Y axis
 * from the ground, each carrying the decorations that ride on it, as plain
 * data; the shapes of the stack once some parts are shrunk or knocked
 * away, the rest closed up on the axis; and the flags and the part of each
 * shape. Pure, so Node can run it.
 */

/** #### Gives the shapes of a stack of parts, some shrunk or knocked away
 * - A part is a sphere of `radiusMeters`, in `color` and `roughness`,
 *   sunk `sinkMeters` into the part below, the lowest on the ground, so
 *   the smooth union clumps them; `isCool`, `isSpotted` and `isCapped`
 *   may be set, for the shader's cool shadows, spots and cap. Its
 *   `decorations` ride on it, each a sphere at `offsetShares` of the
 *   part's radius from its centre, x, y and z, of `radiusShare` of it, in
 *   its own `color` and `roughness`, hard against the part.
 * - Each part has a scale, 1 whole, less once struck, 0 knocked away,
 *   which scales its radius, its sink and its decorations with it. The
 *   parts still there stack from the ground up, closed up and centred on
 *   the axis. A knocked-away part's shapes keep their slots, at radius 0,
 *   where the full stack had them, so a scene's flags and slots hold and
 *   the field skips them.
 * - A shape a slot: each part's sphere, then its decorations, part by
 *   part, bottom to top.
 * @param parts The parts, bottom to top.
 * @param scales Each part's scale, by index, or `null` for all of them
 *   whole.
 * @returns The shapes, as `SCENES` holds them: `centerMeters`, `color`,
 *   `radiusMeters` and `roughness`.
 */
export const stackShapes = (parts, scales) => {
  const fullHeights = stackHeightsOf(parts, null);
  const heights = stackHeightsOf(parts, scales);
  return parts.flatMap((part, index) => {
    const scale = scales === null ? 1 : scales[index];
    const y = scale > 0 ? heights[index] : fullHeights[index];
    const r = part.radiusMeters;
    return [
      {
        centerMeters: [0, y, 0],
        color: part.color,
        radiusMeters: scale * r,
        roughness: part.roughness,
      },
      ...part.decorations.map(
        ({ color, offsetShares, radiusShare, roughness }) => ({
          centerMeters: [
            offsetShares[0] * scale * r,
            y + offsetShares[1] * scale * r,
            offsetShares[2] * scale * r,
          ],
          color,
          radiusMeters: scale * radiusShare * r,
          roughness,
        }),
      ),
    ];
  });
};

/** #### Gives the flag lists of a stack's shapes, as `SCENES` holds them
 * - Every decoration is hard; a part's sphere is cool, spotted or capped
 *   as its flags say.
 * @param parts The parts, bottom to top.
 * @returns `cappedShapes`, `coolShadowShapes`, `hardShapes` and
 *   `spottedShapes`, each the indices of the shapes with that flag.
 */
export const partFlagsOf = (parts) => {
  const flags = {
    cappedShapes: [],
    coolShadowShapes: [],
    hardShapes: [],
    spottedShapes: [],
  };
  let shape = 0;
  for (const part of parts) {
    if (part.isCapped) flags.cappedShapes.push(shape);
    if (part.isCool) flags.coolShadowShapes.push(shape);
    if (part.isSpotted) flags.spottedShapes.push(shape);
    shape += 1;
    for (let i = 0; i < part.decorations.length; i++) {
      flags.hardShapes.push(shape);
      shape += 1;
    }
  }
  return flags;
};

/** #### Gives the part each of a stack's shapes belongs to
 * @param parts The parts, bottom to top.
 * @returns The part's index, by shape index.
 */
export const partOfShapesOf = (parts) =>
  parts.flatMap((part, index) =>
    Array.from({ length: 1 + part.decorations.length }, () => index),
  );

/** Gives the height of each part's centre, in metres, with the parts still
 * there stacked from the ground at their scales, each sunk into the one
 * below, and a knocked-away part at 0, which the caller never reads. */
const stackHeightsOf = (parts, scales) => {
  let topMeters = 0;
  let isGround = true;
  return parts.map((part, index) => {
    const scale = scales === null ? 1 : scales[index];
    if (!(scale > 0)) return 0;
    const radius = scale * part.radiusMeters;
    const y = isGround ? radius : topMeters + radius - scale * part.sinkMeters;
    isGround = false;
    topMeters = y + radius;
    return y;
  });
};
