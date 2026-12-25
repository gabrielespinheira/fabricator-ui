/** People and talking to them: users, groups, messages, mentions and calls. */
import {
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  launch,
  linear,
  out,
  spin,
} from "../kit"
import type { RigSpec, TrackSpec } from "../spec"
import { dots } from "./draw"

export const people: Record<string, RigSpec> = {
  // A cheerful hop: the shoulders squat, the head pops up with a tilt, lands
  // and tilts back; the shoulders shrug as it lands.
  user: {
    parts: {
      head: { take: ["0"], origin: [12, 11.25] },
      body: { take: ["1"], origin: [12, 21.25] },
    },
    play: [
      {
        part: "head",
        duration: 0.86,
        times: [0, 0.14, 0.36, 0.56, 0.7, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.8, -1.7, -1.4, 0, -0.3, 0],
          rotate: [0, 0, -10, -8, 6, -2, 0],
        },
      },
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.14, 0.34, 0.6, 0.72, 0.86, 1],
        ease: [easeOut, out, easeInOut, easeOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.86, 1.06, 1, 1.1, 0.97, 1],
          scaleX: [1, 1.05, 0.98, 1, 0.95, 1.01, 1],
        },
      },
    ],
  },

  // Call and answer: the one in front hops, and the one behind hops back a
  // beat later.
  users: {
    parts: {
      front: { take: ["0", "1:0"], origin: [10.25, 21.25] },
      back: { take: ["1:1", "1:2"], origin: [18.5, 19.75] },
    },
    play: [
      {
        part: "front",
        duration: 0.66,
        times: [0, 0.16, 0.44, 0.7, 0.85, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.5, -1.6, 0, -0.25, 0],
          rotate: [0, 1.5, -4, 0, -0.8, 0],
          scaleY: [1, 0.92, 1.04, 0.95, 1, 1],
        },
      },
      {
        part: "back",
        at: 0.2,
        duration: 0.66,
        times: [0, 0.16, 0.44, 0.7, 0.85, 1],
        ease: [easeOut, out, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.4, -1.5, 0, -0.2, 0],
          rotate: [0, -1.5, 5, 0, 0.8, 0],
          scaleY: [1, 0.92, 1.04, 0.95, 1, 1],
        },
      },
    ],
  },

  // Welcomed: the plus shrinks away and springs back a quarter turn round
  // (it reads as rest), and the person leans in toward it with a nod.
  "user-plus": {
    parts: {
      person: { take: ["0", "1"], origin: [7.25, 21.25] },
      plus: { take: ["2"], origin: [17.75, 16.75] },
    },
    play: [
      {
        part: "plus",
        duration: 0.7,
        times: [0, 0.26, 0.62, 0.82, 1],
        ease: [easeIn, out, easeInOut, easeInOut],
        values: {
          scale: [1, 0, 1.28, 0.95, 1],
          rotate: [0, 0, 100, 86, 90],
        },
      },
      {
        part: "person",
        at: 0.12,
        duration: 0.74,
        times: [0, 0.22, 0.5, 0.74, 1],
        ease: [easeOut, inOut, easeInOut, easeOut],
        values: { rotate: [0, -3, 7, -1.5, 0], y: [0, 0.2, -0.5, 0.1, 0] },
      },
    ],
    reset: { plus: { rotate: 0 } },
  },

  // Shown the door: the minus winds up and shoves toward the person, who
  // reels back on their heels; the minus rebounds into place.
  "user-minus": {
    parts: {
      person: { take: ["0", "1"], origin: [7.25, 21.25] },
      minus: { take: ["2"], origin: [17.75, 16.75] },
    },
    play: [
      {
        part: "minus",
        duration: 0.74,
        times: [0, 0.2, 0.38, 0.58, 0.78, 1],
        ease: [easeOut, launch, out, easeInOut, easeOut],
        values: {
          x: [0, 0.9, -2, 0.4, -0.1, 0],
          scaleX: [1, 0.9, 1.12, 0.97, 1, 1],
        },
      },
      {
        part: "person",
        at: 0.24,
        duration: 0.66,
        times: [0, 0.2, 0.46, 0.7, 1],
        ease: [out, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -9, 3.5, -1, 0], x: [0, -0.5, 0.15, 0, 0] },
      },
    ],
  },

  // No: the head shakes, and the cross spins a quarter turn (it reads as
  // rest) with a pop as the shaking stops.
  "user-x": {
    parts: {
      head: { take: ["0"], origin: [8.75, 11.5] },
      body: { take: ["1"], origin: [7.25, 21.25] },
      cross: { take: ["2"], origin: [17.75, 16.75] },
    },
    play: [
      {
        part: "head",
        duration: 0.6,
        times: [0, 0.16, 0.34, 0.52, 0.7, 0.86, 1],
        ease: easeInOut,
        values: { x: [0, -0.9, 0.9, -0.75, 0.5, -0.2, 0] },
      },
      {
        part: "body",
        duration: 0.6,
        times: [0, 0.16, 0.34, 0.52, 0.7, 1],
        ease: easeInOut,
        values: { rotate: [0, -1.5, 1.5, -1, 0.5, 0] },
      },
      {
        part: "cross",
        at: 0.3,
        duration: 0.6,
        times: [0, 0.2, 0.62, 0.82, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -14, 100, 86, 90],
          scale: [1, 0.72, 1.16, 0.97, 1],
        },
      },
    ],
    reset: { cross: { rotate: 0 } },
  },

  // Someone is typing: the bubble draws a breath and pops, and three dots
  // bounce inside it one after another.
  "message-circle": {
    parts: { bubble: { whole: true, origin: [12, 12] } },
    effects: [
      { part: "dot-a", shape: dots([[7.8, 12]]), stroke: 1.35, skip: ["fill"] },
      { part: "dot-b", shape: dots([[12, 12]]), stroke: 1.35, skip: ["fill"] },
      {
        part: "dot-c",
        shape: dots([[16.2, 12]]),
        stroke: 1.35,
        skip: ["fill"],
      },
    ],
    play: [
      {
        part: "bubble",
        duration: 0.9,
        times: [0, 0.14, 0.34, 0.52, 0.72, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          scale: [1, 0.93, 1.06, 0.99, 1.01, 1],
          rotate: [0, -3, 2.5, -1, 0, 0],
        },
      },
      ...(["dot-a", "dot-b", "dot-c"] as const).map(
        (part, index): TrackSpec => ({
          part,
          at: Math.round((0.2 + index * 0.1) * 100) / 100,
          duration: 0.5,
          times: [0, 0.2, 0.42, 0.64, 1],
          ease: [easeOut, easeOut, easeIn, easeIn],
          values: {
            opacity: [0, 1, 1, 1, 0],
            y: [0.6, 0, -1.4, 0, 0],
          },
        })
      ),
    ],
  },

  // A reply arrives: the bubble hops up, two lines of text write themselves
  // in from the left, and it lands back with a squash.
  "message-square": {
    parts: { bubble: { whole: true, origin: [12, 18] } },
    effects: [
      {
        part: "line-a",
        shape: ["path", { d: "M7.2 8.4h9.6" }],
        origin: [7.2, 8.4],
        stroke: 0.9,
        skip: ["fill"],
      },
      {
        part: "line-b",
        shape: ["path", { d: "M7.2 12.4h6" }],
        origin: [7.2, 12.4],
        stroke: 0.9,
        skip: ["fill"],
      },
    ],
    play: [
      {
        part: "bubble",
        duration: 0.9,
        times: [0, 0.14, 0.34, 0.6, 0.72, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.4, -1.2, -0.9, 0, 0, 0],
          scaleY: [1, 0.93, 1.03, 1.02, 0.94, 1.01, 1],
          scaleX: [1, 1.04, 0.99, 1, 1.03, 1, 1],
        },
      },
      {
        part: "line-a",
        at: 0.2,
        duration: 0.62,
        times: [0, 0.1, 0.4, 0.75, 1],
        ease: [easeOut, easeOut, linear, easeIn],
        values: { opacity: [0, 1, 1, 1, 0], scaleX: [0.05, 0.1, 1, 1, 1] },
      },
      {
        part: "line-b",
        at: 0.34,
        duration: 0.56,
        times: [0, 0.1, 0.4, 0.75, 1],
        ease: [easeOut, easeOut, linear, easeIn],
        values: { opacity: [0, 1, 1, 1, 0], scaleX: [0.05, 0.1, 1, 1, 1] },
      },
    ],
  },

  // The swirl winds back and spins a whole turn round the a, overshooting
  // and settling; the a pops as it lands.
  "at-sign": {
    parts: {
      a: { take: ["0"], origin: [12, 12] },
      swirl: { take: ["1"], origin: [12, 12] },
    },
    play: [
      spin("swirl", { angle: 360, duration: 0.8 }),
      {
        part: "a",
        duration: 0.86,
        times: [0, 0.14, 0.62, 0.8, 1],
        ease: [easeOut, easeInOut, out, easeInOut],
        values: { scale: [1, 0.86, 0.9, 1.16, 1] },
      },
    ],
    reset: { swirl: { rotate: 0 } },
  },

  // Ringing: the handset rattles in its place and the two waves ripple out
  // from the earpiece, the inner one first, twice.
  "phone-call": {
    parts: {
      handset: { take: ["2"], origin: [9.5, 14.5] },
      inner: { take: ["1"], origin: [13, 11] },
      outer: { take: ["0"], origin: [13, 11] },
    },
    play: [
      {
        part: "handset",
        duration: 0.74,
        times: [0, 0.1, 0.22, 0.34, 0.46, 0.58, 0.72, 0.86, 1],
        ease: easeInOut,
        values: { rotate: [0, -11, 10, -10, 8, -6, 4, -1.5, 0] },
      },
      {
        part: "inner",
        at: 0.06,
        duration: 0.7,
        times: [0, 0.2, 0.4, 0.62, 0.8, 1],
        ease: [out, easeInOut, out, easeInOut, easeOut],
        values: { scale: [1, 1.28, 0.94, 1.2, 0.98, 1] },
      },
      {
        part: "outer",
        at: 0.14,
        duration: 0.7,
        times: [0, 0.2, 0.4, 0.62, 0.8, 1],
        ease: [out, easeInOut, out, easeInOut, easeOut],
        values: { scale: [1, 1.12, 0.96, 1.09, 0.99, 1] },
      },
    ],
  },
}
