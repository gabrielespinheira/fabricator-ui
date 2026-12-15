import { it, expect } from "vitest"

import {
  acceptsDrop,
  changeSelection,
  formatPhone,
  getDropPosition,
  getScrollFade,
  getSortTarget,
  getResizeKeyValue,
  getSwipeDirection,
  getMoveBlocker,
  getMoveDetail,
  getRovingIndex,
  getTabIndex,
  moveItem,
  resizeWithin,
  resolveSize,
  rubberBand,
  snapPoint,
  toE164,
} from "./composite-model"

it("keeps grid arrows in their row and skips missing cells, including RTL", () => {
  expect(getSortTarget("ArrowRight", 2, 5, "grid", 3)).toBeUndefined()
  expect(getSortTarget("ArrowDown", 2, 5, "grid", 3)).toBeUndefined()
  expect(getSortTarget("ArrowDown", 1, 5, "grid", 3)).toBe(4)
  expect(getSortTarget("ArrowLeft", 0, 5, "grid", 3, true)).toBe(1)
  expect(getSortTarget("ArrowRight", 1, 5, "y", 1)).toBeUndefined()
  expect(getSortTarget("ArrowLeft", 2, 5, "x", 1)).toBe(1)
})

it("inserts on the nearest edge and mirrors inline edges in RTL", () => {
  expect(getDropPosition(14, 30)).toBe("before")
  expect(getDropPosition(15, 30)).toBe("after")
  expect(getDropPosition(14, 30, true)).toBe("after")
})

it("tapers only hidden scroll content and leaves the middle clear", () => {
  expect(getScrollFade(0, 300, 100, 40)).toEqual([0, 40])
  expect(getScrollFade(7, 300, 100, 40)).toEqual([7, 40])
  expect(getScrollFade(200, 300, 100, 40)).toEqual([40, 0])
  expect(getScrollFade(0, 80, 100, 40)).toEqual([0, 0])
  expect(getScrollFade(60, 300, 60, 70)).toEqual([30, 30])
  expect(getScrollFade(-80, 300, 100, 40, "start", true)).toEqual([0, 40])
})

it("formats national digits progressively and keeps digits when changing masks", () => {
  expect(formatPhone("", "(###) ###-####").value).toBe("")
  expect(formatPhone("12", "(###) ###-####").value).toBe("(12")
  expect(formatPhone("912345678", "### ### ###").value).toBe("912 345 678")
  expect(formatPhone("(415) 555-0123", "### ### ###").value).toBe(
    "415 555 0123"
  )
  expect(
    formatPhone("+351 912-345-678", "### ### ###", { code: "+351" }).value
  ).toBe("912 345 678")
})

it("tracks the caret through a mid-number edit and deletion of a separator", () => {
  expect(formatPhone("9132 345", "### ### ###", { caret: 4 })).toEqual({
    value: "913 234 5",
    caret: 5,
  })
  expect(
    formatPhone("912345", "### ### ###", {
      caret: 3,
      previous: "912 345",
      deletion: "deleteContentBackward",
    })
  ).toEqual({ value: "913 45", caret: 2 })
})

it("keeps a second choice when removing the first", () => {
  expect(changeSelection(["all", "open"], "all", "multiple")).toEqual(["open"])
  expect(changeSelection(["open"], "closed", "single")).toEqual(["closed"])
})
it("moves by identity and ignores a stale or cancelled move", () => {
  const order = ["a", "b", "c"]
  expect(moveItem(order, "b", 0)).toEqual(["b", "a", "c"])
  expect(moveItem(order, "missing", 2)).toEqual(order)
  expect(moveItem(order, "a", -1)).toEqual(order)
})
it("clamps before snapping and never snaps outside the allowed range", () => {
  expect(resizeWithin(1000, 100, 300)).toBe(300)
  expect(resizeWithin(240, 100, 300, [80, 200, 600])).toBe(200)
})

