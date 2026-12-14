import { describe, expect, it } from "vitest"

import {
  getCarouselDotKey,
  getCarouselFadeRoom,
  getCarouselDots,
  getCarouselDuration,
  getCarouselEdges,
} from "./carousel-nav-model"

describe("getCarouselEdges", () => {
  const middle = { canScrollPrev: true, canScrollNext: true }

  it("fades neither edge when nothing scrolls", () => {
    expect(
      getCarouselEdges({
        progress: 0,
        canScrollPrev: false,
        canScrollNext: false,
      })
    ).toEqual({ start: false, end: false })
  })

  it("fades only the end at the first position", () => {
    expect(
      getCarouselEdges({
        progress: 0,
        canScrollPrev: false,
        canScrollNext: true,
      })
    ).toEqual({ start: false, end: true })
  })

  it("fades only the start at the last position", () => {
    expect(
      getCarouselEdges({
        progress: 1,
        canScrollPrev: true,
        canScrollNext: false,
      })
    ).toEqual({ start: true, end: false })
  })

  it("fades the start as soon as content moves past it, before a new slide is selected", () => {
    expect(
      getCarouselEdges({
        progress: 0.05,
        canScrollPrev: false,
        canScrollNext: true,
      })
    ).toEqual({ start: true, end: true })
  })

  it("keeps the ends clear while pulled past them", () => {
    expect(
      getCarouselEdges({
        progress: -0.04,
        canScrollPrev: false,
        canScrollNext: true,
      })
    ).toEqual({ start: false, end: true })
    expect(
      getCarouselEdges({
        progress: 1.04,
        canScrollPrev: true,
        canScrollNext: false,
      })
    ).toEqual({ start: true, end: false })
  })

  it("fades both edges in the middle", () => {
    expect(getCarouselEdges({ ...middle, progress: 0.5 })).toEqual({
      start: true,
      end: true,
    })
  })

  it("fades both edges of a loop wherever it is", () => {
    expect(getCarouselEdges({ ...middle, progress: 0, loop: true })).toEqual({
      start: true,
      end: true,
    })
    expect(getCarouselEdges({ ...middle, progress: 1, loop: true })).toEqual({
      start: true,
      end: true,
    })
  })

  it("ignores a progress that isn't a number", () => {
    expect(
      getCarouselEdges({
        progress: Number.NaN,
        canScrollPrev: false,
        canScrollNext: true,
      })
    ).toEqual({ start: false, end: true })
  })
})

describe("getCarouselDots", () => {
  it("shows every dot at full size when they fit", () => {
    expect(getCarouselDots({ count: 5, selected: 2 })).toEqual({
      offset: 0,
      visible: 5,
      scales: [1, 1, 1, 1, 1],
    })
  })

  it("has no dots without slides", () => {
    expect(getCarouselDots({ count: 0, selected: 0 })).toEqual({
      offset: 0,
      visible: 0,
      scales: [],
    })
  })

  it("windows many dots, shrinking the edge that has more beyond it", () => {
    const { offset, visible, scales } = getCarouselDots({
      count: 12,
      selected: 0,
    })
    expect(offset).toBe(0)
    expect(visible).toBe(7)
    expect(scales.slice(0, 7)).toEqual([1, 1, 1, 1, 1, 0.75, 0.5])
    expect(scales.slice(7)).toEqual([0, 0, 0, 0, 0])
  })

  it("keeps the selected dot in the middle of the window", () => {
    const { offset, scales } = getCarouselDots({ count: 12, selected: 6 })
    expect(offset).toBe(3)
    expect(scales).toEqual([0, 0, 0, 0.5, 0.75, 1, 1, 1, 0.75, 0.5, 0, 0])
    expect(scales[6]).toBe(1)
  })

  it("stops the window at the end", () => {
    const { offset, scales } = getCarouselDots({ count: 12, selected: 11 })
    expect(offset).toBe(5)
    expect(scales.slice(5)).toEqual([0.5, 0.75, 1, 1, 1, 1, 1])
  })

  it("never shrinks the selected dot", () => {
    for (let selected = 0; selected < 20; selected += 1) {
      expect(getCarouselDots({ count: 20, selected }).scales[selected]).toBe(1)
    }
  })

  it("clamps a selection out of range", () => {
    expect(getCarouselDots({ count: 3, selected: 9 }).scales).toEqual([1, 1, 1])
  })
})

