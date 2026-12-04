/**
 * @fileoverview
 * The scenes, as plain data, and the lookup of one by a location hash. The
 * first three are the three steps of the game, "Game 1" to "Game 3" to the
 * player, each an object of stacked parts the player knocks away with
 * magic snowballs, src/scene/parts.js: a Christmas pudding, a snowman and
 * the blobby snowman; the last three are the game's results, a tick, a
 * star and a cross, each drawn as strokes of blobs. Colours are sRGB
 * `#rrggbb` strings; lengths are metres.
 */

import { SNOWBALL_COLOR, SNOWBALL_ROUGHNESS } from "./layout.js";
import { partFlagsOf, stackShapes } from "./parts.js";

// The Christmas pudding of the first step: one brown ball, wearing the
// shader's small spots in black, its currants, and its cap in white, the
// icing over its top.
const PUDDING_COLOR = "#5a3620";
const PUDDING_SPOT_COLOR = "#141414";
const PUDDING_ICING_COLOR = "#fff8ec";
const PUDDING_ROUGHNESS = 0.7;
const PUDDING_RADIUS_METERS = 0.1;

// The snowman of the second step: two snowballs, a head on a body, the
// camera's side of the head carrying the face, with an orange carrot nose.
const SNOWMAN_BODY_RADIUS_METERS = 0.09;
const SNOWMAN_HEAD_RADIUS_METERS = 0.06;
const SNOWMAN_HEAD_SINK_METERS = 0.03;
const SNOWMAN_NOSE_COLOR = "#f97316";

// The blobby snowman of the last step: three pink balls, the lower two
// wearing the shader's spots in yellow, and the head the face, with a red
// carrot nose.
const BLOBBY_COLOR = "#f472b6";
const BLOBBY_SPOT_COLOR = "#facc15";
const BLOBBY_NOSE_COLOR = "#e11d2e";
const BLOBBY_ROUGHNESS = 0.8;
const BLOBBY_BALLS = [
  { radiusMeters: 0.07, sinkMeters: 0 },
  { radiusMeters: 0.05, sinkMeters: 0.02 },
  { radiusMeters: 0.035, sinkMeters: 0.01 },
];

// The face a head carries, as decorations of its part, each at an offset
// from the head's centre and of a radius, both as shares of the head's
// radius: two small black eyes, glossy, and a carrot nose, a chain of
// beads that shrink and droop towards the tip. Each is a hard shape: it
// meets the head crisply, with no blend, and keeps its own colour.
const EYE_COLOR = "#111111";
const EYE_ROUGHNESS = 0.3;
const EYE_OFFSET_SHARES = [0.37, 0.31, 0.94]; // the right eye; the left mirrors
const EYE_RADIUS_SHARE = 0.23;
const NOSE_ROUGHNESS = 0.6;
const NOSE_BEADS = 5;
const NOSE_ROOT = { offsetShares: [0, -0.06, 1.03], radiusShare: 0.26 };
const NOSE_TIP = { offsetShares: [0, -0.17, 1.74], radiusShare: 0.09 };

// The result scenes' strokes: chains of blobs, each this radius, close
// enough that the smooth union joins them into one rounded stroke, all in
// the plane facing the camera at the start of the turn.
const STROKE_RADIUS_METERS = 0.028;
const STROKE_ROUGHNESS = 0.5;
const TICK_COLOR = "#22c55e";
const STAR_COLOR = "#facc15";
const CROSS_COLOR = "#ef4444";
// The tick's two arms meet at its corner: the short one comes down to it
// and the long one goes up from it, each in x and y.
const TICK_CORNER_METERS = [-0.03, 0.06];
const TICK_SHORT_ARM_START_METERS = [-0.09, 0.14];
const TICK_LONG_ARM_END_METERS = [0.1, 0.24];
const TICK_SHORT_ARM_COUNT = 4;
const TICK_LONG_ARM_COUNT = 7;
// The star's five arms from its centre, each a chain of blobs that shrink
// towards the point, the first arm straight up.
const STAR_CENTER_METERS = [0, 0.15];
const STAR_ARM_COUNT = 5;
const STAR_ARM_BLOBS = [
  { distanceMeters: 0.045, radiusMeters: 0.03 },
  { distanceMeters: 0.09, radiusMeters: 0.025 },
];
const STAR_CENTER_RADIUS_METERS = 0.035;
// The cross's two diagonals through its centre, each this far each way.
const CROSS_CENTER_METERS = [0, 0.15];
const CROSS_HALF_SPAN_METERS = 0.07;
const CROSS_STROKE_COUNT = 7;

