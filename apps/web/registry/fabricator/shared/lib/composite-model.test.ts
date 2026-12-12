import { it, expect } from "vitest"

import {
  acceptsDrop,
  changeSelection,
  getResizeKeyValue,
  getSwipeDirection,
  getTabIndex,
  moveItem,
  resizeWithin,
} from "./composite-model"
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
