// Drives one face. Moves set targets and springs chase them, each part of the
// body at its own pace: the eyes arrive first, the head follows, and the soft
// parts settle last. Whatever interrupts it, every value keeps its speed.
import {
  BOT_FACE_ACTS,
  BOT_FACE_CHANNELS,
  BOT_FACE_GESTURE_MOVES,
  type BotFaceChannel,
  type BotFaceGesture,
  type BotFaceMove,
  type BotFacePose,
  type BotFaceState,
  getBotFaceEntrance,
} from "./bot-face-acting"
import {
  type BotFaceBuild,
  type BotFaceOutline,
  getBotFaceOutline,
  getBotFaceOutlineContour,
  getBotFaceSpring,
  getBotFaceTransform,
  wrapBotFaceContour,
} from "./bot-face-body"
import { getContourPath, getPillContour } from "./bot-face-contour"
import {
  type BotFaceEyeMorph,
  type BotFaceGlyph,
  createBotFaceEyeMorph,
  getBotFaceEyeContour,
  stepBotFaceEyeMorph,
} from "./bot-face-eye-morph"
import { type BotFaceMark, getBotFaceMarkPath } from "./bot-face-marks"
import {
  type BotFaceEyes,
  type BotFaceGaze,
  type BotFaceShape,
} from "./bot-face-model"

export { BOT_FACE_STATES, BOT_FACE_GESTURES } from "./bot-face-acting"
export type { BotFaceGesture, BotFacePose, BotFaceState }

// Cycles a second, and how much of a swing is damped away.
const SPRINGS: {
  frequency: number
  damping: number
  channels: BotFaceChannel[]
}[] = [
  { frequency: 11, damping: 0.9, channels: ["gazeX", "gazeY"] },
  { frequency: 9, damping: 0.85, channels: ["lid", "lidSkew", "brow"] },
  {
    frequency: 7,
    damping: 0.68,
    channels: [
      "size",
      "open",
      "openSkew",
      "wide",
      "wideSkew",
      "lift",
      "liftSkew",
      "spread",
      "glint",
      "tilt",
    ],
  },
  { frequency: 10, damping: 0.9, channels: ["x", "y"] },
  {
    frequency: 4.4,
    damping: 0.72,
    channels: ["roll", "yaw", "pitch", "scale", "blush"],
  },
  { frequency: 3.8, damping: 0.58, channels: ["turn"] },
  { frequency: 4.4, damping: 0.4, channels: ["squash"] },
  { frequency: 3.4, damping: 0.38, channels: ["lean"] },
]
/** Flip when a move is played mirrored. */
const SIDEWAYS: BotFaceChannel[] = [
  "x",
  "roll",
  "yaw",
  "turn",
  "lean",
  "gazeX",
  "openSkew",
  "wideSkew",
  "liftSkew",
  "lidSkew",
]
/** Grow and shrink with the face's energy. The eyes always read. */
const BODILY: BotFaceChannel[] = [
  "x",
  "y",
  "roll",
  "yaw",
  "pitch",
  "squash",
  "lean",
  "scale",
]
/** What the eyes' outlines depend on. While these hold still, so do the eyes. */
const EYE_CHANNELS: BotFaceChannel[] = [
  "yaw",
  "pitch",
  "gazeX",
  "gazeY",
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
]
/** How long a new move takes over the targets of the one before. */
const HANDOVER = 170
const BLINK = 240

export type BotFaceEnergy = "calm" | "default" | "playful"
export const BOT_FACE_ENERGY: Record<BotFaceEnergy, number> = {
  calm: 0.55,
  default: 1,
  playful: 1.35,
}

/** How fast a face lives, from the look's move and settle timings. */
export function getBotFacePace(move: number, settle: number) {
  "worklet"
  return Math.min(1.6, Math.max(0.6, 630 / Math.max(1, move + settle)))
}

/** A face's own silhouette, and the ones a state may borrow. */
export type BotFaceFigure = {
  shape: BotFaceShape
  eyes: BotFaceEyes
  outlines: Partial<Record<BotFaceShape, BotFaceOutline>>
}

