import { expect, it } from "vitest"

import {
  acceptsDrop,
  type Cell,
  changeSelection,
  findCountry,
  formatPhone,
  getDropPosition,
  getEdgePull,
  getMoveBlocker,
  getMoveDetail,
  getResizeKeyValue,
  getRovingIndex,
  getSortSlot,
  getSortTarget,
  getSwipeDirection,
  getTabIndex,
  moveItem,
  type Point,
  resizeWithin,
  resolveSize,
  restoreOrder,
  rubberBand,
  snapPoint,
  type SortAxis,
  toE164,
} from "./composite-model"

/** Lays out boxes the way a list, a strip or a wrapping grid would. */
function layOut(sizes: Point[], axis: SortAxis, gap: number, width = Infinity) {
  let [left, top, line] = [0, 0, 0]
  return sizes.map((size): Cell => {
    if (axis === "grid" && left > 0 && left + size.x > width) {
      left = 0
      top += line + gap
      line = 0
    }
    const cell = { left, top, width: size.x, height: size.y }
    line = Math.max(line, size.y)
    if (axis === "y") top += size.y + gap
    else left += size.x + gap
    return cell
  })
}

it("takes an arrow key to what is beside an item, or under it", () => {
  const tile = { x: 90, y: 40 }
  const grid = layOut([tile, tile, tile, tile, tile], "grid", 10, 300)
  const step = (key: string, from: number, cells = grid, rtl = false) =>
    getSortTarget(key, from, cells.length, (index) => cells[index]!, {
      axis: "grid",
      rtl,
    })
  expect(step("ArrowRight", 0)).toBe(1)
  expect(step("ArrowRight", 2)).toBeUndefined()
  expect(step("ArrowLeft", 0, grid, true)).toBe(1)
  expect(step("ArrowDown", 1)).toBe(4)
  expect(step("ArrowDown", 2)).toBeUndefined()
  expect(step("ArrowUp", 4)).toBe(1)
  expect(step("Enter", 1)).toBeUndefined()

  // Chips as wide as their words: two short ones, a long one, two more.
  const chips = layOut(
    [60, 60, 200, 150, 40].map((x) => ({ x, y: 30 })),
    "grid",
    10,
    220
  )
  expect(chips.map(({ top }) => top)).toEqual([0, 0, 40, 80, 80])
  expect(step("ArrowDown", 0, chips)).toBe(2)
  expect(step("ArrowDown", 2, chips)).toBe(3)
  expect(step("ArrowUp", 4, chips)).toBe(2)
  expect(step("ArrowUp", 2, chips)).toBe(1)
})

it("steps along a list without measuring it", () => {
  const measure = () => {
    throw new Error("measured")
  }
  const step = (key: string, from: number, axis: SortAxis, rtl = false) =>
    getSortTarget(key, from, 5, measure, { axis, rtl })
  expect(step("ArrowRight", 1, "y")).toBeUndefined()
  expect(step("ArrowDown", 4, "y")).toBeUndefined()
  expect(step("ArrowDown", 1, "y")).toBe(2)
  expect(step("ArrowLeft", 2, "x")).toBe(1)
  expect(step("ArrowLeft", 2, "x", true)).toBe(3)
})

it("takes a move back around what came and went meanwhile", () => {
  const before = ["a", "b", "c", "d"]
  expect(restoreOrder(["b", "c", "a", "d"], before)).toEqual(before)
  expect(restoreOrder(["b", "a", "d", "e"], before)).toEqual([
    "a",
    "b",
    "d",
    "e",
  ])
  expect(restoreOrder(["e", "b", "a"], before)).toEqual(["e", "a", "b"])
})

it("passes a neighbour once it covers half of it, whatever the sizes", () => {
  const cells = layOut(
    [40, 100, 20, 40].map((y) => ({ x: 100, y })),
    "y",
    10
  )
  const slot = (y: number, index = 0, last = 3) =>
    getSortSlot({ x: 0, y }, index, [0, last], (at) => cells[at]!, {
      axis: "y",
    })
  // Its bottom edge against the middle of the tall row, at 100.
  expect(slot(79)).toBe(0)
  expect(slot(81)).toBe(1)
  expect(slot(400)).toBe(3)
  // The last row's top edge against the middle of the small one, at 170.
  expect(slot(191, 3)).toBe(3)
  expect(slot(189, 3)).toBe(2)
  expect(slot(-400, 3)).toBe(0)
  // A pinned row ends the way.
  expect(slot(400, 0, 1)).toBe(1)
})

