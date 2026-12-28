/** Things with parts that open, fill or answer: folders, trays, mail, pages, calendars, clocks, lamps, rockets, wands and palettes. */
import {
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  launch,
  linear,
  out,
  path,
  redraw,
} from "../kit"
import type { RigSpec, TrackSpec } from "../spec"
import { rays } from "./draw"

/** The palette's paint, dabbed in turn clockwise from the left: part, outline take, middle. */
const PAINTS = [
  ["paint-1", "3", [6.363, 12.512]],
  ["paint-2", "4", [8.412, 7.388]],
  ["paint-3", "1", [13.537, 6.363]],
  ["paint-4", "2", [17.638, 10.463]],
] as const

/** The wand's sparkles, nearest the tip first: part, outline takes, middle, when it bursts. */
const WAND_SPARKLES = [
  ["spark-top", ["4", "7"], [9.86, 2.78], 0.34],
  ["spark-right", ["3", "6"], [19.13, 16.17], 0.42],
  ["spark-left", ["2", "5"], [4.71, 7.93], 0.5],
] as const

export const objects: Record<string, RigSpec> = {
  // The folder gulps; its plus turns one quarter and pops.
  "folder-plus": {
    parts: {
      folder: { take: ["0", "1"], origin: [12, 20.5] },
      plus: { take: ["2"], origin: [12, 15.4], parent: "folder" },
    },
    play: [
      {
        part: "folder",
        duration: 0.6,
        times: [0, 0.2, 0.5, 1],
        ease: [easeOut, out, easeInOut],
        values: { scaleY: [1, 0.93, 1.035, 1], scaleX: [1, 1.03, 0.99, 1] },
      },
      {
        part: "plus",
        at: 0.06,
        duration: 0.62,
        times: [0, 0.22, 0.6, 1],
        ease: [easeOut, out, easeInOut],
        values: { rotate: [0, -12, 100, 90], scale: [1, 0.7, 1.12, 1] },
      },
    ],
    reset: { plus: { rotate: 0 } },
  },

  // The flap opens up on its hinge and closes; the envelope bobs as it opens.
  mail: {
    parts: {
      body: { take: ["0"], origin: [12, 20] },
      flap: { take: ["1"], origin: [12, 6.72], parent: "body" },
    },
    play: [
      {
        part: "flap",
        duration: 0.86,
        times: [0, 0.12, 0.42, 0.62, 0.86, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { scaleY: [1, 1.1, -1, -0.9, 1.06, 1] },
      },
      {
        part: "body",
        duration: 0.86,
        times: [0, 0.14, 0.42, 0.86, 1],
        ease: [easeOut, easeInOut, easeInOut, easeOut],
        values: { y: [0, 0.4, -0.7, 0.1, 0] },
      },
    ],
  },

  // A nod, then the tick writes itself next to the person and pops.
  "user-check": {
    parts: {
      head: { take: ["0"], origin: [8.75, 11.5] },
      tick: { take: ["2"], origin: [17.8, 16.6] },
    },
    play: [
      {
        part: "head",
        duration: 0.6,
        times: [0, 0.3, 0.62, 1],
        ease: [easeInOut, easeInOut, easeOut],
        values: { y: [0, 0.9, -0.3, 0], rotate: [0, 7, -2, 0] },
      },
      redraw("tick", { at: 0.1, duration: 0.6 }),
      {
        part: "tick",
        at: 0.56,
        duration: 0.28,
        ease: easeOut,
        values: { scale: [1, 1.18, 1] },
      },
    ],
  },

  // The rocket rumbles on the pad, its flame sputtering, crouches, and blasts
  // off the top-right corner; it flies back in from the bottom-left and
  // settles.
  rocket: {
    parts: {
      rocket: { whole: true, origin: [12, 12], clip: [-0.6, -0.6, 24.6, 24.6] },
      flame: { take: ["1"], origin: [6.3, 17.7] },
    },
    play: [
      {
        part: "rocket",
        duration: 0.95,
        times: [0, 0.06, 0.12, 0.18, 0.24, 0.32, 0.54, 0.541, 0.84, 1],
        ease: [
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
          launch,
          linear,
          out,
          easeInOut,
        ],
        values: {
          x: [0, -0.5, 0.45, -0.45, 0.35, -0.7, 23, -23, 0.5, 0],
          y: [0, 0.45, -0.5, 0.4, -0.35, 0.7, -23, 23, -0.5, 0],
        },
      },
      {
        part: "rocket",
        duration: 0.32,
        times: [0, 0.2, 0.4, 0.6, 0.8, 1],
        ease: easeInOut,
        values: { rotate: [0, -3, 3, -2.5, 2, 0] },
      },
      {
        part: "flame",
        duration: 0.95,
        times: [0, 0.08, 0.16, 0.24, 0.32, 0.5, 0.84, 1],
        ease: [
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
          easeIn,
          easeOut,
          easeInOut,
        ],
        values: { scale: [1, 1.25, 0.9, 1.3, 1.1, 1.5, 1.15, 1] },
      },
    ],
  },

  // The bulb ducks onto its base and pops up lit: rays fan out over it, it
  // wobbles with the jolt, and the screw rings take the push.
  lightbulb: {
    parts: {
      bulb: { take: ["0"], origin: [12, 14.05] },
      neck: { take: ["1"], origin: [12, 18.15] },
      tip: { take: ["2"], origin: [12, 22.25] },
    },
    effects: [
      {
        part: "rays",
        shape: rays(12, 7.9, 7, 8.2, [-152, -116, -64, -28]),
        origin: [12, 7.9],
        stroke: 0.85,
      },
    ],
    play: [
      {
        part: "bulb",
        duration: 0.86,
        times: [0, 0.13, 0.3, 0.46, 0.62, 0.78, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          y: [0, 0.3, -0.9, -0.3, 0, 0, 0],
          scaleY: [1, 0.92, 1.07, 0.98, 1.02, 1, 1],
          scaleX: [1, 1.05, 0.96, 1.01, 0.99, 1, 1],
          rotate: [0, 0, 0, 5, -3, 1, 0],
        },
      },
      {
        part: "neck",
        at: 0.04,
        duration: 0.5,
        times: [0, 0.22, 0.5, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { y: [0, 0.35, -0.4, 0.1, 0], scaleX: [1, 1.08, 0.94, 1, 1] },
      },
      {
        part: "tip",
        at: 0.1,
        duration: 0.5,
        times: [0, 0.22, 0.5, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { y: [0, 0.3, -0.3, 0.08, 0], scaleX: [1, 1.1, 0.92, 1, 1] },
      },
      {
        part: "rays",
        at: 0.26,
        duration: 0.46,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], scale: [0.92, 1.04, 1.15] },
      },
    ],
  },

  // A spell: the sparkles are drawn into the wand as it winds back, then it
  // flicks and they burst out again one by one, spinning as they land.
  "wand-sparkles": {
    parts: {
      wand: { take: ["0", "1"], origin: [3, 21] },
      ...Object.fromEntries(
        WAND_SPARKLES.map(([part, takes, origin]) => [
          part,
          { take: takes, origin },
        ])
      ),
    },
    play: [
      {
        part: "wand",
        duration: 0.9,
        times: [0, 0.16, 0.32, 0.46, 0.62, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 5, -6, 1.8, -0.5, 0] },
      },
      ...WAND_SPARKLES.map(([part, , , start]): TrackSpec => ({
        part,
        duration: 0.9,
        times: [0, 0.16, start, start + 0.14, start + 0.26, 1],
        ease: [easeIn, linear, out, easeInOut, easeOut],
        values: {
          scale: [1, 0.05, 0.05, 1.35, 0.92, 1],
          rotate: [0, 45, -90, 0, 0, 0],
        },
      })),
    ],
  },

  // Filing: a page slips down into the folder behind its front, which tips
  // open to take it; the folder gulps it down and settles.
  folder: {
    parts: {
      folder: { whole: true, origin: [12, 21] },
      front: { take: ["1"], origin: [12, 10.18] },
    },
    effects: [
      {
        part: "page",
        parent: "folder",
        shape: path("M8 11V2.5Q8 1 9.5 1h5Q16 1 16 2.5V11"),
        clip: [-4, -4, 28, 10.2],
      },
    ],
    play: [
      {
        part: "page",
        duration: 0.62,
        times: [0, 0.18, 0.34, 0.78, 1],
        ease: [easeOut, easeInOut, easeIn, linear],
        values: { opacity: [0, 1, 1, 1, 0], y: [-1, -0.3, -0.6, 10, 10] },
      },
      {
        part: "front",
        at: 0.26,
        duration: 0.42,
        times: [0, 0.35, 0.65, 0.85, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { y: [0, 0.9, -0.3, 0.1, 0] },
      },
      {
        part: "folder",
        duration: 0.9,
        times: [0, 0.3, 0.46, 0.6, 0.74, 0.88, 1],
        ease: [linear, easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 1, 1.04, 0.9, 1.03, 0.99, 1],
          scaleX: [1, 1, 0.98, 1.05, 0.99, 1, 1],
        },
      },
    ],
  },

  // Mail arrives: a letter drops in from above and lands in the tray's well,
  // which sags under it and springs back as the letter sinks out of sight.
  inbox: {
    parts: {
      tray: { whole: true, origin: [12, 20.5] },
      well: { take: ["1"], origin: [12, 12] },
    },
    effects: [
      {
        part: "letter",
        parent: "tray",
        shape: path("M9.25 4.25h5.5v4h-5.5zM9.25 4.25 12 6.5l2.75-2.25"),
        clip: [-4, -4, 28, 15.3],
        stroke: 0.8,
      },
    ],
    play: [
      {
        part: "letter",
        duration: 0.66,
        times: [0, 0.14, 0.48, 0.6, 0.82, 1],
        ease: [easeOut, easeIn, out, easeIn, linear],
        values: {
          opacity: [0, 1, 1, 1, 1, 0],
          y: [-4, -3.4, 6.5, 5.9, 9, 9.5],
        },
      },
      {
        part: "well",
        at: 0.3,
        duration: 0.44,
        times: [0, 0.2, 0.5, 0.75, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: { y: [0, 1.3, -0.4, 0.1, 0] },
      },
      {
        part: "tray",
        at: 0.3,
        duration: 0.5,
        times: [0, 0.22, 0.5, 0.76, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.93, 1.03, 0.99, 1],
          scaleX: [1, 1.04, 0.98, 1, 1],
        },
      },
    ],
  },

  // A day torn off: the page is tugged, comes away from the rings and falls
  // out of sight; the next page drops onto the rings, which jump as it lands.
  calendar: {
    parts: {
      page: {
        take: ["0", "1", "2"],
        origin: [12, 13],
        clip: [-4, 1.6, 28, 23.2],
      },
      rings: { take: ["3:0", "3:1"], origin: [12, 7.15] },
    },
    play: [
      {
        part: "page",
        duration: 0.92,
        times: [0, 0.1, 0.38, 0.381, 0.62, 0.78, 1],
        ease: [easeOut, easeIn, linear, out, easeInOut, easeOut],
        values: {
          y: [0, -0.6, 19.5, -21, 0.8, -0.2, 0],
          rotate: [0, -2, 9, 0, 0, 0, 0],
        },
      },
      {
        part: "rings",
        duration: 0.92,
        times: [0, 0.1, 0.2, 0.3, 0.6, 0.7, 0.82, 1],
        ease: [easeOut, out, easeInOut, linear, out, easeInOut, easeOut],
        values: { y: [0, 0.5, -0.3, 0, 0, -0.9, 0.25, 0] },
      },
    ],
  },

  // Time flies: the hands tick forward three times, each tick recoiling,
  // then whirl round the rest of the hour; the clock rattles as they stop.
  clock: {
    parts: {
      face: { take: ["0"], origin: [12, 12] },
      hands: { take: ["1"], origin: [12, 12], parent: "face" },
    },
    play: [
      {
        part: "hands",
        duration: 0.9,
        times: [0, 0.07, 0.13, 0.21, 0.27, 0.35, 0.41, 0.72, 0.84, 1],
        ease: [
          out,
          easeInOut,
          out,
          easeInOut,
          out,
          easeInOut,
          inOut,
          easeInOut,
          easeOut,
        ],
        values: { rotate: [0, 30, 26, 60, 56, 90, 86, 366, 358, 360] },
      },
      {
        part: "face",
        at: 0.62,
        duration: 0.28,
        times: [0, 0.2, 0.45, 0.7, 0.85, 1],
        ease: [easeOut, easeInOut, easeInOut, easeInOut, easeOut],
        values: { x: [0, -0.7, 0.6, -0.35, 0.15, 0] },
      },
    ],
    reset: { hands: { rotate: 0 } },
  },

  // Approved: the page crouches, lifts and stamps down, and a tick is
  // written onto it as it lands.
  "file-check": {
    parts: {
      page: { whole: true, origin: [12, 21.5] },
      tick: { take: ["2"], origin: [12, 14.25] },
    },
    play: [
      {
        part: "page",
        duration: 0.86,
        times: [0, 0.12, 0.3, 0.42, 0.56, 0.72, 1],
        ease: [easeOut, out, easeIn, out, easeInOut, easeOut],
        values: {
          y: [0, 0.5, -1.6, 0.3, -0.2, 0, 0],
          scaleY: [1, 0.95, 1.04, 0.92, 1.03, 1, 1],
          scaleX: [1, 1.03, 0.98, 1.05, 0.99, 1, 1],
        },
      },
      redraw("tick", { at: 0.3, duration: 0.52 }),
    ],
  },

  // Turning a page: the leaf folds over to the left at its spine, the next
  // one opens back out, and its lines of text type themselves out.
  "file-text": {
    parts: {
      page: { whole: true, origin: [3.1, 12] },
      "line-1": { take: ["1:1"], origin: [7.89, 13.78] },
      "line-2": { take: ["1:2"], origin: [7.89, 17.49] },
    },
    play: [
      {
        part: "page",
        duration: 0.6,
        times: [0, 0.16, 0.48, 0.8, 1],
        ease: [easeOut, inOut, out, easeInOut],
        values: { scaleX: [1, 1.04, 0.03, 1.04, 1] },
      },
      ...(
        [
          ["line-1", 0.36],
          ["line-2", 0.48],
        ] as const
      ).map(([part, start]): TrackSpec => ({
        part,
        duration: 0.9,
        times: [0, 0.24, start + 0.1, start + 0.3, start + 0.4, 1],
        ease: [linear, linear, out, easeInOut, linear],
        values: { scaleX: [1, 1, 0.02, 1.08, 1, 1] },
      })),
    ],
  },

  // Mixing paint: the brush dabs each colour in turn round the palette, each
  // swelling as it is picked up, and the palette tips to show them off.
  palette: {
    parts: {
      board: { take: ["0"], origin: [12, 12] },
      ...Object.fromEntries(
        PAINTS.map(([part, take, origin]) => [
          part,
          { take: [take], origin, parent: "board" },
        ])
      ),
    },
    play: [
      ...PAINTS.map(([part], i): TrackSpec => ({
        part,
        at: 0.04 + i * 0.1,
        duration: 0.34,
        times: [0, 0.3, 0.6, 0.8, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: { scale: [1, 2.4, 0.8, 1.1, 1] },
      })),
      {
        part: "board",
        duration: 0.9,
        times: [0, 0.46, 0.6, 0.74, 0.88, 1],
        ease: [easeInOut, out, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 2, -8, 3, -1, 0] },
      },
    ],
  },
}