/** #### The scenes, in the order Next walks them
 * - Each has an assigned `id`, which the location hash names, a `caption`
 *   of the shape `ui/caption.js` takes, or `null`, and its `shapes`. One
 *   with `studioOnly` is reached only in Studio Mode, never by Next or
 *   the hash. The flag lists `scene/pack.js` packs, `cappedShapes`,
 *   `coolShadowShapes`, `hardShapes` and `spottedShapes`, with `capColor`
 *   and `spotColor`, may be given.
 * - A step scene also has `parts`, as `scene/parts.js` takes them, from
 *   which its shapes and flags come, so the game can knock a part away and
 *   stack the rest again.
 * - Each fits inside a cylinder of radius 0.15 m, from height 0 to 0.3 m.
 */
export const SCENES = [
  stackedScene({
    capColor: PUDDING_ICING_COLOR,
    caption: {
      title: "Game 1",
      beats: [{ text: "Smash the Christmas pudding." }],
    },
    id: "christmas-pudding",
    parts: [
      {
        color: PUDDING_COLOR,
        decorations: [],
        isCapped: true,
        isSpotted: true,
        radiusMeters: PUDDING_RADIUS_METERS,
        roughness: PUDDING_ROUGHNESS,
        sinkMeters: 0,
      },
    ],
    spotColor: PUDDING_SPOT_COLOR,
  }),
  stackedScene({
    caption: {
      title: "Game 2",
      beats: [{ text: "Knock down the snowman." }],
    },
    id: "snowman",
    parts: [
      {
        color: SNOWBALL_COLOR,
        decorations: [],
        isCool: true,
        radiusMeters: SNOWMAN_BODY_RADIUS_METERS,
        roughness: SNOWBALL_ROUGHNESS,
        sinkMeters: 0,
      },
      {
        color: SNOWBALL_COLOR,
        decorations: faceDecorations(SNOWMAN_NOSE_COLOR),
        isCool: true,
        radiusMeters: SNOWMAN_HEAD_RADIUS_METERS,
        roughness: SNOWBALL_ROUGHNESS,
        sinkMeters: SNOWMAN_HEAD_SINK_METERS,
      },
    ],
  }),
  stackedScene({
    caption: {
      title: "Game 3",
      beats: [{ text: "Melt the blobby snowman." }],
    },
    id: "blobby-snowman",
    parts: BLOBBY_BALLS.map(({ radiusMeters, sinkMeters }, index) => {
      const isHead = index === BLOBBY_BALLS.length - 1;
      return {
        color: BLOBBY_COLOR,
        decorations: isHead ? faceDecorations(BLOBBY_NOSE_COLOR) : [],
        isSpotted: !isHead,
        radiusMeters,
        roughness: BLOBBY_ROUGHNESS,
        sinkMeters,
      };
    }),
    spotColor: BLOBBY_SPOT_COLOR,
  }),
  {
    id: "green-tick",
    caption: {
      title: "Completed!",
      beats: [{ text: "You've earned the magic" }],
    },
    shapes: [
      ...strokeShapes(
        TICK_COLOR,
        TICK_SHORT_ARM_START_METERS,
        TICK_CORNER_METERS,
        TICK_SHORT_ARM_COUNT,
      ),
      // The corner is the short arm's last blob, so the long arm skips it.
      ...strokeShapes(
        TICK_COLOR,
        TICK_CORNER_METERS,
        TICK_LONG_ARM_END_METERS,
        TICK_LONG_ARM_COUNT,
      ).slice(1),
    ],
  },
  {
    id: "yellow-star",
    caption: {
      title: "Special helper!",
      beats: [{ text: "Father Chris-mas is so proud" }],
    },
    shapes: [
      {
        centerMeters: [STAR_CENTER_METERS[0], STAR_CENTER_METERS[1], 0],
        color: STAR_COLOR,
        radiusMeters: STAR_CENTER_RADIUS_METERS,
        roughness: STROKE_ROUGHNESS,
      },
      ...Array.from({ length: STAR_ARM_COUNT }, (_, arm) => {
        const radians = Math.PI / 2 + (2 * Math.PI * arm) / STAR_ARM_COUNT;
        return STAR_ARM_BLOBS.map(({ distanceMeters, radiusMeters }) => ({
          centerMeters: [
            STAR_CENTER_METERS[0] + distanceMeters * Math.cos(radians),
            STAR_CENTER_METERS[1] + distanceMeters * Math.sin(radians),
            0,
          ],
          color: STAR_COLOR,
          radiusMeters,
          roughness: STROKE_ROUGHNESS,
        }));
      }).flat(),
    ],
    studioOnly: true,
  },
  {
    id: "red-cross",
    caption: {
      title: "Loser!",
      beats: [{ text: "You've ruined Chris-mas" }],
    },
    shapes: [
      ...strokeShapes(
        CROSS_COLOR,
        [
          CROSS_CENTER_METERS[0] - CROSS_HALF_SPAN_METERS,
          CROSS_CENTER_METERS[1] - CROSS_HALF_SPAN_METERS,
        ],
        [
          CROSS_CENTER_METERS[0] + CROSS_HALF_SPAN_METERS,
          CROSS_CENTER_METERS[1] + CROSS_HALF_SPAN_METERS,
        ],
        CROSS_STROKE_COUNT,
      ),
      // The diagonals cross at the centre blob, which the second skips.
      ...strokeShapes(
        CROSS_COLOR,
        [
          CROSS_CENTER_METERS[0] - CROSS_HALF_SPAN_METERS,
          CROSS_CENTER_METERS[1] + CROSS_HALF_SPAN_METERS,
        ],
        [
          CROSS_CENTER_METERS[0] + CROSS_HALF_SPAN_METERS,
          CROSS_CENTER_METERS[1] - CROSS_HALF_SPAN_METERS,
        ],
        CROSS_STROKE_COUNT,
      ).filter((_, index) => index !== (CROSS_STROKE_COUNT - 1) / 2),
    ],
    studioOnly: true,
  },
];