it("keeps a pinned slot fixed when dragging across it or moving with the keyboard", () => {
  const order = ["one", "fixed", "two", "three"]
  expect(moveItem(order, "two", 0, ["fixed"])).toEqual(order)
  expect(moveItem(order, "fixed", 2, ["fixed"])).toEqual(order)
  expect(moveItem(order, "three", 2, ["fixed"])).toEqual([
    "one",
    "fixed",
    "three",
    "two",
  ])
})

it("recognizes only dominant swipes on the configured axis", () => {
  expect(getSwipeDirection({ x: -40, y: 8 }, "x", 40)).toBe("left")
  expect(getSwipeDirection({ x: 30, y: 80 }, "y", 40)).toBe("down")
  expect(getSwipeDirection({ x: 20, y: 0 }, "x", 40)).toBeUndefined()
  expect(getSwipeDirection({ x: 90, y: -82 }, "y", 40)).toBeUndefined()
  expect(getSwipeDirection({ x: 44, y: -44 }, "x", 40)).toBeUndefined()
})

it("uses the same acceptance rule for hover and release", () => {
  expect(acceptsDrop("a")).toBe(true)
  expect(acceptsDrop("a", "ab")).toBe(false)
  expect(acceptsDrop("a", ["b", "a"])).toBe(true)
  expect(acceptsDrop("a", [])).toBe(false)
})

it("moves to the next valid resize stop, including limits, on either edge", () => {
  const settings = {
    min: 80,
    max: 420,
    axis: "x",
    snapPoints: [275, 160, 999],
  } as const
  expect(getResizeKeyValue("ArrowRight", 160, settings)).toBe(275)
  expect(getResizeKeyValue("ArrowRight", 275, settings)).toBe(420)
  expect(getResizeKeyValue("Home", 275, settings)).toBe(80)
  expect(getResizeKeyValue("ArrowUp", 275, settings)).toBeUndefined()
  expect(
    getResizeKeyValue("ArrowRight", 275, { ...settings, reverse: true })
  ).toBe(160)
  expect(
    getResizeKeyValue("ArrowDown", 100, {
      ...settings,
      axis: "y",
      snapPoints: [],
      step: 25,
    })
  ).toBe(125)
})

it("wraps around enabled tabs and respects orientation and text direction", () => {
  expect(getTabIndex("ArrowLeft", 0, 3, false, false)).toBe(2)
  expect(getTabIndex("ArrowRight", 2, 3, false, false)).toBe(0)
  expect(getTabIndex("ArrowRight", 1, 3, false, true)).toBe(0)
  expect(getTabIndex("ArrowDown", 1, 3, true, true)).toBe(2)
  expect(getTabIndex("ArrowLeft", 1, 3, true, false)).toBeUndefined()
  expect(getTabIndex("Home", 2, 3, true, false)).toBe(0)
  expect(getTabIndex("End", 0, 3, false, true)).toBe(2)
  expect(getTabIndex("Tab", 0, 3, true, false)).toBeUndefined()
})

it("lets a single choice clear itself and keeps multiple choices within limits", () => {
  expect(changeSelection(["a"], "a", "single", { allowEmpty: true })).toEqual(
    []
  )
  expect(changeSelection(["a"], "a", "single")).toEqual(["a"])
  expect(changeSelection(["a"], "a", "multiple", { min: 1 })).toEqual(["a"])
  expect(changeSelection(["a", "b"], "c", "multiple", { max: 2 })).toEqual([
    "a",
    "b",
  ])
  expect(changeSelection(["a", "b"], "b", "multiple", { max: 2 })).toEqual([
    "a",
  ])
})

it("accepts a dragged item by its ID, its type or a predicate", () => {
  expect(acceptsDrop("card-1", "card", "card")).toBe(true)
  expect(acceptsDrop("card-1", ["note", "card"], "card")).toBe(true)
  expect(acceptsDrop("card-1", "note", "card")).toBe(false)
  expect(
    acceptsDrop("card-1", (item) => item.id.startsWith("card"), undefined)
  ).toBe(true)
  expect(acceptsDrop("note-1", (item) => item.type === "card", "note")).toBe(
    false
  )
})

