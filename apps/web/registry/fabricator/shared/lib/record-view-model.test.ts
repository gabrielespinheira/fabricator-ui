import { describe, expect, it } from "vitest"

import {
  clampRecordViewWidth,
  getRecordViewWidthLimits,
  isTitleDraftKept,
  stepRecordViewWidth,
} from "./record-view-model"

describe("the side panel's width", () => {
  const limits = getRecordViewWidthLimits(1280)

  it("stays between its limits and inside the window", () => {
    expect(limits).toEqual({ min: 320, max: 960 })
    expect(getRecordViewWidthLimits(700)).toEqual({ min: 320, max: 676 })
    // The window wins over a minimum it has no room for.
    expect(getRecordViewWidthLimits(300)).toEqual({ min: 276, max: 276 })
    expect(getRecordViewWidthLimits(1280, { min: 400, max: 600 })).toEqual({
      min: 400,
      max: 600,
    })
    expect(clampRecordViewWidth(100, limits)).toBe(320)
    expect(clampRecordViewWidth(5000, limits)).toBe(960)
    expect(clampRecordViewWidth(500.4, limits)).toBe(500)
  })

  it("follows the arrow its edge moves to", () => {
    expect(stepRecordViewWidth(448, "ArrowLeft", limits)).toBe(464)
    expect(stepRecordViewWidth(448, "ArrowRight", limits)).toBe(432)
    expect(stepRecordViewWidth(448, "ArrowLeft", limits, { isBig: true })).toBe(
      512
    )
    expect(stepRecordViewWidth(448, "ArrowLeft", limits, { isRtl: true })).toBe(
      432
    )
    expect(stepRecordViewWidth(448, "Home", limits)).toBe(320)
    expect(stepRecordViewWidth(448, "End", limits)).toBe(960)
    expect(stepRecordViewWidth(448, "ArrowUp", limits)).toBeNull()
  })
})

describe("a title being edited", () => {
  const draft = { text: "Launch day", base: "Launch" } as const

  it("stays while the record shows what it had, or what was typed", () => {
    for (const status of ["editing", "saving", "failed"] as const) {
      expect(isTitleDraftKept({ ...draft, status }, "Launch", false)).toBe(true)
      expect(isTitleDraftKept({ ...draft, status }, "Launch day", false)).toBe(
        true
      )
    }
  })

  it("goes with another record, unless an id says it's the same one", () => {
    const failed = { ...draft, status: "failed" } as const
    expect(isTitleDraftKept(failed, "Hiring", false)).toBe(false)
    expect(isTitleDraftKept(failed, "Renamed by Leo", true)).toBe(true)
  })

  it("waits, once saved, for the record to catch up", () => {
    const saved = { ...draft, status: "saved" } as const
    expect(isTitleDraftKept(saved, "Launch", true)).toBe(true)
    expect(isTitleDraftKept(saved, "Launch day", true)).toBe(false)
    expect(isTitleDraftKept(saved, "LAUNCH DAY", true)).toBe(false)
  })
})