it("takes the cell under it in a grid, and the end of a line past its last cell", () => {
  const cells = layOut(
    Array.from({ length: 8 }, () => ({ x: 100, y: 60 })),
    "grid",
    10,
    320
  )
  const slot = (x: number, y: number, index: number, rtl = false) =>
    getSortSlot(
      { x, y },
      index,
      [0, 7],
      (at) => {
        const cell = cells[at]!
        return rtl ? { ...cell, left: 220 - cell.left } : cell
      },
      { axis: "grid", gap: 10, rtl }
    )
  const middle = (at: number) =>
    [cells[at]!.left + 50, cells[at]!.top + 30] as const
  for (const from of cells.keys())
    for (const to of cells.keys()) {
      expect(slot(...middle(to), from)).toBe(to)
      const [x, y] = middle(to)
      expect(slot(320 - x, y, from, true)).toBe(to)
    }
  // Next to the last tile, under the grid and above it.
  expect(slot(300, 170, 0)).toBe(7)
  expect(slot(50, 900, 0)).toBe(6)
  expect(slot(270, -900, 7)).toBe(2)
  // Between two lines it stays with its own.
  expect(slot(50, 65, 0)).toBe(0)
  expect(slot(50, 65, 3)).toBe(3)
})

it("settles after one change of places, so a resting piece never flickers", () => {
  // A small generator, so a failure repeats.
  let seed = 7
  const random = (min: number, max: number) => {
    seed = (seed * 16807) % 2147483647
    return min + (seed % (max - min))
  }
  for (const axis of ["y", "x"] as const)
    for (let round = 0; round < 40; round++) {
      const gap = random(0, 12)
      const rows = Array.from({ length: 6 }, () => ({
        x: random(20, 200),
        y: random(20, 200),
      }))
      let index = random(0, 6)
      const held = rows[index]!
      const length = layOut(rows, axis, gap).at(-1)!
      const end = axis === "y" ? length.top + 200 : length.left + 200
      const others = rows.filter((row) => row !== held)
      for (let step = 0; step < 60; step++) {
        const at = random(-100, end)
        const point = axis === "y" ? { x: 0, y: at } : { x: at, y: 0 }
        const find = (from: number) =>
          getSortSlot(
            point,
            from,
            [0, 5],
            (cell) => layOut(others.toSpliced(from, 0, held), axis, gap)[cell]!,
            { axis }
          )
        index = find(index)
        expect(find(index)).toBe(index)
      }
    }
})

it("inserts on the nearest edge and mirrors inline edges in RTL", () => {
  expect(getDropPosition(14, 30)).toBe("before")
  expect(getDropPosition(15, 30)).toBe("after")
  expect(getDropPosition(14, 30, true)).toBe("after")
})

it("pulls a scroller harder the closer a drag is to its end", () => {
  expect(getEdgePull(200, 400)).toBe(0)
  expect(getEdgePull(24, 400)).toBe(-0.5)
  expect(getEdgePull(376, 400)).toBe(0.5)
  // Past either end it pulls no harder.
  expect(getEdgePull(-50, 400)).toBe(-1)
  expect(getEdgePull(500, 400)).toBe(1)
  // A short scroller keeps a middle that does not pull.
  expect(getEdgePull(30, 60)).toBe(0)
  expect(getEdgePull(0, 0)).toBe(0)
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
  // Without a mask the number keeps its own punctuation.
  expect(formatPhone("(912) 345", undefined, { code: "+351" }).value).toBe(
    "(912) 345"
  )
  expect(formatPhone("+1 (415) 555-0123", undefined, { code: "+1" })).toEqual({
    value: "(415) 555-0123",
    caret: 14,
  })
})

it("keeps a number from another country whole", () => {
  const format = (text: string, caret?: number) =>
    formatPhone(text, "### ### ###", { code: "+351", caret })
  expect(format("+").value).toBe("+")
  expect(format("+35").value).toBe("+35")
  expect(format("+351").value).toBe("")
  expect(format("+44 7700 900123", 6)).toEqual({
    value: "+447700900123",
    caret: 5,
  })
  expect(format("0044 7700 900123").value).toBe("+447700900123")
})

it("takes a mask that writes its calling code", () => {
  /** Types at the end, one key at a time, as a field sees it. */
  const type = (text: string, mask: string, code?: string) =>
    Array.from(text).reduce(
      (previous, key) =>
        formatPhone(previous + key, mask, { code, previous }).value,
      ""
    )
  const mask = "+1 (###) ###-####"
  expect(type("4155550123", mask)).toBe("+1 (415) 555-0123")
  expect(type("+14155550123", mask)).toBe("+1 (415) 555-0123")
  expect(type("4155550123", mask, "+1")).toBe("+1 (415) 555-0123")
  // A number with another code doesn't fit, so it stays whole.
  expect(formatPhone("+351 912 345 678", mask).value).toBe("+351912345678")
  // The last digit goes with all the mask wrote before it.
  const back = { previous: "+1 (4", deletion: "deleteContentBackward" }
  expect(formatPhone("+1 (", mask, back).value).toBe("")
  // Its other digits are ones to type, not to repeat.
  expect(type("11987654321", "(##) 9####-####")).toBe("(11) 98765-4321")
  expect(type("02079460958", "0## #### ####")).toBe("020 7946 0958")
  expect(type("+447700900123", "+## #### ######")).toBe("+44 7700 900123")
})

