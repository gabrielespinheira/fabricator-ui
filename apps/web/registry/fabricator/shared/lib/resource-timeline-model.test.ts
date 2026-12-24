import { describe, expect, it } from "vitest"

import {
  type CalendarEvent,
  parseEventDate,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  buildResourceTree,
  createTimelineLayoutCache,
  findOverlap,
  findRowAt,
  getDragResult,
  getResourceRows,
  getRowOffsets,
  getVisibleRows,
  layoutTimeline,
  moveTimelineCursor,
  nudgeTimelineEvent,
  replaceResource,
  type TimelineDrag,
  type TimelineResource,
} from "@/registry/fabricator/shared/lib/resource-timeline-model"
import { createTimelineAxis } from "@/registry/fabricator/shared/lib/timeline-axis-model"

const LISBON = "Europe/Lisbon"
const date = parseEventDate("2026-12-10", LISBON)
const day = createTimelineAxis({
  view: "day",
  date,
  timeZone: LISBON,
  locale: "en-US",
  hourCycle: "h23",
  weekStartsOn: 1,
  showWeekends: true,
})
const month = createTimelineAxis({
  view: "month",
  date,
  timeZone: LISBON,
  locale: "en-US",
  hourCycle: "h23",
  weekStartsOn: 1,
  showWeekends: true,
})

function event(
  id: string,
  start: string,
  end: string,
  resourceIds: string[] = ["a"],
  patch: Partial<CalendarEvent> = {}
): CalendarEvent {
  return {
    id,
    title: id,
    start: `2026-12-10T${start}:00`,
    end: `2026-12-10T${end}:00`,
    resourceIds,
    ...patch,
  }
}

const rooms: TimelineResource<{ building: string }>[] = [
  { id: "a", title: "Auditorium A", data: { building: "Bryant" } },
  { id: "d", title: "Auditorium D", data: { building: "Bryant" } },
  { id: "d1", title: "Room D1", parentId: "d", data: { building: "Bryant" } },
  { id: "d2", title: "Room D2", parentId: "d", data: { building: "Bryant" } },
  { id: "g", title: "Auditorium G", data: { building: "Pacific" } },
]
const byBuilding = (resource: (typeof rooms)[number]) =>
  resource.data?.building ?? ""

const rowsOf = (collapsed: string[] = [], unassigned = false) =>
  getResourceRows(buildResourceTree(rooms, byBuilding), {
    collapsed: new Set(collapsed),
    unassigned,
  })

describe("rows", () => {
  it("lists groups, resources and nested resources in order", () => {
    expect(
      rowsOf().map((row) => `${row.kind}:${row.title}:${row.depth}`)
    ).toEqual([
      "group:Bryant:0",
      "resource:Auditorium A:1",
      "resource:Auditorium D:1",
      "resource:Room D1:2",
      "resource:Room D2:2",
      "group:Pacific:0",
      "resource:Auditorium G:1",
    ])
  })

  it("hides what a collapsed row holds", () => {
    expect(rowsOf(["d"]).map((row) => row.title)).not.toContain("Room D1")
    expect(rowsOf(["group:Bryant"]).map((row) => row.title)).toEqual([
      "Bryant",
      "Pacific",
      "Auditorium G",
    ])
  })

  it("pins an unassigned row first", () => {
    expect(rowsOf([], true)[0]).toMatchObject({ kind: "unassigned" })
  })

  it("rejects a missing parent, a cycle and a repeated id", () => {
    expect(() =>
      buildResourceTree([{ id: "x", title: "X", parentId: "nope" }])
    ).toThrow(/nope/)
    expect(() =>
      buildResourceTree([
        { id: "x", title: "X", parentId: "y" },
        { id: "y", title: "Y", parentId: "x" },
      ])
    ).toThrow(/cycle/)
    expect(() =>
      buildResourceTree([
        { id: "x", title: "X" },
        { id: "x", title: "Again" },
      ])
    ).toThrow(/twice/)
  })
})