/** Traces a silhouette once and keeps it. Call it on the JS thread. */
export function getBotFaceFigure(
  shape: BotFaceShape,
  eyes: BotFaceEyes
): BotFaceFigure {
  return {
    shape,
    eyes,
    outlines: {
      heart: getBotFaceOutline("heart"),
      burst: getBotFaceOutline("burst"),
      [shape]: getBotFaceOutline(shape),
    },
  }
}

export type BotFaceInput = {
  state: BotFaceState
  figure: BotFaceFigure
  /** How far the body acts, 1 for the default. */
  energy: number
  blink: boolean
  /** Where to look, -1 to 1 on each axis; null leaves it to the state. */
  attention: BotFaceGaze | null
  /** How loud the voice is, 0 to 1; null makes one up while speaking. */
  level: number | null
  isPressed: boolean
}

type Playing = { move: BotFaceMove; time: number; mirror: 1 | -1 }

export type BotFaceMotion = {
  state: BotFaceState
  pose: BotFacePose
  velocity: BotFacePose
  target: BotFacePose
  /** The targets a new move takes over from, and how far it has. */
  before: BotFacePose | null
  handover: number
  /** Milliseconds since the face appeared, and in this state. */
  clock: number
  elapsed: number
  /** Breaths taken. Each face has its own pace, so a group never breathes as one. */
  breaths: number
  breathing: number
  seed: number
  playing: Playing | null
  gesture: Playing | null
  lastMove: number
  pause: number
  moveCount: number
  blinkAt: number
  hasBlinkedTwice: boolean
  eyes: [BotFaceEyeMorph, BotFaceEyeMorph]
  mark: BotFaceMark | null
  markAmount: number
  markTime: number
  voice: number
  /** The silhouette as it stands, on its way to `shape`. */
  shape: BotFaceShape
  form: BotFaceBuild
  radii: number[]
  radiiVelocity: number[]
  isShapeSettled: boolean
  pokes: number
  drawn: { values: number[]; eyes: BotFaceEyePaths } | null
}

export type BotFaceEyePaths = {
  left: string
  right: string
  /** Light in the eyes, in the body's colour. */
  glints: string
  cheeks: string
}

export type BotFaceFrame = BotFaceEyePaths & {
  /** a, b, c, d and the offset in hundredths of the box, about its middle. */
  body: [number, number, number, number, number, number]
  /** The silhouette, and its own turn in degrees about `middle`. */
  shape: string
  turn: number
  middle: { x: number; y: number }
  cheekOpacity: number
  mark: string
}

function getAttitude(state: BotFaceState): BotFacePose {
  "worklet"
  const pose = {} as BotFacePose
  for (const channel of BOT_FACE_CHANNELS)
    pose[channel] =
      BOT_FACE_ACTS[state].attitude?.[channel] ??
      (channel === "scale" ||
      channel === "size" ||
      channel === "open" ||
      channel === "wide"
        ? 1
        : 0)
  return pose
}

function getGlyphs(
  glyph: BotFaceGlyph | readonly [BotFaceGlyph, BotFaceGlyph]
): readonly [BotFaceGlyph, BotFaceGlyph] {
  "worklet"
  return typeof glyph === "string" ? [glyph, glyph] : glyph
}

/** A face in a state's still pose, with its mark out. It moves on from there. */
export function createBotFaceMotion(
  state: BotFaceState,
  figure: BotFaceFigure,
  seed = 0
): BotFaceMotion {
  "worklet"
  const act = BOT_FACE_ACTS[state]
  const [left, right] = getGlyphs(act.glyph ?? "eye")
  const velocity = {} as BotFacePose
  for (const channel of BOT_FACE_CHANNELS) velocity[channel] = 0
  const { shape = figure.shape, ...still } = act.still ?? {}
  const outline = figure.outlines[shape]!
  return {
    state,
    pose: { ...getAttitude(state), ...still },
    velocity,
    target: getAttitude(state),
    before: null,
    handover: 0,
    clock: 0,
    elapsed: 0,
    breaths: 0,
    breathing: 0.9 + (seed % 21) / 100,
    seed,
    playing: null,
    gesture: null,
    lastMove: -1,
    pause: 400 + (seed % 900),
    moveCount: 0,
    blinkAt: 900 + (seed % 2600),
    hasBlinkedTwice: false,
    eyes: [
      createBotFaceEyeMorph(left, figure.eyes),
      createBotFaceEyeMorph(right, figure.eyes),
    ],
    mark: act.mark ?? null,
    markAmount: 1,
    markTime: 1500,
    voice: act.hasVoice ? 0.8 : 0,
    shape,
    form: { ...outline.form },
    radii: outline.radii.slice(),
    radiiVelocity: outline.radii.map(() => 0),
    isShapeSettled: true,
    pokes: 0,
    drawn: null,
  }
}

