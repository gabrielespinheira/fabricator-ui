import { describe, expect, it } from "vitest"

import {
  ALL_COMPONENTS,
  filterGalleryItems,
  getComponentHref,
  getExampleName,
  getGalleryFilters,
  getRowCount,
  isGalleryFilter,
  placeCards,
  resolveGalleryFilter,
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

describe("getRowCount", () => {
  it("rounds a height up to whole 8px rows", () => {
    expect(getRowCount(296)).toBe(37)
    expect(getRowCount(297)).toBe(38)
    expect(getRowCount(0)).toBe(1)
  })
})

describe("placeCards", () => {
  it("puts each card under the shortest column, one gap below", () => {
    // 80px, 160px and 40px cards on two columns: the third goes under the
    // first, two rows (16px) below it.
    expect(placeCards([80, 160, 40], 2)).toEqual([
      { column: 0, row: 0, rows: 10 },
      { column: 1, row: 0, rows: 20 },
      { column: 0, row: 12, rows: 8 },
    ])
  })

  it("prefers the leftmost column on a tie", () => {
    expect(placeCards([80, 80, 80], 3).map(({ column }) => column)).toEqual([
      0, 1, 2,
    ])
  })

  it("stretches each column's last card so the columns end level", () => {
    const placements = placeCards([80, 160, 40, 400], 3)
    const ends = [0, 1, 2].map((column) => {
      const last = placements.filter((p) => p.column === column).at(-1)
      return last ? last.row + last.rows : 0
    })
    expect(new Set(ends).size).toBe(1)
  })

  it("stacks a single column without stretching", () => {
    expect(placeCards([80, 40], 1)).toEqual([
      { column: 0, row: 0, rows: 10 },
      { column: 0, row: 12, rows: 5 },
    ])
  })
})
