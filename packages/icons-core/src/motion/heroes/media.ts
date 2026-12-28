/** Sound, pictures and playback: speakers, microphones, cameras and players. */
import {
  arc,
  dot,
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

/** A wave on each side of the speaker cabinet: arcs of radius 11 about the woofer. */
const SPEAKER_WAVES =
  "M22.199 9.879A11 11 0 0 1 22.199 18.121M1.801 18.121A11 11 0 0 1 1.801 9.879"

export const media: Record<string, RigSpec> = {
  // A breath in, then a blast: the horn flares and buzzes, the megaphone
  // kicks back, and two sound waves roll out of its mouth one after the other.
  megaphone: {
    parts: {
      glyph: { whole: true, origin: [12, 12] },
      horn: { take: ["0", "2"], origin: [2.3, 9.3] },
      handle: { take: ["1"], origin: [7.68, 13.62], parent: "horn" },
    },
    effects: [
      { part: "near", shape: arc(19.4, 9.3, 2.6, -40, 40), stroke: 0.85 },
      { part: "far", shape: arc(19.4, 9.3, 4.4, -36, 36), stroke: 0.85 },
    ],
    play: [
      {
        part: "glyph",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.5, 0.66, 0.82, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeInOut, easeOut],
        values: { x: [0, 0.5, -1.4, -1, -0.2, 0.15, 0] },
      },
      {
        part: "horn",
        at: 0.08,
        duration: 0.76,
        times: [0, 0.12, 0.26, 0.4, 0.54, 0.68, 0.84, 1],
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
          scaleY: [1, 0.94, 1.1, 1.05, 1.08, 1.03, 1.01, 1],
          rotate: [0, 0, -3, 2, -1.6, 1, -0.4, 0],
        },
      },
      {
        part: "handle",
        at: 0.2,
        duration: 0.6,
        times: [0, 0.25, 0.5, 0.75, 1],
        ease: [easeOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, 9, -5, 2, 0] },
      },
      {
        part: "near",
        at: 0.24,
        duration: 0.4,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.95, 0], x: [-0.4, 0.2, 0.8] },
      },
      {
        part: "far",
        at: 0.36,
        duration: 0.42,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.95, 0], x: [-0.4, 0.2, 0.8] },
      },
    ],
  },

  // Testing, testing: the capsule taps down twice in its cradle, and each
  // tap sends a sound wave out of either side.
  mic: {
    parts: {
      capsule: { take: ["0"], origin: [12, 14.25] },
      cradle: { take: ["1:0"], origin: [12, 18.75] },
    },
    effects: [
      { part: "left", shape: arc(12, 8, 9.6, 162, 198), stroke: 0.7 },
      { part: "right", shape: arc(12, 8, 9.6, -18, 18), stroke: 0.7 },
    ],
    play: [
      {
        part: "capsule",
        duration: 0.86,
        times: [0, 0.12, 0.26, 0.4, 0.56, 0.74, 1],
        ease: [easeIn, out, easeIn, out, easeInOut, easeOut],
        values: {
          y: [0, 0.9, -0.4, 0.9, -0.5, 0.1, 0],
          scaleY: [1, 0.9, 1.04, 0.9, 1.05, 0.99, 1],
        },
      },
      {
        part: "cradle",
        duration: 0.86,
        times: [0, 0.12, 0.26, 0.4, 0.56, 1],
        ease: [easeIn, out, easeIn, out, easeInOut],
        values: { y: [0, 0.35, 0, 0.35, 0, 0] },
      },
      ...(
        [
          ["left", -1],
          ["right", 1],
        ] as const
      ).map(([part, side]): TrackSpec => ({
        part,
        at: 0.08,
        duration: 0.8,
        times: [0, 0.12, 0.36, 0.37, 0.5, 1],
        ease: [easeOut, easeIn, linear, easeOut, easeIn],
        values: {
          opacity: [0, 0.9, 0, 0, 0.9, 0],
          x: [
            -0.3 * side,
            0.3 * side,
            1.1 * side,
            -0.3 * side,
            0.3 * side,
            1.3 * side,
          ],
        },
      })),
    ],
  },

  // The slash strikes through it again; the microphone flinches back on its
  // stand and wobbles to a stop.
  "mic-off": {
    parts: {
      mic: { take: ["0", "1", "2", "3", "5"], origin: [12, 22.25] },
      slash: { take: ["4"], origin: [12, 12] },
    },
    play: [
      redraw("slash", { duration: 0.6 }),
      {
        part: "mic",
        at: 0.34,
        duration: 0.56,
        times: [0, 0.2, 0.42, 0.62, 0.82, 1],
        ease: [easeOut, easeInOut, easeInOut, easeInOut, easeOut],
        values: { rotate: [0, -8, 5, -2.5, 1, 0], y: [0, 0.6, -0.2, 0, 0, 0] },
      },
    ],
  },

  // Bobbing to the beat: the headphones squash on two beats, and a sound
  // wave pulses off the left cup, then the right.
  headphones: {
    parts: { set: { whole: true, origin: [12, 22] } },
    effects: [
      { part: "left", shape: arc(4.8, 18.1, 4.7, 145, 215), stroke: 0.7 },
      { part: "right", shape: arc(19.2, 18.1, 4.7, -35, 35), stroke: 0.7 },
    ],
    play: [
      {
        part: "set",
        duration: 0.82,
        times: [0, 0.16, 0.32, 0.5, 0.68, 1],
        ease: [easeIn, out, easeIn, out, easeInOut],
        values: {
          scaleY: [1, 0.92, 1.04, 0.93, 1.03, 1],
          scaleX: [1, 1.04, 0.98, 1.04, 0.99, 1],
          rotate: [0, -2.5, 1, 2.5, -1, 0],
        },
      },
      {
        part: "left",
        at: 0.1,
        duration: 0.4,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], x: [0.6, -0.2, -0.8] },
      },
      {
        part: "right",
        at: 0.38,
        duration: 0.4,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], x: [-0.6, 0.2, 0.8] },
      },
    ],
  },

  // Go: the triangle draws back, lunges forward and stretches; a ghost of
  // it runs on ahead and fades as it settles.
  play: {
    parts: {
      play: { whole: true, origin: [5.75, 12] },
    },
    effects: [{ part: "ghost", shape: "0", origin: [13.3, 12] }],
    play: [
      {
        part: "play",
        duration: 0.86,
        times: [0, 0.14, 0.34, 0.54, 0.72, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          x: [0, -0.8, 1.4, -0.3, 0.1, 0],
          scaleX: [1, 0.9, 1.08, 0.98, 1.01, 1],
          scaleY: [1, 1.05, 0.95, 1.01, 1, 1],
        },
      },
      {
        part: "ghost",
        at: 0.26,
        duration: 0.46,
        times: [0, 0.2, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.6, 0], x: [1.4, 2.2, 4.4] },
      },
    ],
  },

  // Hold it: the bars are pressed down one after the other like two keys,
  // and spring back up straight.
  pause: {
    parts: {
      left: { take: ["0"], origin: [7.5, 20.5] },
      right: { take: ["1"], origin: [16.5, 20.5] },
    },
    play: [
      {
        part: "left",
        duration: 0.8,
        times: [0, 0.16, 0.34, 0.5, 0.68, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.78, 1.06, 0.97, 1.01, 1],
          scaleX: [1, 1.1, 0.96, 1.01, 1, 1],
        },
      },
      {
        part: "right",
        at: 0.12,
        duration: 0.8,
        times: [0, 0.16, 0.34, 0.5, 0.68, 1],
        ease: [easeOut, out, easeInOut, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.78, 1.06, 0.97, 1.01, 1],
          scaleX: [1, 1.1, 0.96, 1.01, 1, 1],
        },
      },
    ],
  },

  // The film runs: its frames and sprocket marks roll down out of the strip
  // and the next ones roll in from the top; the strip jolts as they start
  // and stop.
  film: {
    parts: {
      strip: { take: ["0", "1", "5"], origin: [12, 12] },
      frames: {
        take: ["2", "3", "4", "6", "7"],
        origin: [12, 12],
        clip: [0, 1.75, 24, 22.25],
      },
    },
    play: [
      {
        part: "frames",
        duration: 0.9,
        times: [0, 0.12, 0.42, 0.421, 0.78, 1],
        ease: [easeOut, launch, linear, out, easeInOut],
        values: { y: [0, -0.8, 16.5, -16.5, 0.8, 0] },
      },
      {
        part: "strip",
        duration: 0.9,
        times: [0, 0.12, 0.3, 0.74, 0.84, 1],
        ease: [easeOut, easeInOut, linear, out, easeInOut],
        values: { y: [0, 0.35, 0, 0, -0.35, 0] },
      },
    ],
  },

  // Snap: the camera crouches, rises and clicks; the lens blinks shut and
  // open like a shutter and the flash goes off.
  camera: {
    parts: {
      camera: { whole: true, origin: [12, 20.24] },
    },
    effects: [
      {
        part: "shutter",
        shape: dot(12, 13, 1.6),
        origin: [12, 13],
        parent: "camera",
        stroke: 1.8,
      },
      {
        part: "flash",
        shape: rays(19.4, 4.4, 1.1, 2.8, [-90, -45, 0]),
        origin: [19.4, 4.4],
        stroke: 0.85,
      },
    ],
    play: [
      {
        part: "camera",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.42, 0.56, 0.74, 1],
        ease: [easeOut, out, easeIn, out, easeInOut, easeOut],
        values: { y: [0, 0.5, -0.8, 0.6, -0.2, 0.05, 0] },
      },
      {
        part: "camera",
        duration: 0.9,
        times: [0, 0.14, 0.3, 0.42, 0.56, 0.74, 1],
        ease: [easeOut, out, easeIn, out, easeInOut, easeOut],
        values: {
          scaleY: [1, 0.95, 1.03, 0.93, 1.02, 1, 1],
          scaleX: [1, 1.03, 0.98, 1.05, 0.99, 1, 1],
        },
      },
      {
        part: "shutter",
        at: 0.34,
        duration: 0.3,
        times: [0, 0.3, 0.55, 1],
        ease: [easeOut, linear, easeIn],
        values: { opacity: [0, 1, 1, 0], scale: [0.15, 1, 1, 0.15] },
      },
      {
        part: "flash",
        at: 0.36,
        duration: 0.32,
        times: [0, 0.25, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 1, 0], scale: [0.6, 1, 1.25] },
      },
    ],
  },

  // The view comes in: the hills duck down out of the frame and pop back up
  // past their place; the frame flexes as they land.
  image: {
    parts: {
      frame: { take: ["0", "2"], origin: [12, 12] },
      hills: { take: ["1"], origin: [12, 17.5], clip: [0, 3.25, 24, 19.9] },
    },
    play: [
      {
        part: "hills",
        duration: 0.9,
        times: [0, 0.12, 0.32, 0.42, 0.66, 0.82, 1],
        ease: [easeOut, easeIn, linear, out, easeInOut, easeOut],
        values: { y: [0, -0.6, 10, 10, -1.2, 0.3, 0] },
      },
      {
        part: "frame",
        duration: 0.9,
        times: [0, 0.12, 0.28, 0.6, 0.7, 0.84, 1],
        ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
        values: { scale: [1, 0.98, 1.01, 1, 1.03, 0.995, 1] },
      },
    ],
  },

  // Two beats of bass: the woofer thumps out twice, the cabinet jumps on
  // each, and a pair of waves leaves its sides each time.
  speaker: {
    parts: {
      cabinet: { take: ["0", "1"], origin: [12, 22] },
      woofer: { take: ["2", "3"], origin: [12, 14], parent: "cabinet" },
    },
    effects: [
      {
        part: "wave",
        shape: path(SPEAKER_WAVES),
        origin: [12, 14],
        stroke: 0.8,
      },
      {
        part: "wave-2",
        shape: path(SPEAKER_WAVES),
        origin: [12, 14],
        stroke: 0.8,
      },
    ],
    play: [
      {
        part: "woofer",
        duration: 0.9,
        times: [0, 0.12, 0.24, 0.42, 0.54, 0.72, 1],
        ease: [easeOut, out, easeInOut, out, easeInOut, easeOut],
        values: { scale: [1, 0.9, 1.14, 0.94, 1.1, 0.98, 1] },
      },
      {
        part: "cabinet",
        duration: 0.9,
        times: [0, 0.12, 0.24, 0.42, 0.54, 0.72, 1],
        ease: [easeOut, out, easeInOut, out, easeInOut, easeOut],
        values: { y: [0, 0.3, -0.5, 0.15, -0.4, 0.05, 0] },
      },
      {
        part: "wave",
        at: 0.18,
        duration: 0.3,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], scale: [0.92, 1, 1.08] },
      },
      {
        part: "wave-2",
        at: 0.45,
        duration: 0.3,
        times: [0, 0.3, 1],
        ease: [easeOut, easeIn],
        values: { opacity: [0, 0.9, 0], scale: [0.92, 1, 1.08] },
      },
    ],
  },

  // Louder: the speaker kicks twice, each wave pushes out after it in turn,
  // and a third wave rolls off past the big one and fades.
  "volume-2": {
    parts: {
      speaker: { take: ["0"], origin: [10.98, 12] },
      small: { take: ["1"], origin: [12, 12] },
      big: { take: ["2"], origin: [13.03, 12] },
    },
    effects: [{ part: "echo", shape: "2", origin: [13.03, 12] }],
    play: [
      {
        part: "speaker",
        duration: 0.9,
        times: [0, 0.12, 0.26, 0.42, 0.54, 0.68, 1],
        ease: [easeOut, out, easeInOut, easeOut, out, easeInOut],
        values: {
          scaleX: [1, 0.9, 1.05, 1, 0.94, 1.02, 1],
          scaleY: [1, 1.05, 0.98, 1, 1.03, 0.99, 1],
        },
      },
      {
        part: "small",
        duration: 0.9,
        times: [0, 0.2, 0.34, 0.5, 0.62, 0.76, 1],
        ease: [out, easeInOut, easeInOut, out, easeInOut, easeOut],
        values: { x: [0, 1.2, -0.2, 0, 0.8, -0.1, 0] },
      },
      {
        part: "big",
        duration: 0.9,
        times: [0, 0.28, 0.42, 0.58, 0.7, 0.84, 1],
        ease: [out, easeInOut, easeInOut, out, easeInOut, easeOut],
        values: { x: [0, 1, -0.2, 0, 0.7, -0.1, 0] },
      },
      {
        part: "echo",
        at: 0.3,
        duration: 0.4,
        times: [0, 0.25, 1],
        ease: [easeOut, easeIn],
        values: {
          opacity: [0, 0.7, 0],
          x: [0, 0.8, 1.8],
          scale: [1, 1.04, 1.1],
        },
      },
    ],
  },

  // Muted: the speaker starts to sound, the cross winds back and twists
  // shut on it like a tap turned off, and the speaker flinches.
  "volume-x": {
    parts: {
      speaker: { take: ["0"], origin: [11.21, 12] },
      cross: { take: ["1", "2"], origin: [19.62, 12] },
    },
    play: [
      {
        part: "speaker",
        duration: 0.88,
        times: [0, 0.12, 0.26, 0.36, 0.46, 0.62, 1],
        ease: [easeOut, out, easeInOut, easeOut, easeInOut, easeOut],
        values: {
          scaleX: [1, 0.92, 1.04, 1, 0.95, 1.01, 1],
          scaleY: [1, 1.04, 0.98, 1, 1.03, 1, 1],
        },
      },
      {
        part: "speaker",
        duration: 0.88,
        times: [0, 0.36, 0.46, 0.62, 0.8, 1],
        ease: [linear, out, easeInOut, easeInOut, easeOut],
        values: { x: [0, 0, -0.8, 0.25, -0.05, 0] },
      },
      {
        part: "cross",
        duration: 0.88,
        times: [0, 0.16, 0.36, 0.5, 0.66, 1],
        ease: [easeOut, inOut, easeInOut, easeInOut, easeOut],
        values: {
          rotate: [0, -30, 9, -3, 0.8, 0],
          scale: [1, 0.88, 1.18, 0.96, 1.01, 1],
        },
      },
    ],
  },
}