/** The next number in the face's own sequence, 0 to 1. */
function getRandom(motion: BotFaceMotion) {
  "worklet"
  motion.seed = (Math.imul(motion.seed, 1103515245) + 12345) & 0x7fffffff
  return ((motion.seed >>> 8) % 4096) / 4096
}

/** A track's value at a time. It eases between keys and never swings past one. */
function readTrack(track: readonly number[], time: number, isThrown: boolean) {
  "worklet"
  const last = track.length - 2
  if (time <= track[0]!) return track[1]!
  if (time >= track[last]!) return track[last + 1]!
  let index = 0
  while (track[index + 2]! < time) index += 2
  const from = track[index + 1]!
  const change = track[index + 3]! - from
  const span = track[index + 2]! - track[index]!
  const along = (time - track[index]!) / span
  // What goes up slows into the top; what comes down speeds into the ground.
  if (isThrown)
    return from + change * (change < 0 ? 1 - (1 - along) ** 2 : along * along)
  const getSlope = (at: number) =>
    at < 0 || at >= last
      ? 0
      : (track[at + 3]! - track[at + 1]!) / (track[at + 2]! - track[at]!)
  const getTangent = (first: number, second: number) =>
    first * second <= 0 ? 0 : (2 * first * second * span) / (first + second)
  const slope = change / span
  const start = getTangent(getSlope(index - 2), slope)
  const end = getTangent(slope, getSlope(index + 2))
  return (
    from +
    change * along * along * (3 - 2 * along) +
    start * along * (1 - along) ** 2 -
    end * along * along * (1 - along)
  )
}

/** What went all the way round looks the same as before, so the count starts over. */
function rewind(motion: BotFaceMotion) {
  "worklet"
  for (const channel of ["turn", "tilt"] as const) {
    const step = channel === "turn" ? motion.form.turn : 360
    const whole = Math.round(motion.target[channel] / step) * step
    motion.target[channel] -= whole
    motion.pose[channel] -= whole
    if (motion.before) motion.before[channel] -= whole
  }
}

/** Lets the next targets take over from the ones the face is chasing now. */
function handOver(motion: BotFaceMotion) {
  "worklet"
  rewind(motion)
  motion.before = { ...motion.target }
  motion.handover = 0
}

function playMove(motion: BotFaceMotion, move: BotFaceMove) {
  "worklet"
  handOver(motion)
  motion.moveCount += 1
  motion.playing = {
    move,
    time: 0,
    mirror:
      BOT_FACE_ACTS[motion.state].isSided || getRandom(motion) < 0.5 ? 1 : -1,
  }
}

/** Plays a gesture at once. What the state was doing makes way for it. */
export function playBotFaceGesture(
  motion: BotFaceMotion,
  gesture: BotFaceGesture
) {
  "worklet"
  if (gesture === "blink") {
    motion.blinkAt = motion.clock
    return
  }
  const move = BOT_FACE_GESTURE_MOVES[gesture]
  handOver(motion)
  motion.playing = null
  motion.pause = 300
  motion.gesture = { move, time: 0, mirror: 1 }
  motion.blinkAt = Math.max(motion.blinkAt, motion.clock + move.length)
}

/** A press squeezes the face. Four in a hurry make it dizzy. */
export function pokeBotFace(motion: BotFaceMotion) {
  "worklet"
  motion.pokes += 1
  // Each one wears off within a second.
  if (motion.pokes <= 3) return
  motion.pokes = 0
  playBotFaceGesture(motion, "dizzy")
}

/** Whether a state moves with the loudness of a voice. */
export function hasBotFaceVoice(state: BotFaceState) {
  return BOT_FACE_ACTS[state].hasVoice === true
}

