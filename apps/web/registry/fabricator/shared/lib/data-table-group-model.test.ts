import { describe, expect, test } from "bun:test"

import {
  createGroupLayout,
  createGroupOrder,
  type DataTableEntry,
  getValueGroup,
  groupRows,
  NO_GROUP,
  toggleGroup,
} from "./data-table-group-model"

const count = (id: string, rows: number) => ({ id, label: id, count: rows })

const groups = [count("todo", 3), count("doing", 2), count("done", 4)]

function draw(layout: ReturnType<typeof createGroupLayout>) {
  return Array.from({ length: layout.size }, (_, at) => {
    const entry = layout.at(at) as DataTableEntry
    return entry.kind === "group"
      ? `${entry.group.id}${entry.group.isCollapsed ? "▸" : "▾"}${entry.group.isContinued ? "…" : ""}`
      : `${entry.index}`
  }).join(" ")
}

const none = { collapsed: [], hidden: [] }

describe("the layout of groups", () => {
  test("puts a header before the rows of each group", () => {
    const layout = createGroupLayout({ groups, ...none })
    expect(draw(layout)).toBe("todo▾ 0 1 2 doing▾ 3 4 done▾ 5 6 7 8")
    expect(layout.rowCount).toBe(9)
  })

  test("folds a group to its header and leaves out a hidden one", () => {
    const layout = createGroupLayout({
      groups,
      collapsed: ["todo"],
      hidden: ["doing"],
    })
    expect(draw(layout)).toBe("todo▸ done▾ 5 6 7 8")
    expect(layout.rowCount).toBe(4)
    expect(layout.groups.map(({ id, isHidden }) => [id, isHidden])).toEqual([
      ["todo", false],
      ["doing", true],
      ["done", false],
    ])
  })

  test("numbers rows past folded ones, not past hidden ones", () => {
    const layout = createGroupLayout({
      groups,
      collapsed: ["todo"],
      hidden: ["doing"],
    })
    expect(layout.at(2)).toMatchObject({ kind: "row", index: 5, place: 3 })
  })

  test("all of it is folded rows and drawn rows, not hidden ones", () => {
    const layout = createGroupLayout({
      groups,
      collapsed: ["todo"],
      hidden: ["doing"],
    })
    expect(layout.selectable).toEqual([
      { start: 0, end: 3 },
      { start: 5, end: 9 },
    ])
  })

  test("repeats the header of a group that goes on over a page", () => {
    const page = (pageIndex: number) =>
      createGroupLayout({
        groups,
        ...none,
        page: { pageIndex, pageSize: 4 },
      })
    expect(draw(page(0))).toBe("todo▾ 0 1 2 doing▾ 3")
    expect(draw(page(1))).toBe("doing▾… 4 done▾ 5 6 7")
    expect(draw(page(2))).toBe("done▾… 8")
    expect(page(0).pageCount).toBe(3)
    expect(page(1).selectable).toEqual([
      { start: 4, end: 5 },
      { start: 5, end: 8 },
    ])
  })

  test("a folded group takes no room on a page", () => {
    const page = (pageIndex: number, collapsed: string[]) =>
      createGroupLayout({
        groups,
        collapsed,
        hidden: [],
        page: { pageIndex, pageSize: 3 },
      })
    expect(draw(page(0, ["doing"]))).toBe("todo▾ 0 1 2")
    expect(draw(page(1, ["doing"]))).toBe("doing▸ done▾ 5 6 7")
    expect(page(0, ["doing"]).pageCount).toBe(3)
    // Nothing comes after it, so it goes with the last rows.
    expect(draw(page(1, ["done"]))).toBe("doing▾ 3 4 done▸")
    // All of them folded is one page of headers.
    expect(draw(page(0, ["todo", "doing", "done"]))).toBe("todo▸ doing▸ done▸")
  })

  test("every row is on exactly one page, whatever is folded", () => {
    for (let mask = 0; mask < 8; mask += 1)
      for (const pageSize of [1, 2, 3, 4, 10]) {
        const collapsed = groups
          .filter((_, at) => mask & (1 << at))
          .map(({ id }) => id)
        const all = (pageIndex: number) =>
          createGroupLayout({
            groups,
            collapsed,
            hidden: [],
            page: { pageIndex, pageSize },
          })
        const seen = Array.from({ length: all(0).pageCount }, (_, at) =>
          all(at).selectable.flatMap(({ start, end }) =>
            Array.from({ length: end - start }, (_, row) => start + row)
          )
        ).flat()
        expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
      }
  })

  test("stays on the last page when folding leaves fewer", () => {
    const layout = createGroupLayout({
      groups,
      collapsed: ["todo"],
      hidden: ["doing"],
      page: { pageIndex: 4, pageSize: 2 },
    })
    expect(layout.pageCount).toBe(2)
    expect(layout.pageIndex).toBe(1)
    expect(draw(layout)).toBe("done▾… 7 8")
  })

  test("finds the header around any place, for the one that sticks", () => {
    const layout = createGroupLayout({ groups, collapsed: [], hidden: [] })
    for (let place = 0; place < layout.size; place += 1) {
      const header = layout.headerOf(place)
      expect(layout.at(header ?? -1)?.kind).toBe("group")
      expect(layout.at(header ?? -1)?.group.id).toBe(layout.at(place)?.group.id)
    }
    expect(layout.headerOf(-1)).toBeUndefined()
    expect(layout.headerOf(layout.size)).toBeUndefined()
  })

  test("asks a loader only for the rows it draws", () => {
    const layout = createGroupLayout({
      groups: [count("a", 100), count("b", 9000), count("c", 100)],
      collapsed: ["b"],
      hidden: [],
    })
    expect(layout.getRanges(98, 105)).toEqual([
      { start: 97, end: 100 },
      { start: 9100, end: 9103 },
    ])
    expect(layout.getRanges(101, 101)).toEqual([])
    expect(layout.getRanges(0, 2)).toEqual([{ start: 0, end: 2 }])
  })

  test("has nothing to draw without rows", () => {
    const layout = createGroupLayout({ groups: [count("todo", 0)], ...none })
    expect(layout.size).toBe(0)
    expect(layout.at(0)).toBeUndefined()
    expect(layout.getRanges(0, 10)).toEqual([])
  })
})

