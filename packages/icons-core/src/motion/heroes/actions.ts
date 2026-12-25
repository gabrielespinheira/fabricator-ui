/** What a button does: delete, transfer, copy, send, refresh, search, settings, confirm and dismiss, edit, link, attach, add and remove. */
import {
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  launch,
  line,
  linear,
  out,
  redraw,
} from "../kit"
import type { RigSpec, TrackSpec } from "../spec"
import { rays } from "./draw"

export const actions: Record<string, RigSpec> = {
  // The lid lifts off its right-hand hinge, hangs, drops and bounces once;
  // the can squats before and takes the landing.
  trash: {
    parts: {
      lid: { take: ["1:0", "1:1"], origin: [21.25, 5.5] },
      can: { take: ["0", "1:2", "1:3"], origin: [12, 21.75] },
    },
    play: [
      {
        part: "lid",
        at: 0.04,
        duration: 0.8,
        times: [0, 0.14, 0.42, 0.6, 0.8, 0.9, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.4, -1, -0.85, 0, -0.3, 0],
          rotate: [0, -2, 11, 9.5, 0, 2, 0],
        },
      },
      {
        part: "can",
        duration: 0.84,
        times: [0, 0.14, 0.36, 0.7, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.94, 1.02, 1, 0.965, 1],
          scaleX: [1, 1.035, 0.99, 1, 1.02, 1],
        },
      },
    ],
  },

  // The arrow dips, drops into the tray and is gone; the tray takes the
  // weight; a fresh arrow falls in from the top and settles.
  download: {
    parts: {
      arrow: { take: ["0"], origin: [12, 8], clip: [-4, 0.2, 28, 16.6] },
      tray: { take: ["1"], origin: [12, 21.9] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.92,
        times: [0, 0.14, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, -1.3, 13, -15, 0.8, 0] },
      },
      {
        part: "tray",
        duration: 0.92,
        times: [0, 0.27, 0.42, 0.6, 1],
        ease: [easeInOut, out, easeInOut, easeOut],
        values: {
          y: [0, 0, 1.25, -0.3, 0],
          scaleX: [1, 1, 1.045, 0.99, 1],
        },
      },
    ],
  },

  // The arrow squats into the tray, launches out of the top and comes back
  // up out of the tray; the tray is pushed down, then springs.
  upload: {
    parts: {
      arrow: { take: ["0", "1"], origin: [12, 8], clip: [-4, -0.3, 28, 16.2] },
      tray: { take: ["2"], origin: [12, 22.25] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.92,
        times: [0, 0.16, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, 1.3, -16, 15, -0.8, 0] },
      },
      {
        part: "tray",
        duration: 0.92,
        times: [0, 0.16, 0.34, 0.6, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: {
          y: [0, 0.8, -0.35, 0.1, 0],
          scaleX: [1, 1.045, 0.99, 1, 1],
        },
      },
    ],
  },

  // The top sheet slides off the stack and back; the sheet behind gives way.
  copy: {
    parts: {
      front: { take: ["0"], origin: [14.9, 14.4] },
      back: { take: ["1"], origin: [9, 9] },
    },
    play: [
      {
        part: "front",
        duration: 0.78,
        times: [0, 0.14, 0.44, 0.62, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          x: [0, -0.4, 2.4, 2.1, -0.3, 0],
          y: [0, -0.4, 2.4, 2.1, -0.3, 0],
          scale: [1, 0.98, 1.03, 1.03, 1, 1],
        },
      },
      {
        part: "back",
        at: 0.05,
        duration: 0.74,
        times: [0, 0.4, 0.6, 0.84, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: { x: [0, -1, -0.85, 0.15, 0], y: [0, -1, -0.85, 0.15, 0] },
      },
    ],
  },

  // A pull back, then the plane flies off the top-right edge with two speed
  // lines and glides back in from the bottom-left.
  send: {
    parts: {
      plane: {
        whole: true,
        origin: [12, 12],
        clip: [-0.5, -0.5, 24.5, 24.5],
      },
    },
    effects: [
      {
        part: "trail",
        origin: [6, 18],
        shape: ["path", { d: "M3.2 17.4l2.6-2.6M6.6 20.8l2.6-2.6" }],
      },
    ],
    play: [
      {
        part: "plane",
        duration: 0.96,
        times: [0, 0.16, 0.44, 0.441, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: {
          x: [0, -1.1, 18, -18, 0.6, 0],
          y: [0, 1.1, -18, 18, -0.6, 0],
        },
      },
      {
        part: "trail",
        at: 0.16,
        duration: 0.3,
        ease: easeOut,
        values: { opacity: [0, 1, 0], x: [1.5, 0, -1.5], y: [-1.5, 0, 1.5] },
      },
    ],
  },

  // Half a turn with a wind-up and overshoot: the arrows are two-fold
  // symmetric, so 180° reads as rest. The heads pop as it lands.
  "refresh-cw": {
    parts: {
      rotor: { take: ["0", "2"], origin: [12, 12] },
      "head-a": { take: ["1"], origin: [20.3, 5.5], parent: "rotor" },
      "head-b": { take: ["3"], origin: [3.7, 18.5], parent: "rotor" },
    },
    play: [
      {
        part: "rotor",
        duration: 0.78,
        times: [0, 0.14, 0.7, 0.86, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: { rotate: [0, -12, 189, 178, 180] },
      },
      // It draws in while it turns, so the heads clear the box's corners.
      {
        part: "rotor",
        duration: 0.78,
        times: [0, 0.22, 0.74, 1],
        ease: [easeOut, linear, easeInOut],
        values: { scale: [1, 0.86, 0.86, 1] },
      },
      {
        part: "head-a",
        at: 0.46,
        duration: 0.3,
        ease: easeOut,
        values: { scale: [1, 1.12, 1] },
      },
      {
        part: "head-b",
        at: 0.46,
        duration: 0.3,
        ease: easeOut,
        values: { scale: [1, 1.12, 1] },
      },
    ],
    reset: { rotor: { rotate: 0 } },
  },

  // The glass swings on its handle to look left, then right, leaning in.
  // A glint slides across the lens.
  search: {
    parts: { glass: { whole: true, origin: [20.6, 20.6] } },
    effects: [
      {
        part: "glint",
        parent: "glass",
        origin: [8.8, 8.8],
        stroke: 0.7,
        skip: ["fill"],
        shape: ["path", { d: "M5.2 7.6a3.9 3.9 0 0 1 2.4-2.4" }],
      },
    ],
    play: [
      {
        part: "glass",
        duration: 0.9,
        times: [0, 0.3, 0.62, 0.84, 1],
        ease: [easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          rotate: [0, -10, 7, -2.2, 0],
          scale: [1, 1.03, 1.03, 1.01, 1],
        },
      },
      {
        part: "glint",
        at: 0.12,
        duration: 0.6,
        times: [0, 0.35, 1],
        ease: [easeOut, easeInOut],
        values: { opacity: [0, 1, 0], rotate: [-40, 30, 95] },
      },
    ],
  },

  // Two clicks of the ratchet: a wind-up, two teeth (120°) with overshoot.
  // Six teeth make 120° read as rest, so it resets without turning back.
  settings: {
    parts: {
      gear: { take: ["0"], origin: [12, 12] },
      hub: { take: ["1"], origin: [12, 12] },
    },
    play: [
      {
        part: "gear",
        duration: 0.72,
        times: [0, 0.16, 0.6, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -10, 128, 117, 120],
          scale: [1, 0.95, 1.03, 1, 1],
        },
      },
      {
        part: "hub",
        at: 0.06,
        duration: 0.6,
        times: [0, 0.3, 0.65, 1],
        ease: [easeOut, easeInOut, easeOut],
        values: { scale: [1, 0.8, 1.06, 1] },
      },
    ],
    reset: { gear: { rotate: 0 } },
  },

  // A quarter turn with a wind-up: the cross is four-fold symmetric.
  x: {
    parts: { cross: { whole: true, origin: [12, 12] } },
    play: [
      {
        part: "cross",
        duration: 0.6,
        times: [0, 0.18, 0.62, 0.82, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -14, 98, 88, 90],
          scale: [1, 0.86, 1.06, 1, 1],
        },
      },
    ],
    reset: { cross: { rotate: 0 } },
  },

  // The tick un-writes and re-writes itself, then hops on landing.
  check: {
    parts: { tick: { whole: true, origin: [12, 12] } },
    play: [
      redraw("tick"),
      {
        part: "tick",
        at: 0.46,
        duration: 0.36,
        times: [0, 0.4, 1],
        ease: [out, easeInOut],
        values: { y: [0, -1, 0], scale: [1, 1.08, 1] },
      },
    ],
  },

  // Two snips: the blades part, then shut hard about the screw, twice; the
  // second cut a little softer.
  scissors: {
    parts: {
      upper: { take: ["0", "1", "4"], origin: [12.57, 12] },
      lower: { take: ["2", "3"], origin: [12.57, 12] },
    },
    play: [
      {
        part: "upper",
        duration: 0.85,
        times: [0, 0.12, 0.3, 0.48, 0.66, 0.82, 1],
        ease: [easeOut, easeIn, easeOut, easeIn, easeOut, easeInOut],
        values: { rotate: [0, 4, -18, 3, -15, 2, 0] },
      },
      {
        part: "lower",
        duration: 0.85,
        times: [0, 0.12, 0.3, 0.48, 0.66, 0.82, 1],
        ease: [easeOut, easeIn, easeOut, easeIn, easeOut, easeInOut],
        values: { rotate: [0, -4, 18, -3, 15, -2, 0] },
      },
    ],
  },

  // Make it bigger: the corners gather in, fling out to the edges as they
  // grow, and spring back; the frame breathes out once more, smaller.
  maximize: {
    parts: {
      tl: { take: ["0"], origin: [2, 2] },
      tr: { take: ["1"], origin: [22, 2] },
      bl: { take: ["2"], origin: [2, 22] },
      br: { take: ["3"], origin: [22, 22] },
    },
    play: corners({
      duration: 0.86,
      times: [0, 0.14, 0.38, 0.56, 0.72, 0.86, 1],
      ease: [easeOut, launch, easeInOut, easeInOut, easeInOut, easeOut],
      out: [0, -0.35, 2.3, -0.25, 0.8, -0.08, 0],
      scale: [1, 0.95, 1.14, 0.98, 1.05, 1, 1],
    }),
  },

  // Make it smaller: the corners reach out, clamp in on the middle like a
  // vice, knock and let go; a second, smaller squeeze answers.
  minimize: {
    parts: {
      tl: { take: ["0"], origin: [7.56, 7.56] },
      tr: { take: ["1"], origin: [16.44, 7.56] },
      bl: { take: ["2"], origin: [7.56, 16.44] },
      br: { take: ["3"], origin: [16.44, 16.44] },
    },
    play: corners({
      duration: 0.9,
      times: [0, 0.14, 0.34, 0.44, 0.62, 0.78, 1],
      ease: [easeOut, launch, easeOut, easeInOut, easeInOut, easeOut],
      out: [0, 0.4, -2.4, -2, 0.2, -0.7, 0],
      scale: [1, 1.04, 0.86, 0.9, 1.02, 0.95, 1],
    }),
  },

  // Take-off: the plane rocks back on its tail, lifts its nose and shoots
  // off the right edge; it glides back in from the left and dips its nose
  // as it lands.
  "send-horizontal": {
    parts: {
      plane: {
        whole: true,
        origin: [1.75, 12],
        clip: [-0.6, -3, 24.6, 27],
      },
    },
    play: [
      {
        part: "plane",
        duration: 0.86,
        times: [0, 0.16, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: {
          x: [0, -1.2, 24.5, -24.5, 0.7, 0],
          scaleX: [1, 0.92, 1.06, 1.06, 0.96, 1],
        },
      },
      {
        part: "plane",
        duration: 0.86,
        times: [0, 0.16, 0.4, 0.42, 0.78, 0.9, 1],
        ease: [easeOut, inOut, linear, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 3, -9, -9, 2.5, -0.8, 0] },
      },
    ],
  },

  // The arrow sinks into the tray and shoots up out of the top; the tray
  // recoils, and the next arrow rises out of it into place.
  share: {
    parts: {
      tray: { take: ["0"], origin: [12, 21.25] },
      arrow: { take: ["1"], origin: [12, 14.5], clip: [-4, -0.6, 28, 16.4] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.88,
        times: [0, 0.16, 0.4, 0.401, 0.78, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, 0.8, -17.5, 15.5, -0.7, 0] },
      },
      {
        part: "tray",
        duration: 0.88,
        times: [0, 0.14, 0.28, 0.44, 0.6, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          y: [0, -0.3, 0.6, 0, -0.3, 0.1, 0],
          scaleX: [1, 0.98, 1.05, 1, 0.98, 1.01, 1],
          scaleY: [1, 1.02, 0.92, 1, 1.03, 1, 1],
        },
      },
    ],
  },

  // Writing: the pencil draws back up its length, then scribbles a word
  // in quick strokes across its width, each shorter, and flicks up off it.
  pencil: {
    parts: { pencil: { whole: true, origin: [2.5, 21.5] } },
    play: [
      {
        part: "pencil",
        duration: 0.9,
        times: [0, 0.12, 0.24, 0.34, 0.44, 0.54, 0.64, 0.8, 1],
        ease: [
          easeOut,
          out,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: {
          ...across(
            [0, 0.8, -0.5, 0.5, -0.4, 0.4, -0.2, 0.7, 0],
            [0, 0, 2.6, 0.6, 2.2, 0.9, 1.6, 0, 0]
          ),
          rotate: [0, 0, 0, 0, 0, 0, 0, -2, 0],
        },
      },
    ],
  },

  // Linking: the two links pull apart along the chain, snap back together
  // past their rest with a click, and the chain twists as it takes the knock.
  link: {
    parts: {
      chain: { whole: true, origin: [12, 12] },
      lower: { take: ["0"], origin: [8.7, 15.5] },
      upper: { take: ["1"], origin: [14.9, 8.8] },
    },
    effects: [
      {
        part: "click",
        shape: rays(12, 12, 6.4, 8.4, [30, 45, 60, 210, 225, 240]),
        origin: [12, 12],
        stroke: 0.8,
      },
    ],
    play: [
      ...(
        [
          ["lower", -1],
          ["upper", 1],
        ] as const
      ).map(([part, side]): TrackSpec => ({
        part,
        duration: 0.86,
        times: [0, 0.12, 0.34, 0.44, 0.54, 0.7, 1],
        ease: [easeOut, out, linear, easeIn, easeInOut, easeOut],
        values: across(
          [0, -0.3, 1.5, 1.5, -0.35, 0.1, 0].map((apart) => apart * side),
          [0, 0, 0, 0, 0, 0, 0]
        ),
      })),
      {
        part: "click",
        at: 0.44,
        duration: 0.3,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], scale: [0.85, 1, 1.12] },
      },
      {
        part: "chain",
        at: 0.44,
        duration: 0.42,
        times: [0, 0.3, 0.6, 0.82, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -7, 3, -1, 0] },
      },
    ],
  },

  // Clipping on: the clip pushes up its length onto the page's edge,
  // catches with a jolt and rocks from the catch until it settles.
  paperclip: {
    parts: { clip: { whole: true, origin: [18.6, 4.4] } },
    play: [
      {
        part: "clip",
        duration: 0.9,
        times: [0, 0.12, 0.3, 0.42, 1],
        ease: [easeOut, out, easeInOut, easeInOut],
        values: across([0, -0.6, 1.2, 0.9, 0], [0, 0, 0, 0, 0]),
      },
      {
        part: "clip",
        duration: 0.9,
        times: [0, 0.28, 0.42, 0.56, 0.7, 0.84, 1],
        ease: [linear, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 0, 9, -6, 3.5, -1.2, 0] },
      },
    ],
  },

  // Adding one: the upright plunges down out of sight, leaving a minus;
  // it drops back in from the top and spears the crossbar, which dips.
  plus: {
    parts: {
      upright: { take: ["0:0"], origin: [12, 12], clip: [-4, 2.9, 28, 21.1] },
      crossbar: { take: ["0:1"], origin: [12, 12] },
    },
    play: [
      {
        part: "upright",
        duration: 0.86,
        times: [0, 0.12, 0.32, 0.321, 0.54, 0.68, 0.82, 1],
        ease: [easeOut, launch, linear, easeIn, out, easeInOut, easeOut],
        values: { y: [0, -1, 17.5, -17.5, 1.4, -0.4, 0.1, 0] },
      },
      {
        part: "crossbar",
        at: 0.46,
        duration: 0.36,
        times: [0, 0.25, 0.6, 1],
        ease: [out, easeInOut, easeOut],
        values: { y: [0, 1.2, -0.3, 0], scaleX: [1, 1.08, 0.97, 1] },
      },
    ],
  },

  // Taking one away: the bar stretches, a piece snaps off its end and
  // tumbles away, and the bar grows back out to its full length.
  minus: {
    parts: { bar: { take: ["0"], origin: [3.875, 12] } },
    effects: [
      { part: "piece", shape: line(18, 12, 19.25, 12), origin: [18.6, 12] },
    ],
    play: [
      {
        part: "bar",
        duration: 0.88,
        times: [0, 0.12, 0.2, 0.6, 0.78, 0.9, 1],
        ease: [easeOut, out, linear, out, easeInOut, easeOut],
        values: { scaleX: [1, 1.05, 0.8, 0.8, 1.05, 0.98, 1] },
      },
      {
        part: "piece",
        at: 0.17,
        duration: 0.52,
        times: [0, 0.03, 0.7, 1],
        ease: [linear, easeIn, linear],
        values: {
          opacity: [0, 1, 1, 0],
          x: [0, 0.05, 0.9, 1.3],
          y: [0, 0.1, 5, 7.5],
          rotate: [0, 2, 40, 62],
        },
      },
    ],
  },

  // Scanning: the magnifier hunts across the frame, up and left then down
  // and right, and the corners lock onto it as it stops; the lens pulses.
  "scan-search": {
    parts: {
      tl: { take: ["0"], origin: [4, 4] },
      tr: { take: ["1"], origin: [20, 4] },
      br: { take: ["2"], origin: [20, 20] },
      bl: { take: ["3"], origin: [4, 20] },
      glass: { take: ["4", "5"], origin: [12, 12] },
    },
    play: [
      {
        part: "glass",
        duration: 0.6,
        times: [0, 0.12, 0.4, 0.5, 0.82, 1],
        ease: [easeOut, inOut, linear, inOut, easeOut],
        values: {
          x: [0, 0.5, -3, -3, 2.4, 0],
          y: [0, 0.3, -1.6, -1.6, 1.3, 0],
        },
      },
      {
        part: "glass",
        at: 0.56,
        duration: 0.32,
        times: [0, 0.3, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.16, 0.96, 1] },
      },
      ...corners({
        at: 0.5,
        duration: 0.4,
        times: [0, 0.3, 0.6, 0.82, 1],
        ease: [easeIn, out, easeInOut, easeOut],
        out: [0, -1.3, 0.35, -0.1, 0],
      }),
    ],
  },
}

