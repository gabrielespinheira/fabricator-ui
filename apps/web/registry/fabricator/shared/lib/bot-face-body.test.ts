import { describe, expect, it } from "vitest"

import {
  type BotFaceStance,
  getBotFaceOutline,
  getBotFaceOutlineContour,
  getBotFaceSpring,
  getBotFaceTransform,
  wrapBotFaceContour,
} from "./bot-face-body"
import { getPillContour } from "./bot-face-contour"
import {
  BOT_FACE_SHAPES,
  getBotFaceForm,
  getBotFacePath,
} from "./bot-face-model"

const REST: BotFaceStance = {
  x: 0,
  y: 0,
  roll: 0,
  yaw: 0,
  pitch: 0,
  squash: 0,
  lean: 0,
  scale: 1,
}
const FRONT = { yaw: 0, pitch: 0, gazeX: 0, gazeY: 0 }

function place(stance: Partial<BotFaceStance>, x: number, y: number) {
  const [a, b, c, d, moveX, moveY] = getBotFaceTransform(
    { ...REST, ...stance },
    getBotFaceForm("squircle")
  )
  return {
    x: a * (x - 50) + c * (y - 50) + 50 + moveX,
    y: b * (x - 50) + d * (y - 50) + 50 + moveY,
  }
}

describe("BotFace springs", () => {
  it("solve a step exactly, whatever its length", () => {
    const once = getBotFaceSpring(4, 0.5, 64)
    let away = 1
    let speed = 0.02
    for (let step = 0; step < 8; step++) {
      const { stay, push, keep, pull } = getBotFaceSpring(4, 0.5, 8)
      const next = away * stay + speed * push
      speed = speed * keep - away * pull
      away = next
    }
    expect(away).toBeCloseTo(once.stay + 0.02 * once.push, 10)
    expect(speed).toBeCloseTo(0.02 * once.keep - once.pull, 10)
  })
})

describe("BotFace bodies", () => {
  it("rest exactly where the silhouette was drawn", () => {
    for (const shape of BOT_FACE_SHAPES)
      getBotFaceTransform(REST, getBotFaceForm(shape)).forEach((value, index) =>
        expect(value, shape).toBeCloseTo([1, 0, 0, 1, 0, 0][index]!, 9)
      )
  })

  it("squash and stretch against the ground they stand on", () => {
    for (const squash of [-0.2, 0.25]) {
      expect(place({ squash }, 50, 95).y).toBeCloseTo(95, 9)
      const height = 95 - place({ squash }, 50, 5).y
      const width = place({ squash }, 95, 50).x - place({ squash }, 5, 50).x
      expect(height).toBeCloseTo(90 * (1 - squash), 9)
      // What it loses in height it gains in width, as something soft does.
      if (squash > 0) expect(width).toBeGreaterThan(90)
      else expect(width).toBeLessThan(90)
    }
  })

  it("narrow as they turn, but never to a flat card", () => {
    const getWidth = (yaw: number) =>
      place({ yaw }, 95, 50).x - place({ yaw }, 5, 50).x
    expect(getWidth(40)).toBeLessThan(90)
    expect(getWidth(90)).toBeGreaterThan(70)
  })

  it("trace every silhouette closely enough to stand in for it", () => {
    for (const shape of BOT_FACE_SHAPES) {
      const { path, form, radii } = getBotFaceOutline(shape)
      expect(path).toBe(getBotFacePath(shape))
      expect(getBotFaceOutline(shape).radii).toBe(radii)
      const outline = getBotFaceOutlineContour(radii, form.x, form.y)
      const xs = outline.filter((_, index) => index % 2 === 0)
      const ys = outline.filter((_, index) => index % 2 === 1)
      // All of them fill the same box.
      for (const [low, high] of [
        [Math.min(...xs), Math.max(...xs)],
        [Math.min(...ys), Math.max(...ys)],
      ] as const) {
        expect(low, shape).toBeGreaterThan(-1)
        expect(low, shape).toBeLessThan(18)
        expect(high, shape).toBeGreaterThan(82)
        expect(high, shape).toBeLessThan(101)
      }
    }
  })
})

describe("BotFace eyes on a round front", () => {
  const eye = getPillContour(5, 10)
  const form = getBotFaceForm("circle")
  const getWidth = (points: number[]) => {
    const xs = points.filter((_, index) => index % 2 === 0)
    return Math.max(...xs) - Math.min(...xs)
  }

  it("narrow towards the edge they turn to", () => {
    const head = { ...FRONT, yaw: 45 }
    const near = wrapBotFaceContour(eye, -12, 0, head, form)
    const far = wrapBotFaceContour(eye, 12, 0, head, form)
    expect(getWidth(far)).toBeLessThan(getWidth(near) * 0.75)
  })

  it("stop at the edge, and go out of sight behind it", () => {
    for (const yaw of [70, 90, 100]) {
      const points = wrapBotFaceContour(eye, 12, 0, { ...FRONT, yaw }, form)
      for (let index = 0; index < points.length; index += 2)
        expect(
          Math.hypot(points[index]! - form.x, points[index + 1]! - form.y)
        ).toBeLessThanOrEqual(form.width + 0.001)
    }
    expect(wrapBotFaceContour(eye, 0, 0, { ...FRONT, yaw: 180 }, form)).toEqual(
      []
    )
  })
})