/** A voice nobody measured: uneven syllables, grouped in phrases. */
function getSpeech(time: number) {
  "worklet"
  const getNoise = (index: number) => {
    const value = Math.sin(index * 127.1 + 11.7) * 43758.5453
    return value - Math.floor(value)
  }
  const phrase = Math.floor(time / 1900)
  if (time - phrase * 1900 > 1500 + 300 * getNoise(phrase)) return 0
  const syllable = Math.floor(time / 165)
  return (
    (0.3 + 0.7 * getNoise(syllable + 40)) *
    Math.sin((Math.PI * (time % 165)) / 165) ** 0.7
  )
}

/** Adds what a move does at its current time to a pose. */
function addMove(
  pose: BotFacePose,
  { move, time, mirror }: Playing,
  energy: number,
  step: number
) {
  "worklet"
  for (const channel of BOT_FACE_CHANNELS) {
    const track = move[channel]
    if (!track) continue
    let value = readTrack(track, time, channel === "y")
    if (SIDEWAYS.includes(channel)) value *= mirror
    if (BODILY.includes(channel)) value *= energy
    if (channel !== "turn") pose[channel] += value
    // One without a symmetry to turn by rocks out and back instead.
    else pose.turn += step < 360 ? value * step : 28 * Math.sin(Math.PI * value)
  }
  if (move.spin) pose.turn += readTrack(move.spin, time, false) * 360 * mirror
}

/** Chooses the move, and says where it wants the body to be. */
function direct(motion: BotFaceMotion, input: BotFaceInput, delta: number) {
  "worklet"
  if (input.state !== motion.state) {
    const entrance = getBotFaceEntrance(motion.state, input.state)
    motion.state = input.state
    motion.elapsed = 0
    motion.lastMove = -1
    // A gesture asked for along with the new state takes the entrance's place.
    if (motion.gesture && motion.gesture.time < 100) handOver(motion)
    else {
      motion.gesture = null
      playMove(motion, entrance)
      // A blink covers the change, unless the entrance redraws the eyes.
      if (BOT_FACE_ACTS[input.state].blink && !entrance.glyph)
        motion.blinkAt = Math.min(motion.blinkAt, motion.clock + 20)
    }
  }
  const act = BOT_FACE_ACTS[motion.state]
  motion.elapsed += delta
  if (motion.playing) {
    motion.playing.time += delta
    if (motion.playing.time >= motion.playing.move.length) {
      rewind(motion)
      motion.playing = null
      motion.pause =
        (act.pause[0] + (act.pause[1] - act.pause[0]) * getRandom(motion)) /
        input.energy
    }
  } else if (!motion.gesture) {
    motion.pause -= delta
    if (motion.pause <= 0) {
      const { length } = act.moves
      // In turn, or any but the last one.
      const skip = act.isOrdered
        ? 1
        : 1 + Math.floor(getRandom(motion) * Math.max(1, length - 1))
      motion.lastMove = (motion.lastMove + skip) % length
      playMove(motion, act.moves[motion.lastMove]!)
    }
  }

  const attitude = getAttitude(motion.state)
  const target = { ...attitude }
  if (motion.playing)
    addMove(target, motion.playing, input.energy, motion.form.turn)
  if (motion.gesture) {
    motion.gesture.time += delta
    if (motion.gesture.time < motion.gesture.move.length)
      addMove(target, motion.gesture, input.energy, motion.form.turn)
    else {
      rewind(motion)
      motion.gesture = null
    }
  }
  const [depth, length] = act.breath ?? [0.013, 4200]
  motion.breaths += (delta / length) * motion.breathing
  target.squash += depth * input.energy * Math.sin(motion.breaths * 2 * Math.PI)
  if (act.hasVoice) {
    const level =
      input.level ??
      (motion.state === "speaking" ? getSpeech(motion.elapsed) : 0)
    motion.voice += (level - motion.voice) * (1 - Math.exp(-delta / 28))
    target.squash -= motion.voice * 0.1 * input.energy
    target.y -= motion.voice * 1.6 * input.energy
    target.pitch -= motion.voice * 3
    target.open += motion.voice * 0.2
  } else motion.voice = 0
  if (input.attention) {
    const { x, y } = input.attention
    target.gazeX = x * 0.85
    target.gazeY = y * 0.85
    target.yaw = attitude.yaw * 0.3 + x * 30
    target.pitch = attitude.pitch * 0.3 + y * 24
    target.roll = attitude.roll + x * 4
  }
  if (input.isPressed) target.squash += 0.22
  if (motion.before) {
    motion.handover += delta / HANDOVER
    if (motion.handover >= 1) motion.before = null
    else {
      const along = motion.handover ** 2 * (3 - 2 * motion.handover)
      for (const channel of BOT_FACE_CHANNELS)
        target[channel] =
          motion.before[channel] +
          (target[channel] - motion.before[channel]) * along
    }
  }
  motion.target = target
}