describe("layout", () => {
  const layout = (
    events: CalendarEvent[],
    {
      cache = createTimelineLayoutCache(),
      collapsed = [] as string[],
      maxLanes = 3,
      unassigned = false,
    } = {}
  ) => {
    const rows = rowsOf(collapsed, unassigned)
    const layouts = layoutTimeline({
      axis: day,
      rows,
      tree: buildResourceTree(rooms, byBuilding),
      events,
      maxLanes,
      cache,
    })
    return (title: string) =>
      layouts[rows.findIndex((row) => row.title === title)]!
  }

  it("stacks overlaps in lanes and reuses a free lane", () => {
    const row = layout([
      event("one", "09:00", "11:00"),
      event("two", "10:00", "12:00"),
      event("three", "11:00", "13:00"),
    ])("Auditorium A")
    expect(row.lanes).toBe(2)
    expect(row.items.map((item) => [item.event.id, item.lane])).toEqual([
      ["one", 0],
      ["two", 1],
      ["three", 0],
    ])
  })

  it("folds what doesn't fit into one marker on the last lane", () => {
    const row = layout([
      event("one", "09:00", "12:00"),
      event("two", "09:00", "12:00"),
      event("three", "10:00", "12:00"),
      event("four", "11:00", "13:00"),
    ])("Auditorium A")
    expect(row.lanes).toBe(3)
    expect(row.items.map((item) => item.event.id)).toEqual(["one", "two"])
    expect(row.more).toHaveLength(1)
    expect(row.more[0]).toMatchObject({ from: 10, to: 13, lane: 2 })
    expect(row.more[0]?.items).toHaveLength(2)
  })

  it("draws a lone event on the last lane instead of folding it", () => {
    const row = layout([
      event("one", "09:00", "12:00"),
      event("two", "09:00", "12:00"),
      event("three", "10:00", "12:00"),
      event("four", "11:00", "12:00"),
      event("late", "09:00", "09:30"),
    ])("Auditorium A")
    expect(row.items.map((item) => item.event.id)).toContain("late")
    expect(row.more[0]?.items).toHaveLength(2)
  })

  it("puts an event in every resource it takes", () => {
    const find = layout([event("both", "09:00", "10:00", ["a", "g"])])
    expect(find("Auditorium A").items).toHaveLength(1)
    expect(find("Auditorium G").items).toHaveLength(1)
  })

  it("keeps what a collapsed row hides as a summary", () => {
    const events = [
      event("one", "09:00", "10:00", ["d1"]),
      event("two", "09:30", "11:00", ["d2"]),
      event("three", "14:00", "15:00", ["d2"]),
    ]
    expect(layout(events)("Auditorium D").summary).toEqual([])
    expect(
      layout(events, { collapsed: ["d"] })("Auditorium D").summary
    ).toEqual([
      { from: 9, to: 11 },
      { from: 14, to: 15 },
    ])
  })

  it("shows events with no drawn resource on the unassigned row", () => {
    const find = layout(
      [
        event("none", "09:00", "10:00", []),
        event("gone", "09:00", "10:00", ["removed"]),
        event("hidden", "09:00", "10:00", ["d1"]),
      ],
      { unassigned: true, collapsed: ["d"] }
    )
    expect(find("Unassigned").items.map((item) => item.event.id)).toEqual([
      "gone",
      "none",
    ])
  })

  it("keeps the layout of rows a change doesn't touch", () => {
    const cache = createTimelineLayoutCache()
    const first = event("one", "09:00", "10:00", ["a"])
    const second = event("two", "09:00", "10:00", ["g"])
    const before = layout([first, second], { cache })
    const after = layout([first, { ...second, title: "Renamed" }], { cache })
    expect(after("Auditorium A")).toBe(before("Auditorium A"))
    expect(after("Auditorium G")).not.toBe(before("Auditorium G"))
  })
})

describe("windows", () => {
  const offsets = getRowOffsets(
    [{ lanes: 1 }, { lanes: 3 }, { lanes: 1 }, { lanes: 1 }],
    { lane: 30, padding: 6, group: 32 }
  )

  it("sums heights from lanes, and gives group rows their own", () => {
    expect([...offsets]).toEqual([0, 36, 132, 168, 204])
    expect([
      ...getRowOffsets([{ lanes: 0 }, { lanes: 1 }], {
        lane: 30,
        padding: 6,
        group: 32,
      }),
    ]).toEqual([0, 32, 68])
  })

  it("finds the row at a height and the rows in view", () => {
    expect(findRowAt(offsets, 0)).toBe(0)
    expect(findRowAt(offsets, 131)).toBe(1)
    expect(findRowAt(offsets, 9999)).toBe(3)
    expect(getVisibleRows(offsets, 40, 60, 0)).toEqual({ first: 1, last: 1 })
    expect(getVisibleRows(offsets, 40, 60, 40)).toEqual({ first: 0, last: 2 })
  })
})

