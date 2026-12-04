/**
 * @fileoverview
 * The scenes, as plain data, and the lookup of one by a location hash. Every
 * scene is a set of blobs, a placeholder to replace once the concept is
 * chosen. Colours are sRGB `#rrggbb` strings; lengths are metres.
 */

// The ring scene's shape count, and the circle its shapes sit on.
const RING_COUNT = 6;
const RING_HEIGHT_METERS = 0.04;
const RING_RADIUS_METERS = 0.09;
const RING_SHAPE_RADIUS_METERS = 0.035;
const RING_COLORS = ["#17bebb", "#ffc914"]; // alternating

/** #### The scenes, in the order Next walks them
 * - Each has an assigned `id`, which the location hash names, a `caption`
 *   of the shape `ui/caption.js` takes, or `null`, and its `shapes`.
 * - Each fits inside a cylinder of radius 0.15 m, from height 0 to 0.3 m.
 */
export const SCENES = [
  {
    id: "placeholder-one",
    caption: {
      title: "Placeholder 1 of 3",
      beats: [
        {
          text:
            "A single blob. Replace these scenes once the concept is " +
            "chosen.",
        },
      ],
    },
    shapes: [
      {
        centerMeters: [0, 0.09, 0],
        color: "#e4572e",
        radiusMeters: 0.09,
        roughness: 0.5,
      },
    ],
  },
  {
    id: "placeholder-ring",
    caption: {
      title: "Placeholder 2 of 3",
      beats: [{ text: "A ring of six blobs." }],
    },
    shapes: Array.from({ length: RING_COUNT }, (_, index) => {
      const turns = index / RING_COUNT;
      return {
        centerMeters: [
          RING_RADIUS_METERS * Math.cos(2 * Math.PI * turns),
          RING_HEIGHT_METERS,
          RING_RADIUS_METERS * Math.sin(2 * Math.PI * turns),
        ],
        color: RING_COLORS[index % RING_COLORS.length],
        radiusMeters: RING_SHAPE_RADIUS_METERS,
        roughness: 0.3,
      };
    }),
  },
  {
    id: "placeholder-stack",
    caption: {
      title: "Placeholder 3 of 3",
      beats: [{ text: "A stack of three blobs." }],
    },
    shapes: [
      {
        centerMeters: [0, 0.07, 0],
        color: "#76b041",
        radiusMeters: 0.07,
        roughness: 0.8,
      },
      {
        centerMeters: [0, 0.17, 0],
        color: "#17bebb",
        radiusMeters: 0.05,
        roughness: 0.8,
      },
      {
        centerMeters: [0, 0.245, 0],
        color: "#e4572e",
        radiusMeters: 0.035,
        roughness: 0.8,
      },
    ],
  },
];

/** #### Finds which scene a location hash names
 * - A missing or unknown hash names the first scene.
 * - Pure: reads no `location`, so Node can run it.
 * @param hash The location hash, with its leading `#`, or empty.
 * @param scenes The scenes, in order.
 * @returns The index of the named scene in `scenes`, or 0.
 */
export const sceneIndexForHash = (hash, scenes) => {
  const id = hash.startsWith("#") ? hash.slice(1) : hash;
  const index = scenes.findIndex((scene) => scene.id === id);
  return Math.max(index, 0);
};