/** Lets every spring run for a while. */
function chase(motion: BotFaceMotion, delta: number) {
  "worklet"
  const { pose, velocity, target } = motion
  const fall = velocity.y
  for (const { frequency, damping, channels } of SPRINGS) {
    const { stay, push, keep, pull } = getBotFaceSpring(
      frequency,
      damping,
      delta
    )
    for (const channel of channels) {
      let goal = target[channel]
      // Speed stretches the body along its path and drags it behind.
      if (channel === "squash")
        goal -= Math.min(0.07, Math.abs(velocity.y) * 0.6)
      if (channel === "lean")
        goal -=
          Math.max(-9, Math.min(9, velocity.x * 90)) +
          Math.max(-4, Math.min(4, velocity.roll * 14))
      const away = pose[channel] - goal
      const speed = velocity[channel]
      pose[channel] = goal + away * stay + speed * push
      velocity[channel] = speed * keep - away * pull
    }
  }
  // A landing pushes into the body.
  if (fall > 0.02 && velocity.y < fall)
    velocity.squash += (fall - velocity.y) * 0.03
}

/** Eases the silhouette into the one it should have, jelly-like. */
function reshape(motion: BotFaceMotion, figure: BotFaceFigure, delta: number) {
  "worklet"
  const borrow = motion.playing?.move.borrow
  const time = motion.playing?.time ?? 0
  const shape =
    borrow && time >= borrow[1] && time < borrow[2] ? borrow[0] : figure.shape
  if (shape !== motion.shape) {
    motion.shape = shape
    motion.isShapeSettled = false
  }
  if (motion.isShapeSettled) return
  const goal = figure.outlines[shape]!
  const { radii, form } = motion
  const { stay, push, keep, pull } = getBotFaceSpring(5.7, 0.52, delta)
  let largest = 0
  for (let ray = 0; ray < radii.length; ray++) {
    const away = radii[ray]! - goal.radii[ray]!
    const speed = motion.radiiVelocity[ray]!
    const left = away * stay + speed * push
    radii[ray] = goal.radii[ray]! + left
    motion.radiiVelocity[ray] = speed * keep - away * pull
    largest = Math.max(largest, Math.abs(left))
  }
  const along = 1 - Math.exp(-delta / 60)
  for (const key of [
    "x",
    "y",
    "width",
    "height",
    "depth",
    "top",
    "left",
    "right",
  ] as const)
    form[key] += (goal.form[key] - form[key]) * along
  form.turn = goal.form.turn
  if (largest > 0.05) return
  motion.isShapeSettled = true
  motion.form = { ...goal.form }
  motion.radii = goal.radii.slice()
}

function getPlayedGlyphs(motion: BotFaceMotion, isPressed: boolean) {
  "worklet"
  if (isPressed && !motion.gesture) return getGlyphs("squint")
  const still = BOT_FACE_ACTS[motion.state].glyph ?? "eye"
  const playing = motion.gesture?.move.glyph ? motion.gesture : motion.playing
  const track = playing?.move.glyph
  if (!playing || !track) return getGlyphs(still)
  let glyph = track[1] as BotFaceGlyph
  for (let index = 0; index < track.length; index += 2)
    if (playing.time >= (track[index] as number))
      glyph = track[index + 1] as BotFaceGlyph
  // A gesture hands back whatever eyes the state has.
  if (playing === motion.gesture && glyph === "eye") return getGlyphs(still)
  const [left, right] = getGlyphs(glyph)
  return playing.mirror < 0
    ? ([right, left] as const)
    : ([left, right] as const)
}

