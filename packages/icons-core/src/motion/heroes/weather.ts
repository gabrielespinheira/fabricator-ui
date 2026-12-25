/** Weather and the elements: clouds, rain, lightning, sun, moon and fire. */
import {
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  launch,
  linear,
  out,
  pass,
} from "../kit"
import type { RigSpec, TrackSpec } from "../spec"
import { dots, rays, twinkle } from "./draw"

/** The sun's rays, clockwise from the top: part, outline take, angle. */
const SUN_RAYS = [
  ["ray-n", "1:0", -90],
  ["ray-ne", "1:6", -45],
  ["ray-e", "1:3", 0],
  ["ray-se", "1:5", 45],
  ["ray-s", "1:1", 90],
  ["ray-sw", "1:7", 135],
  ["ray-w", "1:2", 180],
  ["ray-nw", "1:4", -135],
] as const

export const weather: Record<string, RigSpec> = {
  // The flame ducks, then flares up and flickers from side to side; the
  // inner tongue licks against it, and two embers float off the tip.
  flame: {
    parts: {
      outer: { take: ["0"], origin: [12, 22.25] },
      inner: { take: ["1"], origin: [12, 20.8], parent: "outer" },
    },
    effects: [
      { part: "ember-a", shape: dots([[15.2, 4.6]]), stroke: 0.9 },
      { part: "ember-b", shape: dots([[8.4, 5.6]]), stroke: 0.8 },
    ],
    play: [
      {
        part: "outer",
        duration: 0.9,
        times: [0, 0.14, 0.32, 0.48, 0.62, 0.76, 0.88, 1],
        ease: [
          easeOut,
          out,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: {
          scaleY: [1, 0.9, 1.12, 0.96, 1.05, 0.98, 1.01, 1],
          scaleX: [1, 1.06, 0.95, 1.03, 0.98, 1.01, 1, 1],
          rotate: [0, 0, -4, 4, -2.5, 1.5, -0.5, 0],
        },
      },
      {
        part: "inner",
        at: 0.08,
        duration: 0.82,
        times: [0, 0.16, 0.34, 0.5, 0.66, 0.82, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.85, 1.22, 0.92, 1.08, 0.98, 1],
          rotate: [0, 0, 6, -5, 3, -1, 0],
        },
      },
      {
        part: "ember-a",
        at: 0.26,
        duration: 0.5,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], x: [0, 0.5, 1.1], y: [0, -1.4, -3.1] },
      },
      {
        part: "ember-b",
        at: 0.42,
        duration: 0.46,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], x: [0, -0.4, -0.9], y: [0, -1.3, -2.8] },
      },
    ],
  },

  // A gust: the cloud leans back into the wind, is shoved along, stretched,
  // and drifts back with a bob while the wind streaks past underneath.
  cloud: {
    parts: { cloud: { whole: true, origin: [12, 19.18] } },
    effects: [
      {
        part: "wind",
        shape: ["path", { d: "M2.6 21.7h4.6M6.2 23.2h3" }],
        stroke: 0.75,
      },
    ],
    play: [
      {
        part: "cloud",
        duration: 0.9,
        times: [0, 0.16, 0.4, 0.58, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          x: [0, -0.6, 2, 0.9, -0.15, 0],
          y: [0, 0, -0.3, -0.75, 0.15, 0],
          rotate: [0, -3, 3, -1, 0.4, 0],
          scaleX: [1, 0.95, 1.05, 0.99, 1, 1],
          scaleY: [1, 1.03, 0.96, 1.01, 1, 1],
        },
      },
      {
        part: "wind",
        at: 0.08,
        duration: 0.46,
        times: [0, 0.35, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], x: [-1, 1.4, 4.4] },
      },
    ],
  },

  // The cloud lets go of its arrow: it dips, drops out of the bottom, and a
  // new one slides out of the cloud's belly; the cloud bobs with the release.
  "cloud-download": {
    parts: {
      arrow: {
        take: ["0", "1"],
        origin: [12, 17.1],
        clip: [-4, 8.6, 28, 24.2],
      },
      cloud: { take: ["2"], origin: [12, 16.4] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.9,
        times: [0, 0.14, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, -1.1, 12.5, -14, 0.7, 0] },
      },
      {
        part: "cloud",
        duration: 0.86,
        times: [0, 0.14, 0.34, 0.52, 0.68, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeOut, easeInOut, easeOut],
        values: {
          y: [0, 0.4, -0.6, 0, 0, 0, 0],
          scale: [1, 0.98, 1.01, 1, 1.04, 0.99, 1],
        },
      },
    ],
  },

  // The arrow crouches and shoots up into the cloud, which swells as it
  // swallows it; a new arrow rises in from below.
  "cloud-upload": {
    parts: {
      arrow: {
        take: ["0", "2"],
        origin: [12, 17.1],
        clip: [-4, 9.6, 28, 24.2],
      },
      cloud: { take: ["1"], origin: [12, 9.6] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.9,
        times: [0, 0.16, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, 1, -13.4, 12.4, -0.6, 0] },
      },
      {
        part: "cloud",
        duration: 0.84,
        times: [0, 0.3, 0.46, 0.62, 0.8, 1],
        ease: [easeInOut, out, easeInOut, easeInOut, easeOut],
        values: {
          scale: [1, 1, 1.07, 0.98, 1.01, 1],
          y: [0, 0, -0.5, 0.15, 0, 0],
        },
      },
    ],
  },

  // The cloud rumbles and the bolt draws up into it, then strikes down past
  // its rest with a flash, flickers twice and settles; the cloud jolts.
  "cloud-lightning": {
    parts: {
      cloud: { take: ["0"], origin: [12, 9.4] },
      bolt: { take: ["1"], origin: [12, 11.49] },
    },
    effects: [
      {
        part: "flash",
        parent: "bolt",
        shape: "1",
        origin: [12, 16.6],
        stroke: 0.6,
      },
    ],
    play: [
      {
        part: "bolt",
        duration: 0.8,
        times: [0, 0.22, 0.34, 0.46, 0.56, 0.66, 0.78, 1],
        ease: [
          easeInOut,
          easeIn,
          out,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: {
          y: [0, -2.2, 1.2, -0.2, 0, 0, 0, 0],
          scaleY: [1, 0.8, 1.12, 0.98, 1, 1, 1, 1],
          opacity: [1, 1, 1, 0.3, 1, 0.45, 1, 1],
        },
      },
      {
        part: "cloud",
        duration: 0.84,
        times: [0, 0.06, 0.12, 0.18, 0.24, 0.34, 0.5, 0.7, 1],
        ease: [
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
          out,
          easeInOut,
          easeOut,
        ],
        values: {
          x: [0, -0.4, 0.4, -0.35, 0.2, 0, 0, 0, 0],
          y: [0, 0, 0, 0, 0, -0.7, 0.2, 0, 0],
        },
      },
      {
        part: "flash",
        at: 0.26,
        duration: 0.4,
        times: [0, 0.2, 1],
        ease: [easeOut, easeOut],
        values: { opacity: [0, 0.7, 0], scale: [1, 1.25, 1.5] },
      },
    ],
  },

  // The cloud wrings itself out; the drops fall out of the bottom one after
  // another and new ones form under the cloud.
  "cloud-rain": {
    parts: {
      cloud: { take: ["0"], origin: [12, 9.4] },
      left: { take: ["2"], origin: [7.9, 16.6], clip: [-4, 12.3, 28, 23.4] },
      middle: { take: ["3"], origin: [12, 18.7], clip: [-4, 12.3, 28, 23.4] },
      right: { take: ["1"], origin: [16.1, 16.6], clip: [-4, 12.3, 28, 23.4] },
    },
    play: [
      {
        part: "cloud",
        duration: 0.74,
        times: [0, 0.18, 0.42, 0.64, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.92, 1.04, 0.99, 1],
          scaleX: [1, 1.05, 0.98, 1, 1],
          y: [0, 0, -0.5, 0.1, 0],
        },
      },
      pass("left", { y: 11, at: 0.08, duration: 0.62 }),
      pass("middle", { y: 11, at: 0.16, duration: 0.62 }),
      pass("right", { y: 11, at: 0.24, duration: 0.62 }),
    ],
  },

  // The sun breathes in and turns an eighth with a wind-up (eight rays: reads
  // as rest), each ray reaching out in turn as it goes round.
  sun: {
    parts: {
      disc: { take: ["0"], origin: [12, 12] },
      ...Object.fromEntries(
        SUN_RAYS.map(([name, take]) => [
          name,
          { take: [take], origin: "center" as const, parent: "disc" },
        ])
      ),
    },
    play: [
      {
        part: "disc",
        duration: 0.84,
        times: [0, 0.16, 0.6, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -10, 50, 43, 45],
          scale: [1, 0.88, 1.08, 0.98, 1],
        },
      },
      ...SUN_RAYS.map(([name, , angle], index): TrackSpec => {
        const x = Math.round(Math.cos((angle * Math.PI) / 180) * 1000) / 1000
        const y = Math.round(Math.sin((angle * Math.PI) / 180) * 1000) / 1000
        return {
          part: name,
          at: Math.round((0.12 + index * 0.045) * 1000) / 1000,
          duration: 0.42,
          times: [0, 0.35, 0.7, 1],
          ease: [out, easeInOut, easeOut],
          values: {
            x: [0, x * 1.3, -x * 0.15, 0],
            y: [0, y * 1.3, -y * 0.15, 0],
          },
        }
      }),
    ],
    reset: { disc: { rotate: 0 } },
  },

  // The crescent rocks like a cradle, back and forth, and settles; two stars
  // twinkle on in the dark beside it.
  moon: {
    parts: { moon: { whole: true, origin: [12.4, 11.8] } },
    effects: [
      {
        part: "star-a",
        shape: twinkle(17, 7, 1.3),
        origin: [17, 7],
        stroke: 0.8,
      },
      {
        part: "star-b",
        shape: twinkle(20.4, 3.9, 0.9),
        origin: [20.4, 3.9],
        stroke: 0.7,
      },
    ],
    play: [
      {
        part: "moon",
        duration: 0.92,
        times: [0, 0.14, 0.36, 0.56, 0.74, 0.88, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          rotate: [0, 7, -14, 8, -3.5, 1, 0],
          y: [0, 0.3, -0.6, 0.25, -0.1, 0, 0],
        },
      },
      {
        part: "star-a",
        at: 0.3,
        duration: 0.46,
        times: [0, 0.35, 1],
        ease: [out, easeIn],
        values: {
          opacity: [0, 1, 0],
          scale: [0.2, 1.15, 0.6],
          rotate: [0, 45, 90],
        },
      },
      {
        part: "star-b",
        at: 0.44,
        duration: 0.44,
        times: [0, 0.35, 1],
        ease: [out, easeIn],
        values: {
          opacity: [0, 1, 0],
          scale: [0.2, 1.15, 0.6],
          rotate: [0, 45, 90],
        },
      },
    ],
  },

  // The moon dips and swings back; behind it the sun rises a little and its
  // rays reach out one by one, top to right, like a sunrise.
  "sun-moon": {
    parts: {
      moon: { take: ["1"], origin: [8.15, 15.85] },
      sun: { take: ["2"], origin: [11.46, 12.54] },
      top: { take: ["0"], origin: "center", parent: "sun" },
      corner: { take: ["3"], origin: "center", parent: "sun" },
      side: { take: ["4"], origin: "center", parent: "sun" },
    },
    play: [
      {
        part: "moon",
        duration: 0.84,
        times: [0, 0.16, 0.42, 0.62, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: {
          rotate: [0, 6, -16, 7, -2, 0],
          y: [0, -0.3, 0.6, -0.2, 0, 0],
        },
      },
      {
        part: "sun",
        at: 0.08,
        duration: 0.7,
        times: [0, 0.2, 0.5, 0.75, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: {
          y: [0, 0.35, -0.7, 0.15, 0],
          scale: [1, 0.94, 1.06, 0.99, 1],
        },
      },
      ...(
        [
          ["top", 0, -1],
          ["corner", 0.707, -0.707],
          ["side", 1, 0],
        ] as const
      ).map(([part, x, y], index): TrackSpec => ({
        part,
        at: Math.round((0.24 + index * 0.08) * 100) / 100,
        duration: 0.42,
        times: [0, 0.35, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: {
          x: [0, x * 0.9, -x * 0.12, 0],
          y: [0, y * 0.9, -y * 0.12, 0],
          scale: [1, 1.1, 0.97, 1],
        },
      })),
    ],
  },

  // The bolt draws up and strikes down hard: a flash, sparks off its tip, and
  // an electric buzz and flicker before it settles.
  zap: {
    parts: { bolt: { whole: true, origin: [12, 12] } },
    effects: [
      { part: "flash", shape: "0", origin: [12, 12], stroke: 0.6 },
      {
        part: "sparks",
        shape: rays(10.4, 22.4, 1.7, 3.1, [-165, -125, -55, -15]),
        origin: [10.4, 22.4],
        stroke: 0.7,
      },
    ],
    play: [
      {
        part: "bolt",
        duration: 0.84,
        times: [0, 0.18, 0.32, 0.4, 0.46, 0.52, 0.58, 0.66, 0.8, 1],
        ease: [
          easeOut,
          easeIn,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: {
          y: [0, -1.1, 1.3, 0.5, 0.2, 0, 0, 0, 0, 0],
          x: [0, 0, 0, -0.45, 0.45, -0.35, 0.25, 0, 0, 0],
          scaleY: [1, 0.9, 1.1, 1, 1, 1, 1, 1, 1, 1],
          scaleX: [1, 1.05, 0.96, 1, 1, 1, 1, 1, 1, 1],
          opacity: [1, 1, 1, 0.45, 1, 0.6, 1, 1, 1, 1],
        },
      },
      {
        part: "flash",
        at: 0.26,
        duration: 0.42,
        times: [0, 0.2, 1],
        ease: [easeOut, easeOut],
        values: { opacity: [0, 0.6, 0], scale: [1, 1.12, 1.28] },
      },
      {
        part: "sparks",
        at: 0.27,
        duration: 0.36,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], scale: [0.7, 1, 1.3] },
      },
    ],
  },
}
