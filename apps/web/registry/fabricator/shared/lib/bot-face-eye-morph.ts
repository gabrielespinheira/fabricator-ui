// What an eye is drawn as, and how one becomes another. Outlines are drawn with
// a round edge EDGE wide, so a corner a lid cuts stays soft and a closed eye
// never thins to a hairline.
import { getBotFaceSpring } from "./bot-face-body"
import {
  bendContour,
  CONTOUR_POINTS,
  getHeartContour,
  getPillContour,
  getPolygonContour,
  getStarContour,
  getStrokeContour,
  turnContour,
} from "./bot-face-contour"
import type { BotFaceEyes } from "./bot-face-model"

/** "eye" is the style the face was given; the others belong to an emotion. */
export type BotFaceGlyph =
  | "eye"
  | "soft"
  | "round"
  | "dot"
  | "smile"
  | "sleep"
  | "star"
  | "heart"
  | "cross"
  | "squint"

/** Half the width of the round edge an eye is drawn with, in viewBox units. */
export const BOT_FACE_EYE_EDGE = 1.4

function getEye(width: number, height: number, round = 1, degrees = 0) {
  const pill = getPillContour(
    width - BOT_FACE_EYE_EDGE,
    height - BOT_FACE_EYE_EDGE,
    round
  )
  return turnContour(pill, degrees)
}

const CROSS = [
  0.7, -9, 0.7, -0.7, 9, -0.7, 9, 0.7, 0.7, 0.7, 0.7, 9, -0.7, 9, -0.7, 0.7, -9,
  0.7, -9, -0.7, -0.7, -0.7, -0.7, -9,
]
const SQUINT = getStrokeContour([-4.6, -6.2, 4.6, 0, -4.6, 6.2], 0.95)

const EYES: Record<BotFaceEyes, number[]> = {
  slant: getEye(5, 11, 1, -20),
  dots: getEye(5.4, 5.4),
  square: getEye(5.2, 5.2, 0.02),
  pill: getEye(5, 11),
  round: getEye(7.4, 9.4),
}
const GLYPHS: Record<Exclude<BotFaceGlyph, "eye">, number[]> = {
  soft: getEye(6.4, 8.8),
  round: EYES.round,
  dot: getEye(3.8, 3.8),
  smile: bendContour(getPillContour(9.1, 1.9), 73, 9.1),
  sleep: bendContour(getPillContour(7.2, 0.7), -48, 7.2),
  star: getStarContour(5, 9.4, 4.1),
  heart: getHeartContour(8.6),
  cross: getPolygonContour(turnContour(CROSS, 45)),
  squint: getPolygonContour(SQUINT),
}
// The left eye squints as ">" and the right as "<".
const SQUINT_RIGHT = getPolygonContour(turnContour(SQUINT, 180))

export function getBotFaceEyeContour(
  glyph: BotFaceGlyph,
  eyes: BotFaceEyes,
  side: -1 | 1
): readonly number[] {
  "worklet"
  if (glyph === "eye") return EYES[eyes]
  return glyph === "squint" && side > 0 ? SQUINT_RIGHT : GLYPHS[glyph]
}

/** What is left of the outline before, point by point, on its way to nothing. */
export type BotFaceEyeMorph = {
  glyph: BotFaceGlyph
  eyes: BotFaceEyes
  offset: number[]
  velocity: number[]
  isSettled: boolean
}

export function createBotFaceEyeMorph(
  glyph: BotFaceGlyph,
  eyes: BotFaceEyes
): BotFaceEyeMorph {
  "worklet"
  const offset: number[] = []
  const velocity: number[] = []
  for (let index = 0; index < CONTOUR_POINTS * 2; index++) {
    offset.push(0)
    velocity.push(0)
  }
  return { glyph, eyes, offset, velocity, isSettled: true }
}

/**
 * Starts from what is on screen. The two outlines meet whichever way round
 * leaves their points closest, so an eye bends into the next one and never
 * twists, even when it had not finished becoming the last.
 */
function meet(
  morph: BotFaceEyeMorph,
  from: readonly number[],
  to: readonly number[]
) {
  "worklet"
  const { length } = to
  const shown = from.map((value, index) => value + morph.offset[index]!)
  let start = 0
  let least = Infinity
  for (let turn = 0; turn < length; turn += 2) {
    let apart = 0
    for (let index = 0; index < length; index++)
      apart += (shown[(index + turn) % length]! - to[index]!) ** 2
    if (apart >= least) continue
    least = apart
    start = turn
  }
  const speed = morph.velocity.slice()
  for (let index = 0; index < length; index++) {
    morph.offset[index] = shown[(index + start) % length]! - to[index]!
    morph.velocity[index] = speed[(index + start) % length]!
  }
  morph.isSettled = false
}

/** Moves a morph on in place. A new outline pops past its size a little before it rests. */
export function stepBotFaceEyeMorph(
  morph: BotFaceEyeMorph,
  glyph: BotFaceGlyph,
  eyes: BotFaceEyes,
  side: -1 | 1,
  delta: number
) {
  "worklet"
  const { offset, velocity } = morph
  if (glyph !== morph.glyph || eyes !== morph.eyes) {
    const from = getBotFaceEyeContour(morph.glyph, morph.eyes, side)
    const to = getBotFaceEyeContour(glyph, eyes, side)
    if (from !== to) meet(morph, from, to)
    morph.glyph = glyph
    morph.eyes = eyes
  }
  if (morph.isSettled) return
  const { stay, push, keep, pull } = getBotFaceSpring(8.5, 0.62, delta)
  let largest = 0
  for (let index = 0; index < offset.length; index++) {
    const value = offset[index]!
    const speed = velocity[index]!
    offset[index] = value * stay + speed * push
    velocity[index] = speed * keep - value * pull
    largest = Math.max(
      largest,
      Math.abs(offset[index]!),
      Math.abs(velocity[index]!) * 40
    )
  }
  if (largest > 0.02) return
  morph.isSettled = true
  for (let index = 0; index < offset.length; index++) {
    offset[index] = 0
    velocity[index] = 0
  }
}