/** Moves a face on by `delta` milliseconds, in place. */
export function stepBotFaceMotion(
  motion: BotFaceMotion,
  input: BotFaceInput,
  delta: number
) {
  "worklet"
  motion.clock += delta
  motion.pokes = Math.max(0, motion.pokes - delta / 1000)
  direct(motion, input, delta)
  chase(motion, delta)
  reshape(motion, input.figure, delta)
  const [left, right] = getPlayedGlyphs(motion, input.isPressed)
  stepBotFaceEyeMorph(motion.eyes[0], left, input.figure.eyes, -1, delta)
  stepBotFaceEyeMorph(motion.eyes[1], right, input.figure.eyes, 1, delta)

  // The mark before leaves first.
  const mark = BOT_FACE_ACTS[motion.state].mark ?? null
  motion.markTime += delta
  if (mark !== motion.mark) {
    motion.markAmount = Math.max(0, motion.markAmount - delta / 110)
    if (motion.markAmount === 0) {
      motion.mark = mark
      motion.markTime = 0
    }
  } else motion.markAmount = Math.min(1, motion.markAmount + delta / 220)

  if (motion.clock > motion.blinkAt + BLINK) {
    // About one blink in six comes as a pair.
    const isPair = !motion.hasBlinkedTwice && getRandom(motion) < 0.16
    const average = BOT_FACE_ACTS[motion.state].blink || 3600
    motion.hasBlinkedTwice = isPair
    motion.blinkAt =
      motion.clock + (isPair ? 40 : average * (0.45 + 1.1 * getRandom(motion)))
  }
}

/** How open the lids are: they shut fast and open slower. */
function getLids(motion: BotFaceMotion, blink: boolean) {
  "worklet"
  const time = motion.clock - motion.blinkAt
  if (!blink || !BOT_FACE_ACTS[motion.state].blink || time < 0 || time > BLINK)
    return 1
  if (time < 75) return 1 - (time / 75) ** 1.6
  return time < 105 ? 0 : 1 - (1 - (time - 105) / 135) ** 2
}

/** One eye in the face's own plane: stretched, turned and cut by its lid. */
function getEyeContour(
  motion: BotFaceMotion,
  side: -1 | 1,
  lids: number
): number[] {
  "worklet"
  const { pose } = motion
  const morph = motion.eyes[side < 0 ? 0 : 1]
  const base = getBotFaceEyeContour(morph.glyph, morph.eyes, side)
  // Only a plain eye has lids; a star or a smile is already an expression.
  const isPlain =
    morph.glyph === "eye" ||
    morph.glyph === "soft" ||
    morph.glyph === "round" ||
    morph.glyph === "dot"
  const shut = isPlain ? lids : 1
  const width =
    pose.size * (pose.wide + pose.wideSkew * side) * (1.24 - 0.24 * shut)
  const height =
    pose.size *
    Math.max(0.04, pose.open + pose.openSkew * side) *
    (0.04 + 0.96 * shut)
  const cos = Math.cos((pose.tilt * Math.PI) / 180)
  const sin = Math.sin((pose.tilt * Math.PI) / 180)
  const points: number[] = []
  let top = Infinity
  let bottom = -Infinity
  for (let index = 0; index < base.length; index += 2) {
    const x = (base[index]! + morph.offset[index]!) * width
    const y = (base[index + 1]! + morph.offset[index + 1]!) * height
    points.push(x * cos - y * sin, x * sin + y * cos)
    top = Math.min(top, points[index + 1]!)
    bottom = Math.max(bottom, points[index + 1]!)
  }
  const lid = (pose.lid + pose.lidSkew * side) * shut
  if (!isPlain || lid < 0.01) return points
  const line = top + lid * (bottom - top)
  const slope = -side * Math.tan((pose.brow * Math.PI) / 180)
  for (let index = 0; index < points.length; index += 2) {
    const y = points[index + 1]!
    const edge = line + slope * points[index]!
    points[index + 1] = Math.min(Math.max(y, edge), bottom)
  }
  return points
}

