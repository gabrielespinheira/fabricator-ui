/** Alerts, approval, favourites and security: what a state looks like when it changes. */
import { easeIn, easeInOut, easeOut, inOut, out, redraw } from "../kit"
import type { RigSpec } from "../spec"
import { rays } from "./draw"

export const status: Record<string, RigSpec> = {
  // A pendulum from the crown: three decaying swings. The clapper hangs from
  // the same point, swings wider and a beat late. Two sound marks flash on
  // the first strikes.
  bell: {
    parts: {
      body: { take: ["0"], origin: [12, 1.9] },
      clapper: { take: ["1"], origin: [12, 1.9] },
    },
    effects: [
      {
        part: "ring-left",
        origin: [4.2, 6.5],
        shape: ["path", { d: "M3.1 4.3c-.95 1.1-1.5 2.45-1.6 3.9" }],
      },
      {
        part: "ring-right",
        origin: [19.8, 6.5],
        shape: ["path", { d: "M20.9 4.3c.95 1.1 1.5 2.45 1.6 3.9" }],
      },
    ],
    play: [
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.15, 0.36, 0.56, 0.74, 0.88, 1],
        ease: easeInOut,
        values: { rotate: [0, 14, -10.5, 7, -3.5, 1.2, 0] },
      },
      {
        part: "clapper",
        at: 0.06,
        duration: 0.9,
        times: [0, 0.15, 0.36, 0.56, 0.74, 0.88, 1],
        ease: easeInOut,
        values: { rotate: [0, 19, -15, 9, -4.5, 1.5, 0] },
      },
      {
        part: "ring-left",
        at: 0.26,
        duration: 0.34,
        ease: easeOut,
        values: {
          opacity: [0, 1, 0],
          x: [0.8, -0.1, -0.9],
          scale: [0.85, 0.98, 1.1],
        },
      },
      {
        part: "ring-right",
        at: 0.1,
        duration: 0.34,
        ease: easeOut,
        values: {
          opacity: [0, 1, 0],
          x: [-0.8, 0.1, 0.9],
          scale: [0.85, 0.98, 1.1],
        },
      },
    ],
  },

  // The slash pulls back and strikes again; the bell takes the hit with a
  // short, damped swing that dies out: it can't ring.
  "bell-off": {
    parts: {
      bell: { take: ["0", "1", "3"], origin: [12, 2.2] },
      slash: { take: ["2"], origin: [12, 12] },
    },
    play: [
      redraw("slash", { duration: 0.6 }),
      {
        part: "bell",
        at: 0.3,
        duration: 0.5,
        times: [0, 0.2, 0.45, 0.7, 1],
        ease: easeInOut,
        values: { rotate: [0, -7, 4, -1.5, 0] },
      },
    ],
  },

  // Lub-dub from the centre. The echo leaves on the second beat, while the
  // heart is still small, so a gap opens between them before it fades.
  heart: {
    parts: { heart: { whole: true, origin: [12, 12.5] } },
    effects: [{ part: "echo", shape: "0", origin: [12, 12.5], stroke: 0.6 }],
    play: [
      {
        part: "heart",
        duration: 0.78,
        times: [0, 0.14, 0.3, 0.46, 0.66, 1],
        ease: [out, easeInOut, out, easeInOut, easeInOut],
        values: { scale: [1, 1.15, 0.96, 1.08, 0.99, 1] },
      },
      {
        part: "echo",
        at: 0.3,
        duration: 0.5,
        times: [0, 0.18, 1],
        ease: [easeOut, easeOut],
        values: { opacity: [0, 0.55, 0], scale: [1, 1.18, 1.45] },
      },
    ],
  },

  // A crouch, a hop with a fifth of a turn (five points: reads as rest), and
  // a squashed landing.
  star: {
    parts: { star: { whole: true, origin: [12, 13.1] } },
    play: [
      {
        part: "star",
        duration: 0.78,
        times: [0, 0.16, 0.46, 0.7, 0.84, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.7, -2.6, 0, 0, 0],
          rotate: [0, 0, 50, 72, 72, 72],
          scaleY: [1, 0.86, 1.06, 0.9, 1.02, 1],
          scaleX: [1, 1.08, 0.96, 1.07, 0.99, 1],
        },
      },
    ],
    reset: { star: { rotate: 0 } },
  },

  // The big sparkle winds up and turns a quarter (four points: reads as
  // rest); the small ones blink on after it, one by one.
  sparkles: {
    parts: {
      star: { take: ["0"], origin: [10, 10.75] },
      low: { take: ["1:0", "1:1"], origin: [19.2, 17.5] },
      high: { take: ["1:2", "1:3"], origin: [19, 4.63] },
    },
    play: [
      {
        part: "star",
        duration: 0.74,
        times: [0, 0.18, 0.62, 0.82, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -10, 96, 88, 90],
          scale: [1, 0.86, 1.08, 1, 1],
        },
      },
      {
        part: "low",
        at: 0.16,
        duration: 0.46,
        times: [0, 0.3, 0.65, 1],
        ease: [easeInOut, out, easeInOut],
        values: { scale: [1, 0, 1.3, 1], rotate: [0, 0, 90, 90] },
      },
      {
        part: "high",
        at: 0.28,
        duration: 0.46,
        times: [0, 0.3, 0.65, 1],
        ease: [easeInOut, out, easeInOut],
        values: { scale: [1, 0, 1.3, 1], rotate: [0, 0, 90, 90] },
      },
    ],
    reset: { star: { rotate: 0 }, low: { rotate: 0 }, high: { rotate: 0 } },
  },

  // The tick un-writes and re-writes itself; the ring braces, then takes the
  // stroke's landing with a small pop.
  "circle-check": {
    parts: {
      ring: { take: ["0"], origin: [12, 12] },
      tick: { take: ["1"], origin: [12, 12.5] },
    },
    play: [
      redraw("tick"),
      {
        part: "ring",
        duration: 0.8,
        times: [0, 0.25, 0.66, 0.84, 1],
        ease: [easeOut, easeInOut, out, easeInOut],
        values: { scale: [1, 0.94, 0.95, 1.05, 1] },
      },
      {
        part: "tick",
        at: 0.5,
        duration: 0.3,
        ease: easeOut,
        values: { scale: [1, 1.12, 1] },
      },
    ],
  },

  // A hold story: the shackle pops up and swings open on its long leg, and
  // stays open while triggered; the body takes the release with a shudder.
  // Letting go springs it shut.
  lock: {
    parts: {
      shackle: { take: ["1:0"], origin: [16.75, 10.75] },
      body: { take: ["0", "1:1"], origin: [12, 21.75] },
    },
    play: [
      {
        part: "shackle",
        duration: 0.7,
        times: [0, 0.2, 0.46, 0.72, 1],
        ease: [easeOut, out, inOut, easeInOut],
        values: {
          y: [0, 0.45, -2.7, -2.3, -2.4],
          rotate: [0, 0, 4, 14, 12],
        },
      },
      {
        part: "body",
        at: 0.1,
        duration: 0.52,
        times: [0, 0.2, 0.42, 0.64, 0.82, 1],
        ease: easeInOut,
        values: {
          x: [0, 0.5, -0.4, 0.22, -0.08, 0],
          scaleY: [1, 0.97, 1.01, 1, 1, 1],
        },
      },
    ],
    hold: true,
  },

  // A hold story: a squint and a blink, then the eye pops wide open and
  // looks left, right and back at you with its pupil wide, and stays so.
  eye: {
    parts: {
      lid: { take: ["0"], origin: [12, 12] },
      pupil: { take: ["1"], origin: [12, 12], parent: "lid" },
    },
    play: [
      {
        part: "lid",
        duration: 0.8,
        times: [0, 0.1, 0.24, 0.46, 0.66, 1],
        ease: [easeOut, easeIn, out, easeInOut, easeInOut],
        values: {
          scaleY: [1, 0.9, 0.06, 1.2, 1.07, 1.12],
          scaleX: [1, 1.01, 1.05, 0.98, 1.01, 1],
        },
      },
      {
        part: "pupil",
        at: 0.34,
        duration: 0.56,
        times: [0, 0.2, 0.38, 0.6, 0.78, 1],
        ease: [out, easeInOut, inOut, easeInOut, out],
        values: {
          x: [0, -1.8, -1.6, 1.6, 1.4, 0],
          scaleX: [1, 1, 1, 1, 1.04, 1.14],
          scaleY: [1, 0.92, 0.92, 0.94, 0.97, 1.02],
        },
      },
    ],
    hold: true,
  },

  // Rung hard: a wind-up and four fast, shrinking swings from the crown, the
  // clapper a beat behind. Each sound arc kicks out as the bell swings its
  // way and throws an echo.
  "bell-ring": {
    parts: {
      body: { take: ["0"], origin: [12, 2.6] },
      clapper: { take: ["1:0"], origin: [12, 2.6] },
      left: { take: ["1:1"], origin: [4.1, 7.1] },
      right: { take: ["1:2"], origin: [19.9, 7.1] },
    },
    effects: [
      { part: "echo-left", shape: "1:1", origin: [4.1, 7.1] },
      { part: "echo-right", shape: "1:2", origin: [19.9, 7.1] },
    ],
    play: [
      {
        part: "body",
        duration: 0.82,
        times: [0, 0.12, 0.28, 0.44, 0.6, 0.76, 1],
        ease: easeInOut,
        values: { rotate: [0, -6, 16, -12, 8, -3, 0] },
      },
      {
        part: "clapper",
        at: 0.05,
        duration: 0.82,
        times: [0, 0.12, 0.28, 0.44, 0.6, 0.76, 1],
        ease: easeInOut,
        values: { rotate: [0, -8, 21, -16, 10, -4, 0] },
      },
      {
        part: "left",
        at: 0.12,
        duration: 0.62,
        times: [0, 0.2, 0.42, 0.62, 0.8, 1],
        ease: [out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          x: [0, -1, 0.15, -0.55, 0.05, 0],
          scale: [1, 1.12, 0.98, 1.05, 1, 1],
        },
      },
      {
        part: "right",
        at: 0.25,
        duration: 0.62,
        times: [0, 0.2, 0.42, 0.62, 0.8, 1],
        ease: [out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          x: [0, 1, -0.15, 0.55, -0.05, 0],
          scale: [1, 1.12, 0.98, 1.05, 1, 1],
        },
      },
      {
        part: "echo-left",
        at: 0.16,
        duration: 0.4,
        times: [0, 0.25, 1],
        ease: [easeOut, easeOut],
        values: {
          opacity: [0, 0.6, 0],
          x: [-0.6, -1.4, -2.4],
          scale: [1, 1.08, 1.16],
        },
      },
      {
        part: "echo-right",
        at: 0.29,
        duration: 0.4,
        times: [0, 0.25, 1],
        ease: [easeOut, easeOut],
        values: {
          opacity: [0, 0.6, 0],
          x: [0.6, 1.4, 2.4],
          scale: [1, 1.08, 1.16],
        },
      },
    ],
  },

  // The hook ducks and hops up, cocking its head one way, then the other,
  // puzzled; the dot answers with a hop of its own, and the ring braces.
  "circle-question-mark": {
    parts: {
      ring: { take: ["0"], origin: [12, 12] },
      hook: { take: ["1"], origin: [12, 14.05] },
      dot: { take: ["2"], origin: [12, 16.63] },
    },
    play: [
      {
        part: "hook",
        duration: 0.86,
        times: [0, 0.14, 0.36, 0.56, 0.74, 1],
        ease: [easeOut, out, inOut, easeInOut, easeOut],
        values: {
          y: [0, 0.7, -2, -0.8, 0.15, 0],
          rotate: [0, 5, -24, 15, -4, 0],
        },
      },
      {
        part: "dot",
        at: 0.16,
        duration: 0.6,
        times: [0, 0.18, 0.44, 0.66, 0.82, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.4, -1.4, 0, -0.3, 0],
          scaleX: [1, 1.2, 0.9, 1.25, 1, 1],
          scaleY: [1, 0.8, 1.1, 0.75, 1, 1],
        },
      },
      {
        part: "ring",
        duration: 0.86,
        times: [0, 0.14, 0.4, 0.7, 0.84, 1],
        ease: [easeOut, easeInOut, easeInOut, out, easeInOut],
        values: { scale: [1, 0.97, 0.98, 1.035, 0.995, 1] },
      },
    ],
  },

  // Dismissed: the cross pinches and spins a quarter turn (it reads as rest)
  // with a pop; the ring braces, then gives a short shake of the head.
  "circle-x": {
    parts: {
      ring: { take: ["0"], origin: [12, 12] },
      cross: { take: ["1"], origin: [12, 12], parent: "ring" },
    },
    play: [
      {
        part: "cross",
        duration: 0.62,
        times: [0, 0.18, 0.6, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -15, 100, 86, 90],
          scale: [1, 0.7, 1.14, 0.97, 1],
        },
      },
      {
        part: "ring",
        duration: 0.92,
        times: [0, 0.2, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        ease: [
          easeOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: {
          scale: [1, 0.95, 1.04, 1, 1, 1, 1, 1],
          x: [0, 0, 0, -0.9, 0.75, -0.45, 0.18, 0],
        },
      },
    ],
    reset: { cross: { rotate: 0 } },
  },

  // The stem squats and springs up; the dot is thrown off the top, falls
  // back onto it and lands with a squash; the ring takes the landing.
  info: {
    parts: {
      ring: { take: ["0"], origin: [12, 12] },
      stem: { take: ["1"], origin: [12, 16.63] },
      dot: { take: ["2"], origin: [12, 7.38] },
    },
    play: [
      {
        part: "stem",
        duration: 0.62,
        times: [0, 0.2, 0.42, 0.62, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { scaleY: [1, 0.68, 1.14, 0.95, 1.02, 1] },
      },
      {
        part: "dot",
        duration: 0.86,
        times: [0, 0.16, 0.4, 0.64, 0.74, 0.86, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut, easeOut],
        values: {
          y: [0, 1.6, -2.6, 0, 0, -0.35, 0],
          scaleX: [1, 1, 0.9, 1.3, 1, 1, 1],
          scaleY: [1, 1, 1.15, 0.7, 1, 1, 1],
        },
      },
      {
        part: "ring",
        at: 0.5,
        duration: 0.4,
        times: [0, 0.4, 0.72, 1],
        ease: [easeOut, out, easeInOut],
        values: { scale: [1, 0.97, 1.03, 1] },
      },
    ],
  },

  // An alarm: the sign rattles on its base, the bar jumps up stretched and
  // the dot blinks out and back with a pop.
  "triangle-exclamation-point": {
    parts: {
      sign: { take: ["0"], origin: [12, 21] },
      bar: { take: ["1"], origin: [12, 15.05] },
      dot: { take: ["2"], origin: [12, 17.5] },
    },
    play: [
      {
        part: "sign",
        at: 0.06,
        duration: 0.7,
        times: [0, 0.12, 0.26, 0.4, 0.54, 0.68, 0.84, 1],
        ease: easeInOut,
        values: {
          rotate: [0, -5, 5, -4.5, 3.5, -2, 0.8, 0],
          scale: [1, 1.04, 1.04, 1.03, 1.02, 1.01, 1, 1],
        },
      },
      {
        part: "bar",
        duration: 0.7,
        times: [0, 0.18, 0.4, 0.6, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.7, 1.24, 0.94, 1.03, 1],
          y: [0, 0.5, -1, 0.15, 0, 0],
        },
      },
      {
        part: "dot",
        at: 0.2,
        duration: 0.5,
        times: [0, 0.3, 0.62, 0.82, 1],
        ease: [easeIn, out, easeInOut, easeOut],
        values: { scale: [1, 0, 1.7, 0.9, 1] },
      },
    ],
  },

  // The shield ducks, then rises with a glint across its face while the tick
  // writes itself; it lands, and the tick pops.
  "shield-check": {
    parts: {
      shield: { take: ["0"], origin: [12, 22.25] },
      tick: { take: ["1"], origin: [12.1, 12.1], parent: "shield" },
    },
    effects: [
      {
        part: "glint",
        parent: "shield",
        shape: ["path", { d: "M6.4 9.2l3.6-3.6" }],
        stroke: 0.8,
        clip: [4.4, 3, 19.6, 20.8],
        skip: ["fill"],
      },
    ],
    play: [
      {
        part: "shield",
        duration: 0.86,
        times: [0, 0.14, 0.36, 0.6, 0.72, 0.86, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0, -1.1, -0.9, 0, 0, 0],
          scaleY: [1, 0.92, 1.03, 1.02, 0.95, 1.01, 1],
          scaleX: [1, 1.04, 0.99, 1, 1.03, 1, 1],
        },
      },
      redraw("tick", { at: 0.12, duration: 0.56 }),
      {
        part: "tick",
        at: 0.6,
        duration: 0.3,
        ease: easeOut,
        values: { scale: [1, 1.18, 1] },
      },
      {
        part: "glint",
        at: 0.2,
        duration: 0.44,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], x: [-1, 3, 8], y: [-1, 3, 8] },
      },
    ],
  },

  // Read twice: each tick un-writes and writes itself again, the second
  // once the first is half back, and each hops as it lands.
  "check-check": {
    parts: {
      first: { take: ["0"], origin: [9.8, 12.3] },
      second: { take: ["1"], origin: [16.6, 12.4] },
    },
    play: [
      redraw("first", { duration: 0.5 }),
      redraw("second", { at: 0.28, duration: 0.5 }),
      {
        part: "first",
        at: 0.36,
        duration: 0.34,
        times: [0, 0.4, 1],
        ease: [out, easeInOut],
        values: { y: [0, -1.1, 0], scale: [1, 1.08, 1] },
      },
      {
        part: "second",
        at: 0.64,
        duration: 0.34,
        times: [0, 0.4, 1],
        ease: [out, easeInOut],
        values: { y: [0, -1.1, 0], scale: [1, 1.08, 1] },
      },
    ],
  },

  // The key turns half a round in the keyhole; the shackle springs up and
  // swings wide on its long leg, and the body shudders with the release.
  "lock-open": {
    parts: {
      body: { take: ["0"], origin: [12, 21.75] },
      shackle: { take: ["1:0"], origin: [7.25, 10.75] },
      key: { take: ["1:1"], origin: [12, 16.5], parent: "body" },
    },
    play: [
      {
        part: "key",
        duration: 0.5,
        times: [0, 0.2, 0.66, 0.84, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: { rotate: [0, -15, 192, 176, 180] },
      },
      {
        part: "shackle",
        at: 0.26,
        duration: 0.64,
        times: [0, 0.14, 0.4, 0.62, 0.82, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          y: [0, 0.4, -1.6, -0.9, 0.15, 0],
          rotate: [0, 2, -16, -6, 2, 0],
        },
      },
      {
        part: "body",
        at: 0.32,
        duration: 0.5,
        times: [0, 0.2, 0.42, 0.64, 0.82, 1],
        ease: easeInOut,
        values: {
          x: [0, 0.5, -0.4, 0.22, -0.08, 0],
          scaleY: [1, 0.97, 1.01, 1, 1, 1],
        },
      },
    ],
    reset: { key: { rotate: 0 } },
  },

  // Saved: the ribbon tucks up, then drops long like a pulled tab, springs
  // back and sways from its top as it settles.
  bookmark: {
    parts: { ribbon: { whole: true, origin: [12, 2.04] } },
    play: [
      {
        part: "ribbon",
        duration: 0.86,
        times: [0, 0.14, 0.34, 0.5, 0.66, 0.82, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.92, 1.12, 0.95, 1.03, 0.99, 1],
          scaleX: [1, 1.04, 0.96, 1.02, 0.99, 1, 1],
          rotate: [0, 0, 0, -4, 3, -1, 0],
        },
      },
    ],
  },

  // Planted: the flag lifts, drops into the ground with a jolt, and its cloth
  // waves out along its length and settles.
  flag: {
    parts: { flag: { whole: true, origin: [4.5, 21.75] } },
    play: [
      {
        part: "flag",
        duration: 0.5,
        times: [0, 0.3, 0.6, 0.8, 1],
        ease: [easeOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, -1.4, 0.4, -0.1, 0],
          scaleY: [1, 1.03, 0.95, 1.01, 1],
        },
      },
      {
        part: "flag",
        at: 0.12,
        duration: 0.8,
        times: [0, 0.18, 0.36, 0.54, 0.72, 0.86, 1],
        ease: easeInOut,
        values: {
          skewY: [0, -7, 9, -6, 3.5, -1.2, 0],
          scaleX: [1, 0.96, 1, 0.96, 1, 0.99, 1],
        },
      },
    ],
  },

  // A pump of approval: the hand pulls back, thrusts up with the thumb, and
  // three little lines burst off its tip.
  "thumbs-up": {
    parts: { hand: { whole: true, origin: [7, 21] } },
    effects: [
      {
        part: "burst",
        shape: rays(15.2, 4.2, 3.2, 4.5, [-62, -22, 18]),
        origin: [15.2, 4.2],
        stroke: 0.75,
      },
    ],
    play: [
      {
        part: "hand",
        duration: 0.8,
        times: [0, 0.18, 0.4, 0.6, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          rotate: [0, 8, -9, 3, -1, 0],
          y: [0, 0.6, -1, 0.15, 0, 0],
          scale: [1, 0.97, 1.04, 0.99, 1, 1],
        },
      },
      {
        part: "burst",
        at: 0.26,
        duration: 0.4,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], scale: [0.85, 1, 1.18] },
      },
    ],
  },

  // A thumbs-down jabbed twice, the second a disapproving wag.
  "thumbs-down": {
    parts: { hand: { whole: true, origin: [17, 3] } },
    play: [
      {
        part: "hand",
        duration: 0.9,
        times: [0, 0.16, 0.36, 0.5, 0.62, 0.74, 0.86, 1],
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
          rotate: [0, 8, -9, 0, -6, 4, -1, 0],
          y: [0, -0.6, 1, 0.2, 0.5, 0.1, 0, 0],
        },
      },
    ],
  },

  // The eye squeezes shut while the slash strikes through it again; it opens
  // and shudders.
  "eye-off": {
    parts: {
      eye: { take: ["0:0", "0:1", "1:0", "1:1"], origin: [12, 12] },
      slash: { take: ["1:2"], origin: [12, 12] },
    },
    play: [
      {
        part: "eye",
        duration: 0.9,
        times: [0, 0.12, 0.26, 0.52, 0.64, 0.72, 0.8, 0.9, 1],
        ease: [
          easeOut,
          easeIn,
          easeInOut,
          out,
          easeInOut,
          easeInOut,
          easeInOut,
          easeOut,
        ],
        values: {
          scaleY: [1, 1.08, 0.18, 0.18, 1.04, 1, 1, 1, 1],
          x: [0, 0, 0, 0, 0, -0.6, 0.5, -0.2, 0],
        },
      },
      redraw("slash", { at: 0.14, duration: 0.6 }),
    ],
  },
}
