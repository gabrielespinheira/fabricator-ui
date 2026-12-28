import { describe, expect, it } from "vitest"

import { getBotFaceOutline } from "./bot-face-body"
import {
  type BotFaceMark,
  type BotFaceMarkScene,
  getBotFaceMarkPath,
} from "./bot-face-marks"
import type { BotFaceShape } from "./bot-face-model"

const MARKS: BotFaceMark[] = [
  "thought",
  "question",
  "alert",
  "sleep",
  "hearts",
  "ball",
  "confetti",
  "sparkle",
  "steam",
  "sweat",
  "trail",
  "voice",
  "hearing",
]

function draw(
  mark: BotFaceMark,
  scene: Partial<BotFaceMarkScene> = {},
  shape: BotFaceShape = "squircle"
) {
  return getBotFaceMarkPath(mark, {
    time: 1500,
    amount: 1,
    moveTime: 620,
    moveLength: 2000,
    turn: 0,
    headX: 50,
    headY: 5,
    left: 12,
    right: 88,
    bodyX: 0,
    breaths: 0,
    voice: 0.8,
    radii: getBotFaceOutline(shape).radii,
    ...scene,
  })
}

describe("BotFace marks", () => {
  it("are all there to see, and all different", () => {
    const paths = MARKS.map((mark) => draw(mark))
    for (const path of paths) expect(path).toMatch(/^M.*Z$/)
    expect(new Set(paths).size).toBe(MARKS.length)
  })

  it("grow from nothing", () => {
    for (const mark of MARKS) expect(draw(mark, { amount: 0 }), mark).toBe("")
  })

  it("stay near the face for as long as they last", () => {
    for (const mark of MARKS)
      for (let time = 0; time < 6000; time += 70) {
        const path = draw(mark, {
          time,
          moveTime: time % 2000,
          breaths: time / 3900,
        })
        expect(path, mark).not.toMatch(/NaN|Infinity|undefined/)
        for (const value of (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)) {
          expect(value, mark).toBeGreaterThan(-45)
          expect(value, mark).toBeLessThan(135)
        }
      }
  })

  it("throw confetti cut from the face's own silhouette", () => {
    expect(draw("confetti", {}, "star")).not.toBe(
      draw("confetti", {}, "circle")
    )
  })

  it("show the voice only while there is one", () => {
    expect(draw("voice", { voice: 0 })).toBe("")
    expect(draw("voice", { voice: 1 }).length).toBeGreaterThan(
      draw("voice", { voice: 0.3 }).length
    )
  })
})