const LIGHT = getPillContour(1, 1).filter((_, index) => index % 6 < 2)

function drawEyes(
  motion: BotFaceMotion,
  form: BotFaceBuild,
  lids: number
): BotFaceEyePaths {
  "worklet"
  const { pose } = motion
  const eyes = ["", ""]
  let glints = ""
  let cheeks = ""
  for (const side of [-1, 1] as const) {
    const x = side * (11.5 + pose.spread)
    const y = pose.lift + pose.liftSkew * side
    const eye = wrapBotFaceContour(
      getEyeContour(motion, side, lids),
      x,
      y,
      pose,
      form
    )
    if (eye.length > 0) eyes[side < 0 ? 0 : 1] = getContourPath(eye)
    const addDot = (
      at: number,
      down: number,
      width: number,
      height: number
    ) => {
      const dot = wrapBotFaceContour(
        LIGHT.map((value, index) => value * (index % 2 === 0 ? width : height)),
        at,
        down,
        pose,
        form
      )
      return dot.length > 0 ? getContourPath(dot) : ""
    }
    if (pose.glint > 0.05) {
      const large = 2.3 * pose.glint * pose.size * lids
      glints +=
        addDot(x + 2 * pose.size, y - 4.4 * pose.size * lids, large, large) +
        addDot(
          x - 2 * pose.size,
          y + 4 * pose.size * lids,
          large / 2,
          large / 2
        )
    }
    if (pose.blush > 0.05) {
      const reach = Math.min(1.2, pose.blush)
      cheeks += addDot(x + side * 11.5, 11, 4.8 * reach, 2.7 * reach)
    }
  }
  return { left: eyes[0]!, right: eyes[1]!, glints, cheeks }
}

/** Everything a renderer needs to show a face as it is now. */
export function drawBotFace(
  motion: BotFaceMotion,
  input: Pick<BotFaceInput, "figure" | "blink">
): BotFaceFrame {
  "worklet"
  const { pose, form } = motion
  const body = getBotFaceTransform(pose, form)
  const lids = getLids(motion, input.blink)

  // Outlines are the costly part, and most frames of a resting face repeat them.
  const isMorphing =
    !motion.eyes[0].isSettled ||
    !motion.eyes[1].isSettled ||
    !motion.isShapeSettled
  const values = [lids]
  for (const channel of EYE_CHANNELS) values.push(pose[channel])
  const { drawn } = motion
  let eyes = drawn?.eyes
  if (
    !eyes ||
    isMorphing ||
    values.some(
      (value, index) => Math.abs(value - drawn!.values[index]!) > 0.002
    )
  ) {
    eyes = drawEyes(motion, form, lids)
    // Never reuse a frame drawn halfway through a morph.
    motion.drawn = isMorphing ? null : { values, eyes }
  }

  const place = (x: number, y: number) => [
    body[0] * (x - 50) + body[2] * (y - 50) + body[4] + 50,
    body[1] * (x - 50) + body[3] * (y - 50) + body[5] + 50,
  ]
  const [headX, headY] = place(form.x, form.top)
  return {
    ...eyes,
    body,
    shape: motion.isShapeSettled
      ? input.figure.outlines[motion.shape]!.path
      : getContourPath(getBotFaceOutlineContour(motion.radii, form.x, form.y)),
    turn: pose.turn,
    middle: { x: form.x, y: form.y },
    cheekOpacity: 0.15 * Math.min(1, Math.max(0, pose.blush)),
    mark: motion.mark
      ? getBotFaceMarkPath(motion.mark, {
          time: motion.markTime,
          amount: motion.markAmount,
          // A face that never moved shows its mark mid-flight.
          moveTime: motion.playing?.time ?? (motion.clock > 0 ? 0 : 620),
          moveLength: motion.playing?.move.length ?? 2000,
          turn: motion.moveCount,
          headX: headX!,
          headY: headY!,
          left: place(form.left, 44)[0]!,
          right: place(form.right, 44)[0]!,
          bodyX: pose.x,
          breaths: motion.breaths,
          voice: motion.voice,
          radii: input.figure.outlines[input.figure.shape]!.radii,
        })
      : "",
  }
}
