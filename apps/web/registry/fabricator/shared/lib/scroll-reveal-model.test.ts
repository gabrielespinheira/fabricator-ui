import { describe, expect, it } from "vitest"

import { getRevealScroll } from "./scroll-reveal-model"

describe("getRevealScroll", () => {
  const viewport = { scroll: 100, size: 200 }

  it("leaves an item that is already in view", () => {
    expect(getRevealScroll({ start: 120, size: 50 }, viewport)).toBeNull()
  })

  it("scrolls back to an item cut off at the start", () => {
    expect(getRevealScroll({ start: 80, size: 50 }, viewport)).toBe(80)
  })

  it("scrolls forward until an item cut off at the end fits", () => {
    expect(getRevealScroll({ start: 280, size: 60 }, viewport)).toBe(140)
  })

  it("aligns an item wider than the viewport to its start", () => {
    expect(getRevealScroll({ start: 400, size: 300 }, viewport)).toBe(400)
  })
})
