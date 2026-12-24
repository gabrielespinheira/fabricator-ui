// What each state does, as data. A state holds an attitude, which is also its
// version without motion, and plays its moves over it. A track lists
// [ms, value, ms, value, …] and adds to the attitude. Values are viewBox units
// (the face is 100 wide), degrees, or shares of the size; up is negative.
import type { BotFaceGlyph } from "./bot-face-eye-morph"
import type { BotFaceMark } from "./bot-face-marks"
import type { BotFaceShape } from "./bot-face-model"

export const BOT_FACE_STATES = [
  "idle",
  "listening",
  "thinking",
  "working",
  "speaking",
  "happy",
  "sad",
  "questioning",
  "awaiting-permission",
  "error",
  "searching",
  "reading",
  "writing",
  "waiting",
  "sleeping",
  "celebrating",
  "love",
  "laughing",
  "proud",
  "surprised",
  "confused",
  "skeptical",
  "bored",
  "shy",
  "scared",
  "angry",
] as const
export type BotFaceState = (typeof BOT_FACE_STATES)[number]

export const BOT_FACE_GESTURES = [
  "nod",
  "shake",
  "blink",
  "wink",
  "hop",
  "spin",
  "wiggle",
  "greet",
  "squish",
  "startle",
  "dizzy",
] as const
export type BotFaceGesture = (typeof BOT_FACE_GESTURES)[number]

export const BOT_FACE_CHANNELS = [
  // The body: its place, its attitude, its give.
  "x",
  "y",
  "roll",
  "yaw",
  "pitch",
  "squash",
  "lean",
  "scale",
  // The silhouette alone, in steps of its own symmetry. The eyes stay level.
  "turn",
  // Where the eyes look, -1 to 1.
  "gazeX",
  "gazeY",
  // Both eyes, and how much the right one differs from the left.
  "size",
  "open",
  "openSkew",
  "wide",
  "wideSkew",
  "tilt",
  "lift",
  "liftSkew",
  "spread",
  "lid",
  "lidSkew",
  "brow",
  "blush",
  "glint",
] as const
export type BotFaceChannel = (typeof BOT_FACE_CHANNELS)[number]
export type BotFacePose = Record<BotFaceChannel, number>

type Glyphs = BotFaceGlyph | readonly [BotFaceGlyph, BotFaceGlyph]
export type BotFaceMove = {
  /** Milliseconds. */
  length: number
  /** What the eyes are drawn as, as [ms, glyph, …]; a pair is left and right. */
  glyph?: readonly (number | Glyphs)[]
  /** Another silhouette to wear, and from when until when. */
  borrow?: readonly [BotFaceShape, number, number]
  /** Whole turns of the silhouette, whatever its symmetry. */
  spin?: readonly number[]
} & Partial<Record<BotFaceChannel, readonly number[]>>

export type BotFaceAct = {
  /** The pose it returns to between moves. */
  attitude?: Partial<BotFacePose>
  /** What the version without motion adds, where the attitude alone says too little. */
  still?: Partial<BotFacePose> & { shape?: BotFaceShape }
  glyph?: Glyphs
  mark?: BotFaceMark
  moves: BotFaceMove[]
  /** The shortest and longest wait between two moves. */
  pause: readonly [number, number]
  /** Plays the moves in turn instead of shuffled. */
  isOrdered?: boolean
  /** Never mirrored, because a mark or an attitude has a side. */
  isSided?: boolean
  /** Average milliseconds between blinks; 0 for eyes that don't. */
  blink: number
  /** How deep a breath is, and how long. */
  breath?: readonly [number, number]
  /** Moves with the loudness of a voice. */
  hasVoice?: boolean
}

// Makes room for a mark at the top right.
const ASIDE = { scale: 0.85, x: -5, y: 1 }

/** A tremble: `count` flicks of `reach`, 42 ms each. */
const tremble = (count: number, reach: number, start = 0) =>
  Array.from({ length: count }, (_, index) => [
    start + index * 42,
    index === 0 || index === count - 1 ? 0 : index % 2 === 0 ? -reach : reach,
  ]).flat()