/**
 * One track for each of the four corners `tl`, `tr`, `bl` and `br`, moving
 * each along its own diagonal: `out` is the distance away from the middle.
 */
function corners({
  out: distances,
  scale,
  ...timing
}: Omit<TrackSpec, "part" | "values"> & {
  out: readonly number[]
  scale?: readonly number[]
}): TrackSpec[] {
  const diagonals = [
    ["tl", -1, -1],
    ["tr", 1, -1],
    ["bl", -1, 1],
    ["br", 1, 1],
  ] as const
  return diagonals.map(([part, dx, dy]) => ({
    ...timing,
    part,
    values: {
      x: distances.map((d) => d * dx + 0),
      y: distances.map((d) => d * dy + 0),
      ...(scale && { scale }),
    },
  }))
}

/**
 * x and y keyframes for a glyph lying on the rising diagonal: `along` moves
 * it up its length toward the top right, `side` across it toward the bottom
 * right.
 */
function across(along: readonly number[], side: readonly number[]) {
  return {
    x: along.map((a, i) => round((a + side[i]!) * Math.SQRT1_2)),
    y: along.map((a, i) => round((side[i]! - a) * Math.SQRT1_2)),
  }
}

/** Two decimals, and never -0. */
function round(value: number) {
  return Math.round(value * 100) / 100 + 0
}
