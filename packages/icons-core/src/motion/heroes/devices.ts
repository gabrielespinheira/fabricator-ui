/** Devices, power and connections: what switching on or getting through looks like. */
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

/** Two arcs on each side of the Bluetooth rune, radius 8.4 and 10.2. */
const RUNE_WAVES = [
  "M19.27 7.8A8.4 8.4 0 0 1 19.27 16.2M4.73 16.2A8.4 8.4 0 0 1 4.73 7.8",
  "M20.83 6.9A10.2 10.2 0 0 1 20.83 17.1M3.17 17.1A10.2 10.2 0 0 1 3.17 6.9",
] as const

/** The chip's pins clockwise from the top left: part, outline take, outward direction. */
const CPU_PINS = [
  ["pin-1", "11", 0, -1],
  ["pin-2", "1", 0, -1],
  ["pin-3", "3", 0, -1],
  ["pin-4", "9", 1, 0],
  ["pin-5", "7", 1, 0],
  ["pin-6", "8", 1, 0],
  ["pin-7", "2", 0, 1],
  ["pin-8", "0", 0, 1],
  ["pin-9", "10", 0, 1],
  ["pin-10", "5", -1, 0],
  ["pin-11", "4", -1, 0],
  ["pin-12", "6", -1, 0],
] as const