describe("grouping rows", () => {
  const options = [
    { value: "todo", label: "To do" },
    { value: "done", label: "Done", color: "green" },
  ]
  const labels = { yes: "Yes", no: "No" }
  const rows = [
    { id: 1, status: "done" },
    { id: 2, status: null },
    { id: 3, status: "todo" },
    { id: 4, status: "done" },
    { id: 5, status: "archived" },
  ]
  const grouped = groupRows(
    rows,
    ({ status }) => getValueGroup(status, options, labels),
    { order: createGroupOrder(options), noGroup: "No value" }
  )

  test("follows the options' order, then names, with none last", () => {
    expect(grouped.groups).toEqual([
      { id: "todo", label: "To do", count: 1 },
      { id: "done", label: "Done", color: "green", count: 2 },
      { id: "archived", label: "archived", count: 1 },
      { id: NO_GROUP, label: "No value", count: 1 },
    ])
  })

  test("keeps the order rows had inside their group", () => {
    expect(grouped.rows.map(({ id }) => id)).toEqual([3, 1, 4, 5, 2])
  })

  test("takes the app's own order", () => {
    const { groups: own } = groupRows(
      rows,
      ({ status }) => getValueGroup(status, options, labels),
      {
        order: (a, b) => a.label.localeCompare(b.label),
        noGroup: "No value",
      }
    )
    expect(own.map(({ label }) => label)).toEqual([
      "archived",
      "Done",
      "No value",
      "To do",
    ])
  })

  test("a checkbox makes two groups, and a list makes none", () => {
    expect(getValueGroup(true, undefined, labels)).toEqual({
      id: "true",
      label: "Yes",
    })
    expect(getValueGroup(["a"], undefined, labels)).toBeNull()
  })
})

test("a group goes in a list once, and an unchanged list stays the same", () => {
  const ids = ["a"]
  expect(toggleGroup(ids, "b")).toEqual(["a", "b"])
  expect(toggleGroup(ids, "a")).toEqual([])
  expect(toggleGroup(ids, "a", true)).toBe(ids)
})