export const BOT_FACE_ACTS: Record<BotFaceState, BotFaceAct> = {
  // Calm and a little curious: it breathes, looks about and stretches.
  idle: {
    moves: [
      {
        length: 2500,
        gazeX: [0, 0, 130, 0.9, 1700, 0.9, 1850, 0],
        yaw: [90, 0, 480, 26, 1750, 26, 2300, 0],
        roll: [90, 0, 480, 4, 1750, 4, 2300, 0],
        squash: [90, 0, 260, 0.03, 520, 0],
      },
      {
        length: 2300,
        gazeX: [0, 0, 130, 0.5, 1500, 0.5, 1650, 0],
        gazeY: [0, 0, 130, -0.9, 1500, -0.9, 1650, 0],
        pitch: [90, 0, 480, -18, 1550, -18, 2100, 0],
        yaw: [90, 0, 480, 14, 1550, 14, 2100, 0],
      },
      {
        length: 2600,
        roll: [0, 0, 380, 11, 1700, 11, 2300, 0],
        openSkew: [200, 0, 420, 0.12, 1700, 0.12, 2000, 0],
        y: [0, 0, 160, -2, 380, 0],
      },
      {
        length: 1900,
        squash: [0, 0, 300, 0.09, 700, -0.07, 1150, -0.06, 1450, 0.05, 1800, 0],
        open: [260, 0, 420, -0.8, 1050, -0.8, 1250, 0.12, 1700, 0],
        roll: [300, 0, 700, 4, 1150, -4, 1700, 0],
      },
      {
        length: 1500,
        gazeX: [0, 0, 120, -0.8, 560, -0.8, 660, 0.8, 1150, 0.8, 1260, 0],
        yaw: [60, 0, 400, -14, 620, -14, 980, 14, 1180, 14, 1480, 0],
      },
    ],
    pause: [1500, 3800],
    blink: 3600,
    breath: [0.016, 4200],
  },
  // Leans in, nods along, and hears the voice arrive.
  listening: {
    attitude: {
      scale: 0.9,
      x: 5,
      y: 1,
      pitch: 4,
      roll: -7,
      open: 1.12,
      wide: 1.06,
    },
    mark: "hearing",
    isSided: true,
    hasVoice: true,
    moves: [
      {
        length: 1250,
        pitch: [0, 0, 170, 22, 380, -5, 570, 16, 900, 0],
        y: [0, 0, 170, 2.6, 380, -0.8, 570, 1.8, 900, 0],
      },
      {
        length: 2300,
        roll: [0, 0, 380, 14, 1900, 14, 2250, 0],
        open: [200, 0, 420, 0.14, 900, 0],
      },
      {
        length: 1700,
        yaw: [0, 0, 400, -15, 1300, -15, 1650, 0],
        gazeX: [0, 0, 120, -0.3, 1300, -0.3, 1420, 0],
        squash: [0, 0, 300, -0.05, 1300, -0.05, 1600, 0],
      },
    ],
    pause: [500, 1500],
    blink: 2600,
  },
  // Looks up and away while a thought rises.
  thinking: {
    attitude: {
      ...ASIDE,
      yaw: 20,
      pitch: -15,
      gazeX: 0.55,
      gazeY: -0.7,
      roll: 5,
      y: 2,
    },
    mark: "thought",
    isSided: true,
    moves: [
      {
        length: 2600,
        gazeX: [0, 0, 110, -0.75, 1100, -0.75, 1210, 0.2, 2200, 0.2, 2310, 0],
        yaw: [80, 0, 520, -20, 1160, -20, 1640, 3, 2560, 0],
        roll: [80, 0, 520, -9, 1160, -9, 1640, 0],
        squash: [500, 0, 760, 0.04, 1100, 0],
      },
      {
        length: 2200,
        open: [0, 0, 260, -0.45, 1400, -0.45, 1560, 0.16, 2000, 0],
        lid: [0, 0, 260, 0.12, 1400, 0.12, 1520, 0],
        squash: [0, 0, 420, 0.07, 1400, 0.07, 1600, -0.06, 2000, 0],
        y: [1420, 0, 1560, -4, 1720, 0],
      },
      {
        length: 2400,
        roll: [0, 0, 600, 6, 1200, -8, 1800, 5, 2400, 0],
        x: [0, 0, 600, 2.4, 1200, -2.4, 1800, 1.6, 2400, 0],
        gazeY: [600, 0, 720, 0.35, 1500, 0.35, 1620, 0],
      },
    ],
    pause: [200, 900],
    blink: 3800,
  },
  // One eye grows like a lens and leads the head round corners.
  searching: {
    attitude: {
      openSkew: 0.24,
      wideSkew: 0.34,
      size: 1.1,
      yaw: 20,
      gazeX: 0.5,
      x: 3,
    },
    isOrdered: true,
    isSided: true,
    moves: [
      {
        length: 1500,
        x: [0, 0, 420, 5, 1300, 5, 1500, 0],
        yaw: [0, 0, 420, 16, 1300, 16, 1500, 0],
        gazeX: [
          0, 0, 100, 0.4, 420, 0.4, 520, 0.1, 760, 0.1, 860, 0.5, 1300, 0.5,
          1400, 0,
        ],
        gazeY: [420, 0, 520, 0.6, 760, 0.6, 860, -0.5, 1200, -0.5, 1300, 0],
        roll: [0, 0, 420, 6, 1300, 6, 1500, 0],
      },
      {
        length: 1700,
        x: [0, 0, 420, -11, 1450, -11, 1700, 0],
        yaw: [0, 0, 420, -56, 1450, -56, 1700, 0],
        gazeX: [0, 0, 100, -1.3, 1450, -1.3, 1560, 0],
        gazeY: [420, 0, 520, -0.6, 820, -0.6, 920, 0.6, 1300, 0.6, 1400, 0],
        openSkew: [160, 0, 320, -0.48, 1450, -0.48, 1600, 0],
        wideSkew: [160, 0, 320, -0.68, 1450, -0.68, 1600, 0],
        roll: [0, 0, 420, -8, 1450, -8, 1700, 0],
      },
      {
        length: 1500,
        y: [0, 0, 120, 1.5, 330, -7, 900, -6, 1080, 0],
        squash: [0, 0, 120, 0.12, 330, -0.07, 900, -0.06, 1080, 0.1, 1350, 0],
        gazeX: [330, 0, 430, -1.1, 680, -1.1, 780, 0.2, 1000, 0],
        yaw: [330, 0, 560, -34, 760, -24, 1080, 0],
      },
    ],
    pause: [0, 120],
    blink: 4200,
  },
  // Eyes step along a line, fly back and start the next.
  reading: {
    attitude: {
      pitch: 13,
      gazeY: 0.62,
      gazeX: -0.8,
      yaw: -8,
      open: 0.86,
      roll: -2,
    },
    isSided: true,
    moves: [
      {
        length: 1500,
        gazeX: [
          0, 0, 50, 0.4, 230, 0.4, 280, 0.8, 480, 0.8, 530, 1.2, 700, 1.2, 750,
          1.65, 1080, 1.65, 1180, 0,
        ],
        yaw: [0, 0, 1050, 17, 1300, 0],
        roll: [0, 0, 1050, 4, 1300, 0],
      },
      {
        length: 1700,
        gazeX: [
          0, 0, 50, 0.35, 260, 0.35, 310, 0.75, 420, 0.75, 470, 1.1, 780, 1.1,
          830, 1.65, 1250, 1.65, 1350, 0,
        ],
        gazeY: [0, 0, 60, 0.18, 1250, 0.18, 1350, 0],
        yaw: [0, 0, 1200, 17, 1480, 0],
        pitch: [0, 0, 300, 3, 1250, 3, 1500, 0],
        roll: [0, 0, 1200, 4, 1480, 0],
      },
      {
        length: 1900,
        gazeX: [0, 0, 50, 0.4, 220, 0.4, 270, 0.9, 1300, 0.9, 1400, 0],
        open: [280, 0, 420, 0.24, 1250, 0.24, 1400, 0],
        pitch: [280, 0, 460, -7, 1250, -7, 1500, 0],
        y: [280, 0, 400, -2.5, 560, 0],
        roll: [280, 0, 520, 8, 1250, 8, 1500, 0],
      },
    ],
    pause: [0, 80],
    blink: 5600,
  },
  // Taps along like a typewriter, leaves a line behind, and swings back.
  writing: {
    attitude: {
      scale: 0.84,
      x: -9,
      y: -2,
      pitch: 14,
      gazeY: 0.75,
      gazeX: 0.3,
      yaw: 6,
      open: 0.84,
    },
    mark: "trail",
    isSided: true,
    moves: [
      {
        length: 1750,
        x: [0, 0, 1330, 18, 1420, 18, 1700, 0],
        y: [
          0, 0, 60, -4.4, 130, 0, 190, -3.6, 260, 0, 400, 0, 460, -4.4, 530, 0,
          590, -4, 660, 0, 720, -4.4, 790, 0, 930, 0, 990, -4, 1060, 0, 1120,
          -4.6, 1190, 0, 1250, -4, 1330, 0,
        ],
        roll: [
          0, 0, 130, 4, 260, -3, 530, 4, 660, -3, 790, 4, 1060, -3, 1190, 4,
          1330, 0,
        ],
      },
      {
        length: 1950,
        x: [0, 0, 640, 9, 1050, 9, 1500, 18, 1600, 18, 1880, 0],
        y: [
          0, 0, 60, -4.4, 130, 0, 190, -3.6, 260, 0, 320, -4.4, 390, 0, 510, 0,
          570, -4, 640, 0, 1050, 0, 1110, -4.4, 1180, 0, 1240, -4.4, 1310, 0,
          1370, -4.4, 1500, 0,
        ],
        pitch: [640, 0, 800, -22, 1000, -22, 1120, 0],
        gazeY: [640, 0, 700, -1.3, 1000, -1.3, 1080, 0],
        open: [640, 0, 760, 0.24, 1000, 0.24, 1100, 0],
        roll: [
          0, 0, 130, 4, 260, -3, 390, 4, 640, 0, 800, 6, 1000, 6, 1180, -3,
          1310, 4, 1500, 0,
        ],
      },
    ],
    pause: [120, 420],
    blink: 5200,
  },
  // Turns its silhouette a notch at a time, like a gear, while its eyes stay level.
  working: {
    attitude: { scale: 0.94, open: 0.86, lid: 0.16, brow: 10, pitch: 4 },
    still: { turn: 14, y: -3 },
    moves: [
      {
        length: 1000,
        turn: [120, 0, 420, 1, 1000, 1],
        y: [0, 0, 120, 1, 270, -9, 420, 0],
        squash: [0, 0, 120, 0.14, 270, -0.04, 420, 0.1, 640, 0],
        open: [380, 0, 440, -0.2, 640, 0],
        gazeX: [0, 0, 100, 0.35, 600, 0.35, 700, 0],
        yaw: [0, 0, 270, 9, 640, 0],
      },
      {
        length: 900,
        turn: [80, 0, 340, 1, 900, 1],
        y: [0, 0, 80, 1, 210, -7, 340, 0],
        squash: [0, 0, 80, 0.12, 210, -0.03, 340, 0.1, 560, 0],
      },
      {
        length: 1500,
        turn: [80, 0, 320, 1, 420, 1, 660, 2, 1500, 2],
        y: [0, 0, 80, 1, 200, -7, 320, 0, 420, 0, 540, -11, 660, 0],
        squash: [
          0, 0, 80, 0.12, 200, -0.03, 320, 0.12, 420, 0.1, 540, -0.05, 660,
          0.14, 900, 0,
        ],
        open: [900, 0, 1000, 0.2, 1300, 0.2, 1450, 0],
        lid: [880, 0, 980, -0.1, 1300, -0.1, 1450, 0],
      },
    ],
    pause: [40, 260],
    blink: 4600,
  },
  // The whole body is the mouth: it stretches with every syllable.
  speaking: {
    attitude: { ...ASIDE, scale: 0.9, open: 1.02 },
    mark: "voice",
    isSided: true,
    hasVoice: true,
    moves: [
      {
        length: 2300,
        roll: [0, 0, 340, 6, 1500, 6, 1900, 0],
        yaw: [0, 0, 340, 12, 1500, 12, 1900, 0],
        gazeX: [0, 0, 100, 0.25, 1500, 0.25, 1600, 0],
      },
      {
        length: 1900,
        roll: [0, 0, 340, -5, 1300, -5, 1700, 0],
        pitch: [0, 0, 200, 8, 460, 0, 760, 7, 1000, 0],
        gazeX: [0, 0, 100, -0.6, 620, -0.6, 720, 0],
      },
      {
        length: 1500,
        y: [200, 0, 360, -4, 520, 0],
        open: [160, 0, 320, 0.2, 900, 0.2, 1200, 0],
        pitch: [160, 0, 360, -9, 900, -9, 1300, 0],
      },
    ],
    pause: [100, 700],
    blink: 2300,
  },
  // Keeps a ball in the air until there is something to do.
  waiting: {
    attitude: { scale: 0.72, gazeY: -0.55, pitch: -10, size: 1.1 },
    mark: "ball",
    moves: [
      {
        length: 3520,
        squash: [
          0, 0.1, 150, 0, 790, 0, 880, 0.1, 1030, 0, 1670, 0, 1760, 0.1, 1910,
          0, 2550, 0, 2640, 0.1, 2790, 0, 3430, 0, 3520, 0.1,
        ],
        gazeY: [
          0, 0.75, 440, -0.45, 880, 0.75, 1320, -0.45, 1760, 0.75, 2200, -0.45,
          2640, 0.75, 3080, -0.45, 3520, 0.75,
        ],
        pitch: [
          0, 6, 440, -6, 880, 6, 1320, -6, 1760, 6, 2200, -6, 2640, 6, 3080, -6,
          3520, 6,
        ],
        y: [0, 0, 70, 1.5, 200, 0, 700, 0, 800, -3, 880, 0, 1700, 0, 1760, 0],
        roll: [0, 0, 880, 5, 1760, 0, 2640, -5, 3520, 0],
      },
    ],
    pause: [0, 0],
    blink: 4400,
  },
  // Sinks, breathes slowly, and twitches in a dream.
  sleeping: {
    attitude: { ...ASIDE, squash: 0.13, roll: -5, pitch: 8, y: 2 },
    glyph: "sleep",
    mark: "sleep",
    isSided: true,
    moves: [
      {
        length: 2400,
        roll: [0, 0, 260, 5, 420, 3, 1900, 3, 2400, 0],
        squash: [0, 0, 200, -0.05, 420, 0.04, 800, 0],
      },
      {
        length: 1600,
        x: [0, 0, 90, -1.5, 180, 1.5, 270, -1, 360, 0],
        open: [0, 0, 120, 0.5, 700, 0],
      },
    ],
    pause: [3600, 7000],
    blink: 0,
    breath: [0.055, 3900],
  },
  // Tips its head and raises one eye. It needs an answer.
  questioning: {
    attitude: {
      ...ASIDE,
      roll: -13,
      yaw: 7,
      gazeX: 0.15,
      openSkew: -0.2,
      liftSkew: 1.6,
      open: 1.02,
    },
    mark: "question",
    isSided: true,
    moves: [
      {
        length: 2100,
        roll: [0, 0, 160, -4, 460, 20, 1500, 20, 1900, 0],
        y: [0, 0, 160, 1, 320, -5, 460, 0],
        openSkew: [200, 0, 440, 0.36, 1500, 0.36, 1800, 0],
        liftSkew: [200, 0, 440, -3.2, 1500, -3.2, 1800, 0],
        yaw: [160, 0, 460, -10, 1500, -10, 1900, 0],
      },
      {
        length: 1500,
        y: [0, 0, 110, 1.4, 270, -8, 430, 0, 520, 0, 640, -4, 760, 0],
        squash: [0, 0, 110, 0.12, 270, -0.08, 430, 0.1, 700, 0],
        open: [100, 0, 270, 0.22, 900, 0.22, 1200, 0],
      },
    ],
    pause: [900, 1700],
    blink: 2700,
  },
  // Stands on its toes and makes big eyes until someone says yes or no.
  "awaiting-permission": {
    attitude: {
      ...ASIDE,
      squash: -0.06,
      pitch: -5,
      size: 1.06,
      glint: 1,
      y: 2,
    },
    glyph: "round",
    mark: "alert",
    isSided: true,
    moves: [
      {
        length: 1500,
        y: [0, 0, 120, 1.5, 290, -13, 460, 0, 540, 0, 680, -8, 820, 0],
        squash: [
          0, 0, 120, 0.18, 290, -0.08, 460, 0.16, 540, 0.12, 680, -0.06, 820,
          0.12, 1100, 0,
        ],
        gazeY: [120, 0, 290, -0.3, 820, 0],
      },
      {
        length: 1900,
        roll: [0, 0, 300, 9, 1400, 9, 1800, 0],
        size: [200, 0, 420, 0.14, 1400, 0.14, 1700, 0],
        pitch: [0, 0, 300, -5, 1400, -5, 1800, 0],
      },
      {
        length: 1300,
        x: [0, 0, 90, -2.4, 210, 2.4, 330, -2.4, 450, 2.4, 580, 0],
        roll: [0, 0, 90, -5, 210, 5, 330, -5, 450, 5, 600, 0],
      },
    ],
    pause: [500, 1300],
    blink: 2400,
  },
  happy: {
    attitude: { squash: 0.03, blush: 1, roll: 3, pitch: -4 },
    glyph: "smile",
    moves: [
      {
        length: 1500,
        roll: [0, 0, 260, -10, 620, 6, 980, -10, 1400, 0],
        x: [0, 0, 260, -3, 620, 3, 980, -3, 1400, 0],
        y: [0, 0, 130, -4, 260, 0, 440, -4, 620, 0, 800, -4, 980, 0],
        squash: [
          260, 0, 320, 0.08, 440, -0.03, 620, 0, 680, 0.08, 800, -0.03, 980, 0,
          1040, 0.08, 1300, 0,
        ],
      },
      {
        length: 1300,
        y: [0, 0, 130, 1.4, 330, -12, 530, 0],
        squash: [0, 0, 130, 0.16, 330, -0.05, 530, 0.15, 800, 0],
        roll: [130, 0, 330, -8, 700, 0],
      },
      {
        length: 1900,
        glyph: [0, "smile", 200, "eye", 1400, "smile"],
        pitch: [0, 0, 300, 5, 1300, 5, 1700, 0],
        open: [200, 0, 400, 0.12, 1300, 0.12, 1500, 0],
      },
    ],
    pause: [500, 1500],
    blink: 0,
    breath: [0.022, 2600],
  },
  // Leaps, spins and throws small copies of itself.
  celebrating: {
    attitude: { ...ASIDE, x: 0, y: 3, blush: 1, pitch: -8 },
    glyph: "star",
    mark: "confetti",
    isOrdered: true,
    moves: [
      {
        length: 1700,
        y: [0, 0, 160, 2, 440, -20, 720, 0, 860, 0, 980, -6, 1100, 0],
        spin: [160, 0, 700, 1, 1700, 1],
        squash: [0, 0, 160, 0.24, 440, -0.06, 720, 0.2, 1000, 0],
        size: [160, 0, 440, 0.2, 900, 0],
        roll: [160, 0, 440, 8, 720, 0],
      },
      {
        length: 1500,
        x: [0, 0, 220, -7, 480, -7, 700, 7, 960, 7, 1200, 0],
        y: [
          0, 0, 110, -8, 220, 0, 480, 0, 590, -8, 700, 0, 960, 0, 1080, -8,
          1200, 0,
        ],
        roll: [0, 0, 220, -14, 480, -14, 700, 14, 960, 14, 1200, 0],
        squash: [
          220, 0, 280, 0.14, 480, 0, 700, 0, 760, 0.14, 960, 0, 1200, 0, 1260,
          0.12, 1500, 0,
        ],
      },
    ],
    pause: [60, 240],
    blink: 0,
  },
  sad: {
    attitude: {
      squash: 0.09,
      pitch: 14,
      gazeY: 0.45,
      lid: 0.3,
      brow: -25,
      y: 1,
      size: 1.12,
    },
    glyph: "soft",
    moves: [
      {
        length: 2800,
        squash: [0, 0, 700, -0.07, 1000, -0.07, 1700, 0.08, 2600, 0],
        pitch: [0, 0, 700, -7, 1000, -7, 1700, 6, 2600, 0],
        gazeY: [600, 0, 800, -0.3, 1100, -0.3, 1500, 0.3, 2400, 0],
        lid: [600, 0, 900, -0.06, 1500, 0.14, 2400, 0],
      },
      {
        length: 2700,
        gazeX: [0, 0, 220, 0.7, 2000, 0.7, 2220, 0],
        yaw: [100, 0, 800, 22, 2000, 22, 2600, 0],
        roll: [100, 0, 800, 7, 2000, 7, 2600, 0],
      },
      {
        length: 1500,
        y: [0, 0, 110, -1.6, 220, 0, 420, 0, 530, -1.6, 640, 0],
        squash: [
          0, 0, 110, -0.05, 220, 0.03, 420, 0, 530, -0.05, 640, 0.03, 900, 0,
        ],
      },
    ],
    pause: [600, 1700],
    blink: 3000,
    breath: [0.02, 4800],
  },
  // Knocked out of true. It glitches now and then until someone helps.
  error: {
    attitude: { roll: -7, squash: 0.05, y: 1, pitch: 5 },
    glyph: "cross",
    moves: [
      {
        length: 760,
        x: [0, 0, 50, -4, 110, 4, 170, -3, 230, 3, 300, 0],
        lean: [0, 0, 50, 9, 110, -9, 170, 7, 230, -5, 320, 0],
        roll: [0, 0, 300, 5, 700, 0],
        open: [0, 0, 60, -0.4, 120, 0, 180, -0.3, 260, 0],
      },
      {
        length: 2300,
        roll: [0, 0, 500, 13, 1100, -4, 1700, 9, 2300, 0],
        squash: [0, 0, 500, 0.05, 1100, -0.01, 1700, 0.05, 2300, 0],
        x: [0, 0, 500, 2.6, 1100, -2.6, 1700, 2, 2300, 0],
      },
      {
        length: 1500,
        y: [0, 0, 160, -3, 300, 0],
        squash: [0, 0, 160, -0.07, 300, 0.12, 800, 0.05, 1400, 0],
      },
    ],
    pause: [500, 1400],
    blink: 0,
  },
  // Its heart beats, and now and then it turns into one.
  love: {
    attitude: { ...ASIDE, x: -3, blush: 1, pitch: -5, spread: 1 },
    glyph: "heart",
    mark: "hearts",
    moves: [
      {
        length: 1500,
        size: [0, 0, 110, 0.22, 230, 0.04, 350, 0.24, 640, 0],
        squash: [0, 0, 110, -0.05, 230, 0.05, 350, -0.05, 560, 0.05, 800, 0],
        roll: [0, 0, 700, 7, 1500, 0],
      },
      {
        length: 2300,
        borrow: ["heart", 100, 1800],
        size: [
          160, 0, 270, 0.18, 390, 0, 510, 0.18, 700, 0, 1000, 0, 1110, 0.18,
          1230, 0, 1350, 0.18, 1600, 0,
        ],
        y: [0, 0, 110, 1, 260, -7, 420, 0],
        squash: [0, 0, 110, 0.14, 260, -0.08, 420, 0.1, 640, 0],
      },
      {
        length: 1700,
        roll: [0, 0, 420, -10, 850, 8, 1300, -6, 1700, 0],
        x: [0, 0, 420, -3, 850, 3, 1300, -2, 1700, 0],
      },
    ],
    pause: [100, 500],
    blink: 0,
  },
  laughing: {
    attitude: { pitch: -10, blush: 1, roll: 4 },
    glyph: "squint",
    moves: [
      {
        length: 1440,
        y: [
          0, 0, 80, -4, 160, 0, 240, -4, 320, 0, 400, -4, 480, 0, 560, -4, 640,
          0, 720, -3, 800, 0,
        ],
        squash: [
          0, 0, 80, -0.03, 160, 0.09, 240, -0.03, 320, 0.09, 400, -0.03, 480,
          0.09, 560, -0.03, 640, 0.09, 720, -0.02, 800, 0.08, 1100, 0,
        ],
        roll: [0, 0, 400, -10, 900, 5, 1440, 0],
        pitch: [0, 0, 700, -8, 1440, 0],
      },
      {
        length: 1300,
        pitch: [0, 0, 260, 20, 900, 18, 1300, 0],
        y: [
          260, 0, 330, 2, 400, 0, 470, 2, 540, 0, 610, 2, 680, 0, 750, 2, 820,
          0,
        ],
        squash: [0, 0, 260, 0.12, 900, 0.1, 1300, 0],
      },
    ],
    pause: [60, 380],
    blink: 0,
  },
  // Chest out, chin up, eyes shut.
  proud: {
    attitude: { ...ASIDE, x: -2, squash: -0.07, pitch: -14, roll: -4, y: 2 },
    glyph: "smile",
    mark: "sparkle",
    isSided: true,
    moves: [
      {
        length: 2300,
        pitch: [0, 0, 500, -9, 1500, -9, 2100, 0],
        squash: [0, 0, 500, -0.06, 1500, -0.06, 1900, 0.05, 2300, 0],
        roll: [0, 0, 500, 9, 1500, 9, 2100, 0],
      },
      {
        length: 1700,
        yaw: [0, 0, 360, -20, 760, -20, 1200, 20, 1400, 20, 1700, 0],
        roll: [0, 0, 360, -4, 760, -4, 1200, 8, 1400, 8, 1700, 0],
      },
    ],
    pause: [500, 1200],
    blink: 0,
    breath: [0.025, 3400],
  },
  surprised: {
    attitude: { squash: -0.05, size: 1.14, pitch: -6, spread: 0.8 },
    glyph: "round",
    still: { shape: "burst" },
    moves: [
      {
        length: 1500,
        borrow: ["burst", 0, 620],
        x: [0, 0, 60, -1, 120, 1, 180, -1, 240, 1, 300, -0.6, 360, 0],
        size: [0, 0, 160, 0.12, 700, 0.12, 1100, 0],
      },
      {
        length: 1600,
        gazeX: [0, 0, 80, -0.7, 460, -0.7, 540, 0.7, 960, 0.7, 1040, 0],
        yaw: [40, 0, 300, -12, 500, -12, 800, 12, 1000, 12, 1300, 0],
      },
    ],
    pause: [700, 1600],
    blink: 2600,
  },
  // One small eye, one large, and they can't agree which.
  confused: {
    attitude: {
      roll: -10,
      openSkew: 0.34,
      wideSkew: 0.24,
      liftSkew: -1.6,
      yaw: -6,
    },
    isSided: true,
    moves: [
      {
        length: 2300,
        roll: [0, 0, 420, 21, 1700, 21, 2100, 0],
        openSkew: [140, 0, 380, -0.68, 1700, -0.68, 2000, 0],
        wideSkew: [140, 0, 380, -0.48, 1700, -0.48, 2000, 0],
        liftSkew: [140, 0, 380, 3.2, 1700, 3.2, 2000, 0],
        yaw: [0, 0, 420, 12, 1700, 12, 2100, 0],
      },
      {
        length: 1600,
        yaw: [0, 0, 200, -16, 460, 18, 720, -14, 980, 8, 1240, 0],
        gazeX: [0, 0, 160, -0.5, 420, 0.6, 680, -0.5, 940, 0.2, 1200, 0],
        open: [200, 0, 300, -0.9, 420, 0, 520, 0, 620, -0.9, 740, 0],
      },
    ],
    pause: [500, 1200],
    blink: 2400,
  },
  skeptical: {
    attitude: {
      yaw: -14,
      roll: -5,
      lid: 0.27,
      lidSkew: 0.24,
      brow: 8,
      gazeX: 0.45,
      openSkew: -0.1,
    },
    glyph: "soft",
    isSided: true,
    moves: [
      {
        length: 2400,
        lid: [0, 0, 400, 0.1, 1700, 0.1, 2100, 0],
        pitch: [0, 0, 500, 8, 1700, 8, 2200, 0],
        scale: [0, 0, 500, 0.05, 1700, 0.05, 2200, 0],
        roll: [0, 0, 500, -4, 1700, -4, 2200, 0],
      },
      {
        length: 2100,
        yaw: [0, 0, 420, 30, 1500, 30, 1950, 0],
        gazeX: [0, 0, 120, -0.9, 1500, -0.9, 1620, 0],
        roll: [0, 0, 420, 9, 1500, 9, 1950, 0],
      },
    ],
    pause: [500, 1300],
    blink: 3600,
  },
  bored: {
    attitude: { lid: 0.5, squash: 0.08, roll: 5, y: 1, gazeY: 0.1 },
    glyph: "soft",
    moves: [
      {
        length: 2900,
        gazeX: [
          0, 0, 300, -0.8, 800, -0.6, 1300, 0, 1800, 0.6, 2300, 0.8, 2700, 0,
        ],
        gazeY: [
          0, 0, 300, 0, 800, -0.9, 1300, -1.1, 1800, -0.9, 2300, 0, 2700, 0,
        ],
        pitch: [200, 0, 1300, -12, 2500, 0],
        yaw: [200, 0, 700, -10, 2000, 10, 2700, 0],
        lid: [200, 0, 700, -0.16, 2000, -0.16, 2700, 0],
      },
      {
        length: 2700,
        squash: [0, 0, 600, -0.09, 900, -0.09, 1700, 0.09, 2600, 0],
        open: [500, 0, 700, -0.3, 1600, -0.2, 2400, 0],
        lean: [900, 0, 1700, 5, 2600, 0],
        roll: [900, 0, 1700, 6, 2600, 0],
      },
    ],
    pause: [500, 1500],
    blink: 3400,
    breath: [0.02, 4800],
  },
  // Turns away and steals a look.
  shy: {
    attitude: {
      scale: 0.9,
      y: 1,
      yaw: -22,
      pitch: 13,
      roll: 8,
      gazeX: -0.6,
      gazeY: 0.55,
      open: 0.82,
      blush: 1.5,
    },
    isSided: true,
    moves: [
      {
        length: 1900,
        gazeX: [0, 0, 120, 1.1, 900, 1.1, 1000, 0],
        gazeY: [0, 0, 120, -0.8, 900, -0.8, 1000, 0],
        open: [100, 0, 220, 0.24, 860, 0.24, 960, -0.6, 1300, 0],
        squash: [900, 0, 1100, 0.08, 1600, 0],
        yaw: [100, 0, 500, 10, 900, 10, 1300, 0],
      },
      {
        length: 1700,
        x: [0, 0, 200, 2.4, 480, -2.4, 760, 2.4, 1040, -1.6, 1300, 0],
        roll: [0, 0, 200, 6, 480, -5, 760, 6, 1040, -3, 1300, 0],
        lean: [0, 0, 200, -5, 480, 5, 760, -5, 1040, 3, 1300, 0],
      },
    ],
    pause: [600, 1500],
    blink: 2400,
  },
  // Small, stiff and shaking.
  scared: {
    attitude: {
      scale: 0.86,
      x: -1,
      y: 2,
      squash: 0.05,
      pitch: -4,
      spread: -1,
    },
    glyph: "dot",
    mark: "sweat",
    isSided: true,
    moves: [
      {
        length: 1200,
        x: tremble(24, 1.1),
        gazeX: [0, 0, 70, -0.8, 520, -0.8, 590, 0.8, 1100, 0.8, 1180, 0],
        yaw: [40, 0, 260, -14, 540, -14, 820, 14, 1100, 14, 1200, 0],
      },
      {
        length: 900,
        x: tremble(16, 0.9),
        squash: [0, 0, 120, 0.12, 700, 0.1, 900, 0],
        scale: [0, 0, 120, -0.05, 700, -0.05, 900, 0],
      },
    ],
    pause: [60, 400],
    blink: 1900,
  },
  // Swells and lets off steam.
  angry: {
    attitude: {
      ...ASIDE,
      x: 0,
      y: 3,
      pitch: 7,
      lid: 0.32,
      brow: 25,
      spread: -0.6,
    },
    glyph: "soft",
    mark: "steam",
    moves: [
      {
        length: 1500,
        squash: [0, 0, 220, -0.08, 300, -0.08, 390, 0.14, 900, 0],
        scale: [0, 0, 220, 0.05, 300, 0.05, 390, 0, 900, 0],
        x: tremble(9, 0.9),
        pitch: [300, 0, 420, 9, 900, 0],
      },
      {
        length: 1700,
        yaw: [500, 0, 660, -14, 880, 14, 1100, -10, 1320, 0],
        squash: [0, 0, 220, -0.05, 300, -0.05, 390, 0.1, 900, 0],
      },
    ],
    pause: [0, 300],
    blink: 4200,
  },
}

