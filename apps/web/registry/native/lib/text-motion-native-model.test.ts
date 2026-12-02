import { describe, expect, it } from "vitest"

import {
  getTextMotionCaretWidth,
  getTextMotionLoopTiming,
  getTextMotionPieceTiming,
  getTextMotionPose,
  getTextMotionScrambleFrame,
  getTextMotionWaveHeight,
  isTextMotionInView,
} from "./text-motion-native-model"

const REST = {
  opacity: 1,
  translateX: 0,
  translateY: 0,
  scale: 1,
  rotateX: 0,
  mask: 0,
}

describe("getTextMotionPose", () => {
  it("rests where no layer moves it", () => {
    expect(getTextMotionPose([], "enter", 20, false)).toEqual(REST)
    expect(getTextMotionPose(["scramble"], "enter", 20, false)).toEqual(REST)
  })

  it("fades, rises and scales in from em distances", () => {
    expect(
      getTextMotionPose(["fade", "rise", "scale"], "enter", 20, false)
    ).toEqual({ ...REST, opacity: 0, translateY: 7, scale: 0.8 })
  })

  it("leaves the other way it came in", () => {
    expect(
      getTextMotionPose(["rise", "slide", "flip"], "exit", 20, false)
    ).toEqual({ ...REST, translateX: -7, translateY: -7, rotateX: 90 })
    expect(
      getTextMotionPose(["rise", "slide", "flip"], "enter", 20, false)
    ).toEqual({ ...REST, translateX: 7, translateY: 7, rotateX: -90 })
  })

  it("lets fall win over rise, and mask over both, as the cascade does", () => {
    expect(
      getTextMotionPose(["rise", "fall"], "enter", 20, false).translateY
    ).toBe(-7)
    expect(getTextMotionPose(["rise", "mask"], "enter", 20, false)).toEqual({
      ...REST,
      mask: 1,
    })
    expect(getTextMotionPose(["mask"], "exit", 20, false).mask).toBe(-1)
  })

  it("draws blur as a faint start, with no filter to blur by", () => {
    expect(getTextMotionPose(["blur"], "enter", 20, false).opacity).toBe(0.4)
    expect(
      getTextMotionPose(["fade", "blur"], "enter", 20, false).opacity
    ).toBe(0)
  })

  it("keeps only the fade under Reduce Motion", () => {
    expect(
      getTextMotionPose(["fade", "blur", "rise", "mask"], "enter", 20, true)
    ).toEqual({ ...REST, opacity: 0 })
    expect(getTextMotionPose(["blur", "flip"], "exit", 20, true)).toEqual(REST)
  })
})

describe("getTextMotionPieceTiming", () => {
  it("waits for its step and the group's start, then plays one duration", () => {
    expect(
      getTextMotionPieceTiming({
        phase: "enter",
        step: 2,
        stagger: 0.25,
        start: 1,
        duration: 400,
      })
    ).toEqual({ delay: 600, duration: 400 })
  })

  it("types each piece in at the end of its step", () => {
    expect(
      getTextMotionPieceTiming({
        phase: "type",
        step: 3,
        stagger: 0.08,
        start: 0,
        duration: 500,
      })
    ).toEqual({ delay: 120, duration: 40 })
  })

  it("leaves on its step with no group start", () => {
    expect(
      getTextMotionPieceTiming({
        phase: "exit",
        step: 4,
        stagger: 0.05,
        start: 2,
        duration: 300,
      })
    ).toEqual({ delay: 60, duration: 300 })
  })
})

describe("getTextMotionLoopTiming", () => {
  it("offsets each piece across 40% of the loop and peaks at 20%", () => {
    expect(getTextMotionLoopTiming(1, 4, 1000)).toEqual({
      offset: 100,
      toPeak: 200,
      toRest: 200,
      hold: 600,
    })
  })

  it("does not divide by zero with one step", () => {
    expect(getTextMotionLoopTiming(0, 0, 1000).offset).toBe(0)
  })
})

describe("getTextMotionWaveHeight", () => {
  it("lifts 0.6 of the travel distance", () => {
    expect(getTextMotionWaveHeight(20)).toBeCloseTo(-4.2)
  })
})

describe("getTextMotionCaretWidth", () => {
  it("is 0.06em and never thinner than a point", () => {
    expect(getTextMotionCaretWidth(50)).toBe(3)
    expect(getTextMotionCaretWidth(12)).toBe(1)
  })
})

describe("getTextMotionScrambleFrame", () => {
  it("draws new glyphs about 14 times a piece, at most once a frame", () => {
    expect(getTextMotionScrambleFrame(700)).toBe(50)
    expect(getTextMotionScrambleFrame(100)).toBe(16)
  })
})

describe("isTextMotionInView", () => {
  it("plays once its top is above the screen's last tenth", () => {
    expect(isTextMotionInView(850, 40, 1000)).toBe(true)
    expect(isTextMotionInView(950, 40, 1000)).toBe(false)
  })

  it("does not play when it's above the screen or not laid out", () => {
    expect(isTextMotionInView(-100, 40, 1000)).toBe(false)
    expect(isTextMotionInView(10, 0, 1000)).toBe(false)
  })
})