describe("dragging", () => {
  const source = event("one", "09:00", "10:00", ["a", "g"])
  const drag = (patch: Partial<TimelineDrag> = {}): TimelineDrag => ({
    kind: "move",
    event: source,
    resourceId: "a",
    grab: 9.5,
    ...patch,
  })
  const run = (
    patch: Partial<TimelineDrag>,
    offset: number,
    resourceId: string | null = "a",
    axis = day
  ) =>
    getDragResult({
      axis,
      drag: drag(patch),
      offset,
      resourceId,
      snapMinutes: 15,
    })

  it("moves by the snap and keeps the length", () => {
    expect(run({}, 11.02)).toMatchObject({
      start: "2026-12-10T10:30:00",
      end: "2026-12-10T11:30:00",
      resourceIds: ["a", "g"],
    })
  })

  it("replaces only the row it was dragged from", () => {
    expect(run({}, 9.5, "d").resourceIds).toEqual(["d", "g"])
    expect(run({}, 9.5, "g").resourceIds).toEqual(["g"])
    expect(run({}, 9.5, null).resourceIds).toEqual(["g"])
  })

  it("locks the time when asked", () => {
    const result = getDragResult({
      axis: day,
      drag: drag(),
      offset: 14,
      resourceId: "d",
      snapMinutes: 15,
      isTimeLocked: true,
    })
    expect(result.start).toBe(source.start)
    expect(result.resourceIds).toEqual(["d", "g"])
  })

  it("resizes from either end, a snap at least", () => {
    expect(run({ kind: "resize-end", grab: 10 }, 12).end).toBe(
      "2026-12-10T12:00:00"
    )
    expect(run({ kind: "resize-end", grab: 10 }, 3).end).toBe(
      "2026-12-10T09:15:00"
    )
    expect(run({ kind: "resize-start", grab: 9 }, 20).start).toBe(
      "2026-12-10T09:45:00"
    )
  })

  it("moves by days and keeps the time in day slots", () => {
    expect(run({ grab: 9.2 }, 11.9, "a", month)).toMatchObject({
      start: "2026-12-12T09:00:00",
      end: "2026-12-12T10:00:00",
    })
  })

  it("moves an all-day event by days in hour slots", () => {
    const allDay = {
      ...source,
      start: "2026-12-10",
      end: "2026-12-11",
      allDay: true,
    }
    expect(run({ event: allDay }, 14)).toMatchObject({
      start: "2026-12-10",
      end: "2026-12-11",
    })
  })

  it("draws a new event in either direction", () => {
    const draft = { ...source, id: "new", resourceIds: ["a"] }
    expect(
      run({ kind: "create", event: draft, grab: 9.1 }, 10.1)
    ).toMatchObject({
      start: "2026-12-10T09:00:00",
      end: "2026-12-10T10:15:00",
    })
    expect(run({ kind: "create", event: draft, grab: 9.1 }, 8.6)).toMatchObject(
      { start: "2026-12-10T08:30:00", end: "2026-12-10T09:15:00" }
    )
    const days = run(
      { kind: "create", event: draft, grab: 9.1 },
      10.4,
      "a",
      month
    )
    expect(days).toMatchObject({
      start: "2026-12-10",
      end: "2026-12-12",
      allDay: true,
    })
  })
})

describe("rules", () => {
  it("finds an overlap on the same resource only", () => {
    const events = [
      event("one", "09:00", "10:00", ["a"]),
      event("two", "09:00", "10:00", ["g"]),
      event("gone", "09:00", "12:00", ["a"], { status: "cancelled" }),
    ]
    const next = event("new", "09:30", "10:30", ["a"])
    expect(findOverlap(events, next, "a")?.id).toBe("one")
    expect(findOverlap(events, next, "d")).toBeUndefined()
    expect(findOverlap(events, { ...next, id: "one" }, "a")).toBeUndefined()
    expect(
      findOverlap(events, event("after", "10:00", "11:00"), "a")
    ).toBeUndefined()
  })

  it("replaces a resource without repeating one", () => {
    expect(replaceResource(["a", "b"], "a", "c")).toEqual(["c", "b"])
    expect(replaceResource(["a", "b"], "a", "b")).toEqual(["b"])
    expect(replaceResource([], null, "b")).toEqual(["b"])
  })
})

describe("keyboard", () => {
  const rows = rowsOf()
  const at = (index: number, offset: number | null = null) => ({
    key: rows[index]!.key,
    offset,
  })
  const press = (
    cursor: { key: string; offset: number | null },
    key: string,
    collapsed = rows
  ) => moveTimelineCursor(cursor, key, { rows: collapsed, axis: day })

  it("moves by row, and between the row's name and its slots", () => {
    expect(press(at(1), "ArrowDown").cursor).toEqual(at(2))
    expect(press(at(1), "ArrowRight").cursor).toEqual(at(1, 0))
    expect(press(at(1, 0), "ArrowLeft").cursor).toEqual(at(1))
    expect(press(at(1, 4), "ArrowRight").cursor).toEqual(at(1, 5))
    expect(press(at(1, 23), "ArrowRight").cursor).toEqual(at(1, 23))
    expect(press(at(1, 4), "End").cursor).toEqual(at(1, 23))
  })

  it("opens, closes and climbs the tree from a row's name", () => {
    const closed = rowsOf(["d"])
    const parent = { key: "d", offset: null }
    expect(press(parent, "ArrowRight", closed).toggle).toBe("d")
    expect(press(parent, "ArrowLeft").toggle).toBe("d")
    expect(press({ key: "d1", offset: null }, "ArrowLeft").cursor.key).toBe("d")
  })

  it("moves a picked-up event in time and between resources", () => {
    const picked = event("one", "09:00", "10:00", ["a"])
    const nudge = (key: string, shiftKey = false) =>
      nudgeTimelineEvent(
        { event: picked, resourceId: "a" },
        key,
        { shiftKey },
        { rows, axis: day, snapMinutes: 15 }
      )
    expect(nudge("ArrowRight")?.event.start).toBe("2026-12-10T09:15:00")
    expect(nudge("ArrowRight", true)?.event.end).toBe("2026-12-10T10:15:00")
    expect(nudge("ArrowDown")).toMatchObject({
      resourceId: "d",
      event: { resourceIds: ["d"] },
    })
    expect(nudge("ArrowUp")?.resourceId).toBe("a")
    expect(nudge("x")).toBeUndefined()
  })
})
