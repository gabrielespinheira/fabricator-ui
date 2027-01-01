import { describe, expect, test } from "bun:test"

import {
  canDropBetween,
  createColumnLine,
  getColumnMoveTarget,
  getColumnOffsets,
  getColumnWindow,
  getDrawnColumns,
  getHeadRows,
  getHeadTracks,
} from "./data-table-column-model"

const offsets = getColumnOffsets(Array.from({ length: 40 }, () => 100))

describe("the columns in view", () => {
  test("covers the view and a few columns past each edge", () => {
    expect(getColumnWindow({ offsets, start: 1000, end: 1500 })).toEqual({
      first: 7,
      last: 18,
    })
  })

  test("stops at the ends of the table", () => {
    expect(getColumnWindow({ offsets, start: 0, end: 500 })).toEqual({
      first: 0,
      last: 8,
    })
    expect(getColumnWindow({ offsets, start: 3500, end: 4000 })).toEqual({
      first: 32,
      last: 40,
    })
  })

  test("keeps the columns drawn until the view nears their edge", () => {
    const current = getColumnWindow({ offsets, start: 1000, end: 1500 })
    expect(getColumnWindow({ offsets, start: 1150, end: 1650, current })).toBe(
      current
    )
    expect(
      getColumnWindow({ offsets, start: 1400, end: 1900, current })
    ).toEqual({ first: 11, last: 22 })
  })

  test("lets go of columns a narrower view no longer needs", () => {
    const current = getColumnWindow({ offsets, start: 0, end: 3000 })
    expect(getColumnWindow({ offsets, start: 0, end: 300, current })).toEqual({
      first: 0,
      last: 6,
    })
  })

  test("has nothing to draw without columns", () => {
    expect(
      getColumnWindow({ offsets: getColumnOffsets([]), start: 0, end: 500 })
    ).toEqual({ first: 0, last: 0 })
  })
})

describe("a line", () => {
  test("holds every column, with the empty one before the end side", () => {
    expect(
      createColumnLine({ startCount: 1, centerCount: 2, endCount: 1 })
    ).toEqual([
      { kind: "column", index: 0 },
      { kind: "column", index: 1 },
      { kind: "column", index: 2 },
      { kind: "filler" },
      { kind: "column", index: 3 },
    ])
  })

  test("leaves room for the columns out of view", () => {
    const line = createColumnLine({
      startCount: 1,
      centerCount: 10,
      endCount: 1,
      window: { first: 3, last: 5 },
    })
    expect(line).toEqual([
      { kind: "column", index: 0 },
      { kind: "gap", from: 1, span: 3 },
      { kind: "column", index: 4 },
      { kind: "column", index: 5 },
      { kind: "gap", from: 6, span: 5 },
      { kind: "filler" },
      { kind: "column", index: 11 },
    ])
    expect([...getDrawnColumns(line)]).toEqual([0, 4, 5, 11])
  })

  test("keeps a column that is in use", () => {
    expect(
      createColumnLine({
        startCount: 0,
        centerCount: 6,
        endCount: 0,
        window: { first: 4, last: 6 },
        kept: [1],
      })
    ).toEqual([
      { kind: "gap", from: 0, span: 1 },
      { kind: "column", index: 1 },
      { kind: "gap", from: 2, span: 2 },
      { kind: "column", index: 4 },
      { kind: "column", index: 5 },
      { kind: "filler" },
    ])
  })
})

type Head = {
  id: string
  colSpan: number
  rowSpan: number
  subHeaders: Head[]
  column: { columns: unknown[] }
}

const leaf = (id: string, rowSpan = 1): Head => ({
  id,
  colSpan: 1,
  rowSpan,
  subHeaders: [],
  column: { columns: [] },
})

describe("a header of several rows", () => {
  // Name | Q1 (Jan, Feb) | and Owner pinned to the end.
  const jan = leaf("jan")
  const feb = leaf("feb")
  const name = leaf("name", 0)
  const owner = leaf("owner", 0)
  const q1: Head = {
    id: "q1",
    colSpan: 2,
    rowSpan: 1,
    subHeaders: [jan, feb],
    column: { columns: [1, 2] },
  }
  const rows = getHeadRows<Head>([
    [],
    [
      {
        headers: [{ ...leaf("name-top", 2), subHeaders: [name] }, q1],
      },
      { headers: [name, jan, feb] },
    ],
    [
      { headers: [{ ...leaf("owner-top", 2), subHeaders: [owner] }] },
      { headers: [owner] },
    ],
  ])

  test("puts groups over their columns and lets the others reach down", () => {
    const shape = rows.map((row) =>
      row.map(({ head, from, span, rowSpan, isGroup }) => ({
        id: head.id,
        from,
        span,
        rowSpan,
        isGroup,
      }))
    )
    expect(shape).toEqual([
      [
        { id: "name", from: 0, span: 1, rowSpan: 2, isGroup: false },
        { id: "q1", from: 1, span: 2, rowSpan: 1, isGroup: true },
        { id: "owner", from: 3, span: 1, rowSpan: 2, isGroup: false },
      ],
      [
        { id: "jan", from: 1, span: 1, rowSpan: 1, isGroup: false },
        { id: "feb", from: 2, span: 1, rowSpan: 1, isGroup: false },
      ],
    ])
  })

  test("draws a group while one of its columns is drawn", () => {
    const drawn = new Set([2, 3])
    const [top, bottom] = rows.map((row) =>
      getHeadTracks(row, drawn).map((track) =>
        track.kind === "head" ? track.cell.head.id : track
      )
    )
    expect(top).toEqual([
      { kind: "gap", from: 0, span: 1, rowSpan: 2 },
      "q1",
      "owner",
    ])
    expect(bottom).toEqual([
      { kind: "gap", from: 1, span: 1, rowSpan: 1 },
      "feb",
    ])
  })
})

describe("moving a column", () => {
  const ids = ["name", "jan", "feb", "mar", "owner"]
  const groups: Record<string, string[]> = {
    jan: ["q1"],
    feb: ["q1"],
    mar: ["q1"],
  }
  const move = (id: string, targetId: string) =>
    getColumnMoveTarget({
      ids,
      id,
      targetId,
      pathOf: (column) => groups[column] ?? [],
    })

  test("takes the place it asks for among its own", () => {
    expect(move("name", "owner")).toBe("owner")
    expect(move("jan", "feb")).toBe("feb")
    expect(move("mar", "jan")).toBe("jan")
  })

  test("passes a whole group at once", () => {
    expect(move("name", "jan")).toBe("mar")
    expect(move("owner", "mar")).toBe("jan")
  })

  test("stops at the edge of its own group", () => {
    expect(move("jan", "owner")).toBe("mar")
    expect(move("mar", "owner")).toBeNull()
    expect(move("jan", "name")).toBeNull()
  })

  test("the only column of a group takes the group along", () => {
    expect(
      getColumnMoveTarget({
        ids: ["a", "b", "c"],
        id: "a",
        targetId: "c",
        pathOf: (column) => (column === "a" ? ["solo"] : []),
      })
    ).toBe("c")
  })

  test("only drops where no group is split", () => {
    expect(canDropBetween([], ["q1"], ["q1"])).toBe(false)
    expect(canDropBetween([], ["q1"], [])).toBe(true)
    expect(canDropBetween(["q1"], ["q1"], [])).toBe(true)
    expect(canDropBetween(["q1"], [], undefined)).toBe(false)
  })
})