/** Played once over whatever the state is doing. "blink" only closes the eyes. */
export const BOT_FACE_GESTURE_MOVES: Record<
  Exclude<BotFaceGesture, "blink">,
  BotFaceMove
> = {
  nod: {
    length: 900,
    pitch: [0, 0, 140, 32, 330, -10, 520, 24, 800, 0],
    y: [0, 0, 140, 3.5, 330, -2, 520, 2.5, 800, 0],
  },
  shake: {
    length: 900,
    yaw: [0, 0, 120, -36, 310, 38, 500, -30, 690, 18, 860, 0],
    gazeX: [0, 0, 80, -0.4, 270, 0.4, 460, -0.3, 700, 0],
  },
  wink: {
    length: 900,
    glyph: [0, ["eye", "smile"], 620, "eye"],
    roll: [0, 0, 160, 9, 600, 9, 860, 0],
    y: [0, 0, 120, -3, 260, 0],
  },
  hop: {
    length: 900,
    y: [0, 0, 120, 1.5, 330, -16, 540, 0],
    squash: [0, 0, 120, 0.2, 330, -0.05, 540, 0.18, 820, 0],
  },
  spin: {
    length: 1000,
    spin: [100, 0, 640, 1, 1000, 1],
    y: [0, 0, 110, 1.5, 360, -12, 610, 0],
    squash: [0, 0, 110, 0.18, 360, -0.08, 610, 0.14, 860, 0],
  },
  wiggle: {
    length: 900,
    roll: [0, 0, 100, -20, 240, 22, 380, -20, 520, 15, 700, 0],
    x: [0, 0, 100, -3, 240, 3, 380, -3, 520, 2, 700, 0],
  },
  greet: {
    length: 1700,
    glyph: [0, "eye", 160, "smile", 1450, "eye"],
    y: [0, 0, 120, 1.5, 330, -14, 540, 0],
    squash: [0, 0, 120, 0.2, 330, -0.05, 540, 0.16, 760, 0],
    roll: [480, 0, 640, -13, 820, 13, 1000, -13, 1180, 11, 1360, 0],
  },
  squish: {
    length: 620,
    glyph: [0, "squint", 300, "eye"],
    squash: [0, 0, 80, 0.26, 620, 0],
  },
  startle: {
    length: 900,
    glyph: [0, "round", 700, "eye"],
    y: [0, 0, 110, -10, 260, 0],
    squash: [0, 0, 100, -0.14, 260, 0.1, 500, 0],
    size: [0, 0, 100, 0.3, 600, 0.2, 860, 0],
  },
  dizzy: {
    length: 2200,
    glyph: [0, "cross", 1850, "eye"],
    tilt: [0, 0, 1850, 720, 2200, 720],
    roll: [0, 0, 260, 13, 620, -13, 980, 11, 1340, -9, 1700, 5, 2100, 0],
    x: [0, 0, 260, 3, 620, -3, 980, 3, 1340, -2, 1700, 1, 2100, 0],
    squash: [0, 0, 260, 0.08, 1700, 0.06, 2100, 0],
  },
}

