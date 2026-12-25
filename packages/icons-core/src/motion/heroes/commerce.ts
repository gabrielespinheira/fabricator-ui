/** Buying, paying and giving: bags, carts, cards, money and gifts. */
import {
  easeIn,
  easeInOut,
  easeOut,
  inOut,
  line,
  linear,
  out,
  path,
} from "../kit"
import type { RigSpec, TrackSpec } from "../spec"
import { twinkle } from "./draw"

export const commerce: Record<string, RigSpec> = {
  // The box squats and the lid pops off with a tilt, falls back and bounces;
  // the bow springs on the landing.
  gift: {
    parts: {
      box: { take: ["0", "1"], origin: [12, 22.25] },
      lid: { take: ["3"], origin: [12, 11.46], parent: "box" },
      bow: { take: ["2"], origin: [12, 7.15], parent: "lid" },
    },
    play: [
      {
        part: "box",
        duration: 0.8,
        times: [0, 0.15, 0.32, 0.6, 0.7, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.9, 1.01, 1, 0.94, 1.01, 1],
          scaleX: [1, 1.04, 0.99, 1, 1.03, 1, 1],
        },
      },
      {
        part: "lid",
        duration: 0.8,
        times: [0, 0.15, 0.36, 0.46, 0.62, 0.74, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0, -2, -1.8, 0, -0.4, 0],
          rotate: [0, 0, -6, -5, 0, 1.2, 0],
        },
      },
      {
        part: "bow",
        at: 0.46,
        duration: 0.5,
        times: [0, 0.2, 0.42, 0.62, 0.82, 1],
        ease: [out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          rotate: [0, 12, -8, 4, -1.5, 0],
          scale: [1, 1.14, 0.97, 1.04, 1, 1],
        },
      },
    ],
  },

  // Paying: the card lifts and dips into a reader's slot, is held, and comes
  // back up; its numbers wipe and type back in, one after the other.
  "credit-card": {
    parts: {
      card: {
        take: ["0", "1:0"],
        origin: [12, 19.25],
        clip: [-4, -4, 28, 21.1],
      },
      first: { take: ["1:1"], origin: [6, 14.75], parent: "card" },
      second: { take: ["1:2"], origin: [14, 14.75], parent: "card" },
    },
    effects: [{ part: "slot", shape: line(0.8, 21.9, 23.2, 21.9) }],
    play: [
      {
        part: "card",
        duration: 0.94,
        times: [0, 0.12, 0.36, 0.5, 0.74, 0.88, 1],
        ease: [easeOut, inOut, easeOut, out, easeInOut, easeOut],
        values: { y: [0, -0.8, 8, 7.4, -0.6, 0.15, 0] },
      },
      {
        part: "slot",
        at: 0.04,
        duration: 0.84,
        times: [0, 0.15, 0.75, 1],
        ease: [easeOut, linear, easeIn],
        values: { opacity: [0, 1, 1, 0] },
      },
      {
        part: "first",
        duration: 0.94,
        times: [0, 0.3, 0.36, 0.6, 0.76, 0.88, 1],
        ease: [linear, easeIn, linear, out, easeInOut, easeOut],
        values: { scaleX: [1, 1, 0, 0, 1.12, 0.97, 1] },
      },
      {
        part: "second",
        duration: 0.94,
        times: [0, 0.3, 0.36, 0.68, 0.84, 0.93, 1],
        ease: [linear, easeIn, linear, out, easeInOut, easeOut],
        values: { scaleX: [1, 1, 0, 0, 1.12, 0.97, 1] },
      },
    ],
  },

  // A tossed coin: the S crouches, hops and spins once round its bar,
  // lands, and the bar rings under it.
  "dollar-sign": {
    parts: {
      s: { take: ["1"], origin: [12, 12] },
      bar: { take: ["0"], origin: [12, 22.25] },
    },
    play: [
      {
        part: "s",
        duration: 0.86,
        times: [0, 0.14, 0.42, 0.7, 0.84, 1],
        ease: [easeOut, inOut, inOut, easeInOut, easeOut],
        values: {
          scaleX: [1, 1.1, -1, 1.06, 0.98, 1],
          y: [0, 0.8, -2.4, 0.5, -0.1, 0],
        },
      },
      {
        part: "bar",
        duration: 0.86,
        times: [0, 0.14, 0.3, 0.62, 0.72, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: { scaleY: [1, 0.96, 1.02, 1, 0.94, 1.02, 1] },
      },
    ],
  },

  // Into the bag: the bag opens its mouth, an item tumbles in through the
  // handle, and the bag sinks under it as the handle flops.
  "shopping-bag": {
    parts: {
      body: { take: ["0"], origin: [12, 21.98] },
      handle: { take: ["1"], origin: [12, 9.44], parent: "body" },
    },
    effects: [
      {
        part: "item",
        shape: path(
          "M11.1 2.8h1.8a0.9 0.9 0 0 1 0.9 0.9v1.8a0.9 0.9 0 0 1-0.9 0.9h-1.8a0.9 0.9 0 0 1-0.9-0.9v-1.8a0.9 0.9 0 0 1 0.9-0.9Z"
        ),
        origin: [12, 4.6],
        clip: [-4, -4, 28, 7],
        stroke: 0.85,
      },
    ],
    play: [
      {
        part: "item",
        duration: 0.42,
        times: [0, 0.2, 0.9, 1],
        ease: [easeOut, easeIn, linear],
        values: {
          opacity: [0, 1, 1, 0],
          y: [-4, -3, 5.6, 5.6],
          rotate: [-12, -8, 20, 20],
        },
      },
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.12, 0.3, 0.44, 0.6, 0.76, 1],
        ease: [easeOut, easeInOut, easeIn, out, easeInOut, easeOut],
        values: {
          scaleY: [1, 1.03, 1, 0.9, 1.04, 0.99, 1],
          scaleX: [1, 0.98, 1, 1.06, 0.98, 1.01, 1],
        },
      },
      {
        part: "handle",
        duration: 0.9,
        times: [0, 0.12, 0.34, 0.5, 0.66, 0.82, 1],
        ease: [easeOut, easeInOut, easeIn, out, easeInOut, easeOut],
        values: { y: [0, -0.5, 0, 0.9, -0.5, 0.15, 0] },
      },
    ],
  },

  // A push: the cart rolls forward and pops a wheelie on its back wheel,
  // drops onto its wheels and bounces on them.
  "shopping-cart": {
    parts: {
      cart: { whole: true, origin: [12, 21.66] },
      body: { take: ["0", "1"], origin: [9.39, 20.2] },
      front: { take: ["3"], origin: [18.48, 21.66], parent: "body" },
      rear: { take: ["2"], origin: [9.39, 21.66] },
    },
    play: [
      {
        part: "cart",
        duration: 0.9,
        times: [0, 0.14, 0.42, 0.62, 0.8, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { x: [0, -1, 1.6, -0.3, 0.1, 0] },
      },
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.14, 0.4, 0.58, 0.72, 0.86, 1],
        ease: [easeOut, inOut, easeIn, easeOut, easeInOut, easeOut],
        values: { rotate: [0, 2, -9, 1.5, -1, 0.3, 0] },
      },
      ...["front", "rear"].map((part): TrackSpec => ({
        part,
        duration: 0.9,
        times: [0, 0.56, 0.63, 0.76, 1],
        ease: [linear, out, easeInOut, easeOut],
        values: {
          scaleY: [1, 1, 0.78, 1.06, 1],
          scaleX: [1, 1, 1.12, 0.97, 1],
        },
      })),
    ],
  },

  // Flicked: the tag swings out on its hole, back past, and settles like a
  // pendulum; a glint winks at its tip.
  tag: {
    parts: {
      tag: { take: ["0", "1"], origin: [8, 8] },
    },
    effects: [
      {
        part: "glint",
        shape: twinkle(20.4, 20.4, 1.5),
        origin: [20.4, 20.4],
        stroke: 0.8,
      },
    ],
    play: [
      {
        part: "tag",
        duration: 0.92,
        times: [0, 0.12, 0.34, 0.56, 0.74, 0.88, 1],
        ease: [easeOut, easeInOut, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -5, 16, -9, 4.5, -1.5, 0] },
      },
      {
        part: "glint",
        at: 0.56,
        duration: 0.34,
        times: [0, 0.4, 1],
        ease: [easeOut, easeIn],
        values: {
          opacity: [0, 1, 0],
          scale: [0.4, 1.1, 0.7],
          rotate: [0, 30, 60],
        },
      },
    ],
  },

  // The wallet flips open on its fold, hangs open, and snaps shut; the body
  // jolts at the snap and the flap bounces once.
  wallet: {
    parts: {
      flap: { take: ["0"], origin: [1.75, 4.45] },
      body: { take: ["1"], origin: [12, 21.71] },
    },
    play: [
      {
        part: "flap",
        duration: 0.9,
        times: [0, 0.12, 0.38, 0.52, 0.66, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: { rotate: [0, 1.5, -10, -9, 1.8, -0.6, 0] },
      },
      {
        part: "body",
        duration: 0.9,
        times: [0, 0.12, 0.3, 0.62, 0.7, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.98, 1.01, 1, 0.95, 1.01, 1],
          scaleX: [1, 1.01, 1, 1, 1.03, 1, 1],
        },
      },
    ],
  },

  // Delivered: the parcel is tossed up with a tilt, lands on a corner and
  // rocks flat with a thud; its tape twangs on the landing.
  package: {
    parts: {
      box: { take: ["0", "1", "2"], origin: [12, 22.25] },
      tape: { take: ["3"], origin: [12, 6.7], parent: "box" },
    },
    play: [
      {
        part: "box",
        duration: 0.92,
        times: [0, 0.14, 0.38, 0.58, 0.72, 0.86, 1],
        ease: [easeOut, out, easeIn, out, easeIn, easeOut],
        values: {
          y: [0, 0.4, -2.1, 0, -0.35, 0, 0],
          rotate: [0, 1.5, -6, 2.5, -1, 0.3, 0],
        },
      },
      {
        part: "box",
        duration: 0.92,
        times: [0, 0.14, 0.3, 0.58, 0.66, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.93, 1.03, 1, 0.92, 1.02, 1],
          scaleX: [1, 1.04, 0.98, 1, 1.05, 0.99, 1],
        },
      },
      {
        part: "tape",
        duration: 0.92,
        times: [0, 0.6, 0.7, 0.82, 0.92, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { y: [0, 0, -0.9, 0.4, -0.1, 0] },
      },
    ],
  },

  // Nudged: the box tips up onto its corner, teeters, and drops back down;
  // its top lines jump as it lands.
  box: {
    parts: {
      box: { take: ["0", "1:1"], origin: [20.4, 17.2] },
      top: { take: ["1:0", "1:2"], origin: [12, 8], parent: "box" },
    },
    play: [
      {
        part: "box",
        duration: 0.9,
        times: [0, 0.12, 0.36, 0.5, 0.62, 0.76, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: { rotate: [0, -2, 12, 10, -2.5, 1, 0] },
      },
      {
        part: "top",
        duration: 0.9,
        times: [0, 0.6, 0.68, 0.8, 0.9, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { y: [0, 0, -0.8, 0.3, -0.08, 0] },
      },
    ],
  },

  // Filed away: the lid lifts on its hinge and slams shut; the box jumps at
  // the slam and its label slot rattles.
  archive: {
    parts: {
      body: { take: ["0"], origin: [12, 21.19] },
      lid: { take: ["1"], origin: [1.75, 8.14] },
      slot: { take: ["2"], origin: [12, 12.32], parent: "body" },
    },
    play: [
      {
        part: "lid",
        duration: 0.92,
        times: [0, 0.12, 0.34, 0.48, 0.6, 0.74, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          rotate: [0, 1.5, -8, -7, 1.2, -0.4, 0],
          y: [0, 0.3, -0.5, -0.5, 0.2, 0, 0],
        },
      },
      {
        part: "body",
        duration: 0.92,
        times: [0, 0.12, 0.3, 0.58, 0.66, 0.8, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          scaleY: [1, 0.97, 1.01, 1, 0.93, 1.02, 1],
          scaleX: [1, 1.015, 1, 1, 1.04, 0.99, 1],
        },
      },
      {
        part: "slot",
        duration: 0.92,
        times: [0, 0.62, 0.7, 0.8, 0.9, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { y: [0, 0, -0.9, 0.35, -0.1, 0] },
      },
    ],
  },

  // Open for business: the awning dips and unrolls, the door swings open
  // and shut, and the awning flutters as it closes.
  store: {
    parts: {
      awning: { take: ["1"], origin: [12, 2.27] },
      walls: { take: ["2"], origin: [12, 21.74] },
      door: { take: ["0"], origin: [8.92, 18.66], parent: "walls" },
    },
    play: [
      {
        part: "awning",
        duration: 0.92,
        times: [0, 0.12, 0.32, 0.5, 0.72, 0.86, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: { scaleY: [1, 0.9, 1.08, 0.98, 1.05, 0.99, 1] },
      },
      {
        part: "door",
        duration: 0.92,
        times: [0, 0.2, 0.42, 0.56, 0.74, 0.86, 1],
        ease: [easeOut, inOut, easeOut, inOut, easeInOut, easeOut],
        values: { scaleX: [1, 1.04, 0.25, 0.3, 1.06, 0.98, 1] },
      },
      {
        part: "walls",
        duration: 0.92,
        times: [0, 0.12, 0.3, 0.7, 0.78, 0.9, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: { scaleY: [1, 0.97, 1.01, 1, 0.96, 1.01, 1] },
      },
    ],
  },
}
