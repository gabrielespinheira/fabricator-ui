import { describe, expect, test } from "bun:test"

import {
  createTreeLayout,
  flattenRows,
  getPickedUnder,
  getRowsUnder,
  isRowOpen,
  pickTreeRows,
  toggleRowOpen,
} from "./data-table-tree-model"

type Row = {
  id: string
  parentId?: string
  subRows: Row[]
  getCanSelect: () => boolean
}

const row = (id: string, subRows: Row[] = [], canSelect = true): Row => {
  const made: Row = { id, subRows, getCanSelect: () => canSelect }
  for (const child of subRows) child.parentId = id
  return made
}

// site ─ design ─ home, pricing
//      └ build
// app
const make = () => [
  row("site", [row("design", [row("home"), row("pricing")]), row("build")]),
  row("app"),
]
const ids = (rows: readonly (Row | undefined)[]) =>
  rows.map((entry) => entry?.id)

describe("open rows", () => {
  test("open by id, all at once, or while the table is searched", () => {
    expect(isRowOpen({}, "site", false)).toBe(false)
    expect(isRowOpen({ site: true }, "site", false)).toBe(true)
    expect(isRowOpen(true, "site", false)).toBe(true)
    expect(isRowOpen({}, "site", true)).toBe(true)
    expect(isRowOpen({ site: false }, "site", true)).toBe(false)
  })

  test("closing one of all keeps the others open", () => {
    expect(toggleRowOpen(true, "a", false, () => ["a", "b"])).toEqual({
      a: false,
      b: true,
    })
    expect(toggleRowOpen({ b: true }, "a", true, () => [])).toEqual({
      a: true,
      b: true,
    })
  })

  test("shows children under open rows only", () => {
    const [site] = make()
    if (!site) throw new Error("no rows")
    const open = new Set(["site"])
    expect(ids(getRowsUnder(site, ({ id }) => open.has(id)))).toEqual([
      "design",
      "build",
    ])
    open.add("design")
    expect(ids(getRowsUnder(site, ({ id }) => open.has(id)))).toEqual([
      "design",
      "home",
      "pricing",
      "build",
    ])
  })

  test("holds a place for children on their way", () => {
    expect(getRowsUnder(row("folder"), () => true)).toEqual([undefined])
  })

  test("lists everything under a row", () => {
    expect(ids(flattenRows(make()))).toEqual([
      "site",
      "design",
      "home",
      "pricing",
      "build",
      "app",
    ])
  })
})

describe("the layout", () => {
  // Five rows; three under the second, one under the fourth.
  const layout = createTreeLayout({
    size: 5,
    opened: [
      { position: 1, count: 3 },
      { position: 3, count: 1 },
    ],
  })

  test("puts the rows under each open one after it", () => {
    expect(layout.size).toBe(9)
    expect(
      Array.from({ length: layout.size }, (_, place) => layout.at(place))
    ).toEqual([
      { position: 0 },
      { position: 1 },
      { position: 1, child: 0 },
      { position: 1, child: 1 },
      { position: 1, child: 2 },
      { position: 2 },
      { position: 3 },
      { position: 3, child: 0 },
      { position: 4 },
    ])
  })

  test("finds where each of the table's own rows went", () => {
    expect([0, 1, 2, 3, 4].map(layout.placeOf)).toEqual([0, 1, 5, 6, 8])
  })

  test("changes nothing while every row is closed", () => {
    const closed = createTreeLayout({ size: 3, opened: [] })
    expect(closed.size).toBe(3)
    expect(closed.at(2)).toEqual({ position: 2 })
    expect(closed.placeOf(2)).toBe(2)
  })
})

describe("picking", () => {
  const rows = make()
  const byId = new Map(flattenRows(rows).map((entry) => [entry.id, entry]))
  const get = (id: string) => {
    const found = byId.get(id)
    if (!found) throw new Error(`no row ${id}`)
    return found
  }
  const pick = (
    selection: Record<string, true>,
    picked: string[],
    isPicked = true
  ) =>
    Object.keys(
      pickTreeRows({
        selection,
        rows: picked.map(get),
        isPicked,
        getRow: (id) => byId.get(id),
      })
    ).sort()
  const select = (...picked: string[]) =>
    Object.fromEntries(picked.map((id) => [id, true as const]))

  test("a row takes everything under it along", () => {
    expect(pick({}, ["design"])).toEqual(["design", "home", "pricing"])
  })

  test("the last child picked picks its parents", () => {
    expect(pick(select("home", "pricing", "design"), ["build"])).toEqual([
      "build",
      "design",
      "home",
      "pricing",
      "site",
    ])
  })

  test("a child let go lets its parents go", () => {
    const all = select("site", "design", "home", "pricing", "build")
    expect(pick(all, ["home"], false)).toEqual(["build", "pricing"])
  })

  test("of several rows each speaks for itself", () => {
    // As "all" does in a table filtered to one child: its parents show too.
    expect(pick({}, ["site", "design", "home"])).toEqual(["home"])
  })

  test("says how much under a row is picked", () => {
    const site = get("site")
    expect(getPickedUnder(site, {})).toEqual({ all: false, some: false })
    expect(getPickedUnder(site, select("home"))).toEqual({
      all: false,
      some: true,
    })
    expect(getPickedUnder(site, select("home", "pricing", "build"))).toEqual({
      all: true,
      some: true,
    })
  })

  test("a row that can't be picked doesn't hold its parent back", () => {
    const locked = row("locked", [], false)
    const open = row("open")
    const parent = row("parent", [locked, open])
    const known = new Map(
      flattenRows([parent]).map((entry) => [entry.id, entry])
    )
    expect(
      pickTreeRows({
        selection: {},
        rows: [parent],
        isPicked: true,
        getRow: (id) => known.get(id),
      })
    ).toEqual({ open: true, parent: true })
  })
})
