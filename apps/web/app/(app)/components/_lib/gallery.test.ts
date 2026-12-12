import { describe, expect, it } from "vitest"

import {
  ALL_COMPONENTS,
  filterGalleryItems,
  getComponentHref,
  getExampleName,
  getGalleryFilters,
  getRowSpan,
  resolveGalleryFilter,
  isGalleryFilter,
} from "./gallery"

const ITEMS = [{ slug: "button" }, { slug: "select" }, { slug: "area-chart" }]

describe("getGalleryFilters", () => {
  it("uses URL-safe ids and the same groups as the docs", () => {
    const items = [{ slug: "card" }, { slug: "app-nav" }, { slug: "input" }]
    expect(getGalleryFilters(items).map((filter) => filter.id)).toEqual([
      "all",
      "app-shell",
      "layout",
      "forms",
    ])
    expect(filterGalleryItems(items, "app-shell")).toEqual([items[1]])
  })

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
    expect(filterGalleryItems(ITEMS, "forms")).toEqual([{ slug: "select" }])
  })
})

it("keeps bookmarked gallery filters for renamed groups", () => {
  expect(resolveGalleryFilter("chat")).toBe("ai")
  expect(resolveGalleryFilter("structure")).toBe("layout")
  expect(resolveGalleryFilter("overlays")).toBe("layout")
  expect(resolveGalleryFilter("advanced")).toBe("advanced")
  expect(resolveGalleryFilter("missing")).toBe("all")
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
