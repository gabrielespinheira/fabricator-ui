import { describe, expect, it } from "vitest"

import {
  ALL_COMPONENTS,
  filterGalleryItems,
  getComponentHref,
  getExampleName,
  getGalleryFilters,
  getRowSpan,
  isGalleryFilter,
} from "./gallery"

const ITEMS = [{ slug: "button" }, { slug: "switch" }, { slug: "area-chart" }]

describe("getGalleryFilters", () => {
  it("lists All, then only the groups that have a card, in group order", () => {
    expect(getGalleryFilters(ITEMS)).toEqual([
      { id: ALL_COMPONENTS, title: "All" },
      { id: "basics", title: "Basics" },
      { id: "forms", title: "Forms" },
      { id: "charts", title: "Charts" },
    ])
  })
})

describe("filterGalleryItems", () => {
  it("keeps every card for All", () => {
    expect(filterGalleryItems(ITEMS, ALL_COMPONENTS)).toEqual(ITEMS)
  })

  it("keeps the cards of one group", () => {
    expect(filterGalleryItems(ITEMS, "forms")).toEqual([{ slug: "switch" }])
  })
})

describe("isGalleryFilter", () => {
  it("accepts the filters and rejects anything else", () => {
    expect(isGalleryFilter("charts")).toBe(true)
    expect(isGalleryFilter("Charts")).toBe(false)
    expect(isGalleryFilter(undefined)).toBe(false)
  })
})

describe("getExampleName", () => {
  it("uses the docs demo, or the card's own example", () => {
    expect(getExampleName("button")).toBe("button-demo")
    expect(getExampleName("syntax-highlight")).toBe(
      "syntax-highlight-line-numbers"
    )
  })
})

describe("getComponentHref", () => {
  it("links to the gallery with the component open", () => {
    expect(getComponentHref("slider")).toBe("/components?component=slider")
  })
})

describe("getRowSpan", () => {
  it("spans the card and the gap under it, rounding up", () => {
    expect(getRowSpan(300)).toBe(26)
    expect(getRowSpan(301)).toBe(27)
    expect(getRowSpan(0)).toBe(1)
  })
})
