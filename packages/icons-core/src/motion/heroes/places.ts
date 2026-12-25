/** Places and finding the way: maps, pins, compasses, the globe and home. */
import {
  dot,
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  linear,
  out,
  path,
} from "../kit"
import type { RigSpec } from "../spec"

export const places: Record<string, RigSpec> = {
  // Unfolding: the map folds shut like an accordion, is flung open past its
  // width, and settles; the folds lag behind the paper.
  map: {
    parts: {
      sheet: { take: ["0"], origin: [12, 12] },
      left: { take: ["2"], origin: [8.58, 12], parent: "sheet" },
      right: { take: ["1"], origin: [15.42, 12], parent: "sheet" },
    },
    play: [
      {
        part: "sheet",
        duration: 0.88,
        times: [0, 0.12, 0.34, 0.6, 0.8, 1],
        ease: [easeOut, inOut, out, easeInOut, easeOut],
        values: { scaleX: [1, 1.05, 0.45, 1.08, 0.98, 1] },
      },
      {
        part: "left",
        duration: 0.88,
        times: [0, 0.34, 0.52, 0.7, 0.86, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { x: [0, 0, 0.9, -0.35, 0.1, 0] },
      },
      {
        part: "right",
        duration: 0.88,
        times: [0, 0.34, 0.52, 0.7, 0.86, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { x: [0, 0, -0.9, 0.35, -0.1, 0] },
      },
    ],
  },

  // Dropping a pin: it crouches, hops up and plants its point with a
  // squash; a ripple spreads on the ground where it lands.
  "map-pin": {
    parts: {
      pin: { whole: true, origin: [12, 22.25] },
    },
    effects: [
      {
        part: "ripple",
        shape: path("M8.2 21.6a3.8 1.2 0 1 0 7.6 0a3.8 1.2 0 1 0-7.6 0"),
        origin: [12, 21.6],
        stroke: 0.8,
      },
    ],
    play: [
      {
        part: "pin",
        duration: 0.9,
        times: [0, 0.14, 0.38, 0.56, 0.7, 0.84, 1],
        ease: [easeOut, out, easeIn, out, easeIn, easeOut],
        values: { y: [0, 0.5, -2, 0, -0.5, 0, 0] },
      },
      {
        part: "pin",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.56, 0.64, 0.78, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.88, 1.03, 1, 0.9, 1.02, 1],
          scaleX: [1, 1.07, 0.98, 1, 1.06, 0.99, 1],
        },
      },
      {
        part: "ripple",
        at: 0.48,
        duration: 0.42,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], scale: [0.5, 1.15, 1.7] },
      },
    ],
  },

  // Recalculating: the arrow looks left, then right, locks back onto its
  // heading and surges forward along it.
  navigation: {
    parts: {
      arrow: { whole: true, origin: [11.6, 12.4] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.9,
        times: [0, 0.2, 0.44, 0.6, 0.72, 1],
        ease: [easeInOut, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -22, 14, -4, 1, 0] },
      },
      {
        part: "arrow",
        duration: 0.9,
        times: [0, 0.56, 0.64, 0.78, 0.9, 1],
        ease: [linear, easeOut, out, easeInOut, easeOut],
        values: {
          x: [0, 0, -0.6, 1.6, -0.2, 0],
          y: [0, 0, 0.6, -1.6, 0.2, 0],
        },
      },
    ],
  },

  // Finding north: the needle kicks back, spins round once past north and
  // wobbles to rest; the case ticks as it settles.
  compass: {
    parts: {
      compass: { whole: true, origin: [12, 12] },
    },
    play: [
      {
        part: "compass",
        duration: 0.9,
        times: [0, 0.14, 0.5, 0.64, 0.76, 0.88, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -20, 380, 346, 367, 357, 360] },
      },
      {
        part: "compass",
        duration: 0.9,
        times: [0, 0.6, 0.72, 0.86, 1],
        ease: [linear, out, easeInOut, easeOut],
        values: { scale: [1, 1, 1.05, 0.99, 1] },
      },
    ],
    reset: { compass: { rotate: 0 } },
  },

  // The world turns: it winds back, rolls half a turn past its place and
  // rocks to rest with a bob.
  globe: {
    parts: {
      globe: { whole: true, origin: [12, 12] },
    },
    play: [
      {
        part: "globe",
        duration: 0.9,
        times: [0, 0.14, 0.52, 0.68, 0.82, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -14, 194, 174, 182, 180] },
      },
      {
        part: "globe",
        duration: 0.9,
        times: [0, 0.14, 0.4, 0.62, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { y: [0, 0.4, -1, 0.35, -0.1, 0] },
      },
    ],
    reset: { globe: { rotate: 0 } },
  },

  // Home: the house gives a happy hop and lands with a squash; puffs of
  // smoke curl up from the roof.
  house: {
    parts: {
      house: { whole: true, origin: [12, 22.25] },
    },
    effects: [
      {
        part: "puff",
        shape: dot(18.2, 3.4, 0.85),
        origin: [18.2, 3.4],
        stroke: 0.8,
      },
      {
        part: "puff-2",
        shape: dot(19.7, 1.6, 1),
        origin: [19.7, 1.6],
        stroke: 0.8,
      },
    ],
    play: [
      {
        part: "house",
        duration: 0.9,
        times: [0, 0.14, 0.36, 0.54, 0.66, 0.8, 1],
        ease: [easeOut, out, easeIn, out, easeIn, easeOut],
        values: { y: [0, 0.4, -1.8, 0, -0.4, 0, 0] },
      },
      {
        part: "house",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.54, 0.62, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.9, 1.03, 1, 0.92, 1.02, 1],
          scaleX: [1, 1.05, 0.98, 1, 1.05, 0.99, 1],
        },
      },
      {
        part: "puff",
        at: 0.42,
        duration: 0.44,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: {
          opacity: [0, 1, 0],
          y: [0.6, -0.3, -1.3],
          scale: [0.5, 1, 1.25],
        },
      },
      {
        part: "puff-2",
        at: 0.52,
        duration: 0.42,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: {
          opacity: [0, 1, 0],
          y: [0.6, -0.2, -0.9],
          scale: [0.5, 1, 1.2],
        },
      },
    ],
  },

  // Pinned: the pin draws back, jabs its needle into the board and wobbles
  // on it as it sticks, then eases back out.
  pin: {
    parts: {
      pin: { whole: true, origin: [5.75, 18.25] },
      head: { take: ["0:0", "0:1"], origin: [9, 15] },
    },
    play: [
      {
        part: "pin",
        duration: 0.9,
        times: [0, 0.16, 0.34, 0.5, 0.74, 1],
        ease: [easeOut, inOut, easeOut, easeInOut, easeOut],
        values: {
          x: [0, 1.1, -1.5, -1.2, 0.15, 0],
          y: [0, -1.1, 1.5, 1.2, -0.15, 0],
        },
      },
      {
        part: "head",
        duration: 0.9,
        times: [0, 0.34, 0.44, 0.58, 0.72, 0.86, 1],
        ease: [linear, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 0, 7, -5, 2.5, -0.8, 0] },
      },
    ],
  },

  // Bullseye: the rings draw in on the centre as it swells; a dart flies in
  // and strikes it, and the shock ripples out ring by ring.
  target: {
    parts: {
      outer: { take: ["0"], origin: [12, 12] },
      middle: { take: ["1"], origin: [12, 12] },
      inner: { take: ["2"], origin: [12, 12] },
    },
    effects: [
      {
        part: "dart",
        shape: path("M12.8 11.2L19.6 4.4M19.6 4.4V2.4M19.6 4.4H21.6"),
        origin: [12.8, 11.2],
        stroke: 0.85,
        skip: ["fill"],
      },
    ],
    play: [
      {
        part: "inner",
        duration: 0.9,
        times: [0, 0.2, 0.34, 0.46, 0.66, 1],
        ease: [easeOut, easeIn, out, easeInOut, easeOut],
        values: { scale: [1, 1.25, 0.6, 1.2, 0.95, 1] },
      },
      {
        part: "middle",
        duration: 0.9,
        times: [0, 0.22, 0.38, 0.54, 0.74, 1],
        ease: [easeOut, linear, out, easeInOut, easeOut],
        values: { scale: [1, 0.88, 0.88, 1.1, 0.98, 1] },
      },
      {
        part: "outer",
        duration: 0.9,
        times: [0, 0.24, 0.42, 0.62, 0.8, 1],
        ease: [easeOut, linear, out, easeInOut, easeOut],
        values: { scale: [1, 0.93, 0.93, 1.06, 0.99, 1] },
      },
      {
        part: "dart",
        at: 0.12,
        duration: 0.72,
        times: [0, 0.24, 0.32, 0.42, 0.52, 0.85, 1],
        ease: [easeIn, out, easeInOut, easeInOut, linear, easeIn],
        values: {
          x: [4, 0, 0, 0, 0, 0, 0],
          y: [-4, 0, 0, 0, 0, 0, 0],
          rotate: [0, 0, 6, -4, 1.5, 0, 0],
          opacity: [0, 1, 1, 1, 1, 1, 0],
        },
      },
    ],
  },
}