// How a state begins, by what it was before.
const SHIFT: BotFaceMove = {
  length: 420,
  squash: [0, 0, 110, 0.09, 240, -0.05, 420, 0],
  y: [60, 0, 190, -3, 320, 0],
}
const WAKE: BotFaceMove = {
  length: 1650,
  glyph: [0, "sleep", 380, "eye"],
  squash: [0, 0, 260, 0.06, 700, -0.15, 1050, -0.12, 1300, 0.08, 1600, 0],
  open: [
    380, -0.6, 620, -0.75, 1000, -0.7, 1120, 0.2, 1250, -0.8, 1380, 0.1, 1600,
    0,
  ],
  roll: [260, 0, 700, 7, 1050, -5, 1600, 0],
}
const DOZE: BotFaceMove = {
  length: 1700,
  glyph: [0, "eye", 1250, "sleep"],
  squash: [0, 0, 500, -0.13, 850, -0.11, 1400, 0.05, 1700, 0],
  open: [0, 0, 400, -0.7, 850, -0.75, 1250, -0.8, 1300, 0],
  pitch: [0, 0, 500, -22, 850, -20, 1400, 0],
  size: [0, 0, 500, 0.05, 1300, 0],
}
const EXHALE: BotFaceMove = {
  length: 1200,
  squash: [0, 0, 320, -0.07, 760, 0.07, 1200, 0],
  open: [380, 0, 520, -0.75, 760, -0.6, 900, 0],
}
const PERK: BotFaceMove = {
  length: 900,
  y: [0, 0, 110, 1.5, 300, -13, 490, 0],
  squash: [0, 0, 110, 0.18, 300, -0.1, 490, 0.15, 800, 0],
  size: [110, 0, 260, 0.2, 700, 0],
}
const REJOICE: BotFaceMove = {
  length: 1250,
  glyph: [0, "eye", 180, "smile"],
  y: [0, 0, 140, 2, 390, -16, 640, 0, 760, 0, 870, -4, 980, 0],
  squash: [0, 0, 140, 0.24, 390, -0.05, 640, 0.2, 900, 0],
  spin: [140, 0, 620, 1, 1250, 1],
}
const RECOIL: BotFaceMove = {
  length: 1000,
  glyph: [0, "round", 220, "cross"],
  x: [0, 0, 80, -8, 170, 6, 260, -5, 350, 4, 440, -2, 560, 0],
  roll: [0, 0, 80, -9, 200, 6, 330, -5, 560, 0],
  squash: [0, 0, 70, -0.1, 200, 0.1, 600, 0],
  size: [0, 0, 60, 0.3, 220, 0],
}
const AGREE: BotFaceMove = {
  length: 820,
  glyph: [0, "smile", 520, "eye"],
  pitch: [0, 0, 140, 30, 320, -8, 500, 20, 800, 0],
  y: [0, 0, 140, 3.4, 320, -1.4, 500, 2.2, 800, 0],
}
const DROOP: BotFaceMove = {
  length: 1100,
  squash: [0, 0, 200, -0.06, 640, 0.09, 1100, 0],
  y: [0, 0, 200, -2, 420, 0],
  pitch: [0, 0, 200, -12, 640, 6, 1100, 0],
}
const JUMP: BotFaceMove = {
  length: 900,
  glyph: [0, "round"],
  borrow: ["burst", 0, 640],
  y: [0, 0, 130, -11, 300, 0],
  size: [0, 0, 90, 0.35, 500, 0.1, 800, 0],
  squash: [0, 0, 130, -0.07, 300, 0.12, 560, 0],
}
const FLINCH: BotFaceMove = { ...JUMP, glyph: [0, "dot"], borrow: undefined }
const BRISTLE: BotFaceMove = {
  length: 900,
  scale: [0, 0, 260, 0.07, 620, 0.05, 900, 0],
  squash: [0, 0, 120, 0.12, 300, -0.1, 620, -0.06, 720, 0.12, 900, 0],
  x: tremble(9, 1.2, 260),
}

const ENTRANCES: Partial<Record<BotFaceState, BotFaceMove>> = {
  idle: EXHALE,
  error: RECOIL,
  sleeping: DOZE,
  questioning: PERK,
  "awaiting-permission": PERK,
  happy: REJOICE,
  celebrating: REJOICE,
  proud: REJOICE,
  love: REJOICE,
  laughing: PERK,
  sad: DROOP,
  bored: DROOP,
  shy: DROOP,
  surprised: JUMP,
  scared: FLINCH,
  angry: BRISTLE,
}

export function getBotFaceEntrance(from: BotFaceState, to: BotFaceState) {
  "worklet"
  const entrance = ENTRANCES[to]
  if (entrance && to === "error") return entrance
  if (from === "sleeping") return WAKE
  // An answer was given: it nods and gets on with it.
  if (!entrance && (from === "questioning" || from === "awaiting-permission"))
    return AGREE
  return entrance ?? SHIFT
}
