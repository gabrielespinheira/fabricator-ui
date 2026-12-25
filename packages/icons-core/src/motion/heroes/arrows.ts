/** Arrows and chevrons that go the way they point. */
import { easeIn, easeInOut, easeOut, inOut, launch, linear, out } from "../kit"
import type { RigSpec } from "../spec"

export const arrows: Record<string, RigSpec> = {
  // The arrow winds back, leaves off the right edge, and slides back in from
  // the left.
  "arrow-right": {
    parts: {
      arrow: { whole: true, origin: [12, 12], clip: [1.2, -4, 22.8, 28] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.84,
        times: [0, 0.16, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { x: [0, -1.4, 21, -21, 0.7, 0] },
      },
    ],
  },

  // A wind-up and a nudge forward, with a fading echo left behind.
  "chevron-right": {
    parts: { chevron: { whole: true, origin: [12, 12] } },
    effects: [{ part: "echo", shape: "0", origin: [12, 12] }],
    play: [
      {
        part: "chevron",
        duration: 0.66,
        times: [0, 0.16, 0.42, 0.66, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { x: [0, -1, 3, -0.4, 0.15, 0] },
      },
      {
        part: "echo",
        at: 0.1,
        duration: 0.36,
        ease: easeOut,
        values: { opacity: [0, 0.45, 0], x: [0.5, -1.15, -2.8] },
      },
    ],
  },

  // The way back: the chevron-right story, mirrored.
  "chevron-left": {
    parts: { chevron: { whole: true, origin: [12, 12] } },
    effects: [{ part: "echo", shape: "0", origin: [12, 12] }],
    play: [
      {
        part: "chevron",
        duration: 0.66,
        times: [0, 0.16, 0.42, 0.66, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: { x: [0, 1, -3, 0.4, -0.15, 0] },
      },
      {
        part: "echo",
        at: 0.1,
        duration: 0.36,
        ease: easeOut,
        values: { opacity: [0, 0.45, 0], x: [-0.5, 1.15, 2.8] },
      },
    ],
  },

  // It drops like a weight: a lift, a fall that leaves an echo above, and a
  // squashed landing that bounces once.
  "chevron-down": {
    parts: { chevron: { whole: true, origin: [12, 15.14] } },
    effects: [{ part: "echo", shape: "0", origin: [12, 12] }],
    play: [
      {
        part: "chevron",
        duration: 0.8,
        times: [0, 0.16, 0.38, 0.48, 0.64, 0.8, 1],
        ease: [easeOut, easeIn, easeOut, out, easeInOut, easeOut],
        values: {
          y: [0, -1.1, 3, 3, -0.5, 0.1, 0],
          scaleY: [1, 1.04, 1.06, 0.78, 1.05, 0.99, 1],
          scaleX: [1, 0.98, 0.97, 1.12, 0.98, 1, 1],
        },
      },
      {
        part: "echo",
        at: 0.12,
        duration: 0.38,
        ease: easeOut,
        values: { opacity: [0, 0.45, 0], y: [0.5, -1.15, -2.8] },
      },
    ],
  },

  // A crouch and a jump: it springs up, stretched, leaving an echo below,
  // falls back and lands with a squash.
  "chevron-up": {
    parts: { chevron: { whole: true, origin: [12, 15.25] } },
    effects: [{ part: "echo", shape: "0", origin: [12, 12] }],
    play: [
      {
        part: "chevron",
        duration: 0.82,
        times: [0, 0.16, 0.4, 0.56, 0.74, 0.88, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: {
          y: [0, 0.5, -3.2, -2.7, 0, -0.35, 0],
          scaleY: [1, 0.8, 1.08, 1, 0.86, 1.03, 1],
          scaleX: [1, 1.1, 0.95, 1, 1.07, 0.99, 1],
        },
      },
      {
        part: "echo",
        at: 0.14,
        duration: 0.38,
        ease: easeOut,
        values: { opacity: [0, 0.45, 0], y: [-0.5, 1.15, 2.8] },
      },
    ],
  },

  // The pair pinches together, springs apart past their places and snaps
  // back, twice, the second time smaller: a list opening.
  "chevrons-up-down": {
    parts: {
      up: { take: ["0"], origin: [12, 6.8] },
      down: { take: ["1"], origin: [12, 17.2] },
    },
    play: [
      {
        part: "up",
        duration: 0.8,
        times: [0, 0.14, 0.36, 0.56, 0.72, 0.86, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          y: [0, 0.8, -1.9, 0.35, -0.7, 0.1, 0],
          scaleX: [1, 0.94, 1.06, 0.98, 1.02, 1, 1],
        },
      },
      {
        part: "down",
        at: 0.04,
        duration: 0.8,
        times: [0, 0.14, 0.36, 0.56, 0.72, 0.86, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: {
          y: [0, -0.8, 1.9, -0.35, 0.7, -0.1, 0],
          scaleX: [1, 0.94, 1.06, 0.98, 1.02, 1, 1],
        },
      },
    ],
  },

  // The head winds back and runs off the end of the line; a new one slides
  // out from the bend and along the line into place, which takes the push.
  "corner-down-right": {
    parts: {
      head: { take: ["0"], origin: [18.3, 15.66], clip: [7.4, 7, 24.6, 24] },
      line: { take: ["1"], origin: [2.24, 15.66] },
    },
    play: [
      {
        part: "head",
        duration: 0.86,
        times: [0, 0.16, 0.4, 0.401, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { x: [0, -1.2, 10, -14.5, 0.6, 0] },
      },
      {
        part: "line",
        duration: 0.9,
        times: [0, 0.16, 0.34, 0.6, 0.78, 1],
        ease: [easeOut, out, easeInOut, out, easeInOut],
        values: { scaleX: [1, 0.96, 1.03, 1, 1.02, 1] },
      },
    ],
  },

  // The arrow tucks in, flies out of the box past the corner, and slides
  // back in from inside the box; the box gives as it goes and pops as it
  // lands.
  "external-link": {
    parts: {
      arrow: {
        take: ["1"],
        origin: [16.4, 7.6],
        clip: [9.5, -0.6, 24.6, 14.5],
      },
      box: { take: ["0"], origin: [10.9, 13.1] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.88,
        times: [0, 0.16, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: {
          x: [0, -1, 15, -13.5, 0.6, 0],
          y: [0, 1, -15, 13.5, -0.6, 0],
        },
      },
      {
        part: "box",
        duration: 0.9,
        times: [0, 0.16, 0.3, 0.5, 0.74, 0.88, 1],
        ease: [easeOut, out, easeInOut, easeInOut, out, easeInOut],
        values: { scale: [1, 0.96, 1.02, 1, 1.035, 0.995, 1] },
      },
    ],
  },

  // The arrow steps through the door and is gone; the door gives as it
  // passes, and the next arrow walks in from the left.
  "log-in": {
    parts: {
      arrow: { take: ["0", "1"], origin: [8.6, 12], clip: [-0.6, 0, 17, 24] },
      door: { take: ["2"], origin: [21.5, 12] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.9,
        times: [0, 0.16, 0.44, 0.441, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { x: [0, -1.3, 16, -16.5, 0.6, 0] },
      },
      {
        part: "door",
        at: 0.2,
        duration: 0.62,
        times: [0, 0.22, 0.46, 0.7, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { x: [0, 0.7, -0.2, 0.05, 0], scaleX: [1, 1.06, 0.98, 1, 1] },
      },
    ],
  },

  // The arrow backs into the doorway, bolts out off the right edge, and the
  // next one slides out of the door; the door shuts back as it leaves.
  "log-out": {
    parts: {
      arrow: { take: ["0", "1"], origin: [15.1, 12], clip: [6.5, 0, 24.6, 24] },
      door: { take: ["2"], origin: [2.5, 12] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.88,
        times: [0, 0.18, 0.42, 0.421, 0.8, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { x: [0, -1.4, 16.5, -15.5, 0.6, 0] },
      },
      {
        part: "door",
        at: 0.12,
        duration: 0.66,
        times: [0, 0.2, 0.44, 0.7, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { x: [0, 0.4, -0.6, 0.1, 0], scaleX: [1, 0.96, 1.05, 0.99, 1] },
      },
    ],
  },

  // Forward again: the arrow rocks back, swings forward round its loop past
  // its place, and its head pops as it swings back.
  "redo-2": {
    parts: {
      arrow: { whole: true, origin: [8.8, 15.2] },
      head: { take: ["0"], origin: [20.7, 8.16] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.84,
        times: [0, 0.18, 0.46, 0.68, 0.86, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -6, 24, -5, 1.5, 0] },
      },
      {
        part: "head",
        at: 0.36,
        duration: 0.4,
        times: [0, 0.4, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.22, 0.96, 1] },
      },
    ],
  },

  // Back again: the redo-2 story, mirrored.
  "undo-2": {
    parts: {
      arrow: { whole: true, origin: [15.2, 15.2] },
      head: { take: ["0"], origin: [3.3, 8.16] },
    },
    play: [
      {
        part: "arrow",
        duration: 0.84,
        times: [0, 0.18, 0.46, 0.68, 0.86, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 6, -24, 5, -1.5, 0] },
      },
      {
        part: "head",
        at: 0.36,
        duration: 0.4,
        times: [0, 0.4, 0.7, 1],
        ease: [out, easeInOut, easeOut],
        values: { scale: [1, 1.22, 0.96, 1] },
      },
    ],
  },

  // A full turn: it winds back, draws in and spins round once past its
  // place, springing back to size; the head kicks as it lands.
  "rotate-cw": {
    parts: {
      ring: { take: ["0"], origin: [12, 12] },
      head: { take: ["1"], origin: [19.4, 4.6], parent: "ring" },
    },
    play: [
      {
        part: "ring",
        duration: 0.84,
        times: [0, 0.16, 0.7, 0.86, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, -14, 372, 356, 360],
          scale: [1, 0.9, 0.86, 1.03, 1],
        },
      },
      {
        part: "head",
        at: 0.52,
        duration: 0.34,
        times: [0, 0.4, 1],
        ease: [out, easeInOut],
        values: { scale: [1, 1.25, 1] },
      },
    ],
    reset: { ring: { rotate: 0 } },
  },

  // The rotate-cw story, turning the other way.
  "rotate-ccw": {
    parts: {
      ring: { take: ["0"], origin: [12, 12] },
      head: { take: ["1"], origin: [4.6, 4.6], parent: "ring" },
    },
    play: [
      {
        part: "ring",
        duration: 0.84,
        times: [0, 0.16, 0.7, 0.86, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut],
        values: {
          rotate: [0, 14, -372, -356, -360],
          scale: [1, 0.9, 0.86, 1.03, 1],
        },
      },
      {
        part: "head",
        at: 0.52,
        duration: 0.34,
        times: [0, 0.4, 1],
        ease: [out, easeInOut],
        values: { scale: [1, 1.25, 1] },
      },
    ],
    reset: { ring: { rotate: 0 } },
  },

  // Round and round: the two arrows run along their tracks the way they
  // point, top right and bottom left, twice, the second push smaller.
  repeat: {
    parts: {
      top: { take: ["0", "1"], origin: [12, 8] },
      bottom: { take: ["2", "3"], origin: [12, 16] },
    },
    play: [
      {
        part: "top",
        duration: 0.86,
        times: [0, 0.14, 0.34, 0.5, 0.66, 0.82, 1],
        ease: [easeOut, out, easeInOut, out, easeInOut, easeOut],
        values: { x: [0, -0.8, 2.5, -0.35, 1.3, -0.1, 0] },
      },
      {
        part: "bottom",
        duration: 0.86,
        times: [0, 0.14, 0.34, 0.5, 0.66, 0.82, 1],
        ease: [easeOut, out, easeInOut, out, easeInOut, easeOut],
        values: { x: [0, 0.8, -2.5, 0.35, -1.3, 0.1, 0] },
      },
    ],
  },

  // A deal: the two crossing strands flick forward one after the other,
  // fanning apart as they go, and fall back into place.
  shuffle: {
    parts: {
      rising: { take: ["2", "1"], origin: [12, 12] },
      falling: { take: ["3", "4", "0"], origin: [12, 12] },
    },
    play: [
      {
        part: "rising",
        duration: 0.66,
        times: [0, 0.2, 0.46, 0.72, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { x: [0, -0.8, 2.3, -0.3, 0], y: [0, 0.35, -1, 0.12, 0] },
      },
      {
        part: "falling",
        at: 0.14,
        duration: 0.66,
        times: [0, 0.2, 0.46, 0.72, 1],
        ease: [easeOut, out, easeInOut, easeOut],
        values: { x: [0, -0.8, 2.3, -0.3, 0], y: [0, -0.35, 1, -0.12, 0] },
      },
    ],
  },
}