it("reserves the middle of a nesting target for dropping inside", () => {
  expect(getDropPosition(5, 40, false, true)).toBe("before")
  expect(getDropPosition(20, 40, false, true)).toBe("inside")
  expect(getDropPosition(35, 40, false, true)).toBe("after")
  expect(getDropPosition(35, 40, true, true)).toBe("before")
})

it("treats a short fast flick as a swipe", () => {
  expect(getSwipeDirection({ x: -18, y: 2 }, "x", 40, 0.9)).toBe("left")
  expect(getSwipeDirection({ x: -18, y: 2 }, "x", 40, 0.2)).toBeUndefined()
  expect(getSwipeDirection({ x: -6, y: 0 }, "x", 40, 2)).toBeUndefined()
})

it("resists travel past a blocked end", () => {
  expect(rubberBand(0, 300)).toBe(0)
  expect(rubberBand(100, 300)).toBeLessThan(100)
  expect(rubberBand(100, 300)).toBeGreaterThan(0)
  expect(rubberBand(-100, 300)).toBe(-rubberBand(100, 300))
  expect(rubberBand(10_000, 300)).toBeLessThan(300)
})

it("snaps a point to a grid on each axis", () => {
  expect(snapPoint({ x: 13, y: 27 }, 10)).toEqual({ x: 10, y: 30 })
  expect(snapPoint({ x: 13, y: 27 }, [20, 5])).toEqual({ x: 20, y: 25 })
  expect(snapPoint({ x: 13, y: 27 })).toEqual({ x: 13, y: 27 })
})

it("snaps only near a stop when a snap distance is set", () => {
  expect(resizeWithin(230, 100, 300, [200], 20)).toBe(230)
  expect(resizeWithin(215, 100, 300, [200], 20)).toBe(200)
})

it("collapses a panel dragged well below its minimum", () => {
  const options = { min: 200, max: 400, collapsedSize: 48 }
  expect(resolveSize(180, options)).toBe(200)
  expect(resolveSize(120, options)).toBe(48)
  expect(resolveSize(120, { min: 200, max: 400 })).toBe(200)
  expect(resolveSize(390, { ...options, snapPoints: [300, 400] })).toBe(400)
})

it("writes an international number from a country code and national digits", () => {
  expect(toE164("+351", "912 345 678")).toBe("+351912345678")
  expect(toE164("+1", "(415) 555-0123")).toBe("+14155550123")
  expect(toE164("+44", "07911 123456")).toBe("+447911123456")
  expect(toE164("+351", "")).toBe("")
  expect(toE164(undefined, "912 345")).toBe("")
})

it("describes a reorder by its neighbours for persistence", () => {
  expect(getMoveDetail(["a", "b", "c"], ["b", "a", "c"], "b")).toEqual({
    id: "b",
    from: 1,
    to: 0,
    before: "a",
    after: undefined,
  })
  expect(getMoveDetail(["a", "b", "c"], ["b", "c", "a"], "a")).toEqual({
    id: "a",
    from: 0,
    to: 2,
    before: undefined,
    after: "c",
  })
})

it("names the pinned item that blocks a move", () => {
  const order = ["one", "fixed", "two"]
  expect(getMoveBlocker(order, "two", 0, ["fixed"])).toBe("fixed")
  expect(getMoveBlocker(order, "two", 2, ["fixed"])).toBeUndefined()
  expect(getMoveBlocker(order, "one", 0, [])).toBeUndefined()
})

it("roves through a group with either arrow axis and wraps", () => {
  expect(getRovingIndex("ArrowDown", 0, 3)).toBe(1)
  expect(getRovingIndex("ArrowRight", 2, 3)).toBe(0)
  expect(getRovingIndex("ArrowUp", 0, 3)).toBe(2)
  expect(getRovingIndex("ArrowRight", 0, 3, true)).toBe(2)
  expect(getRovingIndex("End", 0, 3)).toBe(2)
  expect(getRovingIndex("Enter", 0, 3)).toBeUndefined()
})
