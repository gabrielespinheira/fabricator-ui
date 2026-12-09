import { describe, expect, it } from "vitest"

import { getScrollRegionProps } from "./scroll-region-model"

describe("getScrollRegionProps", () => {
  const fits = { isOverflowing: false, isGrid: false }
  const overflows = { isOverflowing: true, isGrid: false }

  it("adds nothing while the content fits", () => {
    expect(getScrollRegionProps({ ...fits, captionId: "caption" })).toEqual({})
  })

  it("names an overflowing region after its caption first", () => {
    expect(
      getScrollRegionProps({
        ...overflows,
        captionId: "caption",
        label: "Invoices",
      })
    ).toEqual({
      tabIndex: 0,
      role: "region",
      "aria-labelledby": "caption",
    })
  })

  it("falls back to the content's own label", () => {
    expect(
      getScrollRegionProps({ ...overflows, labelledBy: "heading" })
    ).toEqual({ tabIndex: 0, role: "region", "aria-labelledby": "heading" })
    expect(getScrollRegionProps({ ...overflows, label: "Invoices" })).toEqual({
      tabIndex: 0,
      role: "region",
      "aria-label": "Invoices",
    })
  })

  it("stays focusable but unnamed without a caption or label", () => {
    expect(getScrollRegionProps(overflows)).toEqual({ tabIndex: 0 })
  })

  it("adds no Tab stop for a grid, which scrolls as focus moves", () => {
    expect(
      getScrollRegionProps({
        isOverflowing: true,
        isGrid: true,
        label: "Invoices",
      })
    ).toEqual({ role: "region", "aria-label": "Invoices" })
  })
})
