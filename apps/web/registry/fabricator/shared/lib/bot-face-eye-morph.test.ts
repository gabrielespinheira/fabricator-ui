import { describe, expect, it } from "vitest"

import { CONTOUR_POINTS } from "./bot-face-contour"
import {
  type BotFaceEyeMorph,
  type BotFaceGlyph,
  createBotFaceEyeMorph,
  getBotFaceEyeContour,
  stepBotFaceEyeMorph,
} from "./bot-face-eye-morph"
import { BOT_FACE_EYES } from "./bot-face-model"

const GLYPHS: BotFaceGlyph[] = [
  "eye",
  "soft",
  "round",
  "dot",
  "smile",
  "sleep",
  "star",
  "heart",
  "cross",
  "squint",
]
const SIDES = [-1, 1] as const

/** Positive for an outline that runs clockwise. */
function getArea(contour: readonly number[]) {
  let area = 0
  for (let index = 0; index < contour.length; index += 2) {
    const next = (index + 2) % contour.length
    area +=
      contour[index]! * contour[next + 1]! -
      contour[next]! * contour[index + 1]!
  }
  return area / 2
}

/** The outline as it is drawn: where it is going, and what is left to go. */
function getOutline(morph: BotFaceEyeMorph, side: -1 | 1) {
  return getBotFaceEyeContour(morph.glyph, morph.eyes, side).map(
    (value, index) => value + morph.offset[index]!
  )
}

/** How far the first outline is from the second, wherever each one starts. */
function getGap(outline: number[], other: number[]) {
  let gap = 0
  for (let index = 0; index < outline.length; index += 2) {
    let nearest = Infinity
    for (let near = 0; near < other.length; near += 2)
      nearest = Math.min(
        nearest,
        Math.hypot(
          outline[index]! - other[near]!,
          outline[index + 1]! - other[near + 1]!
        )
      )
    gap = Math.max(gap, nearest)
  }
  return gap
}

/** The same points, starting further round. */
const turnRound = (values: readonly number[], turn: number) => [
  ...values.slice(turn),
  ...values.slice(0, turn),
]

describe("BotFace eye outlines", () => {
  it("have the same points, the same way round, so any two can meet", () => {
    for (const side of SIDES)
      for (const eyes of BOT_FACE_EYES)
        for (const glyph of GLYPHS) {
          const outline = getBotFaceEyeContour(glyph, eyes, side)
          expect(outline, glyph).toHaveLength(CONTOUR_POINTS * 2)
          expect(outline.every(Number.isFinite), glyph).toBe(true)
          expect(getArea(outline), glyph).toBeGreaterThan(5)
        }
  })

  it("mirror a squint, and nothing else", () => {
    for (const glyph of GLYPHS)
      expect(
        getBotFaceEyeContour(glyph, "slant", -1) ===
          getBotFaceEyeContour(glyph, "slant", 1),
        glyph
      ).toBe(glyph !== "squint")
  })
})

describe("BotFace eye morphs", () => {
  it("never lose an eye on the way from one to another", () => {
    for (const side of SIDES)
      for (const from of GLYPHS)
        for (const to of GLYPHS) {
          const morph = createBotFaceEyeMorph(from, "slant")
          let last = getOutline(morph, side)
          for (let frame = 0; frame < 40; frame++) {
            stepBotFaceEyeMorph(morph, to, "slant", side, 1000 / 60)
            const outline = getOutline(morph, side)
            expect(getArea(outline), `${from} to ${to}`).toBeGreaterThan(4)
            expect(getGap(outline, last), `${from} to ${to}`).toBeLessThan(4.5)
            last = outline
          }
        }
  })

  it("bend straight into the next outline, and never twist", () => {
    for (const side of SIDES)
      for (const eyes of BOT_FACE_EYES)
        for (const from of GLYPHS)
          for (const to of GLYPHS) {
            if (from === to) continue
            const morph = createBotFaceEyeMorph(from, eyes)
            stepBotFaceEyeMorph(morph, to, eyes, side, 0)
            const outline = getOutline(morph, side)
            const goal = getBotFaceEyeContour(to, eyes, side)
            const getTrip = (points: number[]) =>
              points.reduce(
                (sum, value, index) => sum + (value - goal[index]!) ** 2,
                0
              )
            const trips = Array.from({ length: CONTOUR_POINTS }, (_, turn) =>
              getTrip(turnRound(outline, turn * 2))
            )
            expect(
              getTrip(outline),
              `${eyes}: ${from} to ${to}`
            ).toBeLessThanOrEqual(Math.min(...trips) + 1e-9)
          }
  })

  it("turn round halfway without a jump, and keep their speed", () => {
    const morph = createBotFaceEyeMorph("eye", "slant")
    for (let frame = 0; frame < 2; frame++)
      stepBotFaceEyeMorph(morph, "star", "slant", -1, 1000 / 60)
    const before = getOutline(morph, -1)
    const velocity = morph.velocity.slice()
    expect(velocity.some((value) => Math.abs(value) > 0.01)).toBe(true)
    stepBotFaceEyeMorph(morph, "cross", "dots", -1, 0)
    const after = getOutline(morph, -1)
    expect(getGap(after, before)).toBeLessThan(1e-9)
    // Each point brings its own speed along.
    const start = Array.from({ length: CONTOUR_POINTS }, (_, turn) => turn * 2)
    const turn = start.find((at) =>
      turnRound(before, at).every(
        (value, index) => Math.abs(value - after[index]!) < 1e-9
      )
    )
    expect(turn).toBeDefined()
    turnRound(velocity, turn!).forEach((value, index) =>
      expect(morph.velocity[index]).toBeCloseTo(value, 9)
    )
  })

  it("arrive at the same outline at 60 and 120 frames a second", () => {
    const run = (rate: number) => {
      const morph = createBotFaceEyeMorph("eye", "square")
      for (let frame = 0; frame < rate / 5; frame++)
        stepBotFaceEyeMorph(morph, "heart", "square", 1, 1000 / rate)
      return morph.offset
    }
    const fast = run(120)
    run(60).forEach((value, index) =>
      expect(value).toBeCloseTo(fast[index]!, 8)
    )
  })

  it("come to rest on the outline itself", () => {
    const morph = createBotFaceEyeMorph("eye", "slant")
    stepBotFaceEyeMorph(morph, "eye", "round", -1, 1000 / 60)
    expect(morph.isSettled).toBe(false)
    for (let frame = 0; frame < 120; frame++)
      stepBotFaceEyeMorph(morph, "eye", "round", -1, 1000 / 60)
    expect(morph.isSettled).toBe(true)
    expect(getOutline(morph, -1)).toEqual(
      getBotFaceEyeContour("eye", "round", -1)
    )
  })
})