/** The result scenes' indices in `SCENES`: the tick, which Next reaches
 * from the last step, and the star and the cross, which only Studio Mode
 * reaches. */
export const TICK_SCENE_INDEX = SCENES.findIndex(
  ({ id }) => id === "green-tick",
);
export const STAR_SCENE_INDEX = SCENES.findIndex(
  ({ id }) => id === "yellow-star",
);
export const CROSS_SCENE_INDEX = SCENES.findIndex(
  ({ id }) => id === "red-cross",
);

/** #### Finds which scene a location hash names
 * - A missing or unknown hash names the first scene, as does the hash of
 *   a scene only Studio Mode reaches.
 * - Pure: reads no `location`, so Node can run it.
 * @param hash The location hash, with its leading `#`, or empty.
 * @param scenes The scenes, in order.
 * @returns The index of the named scene in `scenes`, or 0.
 */
export const sceneIndexForHash = (hash, scenes) => {
  const id = hash.startsWith("#") ? hash.slice(1) : hash;
  const index = scenes.findIndex(
    (scene) => scene.id === id && !scene.studioOnly,
  );
  return Math.max(index, 0);
};

/** Gives a step scene from its parts: its shapes and flags come from the
 * full stack, and the parts stay on it for the game. The cap and spot
 * colours may be left out. A declaration, as `SCENES` above calls it. */
function stackedScene({ capColor, caption, id, parts, spotColor }) {
  return {
    id,
    capColor,
    caption,
    parts,
    shapes: stackShapes(parts, null),
    spotColor,
    ...partFlagsOf(parts),
  };
}

/** Gives a head's face, as its part's decorations: the two eyes, mirrored
 * in x, then the nose's beads from its root to its tip, each between the
 * two by its share of the chain. A declaration, as `SCENES` above calls
 * it. */
function faceDecorations(noseColor) {
  const eyes = [-1, 1].map((side) => ({
    color: EYE_COLOR,
    offsetShares: [
      side * EYE_OFFSET_SHARES[0],
      EYE_OFFSET_SHARES[1],
      EYE_OFFSET_SHARES[2],
    ],
    radiusShare: EYE_RADIUS_SHARE,
    roughness: EYE_ROUGHNESS,
  }));
  const beads = Array.from({ length: NOSE_BEADS }, (_, index) => {
    const share = index / (NOSE_BEADS - 1);
    const between = (root, tip) => root + (tip - root) * share;
    return {
      color: noseColor,
      offsetShares: NOSE_ROOT.offsetShares.map((root, axis) =>
        between(root, NOSE_TIP.offsetShares[axis]),
      ),
      radiusShare: between(NOSE_ROOT.radiusShare, NOSE_TIP.radiusShare),
      roughness: NOSE_ROUGHNESS,
    };
  });
  return [...eyes, ...beads];
}

/** Gives a stroke of `count` blobs, evenly spaced from one point to
 * another in x and y, at z 0, in the stroke's colour and radius. A
 * declaration, as `SCENES` above calls it. */
function strokeShapes(color, fromMeters, toMeters, count) {
  return Array.from({ length: count }, (_, index) => {
    const share = index / (count - 1);
    return {
      centerMeters: [
        fromMeters[0] + (toMeters[0] - fromMeters[0]) * share,
        fromMeters[1] + (toMeters[1] - fromMeters[1]) * share,
        0,
      ],
      color,
      radiusMeters: STROKE_RADIUS_METERS,
      roughness: STROKE_ROUGHNESS,
    };
  });
}
