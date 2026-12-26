/** Numbers and data: charts, trends, gauges and the shapes data comes in. */
import {
  dot,
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  line,
  linear,
  out,
  redraw,
} from "../kit"
import type { RigSpec, TrackSpec } from "../spec"

/** The QR code's small bits, top to bottom: part, outline takes, origin, and when the scan line reaches it. */
const QR_BITS = [
  ["bit-1", ["7"], [12, 1.75], 0],
  ["bit-2", ["5"], [9.15, 9.15], 0.18],
  ["bit-3", ["6"], [1.76, 11.99], 0.24],
  ["bit-4", ["9"], [17.12, 11.99], 0.24],
  ["bit-5", ["10"], [22.24, 12], 0.24],
  ["bit-6", ["8"], [12, 16.55], 0.34],
  ["bit-7", ["3", "4"], [19.4, 19.4], 0.4],
  ["bit-8", ["11"], [12, 21.67], 0.44],
] as const

export const data: Record<string, RigSpec> = {
  // A heartbeat: the trace is written across the monitor, then the peaks
  // jump twice, lub-dub.
  activity: {
    parts: {
      trace: { take: ["0"], origin: [12, 12] },
    },
    play: [
      redraw("trace", { duration: 0.56 }),
      {
        part: "trace",
        at: 0.5,
        duration: 0.4,
        times: [0, 0.25, 0.5, 0.75, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: { scaleY: [1, 1.25, 0.94, 1.12, 1] },
      },
    ],
  },

  // The bars sink to the floor and shoot back up past their height, one
  // after the other, and settle.
  "chart-column": {
    parts: {
      axis: { take: ["0"], origin: [3, 21] },
      first: { take: ["1"], origin: [7.8, 17.75] },
      second: { take: ["2"], origin: [13, 17.75] },
      third: { take: ["3"], origin: [18.2, 17.75] },
    },
    play: ["first", "second", "third"].map((part, i) => ({
      part,
      at: i * 0.09,
      duration: 0.62,
      times: [0, 0.28, 0.6, 0.8, 1],
      ease: [easeIn, out, easeInOut, easeOut],
      values: { scaleY: [1, 0.3, 1.15, 0.96, 1] },
    })),
  },

  // Plotted: the line is written from left to right, then tips up at its
  // end as the trend climbs, and settles.
  "chart-line": {
    parts: {
      axis: { take: ["0"], origin: [3, 21] },
      line: { take: ["1"], origin: [6.75, 14.75] },
    },
    play: [
      redraw("line", { duration: 0.56 }),
      {
        part: "line",
        at: 0.48,
        duration: 0.42,
        times: [0, 0.35, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { rotate: [0, -7, 0.8, 0] },
      },
    ],
  },

  // The pie winds back, draws in and spins round once, and swells back to
  // size as it lands with its slice on top.
  "chart-pie": {
    parts: {
      pie: { whole: true, origin: [11.25, 12.75] },
    },
    play: [
      {
        part: "pie",
        duration: 0.9,
        times: [0, 0.14, 0.62, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeOut],
        values: { rotate: [0, -16, 372, 356, 360] },
      },
      {
        part: "pie",
        duration: 0.9,
        times: [0, 0.14, 0.4, 0.62, 0.8, 1],
        ease: [easeOut, easeInOut, easeInOut, out, easeInOut],
        values: { scale: [1, 0.94, 0.84, 0.9, 1.04, 1] },
      },
    ],
    reset: { pie: { rotate: 0 } },
  },

  // Climbing: the line dips, then swings up steeper from its start, and
  // the arrowhead kicks on up as it gets there.
  "trending-up": {
    parts: {
      line: { take: ["0"], origin: [2.5, 17.25] },
      head: { take: ["1"], origin: [21.25, 7], parent: "line" },
    },
    play: [
      {
        part: "line",
        duration: 0.86,
        times: [0, 0.14, 0.4, 0.62, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 4, -8, 1.2, -0.4, 0] },
      },
      {
        part: "head",
        duration: 0.86,
        times: [0, 0.36, 0.5, 0.7, 1],
        ease: [linear, out, easeInOut, easeOut],
        values: { x: [0, 0, 1.2, -0.15, 0], y: [0, 0, -1.2, 0.15, 0] },
      },
    ],
  },

  // Falling: the line lifts, then swings down steeper from its start, and
  // the arrowhead drops on further as it gets there.
  "trending-down": {
    parts: {
      line: { take: ["0"], origin: [2.5, 6.75] },
      head: { take: ["1"], origin: [21.25, 17], parent: "line" },
    },
    play: [
      {
        part: "line",
        duration: 0.86,
        times: [0, 0.14, 0.4, 0.62, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -4, 8, -1.2, 0.4, 0] },
      },
      {
        part: "head",
        duration: 0.86,
        times: [0, 0.36, 0.5, 0.7, 1],
        ease: [linear, out, easeInOut, easeOut],
        values: { x: [0, 0, 1.2, -0.15, 0], y: [0, 0, 1.2, -0.15, 0] },
      },
    ],
  },

  // Revving: the needle drops back to zero and knocks against the stop,
  // sweeps up past its place into the red, and quivers back down; the dial
  // shudders at the top.
  gauge: {
    parts: {
      dial: { take: ["1"], origin: [12, 14.56] },
      needle: { take: ["0"], origin: [12, 14.562] },
    },
    play: [
      {
        part: "needle",
        duration: 0.9,
        times: [0, 0.22, 0.28, 0.54, 0.68, 0.8, 0.9, 1],
        ease: [
          easeInOut,
          easeOut,
          out,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: { rotate: [0, -150, -146, 40, -6, 3, -1, 0] },
      },
      {
        part: "dial",
        duration: 0.9,
        times: [0, 0.44, 0.52, 0.6, 0.7, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { x: [0, 0, 0.3, -0.25, 0.1, 0] },
      },
    ],
  },

  // The slash whirls round like a propeller, drawing in as it spins; the
  // dots are pushed out of its way and spring back as it lands.
  percent: {
    parts: {
      slash: { take: ["0"], origin: [12, 12] },
      top: { take: ["1"], origin: [7.25, 7.25] },
      bottom: { take: ["2"], origin: [16.75, 16.75] },
    },
    play: [
      {
        part: "slash",
        duration: 0.9,
        times: [0, 0.14, 0.56, 0.7, 0.84, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -15, 195, 175, 182, 180] },
      },
      {
        part: "slash",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.5, 0.68, 1],
        ease: [easeOut, easeInOut, linear, out, easeInOut],
        values: { scale: [1, 1.05, 0.4, 0.45, 1.06, 1] },
      },
      {
        part: "top",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.56, 0.74, 1],
        ease: [easeOut, out, linear, easeInOut, easeOut],
        values: {
          x: [0, 0.3, -1.25, -1.25, 0.2, 0],
          y: [0, 0.3, -1.25, -1.25, 0.2, 0],
        },
      },
      {
        part: "bottom",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.56, 0.74, 1],
        ease: [easeOut, out, linear, easeInOut, easeOut],
        values: {
          x: [0, -0.3, 1.25, 1.25, -0.2, 0],
          y: [0, -0.3, 1.25, 1.25, -0.2, 0],
        },
      },
    ],
    reset: { slash: { rotate: 0 } },
  },

  // A deposit: the lid disk lifts off the stack and the ring below rises
  // after it; both drop back and the stack squats as they land.
  database: {
    parts: {
      body: { take: ["1:0"], origin: [12, 22] },
      ring: { take: ["1:1"], origin: [12, 14], parent: "body" },
      lid: { take: ["0"], origin: [12, 5.96] },
    },
    play: [
      {
        part: "lid",
        duration: 0.88,
        times: [0, 0.12, 0.36, 0.46, 0.62, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.4, -2.8, -2.6, 0.3, -0.1, 0],
          rotate: [0, 0, -5, -4, 0.6, 0, 0],
        },
      },
      {
        part: "ring",
        duration: 0.88,
        times: [0, 0.16, 0.4, 0.5, 0.64, 0.78, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: { y: [0, 0.3, -1.5, -1.4, 0.25, -0.05, 0] },
      },
      {
        part: "body",
        duration: 0.88,
        times: [0, 0.12, 0.3, 0.6, 0.68, 0.82, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.96, 1.01, 1, 0.94, 1.01, 1],
          scaleX: [1, 1.02, 1, 1, 1.03, 1, 1],
        },
      },
    ],
  },

  // Written: the hash is drawn again stroke by stroke, the two slants and
  // then the two bars, each wiped just before, and it stamps down when done.
  hash: {
    parts: {
      hash: { whole: true, origin: [12, 12] },
      top: { take: ["0"] },
      bottom: { take: ["1"] },
      left: { take: ["2"] },
      right: { take: ["3"] },
    },
    play: [
      ...(
        [
          ["left", 0.12],
          ["right", 0.26],
          ["top", 0.4],
          ["bottom", 0.54],
        ] as const
      ).map(([part, start]) => written(part, start, 0.86)),
      {
        part: "hash",
        at: 0.68,
        duration: 0.24,
        times: [0, 0.35, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.08, 0.98, 1] },
      },
    ],
  },

  // Filtering: the funnel is tapped and shakes, gulps, and stretches as a
  // single drop falls from its spout.
  funnel: {
    parts: {
      funnel: { whole: true, origin: [12, 2.5] },
    },
    effects: [{ part: "drop", shape: dot(12.3, 22, 0.55), origin: [12.3, 22] }],
    play: [
      {
        part: "funnel",
        duration: 0.9,
        times: [0, 0.1, 0.2, 0.3, 0.42, 1],
        ease: [easeInOut, easeInOut, easeInOut, easeInOut, linear],
        values: { rotate: [0, -4, 4, -2, 0, 0] },
      },
      {
        part: "funnel",
        duration: 0.9,
        times: [0, 0.36, 0.5, 0.64, 0.8, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 1, 0.9, 1.07, 0.98, 1],
          scaleX: [1, 1, 1.05, 0.97, 1.01, 1],
        },
      },
      {
        part: "drop",
        at: 0.52,
        duration: 0.36,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: {
          opacity: [0, 1, 0],
          y: [-0.9, 0.2, 1],
          scaleY: [0.7, 1.2, 1],
        },
      },
    ],
  },

  // Fanned out: the layers lift apart, the top one most, tilting as it
  // goes, and drop back onto the stack one after the other.
  layers: {
    parts: {
      top: { take: ["0"], origin: [12, 8] },
      middle: { take: ["1:0"], origin: [12, 14.7] },
      bottom: { take: ["1:1"], origin: [12, 18.9] },
    },
    play: [
      {
        part: "top",
        duration: 0.86,
        times: [0, 0.12, 0.36, 0.56, 0.7, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.5, -2.4, 0.4, -0.1, 0],
          rotate: [0, 0, -5, 1, 0, 0],
        },
      },
      {
        part: "middle",
        at: 0.04,
        duration: 0.82,
        times: [0, 0.12, 0.36, 0.58, 0.72, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: { y: [0, 0.3, -1.1, 0.3, -0.05, 0] },
      },
      {
        part: "bottom",
        duration: 0.86,
        times: [0, 0.12, 0.36, 0.62, 0.76, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: { y: [0, -0.2, 0.6, -0.2, 0.05, 0] },
      },
    ],
  },

  // Rearranged: the tiles shrink, slide one corner round to each other's
  // places, and land there with a bump.
  "layout-grid": {
    parts: {
      tl: { take: ["0"], origin: [5.89, 5.89] },
      tr: { take: ["1"], origin: [18.11, 5.89] },
      br: { take: ["2"], origin: [18.11, 18.11] },
      bl: { take: ["3"], origin: [5.89, 18.11] },
    },
    play: (
      [
        ["tl", 1, 0],
        ["tr", 0, 1],
        ["br", -1, 0],
        ["bl", 0, -1],
      ] as const
    ).flatMap(([part, dx, dy]): TrackSpec[] => {
      const along = (d: number) =>
        [0, -0.6, 12.7, 12.12, 12.22].map((v) => v * d + 0)
      return [
        {
          part,
          duration: 0.88,
          times: [0, 0.12, 0.6, 0.78, 1],
          ease: [easeOut, inOut, easeInOut, easeOut],
          values: { x: along(dx), y: along(dy) },
        },
        {
          part,
          duration: 0.88,
          times: [0, 0.12, 0.36, 0.6, 0.78, 1],
          ease: [easeOut, easeInOut, easeInOut, easeInOut, easeOut],
          values: { scale: [1, 0.92, 0.7, 1.06, 0.98, 1] },
        },
      ]
    }),
    reset: {
      tl: { x: 0, y: 0 },
      tr: { x: 0, y: 0 },
      br: { x: 0, y: 0 },
      bl: { x: 0, y: 0 },
    },
  },

  // Scanned: a scan line sweeps down the code, each bit jumps as the line
  // passes it, and the three corner squares pulse as the code is read.
  "qr-code": {
    parts: {
      tl: { take: ["0"], origin: [4.6, 4.6] },
      tr: { take: ["1"], origin: [19.4, 4.6] },
      bl: { take: ["2"], origin: [4.6, 19.4] },
      ...Object.fromEntries(
        QR_BITS.map(([part, take, origin]) => [part, { take, origin }])
      ),
    },
    effects: [{ part: "scan", shape: line(0.8, 1.2, 23.2, 1.2), stroke: 0.7 }],
    play: [
      {
        part: "scan",
        duration: 0.52,
        times: [0, 0.12, 0.85, 1],
        ease: [easeOut, easeInOut, easeIn],
        values: { opacity: [0, 1, 1, 0], y: [0, 2.4, 19, 21.6] },
      },
      ...QR_BITS.map(([part, , , at]): TrackSpec => ({
        part,
        at,
        duration: 0.3,
        times: [0, 0.35, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.3, 0.94, 1] },
      })),
      ...["tl", "tr", "bl"].map((part): TrackSpec => ({
        part,
        at: 0.52,
        duration: 0.34,
        times: [0, 0.3, 0.65, 1],
        ease: [easeOut, out, easeOut],
        values: { scale: [1, 0.84, 1.08, 1] },
      })),
    ],
  },

  // Ticked off: each check is written again, top then bottom, and the line
  // beside it slides out to meet it; the unchecked middle line fidgets.
  "list-checks": {
    parts: {
      first: { take: ["0"], origin: [13.14, 4.03] },
      second: { take: ["1"], origin: [13.14, 12] },
      third: { take: ["2"], origin: [13.14, 19.97] },
      "check-top": { take: ["4"] },
      "check-bottom": { take: ["3"] },
    },
    play: [
      redraw("check-top", { duration: 0.4 }),
      redraw("check-bottom", { at: 0.24, duration: 0.4 }),
      {
        part: "first",
        at: 0.3,
        duration: 0.34,
        times: [0, 0.35, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { x: [0, 1.2, -0.2, 0] },
      },
      {
        part: "second",
        at: 0.36,
        duration: 0.36,
        times: [0, 0.25, 0.5, 0.75, 1],
        ease: [easeInOut, easeInOut, easeInOut, easeOut],
        values: { x: [0, 0.5, -0.4, 0.2, 0] },
      },
      {
        part: "third",
        at: 0.54,
        duration: 0.34,
        times: [0, 0.35, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { x: [0, 1.2, -0.2, 0] },
      },
    ],
  },
}

/**
 * A stroke wiped and written again from `start` (a share of `duration`), so
 * several strokes can be written one after another.
 */
function written(part: string, start: number, duration: number): TrackSpec {
  return {
    part,
    duration,
    // Whole until just before it is written, so the rest of the glyph stays.
    times: [0, start - 0.1, start, start + 0.04, start + 0.3, 1],
    ease: [linear, easeIn, linear, easeInOut, linear],
    values: {
      pathLength: [1, 1, 0.02, 0.12, 1, 1],
      opacity: [1, 1, 0, 1, 1, 1],
    },
  }
}