export const devices: Record<string, RigSpec> = {
  // A hold story: the plug pulls back and the spark dims, then it shoves home
  // and the spark jolts alight with a flash, and stays lit while triggered.
  "plug-zap": {
    parts: {
      plug: { take: ["0", "1", "2", "3"], origin: [8.5, 16.4] },
      spark: { take: ["4"], origin: [18.7, 6.2] },
    },
    effects: [{ part: "flash", shape: "4", origin: [18.7, 6.2], stroke: 0.6 }],
    play: [
      {
        part: "plug",
        duration: 0.62,
        times: [0, 0.32, 0.6, 0.8, 1],
        ease: [easeInOut, launch, easeOut, easeInOut],
        values: { x: [0, -0.9, 1.45, 0.85, 1], y: [0, 0.9, -1.45, -0.85, -1] },
      },
      {
        part: "spark",
        duration: 0.86,
        times: [0, 0.2, 0.42, 0.52, 0.66, 0.82, 1],
        ease: [easeOut, easeInOut, out, easeInOut, easeInOut, easeOut],
        values: {
          opacity: [1, 0.3, 0.3, 1, 1, 1, 1],
          scale: [1, 0.86, 0.86, 1.32, 1.02, 1.16, 1.12],
          rotate: [0, 0, 0, -12, 6, -2, 0],
        },
      },
      {
        part: "flash",
        at: 0.38,
        duration: 0.42,
        times: [0, 0.2, 1],
        ease: [easeOut, easeOut],
        values: { opacity: [0, 0.6, 0], scale: [1.05, 1.3, 1.65] },
      },
    ],
    hold: true,
  },

  // The bolt rises, then strikes down; the casing squeezes in on it and
  // springs back, the bolt flickers, and the charge pulses into the terminal.
  "battery-charging": {
    parts: {
      bolt: { take: ["0"], origin: [9.95, 12] },
      left: { take: ["3"], origin: [4.3, 12] },
      right: { take: ["1"], origin: [15.6, 12] },
      tip: { take: ["2"], origin: [22.25, 12], parent: "right" },
    },
    effects: [{ part: "glow", shape: "0", origin: [9.95, 12], stroke: 0.6 }],
    play: [
      {
        part: "bolt",
        duration: 0.86,
        times: [0, 0.16, 0.3, 0.42, 0.52, 0.62, 0.74, 1],
        ease: [easeOut, easeIn, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          y: [0, -0.9, 0.7, 0, 0, 0, 0, 0],
          scale: [1, 0.88, 1.2, 1.04, 1.04, 1.04, 1, 1],
          opacity: [1, 1, 1, 0.35, 1, 0.5, 1, 1],
        },
      },
      {
        part: "left",
        at: 0.14,
        duration: 0.6,
        times: [0, 0.2, 0.5, 0.74, 1],
        ease: [easeIn, out, easeInOut, easeOut],
        values: { x: [0, 0.65, -0.3, 0.08, 0] },
      },
      {
        part: "right",
        at: 0.14,
        duration: 0.6,
        times: [0, 0.2, 0.5, 0.74, 1],
        ease: [easeIn, out, easeInOut, easeOut],
        values: { x: [0, -0.65, 0.3, -0.08, 0] },
      },
      {
        part: "tip",
        at: 0.44,
        duration: 0.42,
        times: [0, 0.4, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { x: [0, 0.7, -0.1, 0], scaleY: [1, 1.35, 0.95, 1] },
      },
      {
        part: "glow",
        at: 0.24,
        duration: 0.46,
        times: [0, 0.2, 1],
        ease: [easeOut, easeOut],
        values: { opacity: [0, 0.55, 0], scale: [1.05, 1.35, 1.7] },
      },
    ],
  },

  // Recharged: the level drains away and the empty battery shivers; then it
  // fills back up in a surge past its mark, and the tip blinks.
  battery: {
    parts: {
      body: { take: ["0"], origin: [11, 12] },
      tip: { take: ["1:0"], origin: [22, 12] },
      level: { take: ["1:1"], origin: [5.75, 12], parent: "body" },
    },
    play: [
      {
        part: "level",
        duration: 0.9,
        times: [0, 0.12, 0.36, 0.48, 0.7, 0.84, 1],
        ease: [easeOut, easeIn, linear, out, easeInOut, easeOut],
        values: { scaleX: [1, 1.12, 0.05, 0.05, 1.3, 0.94, 1] },
      },
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.34, 0.38, 0.42, 0.46, 0.5, 1],
        ease: [linear, easeInOut, easeInOut, easeInOut, easeInOut, linear],
        values: { x: [0, 0, 0.35, -0.3, 0.2, 0, 0] },
      },
      {
        part: "tip",
        at: 0.58,
        duration: 0.3,
        times: [0, 0.3, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { scaleY: [1, 1.4, 0.9, 1] },
      },
    ],
  },

  // Pairing: the rune is written in one stroke, then pings, sending a wave
  // out from both sides and a wider one after it.
  bluetooth: {
    parts: {
      rune: { take: ["0"], origin: [12, 12] },
    },
    effects: RUNE_WAVES.map((d, i) => ({
      part: `wave-${i + 1}`,
      shape: path(d),
      origin: [12, 12] as const,
      stroke: 0.8,
    })),
    play: [
      redraw("rune", { duration: 0.5 }),
      {
        part: "rune",
        at: 0.44,
        duration: 0.32,
        times: [0, 0.3, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.1, 0.97, 1] },
      },
      ...RUNE_WAVES.map((_, i): TrackSpec => ({
        part: `wave-${i + 1}`,
        at: 0.48 + i * 0.1,
        duration: 0.32,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], scale: [0.9, 1, 1.08] },
      })),
    ],
  },

  // Computing: the core charges up, the charge races round the pins
  // clockwise, each jumping out in turn, and the chip throbs when it is back.
  cpu: {
    parts: {
      chip: { take: ["12"], origin: [12, 12] },
      core: { take: ["13"], origin: [12, 12], parent: "chip" },
      ...Object.fromEntries(
        CPU_PINS.map(([part, take]) => [
          part,
          { take: [take], origin: [12, 12] },
        ])
      ),
    },
    play: [
      {
        part: "core",
        duration: 0.34,
        times: [0, 0.35, 0.65, 1],
        ease: [easeOut, out, easeInOut],
        values: { scale: [1, 0.72, 1.18, 1] },
      },
      ...CPU_PINS.map(([part, , dx, dy], i): TrackSpec => ({
        part,
        at: 0.14 + i * 0.03,
        duration: 0.3,
        times: [0, 0.3, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { x: outward(dx), y: outward(dy) },
      })),
      {
        part: "chip",
        at: 0.58,
        duration: 0.32,
        times: [0, 0.3, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.07, 0.98, 1] },
      },
    ],
  },

  // Finding the signal: the dot pings, the arcs go dark, and light back up
  // one by one from the dot outward, each swelling as it comes on.
  wifi: {
    parts: {
      dot: { take: ["0"], origin: [12, 19.5] },
      small: { take: ["3"], origin: [12, 19.5] },
      mid: { take: ["2"], origin: [12, 19.5] },
      big: { take: ["1"], origin: [12, 19.5] },
    },
    play: [
      {
        part: "dot",
        duration: 0.3,
        times: [0, 0.35, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.6, 0.9, 1] },
      },
      ...(
        [
          ["small", 0.3],
          ["mid", 0.42],
          ["big", 0.54],
        ] as const
      ).map(([part, on]): TrackSpec => ({
        part,
        duration: 0.88,
        times: [0, 0.12, on, on + 0.1, on + 0.24, 1],
        ease: [easeOut, linear, out, easeInOut, linear],
        values: {
          opacity: [1, 0.15, 0.15, 1, 1, 1],
          scale: [1, 0.96, 0.96, 1.08, 1, 1],
        },
      })),
    ],
  },

  // No signal: the arcs try to come on one after another, a slash is struck
  // through them, and they sag and dim before recovering.
  "wifi-off": {
    parts: {
      dot: { take: ["0"], origin: [12, 20.2] },
      small: { take: ["1"], origin: [12, 20.2] },
      mid: { take: ["2", "3"], origin: [12, 20.2] },
      big: { take: ["4", "5"], origin: [12, 20.2] },
      slash: { take: ["6"] },
    },
    play: [
      ...["small", "mid", "big"].map((part, i): TrackSpec => ({
        part,
        at: i * 0.08,
        duration: 0.3,
        times: [0, 0.4, 0.75, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.08, 0.98, 1] },
      })),
      redraw("slash", { at: 0.3, duration: 0.42 }),
      ...["dot", "small", "mid", "big"].map((part, i): TrackSpec => ({
        part,
        at: 0.44 + i * 0.03,
        duration: 0.4,
        times: [0, 0.3, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { y: [0, 0.7, -0.12, 0], opacity: [1, 0.4, 0.9, 1] },
      })),
    ],
  },

  // Printing: the paper on top is pulled in, the printer chugs, and the
  // page feeds out of the bottom; the next one slides out into its place.
  printer: {
    parts: {
      body: { take: ["0"], origin: [12, 18] },
      paper: { take: ["1"], origin: [12, 9], clip: [3, -1, 21, 9.4] },
      page: { take: ["2"], origin: [12, 18], clip: [3, 13.1, 21, 24.6] },
    },
    play: [
      {
        part: "page",
        duration: 0.9,
        times: [0, 0.12, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, -0.6, 11.6, -9.9, 0.5, 0] },
      },
      {
        part: "paper",
        duration: 0.9,
        times: [0, 0.1, 0.3, 0.5, 0.7, 1],
        ease: [easeOut, easeInOut, linear, easeInOut, easeOut],
        values: { y: [0, -0.4, 1.6, 1.6, -0.3, 0] },
      },
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.2, 0.28, 0.36, 0.44, 0.52, 1],
        ease: [easeOut, easeInOut, easeInOut, easeInOut, easeInOut, linear],
        values: { x: [0, 0.25, -0.25, 0.2, -0.15, 0, 0] },
      },
    ],
  },

  // A command runs: Enter kicks the prompt, the line scrolls up out of the
  // window, and a fresh prompt rises from below and types out its cursor.
  terminal: {
    parts: {
      prompt: { take: ["0:0"], origin: [6.43, 12], clip: [-4, 3, 28, 21] },
      cursor: { take: ["0:1"], origin: [13.25, 17.75], parent: "prompt" },
    },
    play: [
      {
        part: "prompt",
        duration: 0.3,
        times: [0, 0.35, 0.7, 1],
        ease: [easeOut, out, easeInOut],
        values: { x: [0, -0.6, 1, 0] },
      },
      {
        part: "prompt",
        duration: 0.94,
        times: [0, 0.22, 0.44, 0.441, 0.66, 0.8, 1],
        ease: [linear, launch, linear, out, easeInOut, easeOut],
        values: { y: [0, 0, -16, 16, -0.8, 0.2, 0] },
      },
      {
        part: "cursor",
        duration: 0.94,
        times: [0, 0.44, 0.441, 0.62, 0.66, 0.72, 0.76, 0.82, 0.9, 1],
        ease: [
          linear,
          linear,
          linear,
          out,
          linear,
          out,
          linear,
          out,
          easeInOut,
        ],
        values: { scaleX: [1, 1, 0, 0, 0.36, 0.36, 0.7, 0.7, 1.08, 1] },
      },
    ],
  },

  // Compiling: the brackets spring apart, the slash spins round between
  // them, and the brackets snap shut on it.
  code: {
    parts: {
      left: { take: ["0:0"], origin: [5.44, 12] },
      right: { take: ["0:1"], origin: [18.56, 12] },
      slash: { take: ["0:2"], origin: [12, 12] },
    },
    play: [
      ...(
        [
          ["left", 1],
          ["right", -1],
        ] as const
      ).map(([part, side]): TrackSpec => ({
        part,
        duration: 0.88,
        times: [0, 0.12, 0.34, 0.6, 0.72, 0.84, 1],
        ease: [easeOut, out, linear, easeIn, easeOut, easeInOut],
        values: {
          x: [0, 0.4, -1.8, -1.8, 0.5, -0.1, 0].map((v) => v * side + 0),
        },
      })),
      {
        part: "slash",
        duration: 0.88,
        times: [0, 0.14, 0.56, 0.68, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -10, 190, 176, 182, 180] },
      },
      {
        part: "slash",
        duration: 0.88,
        times: [0, 0.14, 0.3, 0.5, 0.64, 1],
        ease: [easeOut, easeInOut, linear, out, easeInOut],
        values: { scale: [1, 1.02, 0.55, 0.6, 1.06, 1] },
      },
    ],
    reset: { slash: { rotate: 0 } },
  },

  // A touch: the print presses in, and as it is read its ridges dim and
  // swell from the core outward, ring after ring.
  "fingerprint-pattern": {
    parts: {
      print: { whole: true, origin: [12, 22] },
      inner: { take: ["0", "1", "7"], origin: [12, 12] },
      middle: { take: ["8", "6", "2"], origin: [12, 12] },
      outer: { take: ["3", "4", "5"], origin: [12, 12] },
    },
    play: [
      {
        part: "print",
        duration: 0.9,
        times: [0, 0.16, 0.34, 0.5, 1],
        ease: [easeOut, out, easeInOut, linear],
        values: {
          scaleX: [1, 1.05, 0.98, 1, 1],
          scaleY: [1, 0.88, 1.03, 1, 1],
        },
      },
      ...["inner", "middle", "outer"].map((part, i): TrackSpec => ({
        part,
        at: 0.2 + i * 0.1,
        duration: 0.4,
        times: [0, 0.25, 0.55, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: {
          opacity: [1, 0.3, 1, 1, 1],
          scale: [1, 0.94, 1.1, 0.98, 1],
        },
      })),
    ],
  },

  // Unlocking: the key draws back, drives in along its shaft and twists in
  // the lock; the bow clicks as it turns, and the key springs back out.
  key: {
    parts: {
      key: { whole: true, origin: [2, 21.8] },
      bow: { take: ["2"], origin: [16.22, 7.55] },
    },
    play: [
      {
        part: "key",
        duration: 0.9,
        times: [0, 0.12, 0.3, 0.66, 0.84, 1],
        ease: [easeOut, out, linear, easeInOut, easeOut],
        values: {
          x: [0, 0.5, -1.5, -1.5, 0.3, 0],
          y: [0, -0.5, 1.5, 1.5, -0.3, 0],
        },
      },
      {
        part: "key",
        duration: 0.9,
        times: [0, 0.3, 0.44, 0.52, 0.68, 0.8, 1],
        ease: [linear, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 0, -11, -8.5, 1.5, -0.5, 0] },
      },
      {
        part: "bow",
        at: 0.38,
        duration: 0.3,
        times: [0, 0.3, 0.65, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.12, 0.96, 1] },
      },
    ],
  },
}

/** A pin's jump along one axis: out, a little back past rest, and home. */
function outward(direction: number): number[] {
  return [0, direction * 1.4, direction * -0.15, 0].map((v) => v + 0)
}