describe("getCarouselDotKey", () => {
  const base = {
    index: 2,
    count: 5,
    orientation: "horizontal" as const,
    direction: "ltr" as const,
  }

  it("moves along the dots with the arrows", () => {
    expect(getCarouselDotKey({ ...base, key: "ArrowRight" })).toBe(3)
    expect(getCarouselDotKey({ ...base, key: "ArrowLeft" })).toBe(1)
  })

  it("mirrors the arrows in right-to-left text", () => {
    expect(
      getCarouselDotKey({ ...base, direction: "rtl", key: "ArrowRight" })
    ).toBe(1)
    expect(
      getCarouselDotKey({ ...base, direction: "rtl", key: "ArrowLeft" })
    ).toBe(3)
  })

  it("uses up and down for a vertical carousel", () => {
    const vertical = { ...base, orientation: "vertical" as const }
    expect(getCarouselDotKey({ ...vertical, key: "ArrowDown" })).toBe(3)
    expect(getCarouselDotKey({ ...vertical, key: "ArrowUp" })).toBe(1)
    expect(getCarouselDotKey({ ...vertical, key: "ArrowRight" })).toBeNull()
  })

  it("jumps to the ends with Home and End", () => {
    expect(getCarouselDotKey({ ...base, key: "Home" })).toBe(0)
    expect(getCarouselDotKey({ ...base, key: "End" })).toBe(4)
  })

  it("stops at the ends, or wraps in a loop", () => {
    expect(getCarouselDotKey({ ...base, index: 4, key: "ArrowRight" })).toBe(4)
    expect(getCarouselDotKey({ ...base, index: 0, key: "ArrowLeft" })).toBe(0)
    expect(
      getCarouselDotKey({ ...base, index: 4, key: "ArrowRight", loop: true })
    ).toBe(0)
    expect(
      getCarouselDotKey({ ...base, index: 0, key: "ArrowLeft", loop: true })
    ).toBe(4)
  })

  it("leaves other keys alone", () => {
    expect(getCarouselDotKey({ ...base, key: "Enter" })).toBeNull()
    expect(getCarouselDotKey({ ...base, key: "a" })).toBeNull()
  })
})

describe("getCarouselDuration", () => {
  it("is Embla's glide at the default speed", () => {
    expect(getCarouselDuration(1)).toBe(28)
  })

  it("follows the motion speed", () => {
    expect(getCarouselDuration(1.5)).toBe(42)
    expect(getCarouselDuration(0.5)).toBe(14)
  })

  it("stays within what Embla can draw", () => {
    expect(getCarouselDuration(10)).toBe(60)
    expect(getCarouselDuration(0.01)).toBe(10)
    expect(getCarouselDuration(Number.NaN)).toBe(28)
  })
})

describe("getCarouselFadeRoom", () => {
  it("is the space to the nearer side of the window", () => {
    expect(getCarouselFadeRoom({ left: 40, right: 350, width: 390 })).toBe(40)
    expect(getCarouselFadeRoom({ left: 6, right: 380, width: 390 })).toBe(6)
  })

  it("is none for a carousel that touches or passes the window's edge", () => {
    expect(getCarouselFadeRoom({ left: 0, right: 390, width: 390 })).toBe(0)
    expect(getCarouselFadeRoom({ left: -20, right: 300, width: 390 })).toBe(0)
  })

  it("rounds down, so the gutter never pokes a pixel past the edge", () => {
    expect(getCarouselFadeRoom({ left: 12.7, right: 370, width: 390 })).toBe(12)
  })
})