it("drops the 0 in brackets of a whole number", () => {
  const text = "+44 (0)7700 900123"
  expect(toE164(undefined, text)).toBe("+447700900123")
  expect(formatPhone(text, "##### ######", { code: "+44" }).value).toBe(
    "77009 00123"
  )
  expect(formatPhone(text, undefined, { code: "+44" }).value).toBe(
    "7700 900123"
  )
  expect(formatPhone(text, "### ### ###", { code: "+351" }).value).toBe(
    "+447700900123"
  )
  // Nobody's calling code is in front of this one.
  expect(formatPhone("(0) 123", "### ###").value).toBe("012 3")
})

it("finds the country of a whole number", () => {
  const countries = [
    { id: "PT", code: "+351" },
    { id: "US", code: "+1" },
    { id: "CA", code: "+1" },
    { id: "BS", code: "+1 242" },
  ]
  const find = (text: string, current?: { id: string; code: string }) =>
    findCountry(text, countries, current)?.id
  expect(find("+351 912 345 678")).toBe("PT")
  expect(find("(+351) 912 345 678")).toBe("PT")
  expect(find("00351 912 345 678")).toBe("PT")
  expect(find("+1 415 555 0123")).toBe("US")
  expect(find("+1 415 555 0123", countries[2])).toBe("CA")
  expect(find("+1 242 359 1234", countries[2])).toBe("BS")
  expect(find("+44 7700 900123")).toBeUndefined()
  // National numbers say nothing, even one that starts like a code.
  expect(find("351 912 345")).toBeUndefined()
  expect(find("001 234 567")).toBeUndefined()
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
  expect(getSwipeDirection({ x: -18, y: 2 }, "x", 40, -900)).toBe("left")
  expect(getSwipeDirection({ x: -18, y: 2 }, "x", 40, -200)).toBeUndefined()
  expect(getSwipeDirection({ x: -6, y: 0 }, "x", 40, -2000)).toBeUndefined()
})

it("takes a swipe back when it is flicked the other way", () => {
  expect(getSwipeDirection({ x: -80, y: 0 }, "x", 40, 900)).toBeUndefined()
  expect(getSwipeDirection({ x: 80, y: 0 }, "x", 40, -900)).toBeUndefined()
  // A slow drift back before letting go still counts.
  expect(getSwipeDirection({ x: -80, y: 0 }, "x", 40, 200)).toBe("left")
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
  // A whole number is one already, whichever country is chosen.
  expect(toE164("+351", "+44 7700 900123")).toBe("+447700900123")
  expect(toE164(undefined, "0044 7700 900123")).toBe("+447700900123")
  // Up to three digits can all be the calling code.
  for (const start of ["+", "+3", "+35", "+351"])
    expect(toE164("+351", start)).toBe("")
  // Arabic, Persian, Hindi, full-width.
  for (const digits of [
    "٩١٢٣٤٥٦٧٨",
    "۹۱۲۳۴۵۶۷۸",
    "९१२३४५६७८",
    "９１２３４５６７８",
  ])
    expect(toE164("+351", digits)).toBe("+351912345678")
})

it("leaves out what is only dialled at home, country by country", () => {
  // As people write them there, against Google's libphonenumber.
  const numbers = {
    "+1": ["1 (415) 555-0123", "+14155550123"],
    "+7": ["8 (912) 345-67-89", "+79123456789"],
    "+36": ["06 20 123 4567", "+36201234567"],
    "+39": ["06 6982 1234", "+390669821234"],
    "+225": ["07 08 12 34 56", "+2250708123456"],
    "+229": ["01 95 12 34 56", "+2290195123456"],
    "+241": ["060 03 12 34", "+24160031234"],
    "+250": ["0788 123 456", "+250788123456"],
    "+375": ["8 029 491-19-11", "+375294911911"],
    "+992": ["00 123 4567", "+992001234567"],
  }
  for (const [code, [text, whole]] of Object.entries(numbers))
    expect(toE164(code, text!)).toBe(whole)
  // Numbers there can start with the same digit, so a shorter one keeps it.
  expect(toE164("+7", "812 345-67-89")).toBe("+78123456789")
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
