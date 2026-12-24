import { describe, expect, it, vi } from "vitest"

import {
  createControlsStore,
  evaluateNumberText,
  formatControlBytes,
  formatControlNumber,
  getAngleFromPoint,
  getConditionPaths,
  getFileNameFromUrl,
  getScrubPoints,
  getSidesMode,
  getStepSize,
  getValueAt,
  isSameProps,
  isSameValue,
  matchesCondition,
  mergeControlValues,
  MIXED,
  moveListItem,
  resolveControlVariables,
  resolveNumberText,
  scaleLinked,
  scrubNumber,
  searchControls,
  setSides,
  setValueAt,
  toControlsJson,
} from "./controls-model"

describe("paths", () => {
  it("reads and writes nested values without touching the rest", () => {
    const values = { width: 4, shadow: { x: 1, y: 2 }, stops: [{ at: 0 }] }
    const next = setValueAt(values, "shadow.x", 9)
    expect(getValueAt(next, "shadow.x")).toBe(9)
    expect(next.stops).toBe(values.stops)
    expect(values.shadow.x).toBe(1)
    expect(getValueAt(setValueAt(values, "stops.0.at", 1), "stops")).toEqual([
      { at: 1 },
    ])
  })

  it("keeps the object when nothing changes, and makes missing parents", () => {
    const values = { width: 4 }
    expect(setValueAt(values, "width", 4)).toBe(values)
    expect(setValueAt(values, "shadow.x", 1)).toEqual({
      width: 4,
      shadow: { x: 1 },
    })
  })

  it("never writes through the prototype", () => {
    expect(setValueAt({}, "__proto__.polluted", true)).toEqual({})
    expect(Reflect.get({}, "polluted")).toBeUndefined()
  })
})

describe("comparing values", () => {
  it("compares objects and lists by content", () => {
    expect(isSameValue({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true)
    expect(isSameValue({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(isSameValue([1, 2], [2, 1])).toBe(false)
    expect(isSameValue(Number.NaN, Number.NaN)).toBe(true)
  })

  it("marks what differs across a selection as mixed", () => {
    expect(
      mergeControlValues([
        { width: 10, radius: 4 },
        { width: 20, radius: 4 },
      ])
    ).toEqual({ width: MIXED, radius: 4 })
    expect(mergeControlValues([])).toEqual({})
  })

  it("keeps a property only some of the selection has as mixed", () => {
    expect(mergeControlValues([{ a: 1 }, {}])).toEqual({ a: MIXED })
  })

  it("leaves mixed values out of JSON", () => {
    expect(toControlsJson({ width: MIXED, radius: 4 })).toBe(
      '{\n  "radius": 4\n}'
    )
  })
})

describe("the store", () => {
  it("has nothing to go back to inside what someone added", () => {
    const store = createControlsStore<Record<string, unknown>>({
      border: null,
      shadow: { x: 0 },
      items: [{ size: 1 }],
      range: [0, 10],
    })
    store.set("border", { width: 1 })
    store.set("shadow.x", 4)
    store.set("items.0.size", 2)
    store.set("range.1", 8)
    expect(store.isModified("border")).toBe(true)
    expect(store.isModified("border.width")).toBe(false)
    expect(store.isModified("shadow.x")).toBe(true)
    expect(store.isModified("items")).toBe(true)
    expect(store.isModified("items.0.size")).toBe(false)
    expect(store.isModified("range.1")).toBe(true)
  })

  it("tells only the readers whose value changed", () => {
    const store = createControlsStore({ width: 1, shadow: { x: 0, y: 0 } })
    const width = vi.fn()
    const x = vi.fn()
    const y = vi.fn()
    const shadow = vi.fn()
    store.subscribe("width", width)
    store.subscribe("shadow.x", x)
    store.subscribe("shadow.y", y)
    store.subscribe("shadow", shadow)
    store.set("shadow.x", 5)
    expect(x).toHaveBeenCalledOnce()
    expect(shadow).toHaveBeenCalledOnce()
    expect(y).not.toHaveBeenCalled()
    expect(width).not.toHaveBeenCalled()
  })

  it("reports each change, and a commit with the value it started from", () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const store = createControlsStore({ width: 1 })
    store.listen({ onChange, onCommit })
    store.set("width", 2)
    store.set("width", 3)
    expect(onChange).toHaveBeenLastCalledWith(
      { width: 3 },
      { name: "width", value: 3, previousValue: 2 }
    )
    expect(onCommit).not.toHaveBeenCalled()
    store.commit("width")
    expect(onCommit).toHaveBeenCalledWith(
      { width: 3 },
      { name: "width", value: 3, previousValue: 1 }
    )
    store.commit("width")
    expect(onCommit).toHaveBeenCalledOnce()
  })

  it("leaves a controlled store to its owner", () => {
    const store = createControlsStore({ width: 1 })
    const reader = vi.fn()
    const onChange = vi.fn()
    store.subscribe("width", reader)
    store.listen({ onChange, isControlled: true })
    store.set("width", 2)
    expect(onChange).toHaveBeenCalledOnce()
    expect(store.getValue("width")).toBe(1)
    store.sync({ width: 2 })
    expect(store.getValue("width")).toBe(2)
    expect(reader).toHaveBeenCalledOnce()
  })

  it("commits a controlled edit before its owner has rendered", () => {
    const store = createControlsStore({ width: 1, height: 1 })
    const onChange = vi.fn()
    const onCommit = vi.fn()
    store.listen({ onChange, onCommit, isControlled: true })
    store.set("width", 2)
    store.set("height", 3)
    store.commit("width")
    expect(onChange).toHaveBeenLastCalledWith(
      { width: 2, height: 3 },
      { name: "height", value: 3, previousValue: 1 }
    )
    expect(onCommit).toHaveBeenCalledWith(
      { width: 2, height: 3 },
      { name: "width", value: 2, previousValue: 1 }
    )
  })

  it("forgets a change its owner turned down", async () => {
    const store = createControlsStore({ width: 1, height: 1 })
    const onChange = vi.fn()
    store.listen({ onChange, isControlled: true })
    store.set("width", 2)
    await Promise.resolve()
    store.set("height", 3)
    expect(onChange).toHaveBeenLastCalledWith(
      { width: 1, height: 3 },
      expect.anything()
    )
  })

  it("resets one name, or all of them in one change", () => {
    const store = createControlsStore({ width: 1, radius: 2 })
    store.set("width", 5)
    store.set("radius", 6)
    expect(store.isModified("width")).toBe(true)
    store.reset("width")
    expect(store.get()).toEqual({ width: 1, radius: 6 })
    const reader = vi.fn()
    store.subscribe("radius", reader)
    store.reset()
    expect(store.get()).toEqual({ width: 1, radius: 2 })
    expect(reader).toHaveBeenCalledOnce()
    expect(store.isModified()).toBe(false)
  })

  it("stops telling a reader that left", () => {
    const store = createControlsStore({ width: 1 })
    const reader = vi.fn()
    store.subscribe("width", reader)()
    store.set("width", 2)
    expect(reader).not.toHaveBeenCalled()
  })
})

describe("typed numbers", () => {
  it.each([
    ["320", 320],
    ["320/2", 160],
    ["10 + 5 * 2", 20],
    ["(10 + 5) * 2", 30],
    ["-4", -4],
    ["2 - -3", 5],
    ["1,5", 1.5],
    ["1,250.5", 1250.5],
    ["12px", 12],
    ["1/0", null],
    ["", null],
    ["px", null],
    ["4 +", null],
    ["2 3", null],
    ["(2", null],
  ])("reads %s", (text, value) => {
    expect(evaluateNumberText(text)).toBe(value)
  })

  it("clamps, and rounds away float noise", () => {
    expect(resolveNumberText("0.1+0.2", {})).toBe(0.3)
    expect(resolveNumberText("400", { max: 360 })).toBe(360)
    expect(resolveNumberText("abc", { max: 360 })).toBeNull()
  })

  it("steps by ten with Shift and a tenth with Alt", () => {
    expect(getStepSize({ step: 1 }, {})).toBe(1)
    expect(getStepSize({ step: 1 }, { shiftKey: true })).toBe(10)
    expect(getStepSize({ step: 1 }, { altKey: true })).toBe(0.1)
    expect(getStepSize({ step: 5, largeStep: 25 }, { shiftKey: true })).toBe(25)
  })

  it("scrubs from the value the drag started on", () => {
    expect(scrubNumber({ start: 10, travel: 25, step: 1 })).toBe(35)
    expect(scrubNumber({ start: 0.5, travel: 3, step: 0.1 })).toBe(0.8)
    expect(scrubNumber({ start: 10, travel: -50, step: 1, min: 0 })).toBe(0)
  })

  it("takes a longer drag per step over a short range", () => {
    expect(getScrubPoints({ step: 1 })).toBe(1)
    expect(getScrubPoints({ min: 0, max: 1000 })).toBe(1)
    expect(getScrubPoints({ min: 0, max: 40 })).toBe(4)
    expect(getScrubPoints({ min: 0, max: 4 })).toBe(8)
  })

  it("writes a number at the precision of its step", () => {
    expect(formatControlNumber(1 / 3, { step: 0.01 })).toBe("0.33")
    expect(formatControlNumber(12, { step: 0.01 })).toBe("12")
    expect(formatControlNumber(1.25, { step: 1 })).toBe("1.25")
    expect(formatControlNumber(null)).toBe("")
  })
})

describe("grouped numbers", () => {
  it("scales the other axis when linked", () => {
    expect(scaleLinked({ x: 100, y: 50 }, "x", 200)).toEqual({ x: 200, y: 100 })
    expect(scaleLinked({ x: 0, y: 0 }, "x", 8)).toEqual({ x: 8, y: 8 })
  })

  it("reads whether four sides share a value", () => {
    const sides = (t: number, r: number, b: number, l: number) => ({
      top: t,
      right: r,
      bottom: b,
      left: l,
    })
    expect(getSidesMode(sides(8, 8, 8, 8))).toBe("all")
    expect(getSidesMode(sides(8, 4, 8, 4))).toBe("axis")
    expect(getSidesMode(sides(8, 4, 8, 5))).toBe("each")
    expect(setSides(sides(1, 2, 3, 4), ["top", "bottom"], 9)).toEqual(
      sides(9, 2, 9, 4)
    )
  })

  it("turns a point on a dial into degrees, up being zero", () => {
    expect(getAngleFromPoint(0, -10)).toBe(0)
    expect(getAngleFromPoint(10, 0)).toBe(90)
    expect(getAngleFromPoint(0, 10)).toBe(180)
    expect(getAngleFromPoint(-10, 0)).toBe(270)
    expect(getAngleFromPoint(10, -9, 15)).toBe(45)
  })
})

describe("finding rows", () => {
  const entries = [
    { id: "w", label: "Width", keywords: ["size"], groups: ["layout"] },
    { id: "r", label: "Corner radius", groups: ["layout"] },
    { id: "x", label: "X", groups: ["shadow", "effects"] },
  ]

  it("matches every word, in the label or its keywords", () => {
    expect(searchControls(entries, "rad cor")?.rows).toEqual(new Set(["r"]))
    expect(searchControls(entries, "SIZE")?.rows).toEqual(new Set(["w"]))
    expect(searchControls(entries, "zzz")?.rows.size).toBe(0)
  })

  it("keeps every group around a match", () => {
    expect(searchControls(entries, "x")?.groups).toEqual(
      new Set(["shadow", "effects"])
    )
  })

  it("is off for a blank query", () => {
    expect(searchControls(entries, "  ")).toBeNull()
  })
})

describe("props", () => {
  it("compares data by what it holds, and elements and functions by identity", () => {
    const icon = { $$typeof: Symbol.for("react.element"), type: "svg" }
    const onChange = () => {}
    expect(
      isSameProps(
        { label: "Align", options: [{ value: "left", icon }], onChange },
        { label: "Align", options: [{ value: "left", icon }], onChange }
      )
    ).toBe(true)
    expect(isSameProps({ options: ["a"] }, { options: ["b"] })).toBe(false)
    expect(isSameProps({ options: ["a"] }, { options: ["a", "b"] })).toBe(false)
    expect(isSameProps({ icon }, { icon: { ...icon } })).toBe(false)
    expect(isSameProps({ onChange }, { onChange: () => {} })).toBe(false)
    expect(isSameProps({ min: undefined }, { max: undefined })).toBe(false)
  })
})

describe("conditions", () => {
  it("reads a name, a name with a value, a list of values and a function", () => {
    const values = { shadow: true, type: "spring" }
    expect(matchesCondition("shadow", values)).toBe(true)
    expect(matchesCondition({ type: "spring" }, values)).toBe(true)
    expect(matchesCondition({ type: ["ease", "spring"] }, values)).toBe(true)
    expect(matchesCondition({ type: "spring", shadow: null }, values)).toBe(
      false
    )
    expect(matchesCondition((all) => all.type === "ease", values)).toBe(false)
    expect(matchesCondition(undefined, values)).toBe(true)
  })

  it("names values from the object the row sits in", () => {
    const values = { items: [{ type: "ease" }] }
    expect(matchesCondition({ type: "ease" }, values, "items.0")).toBe(true)
    expect(getConditionPaths({ type: "ease" }, "items.0")).toEqual([
      "items.0.type",
    ])
    expect(getConditionPaths(() => true)).toBeUndefined()
    expect(getConditionPaths(undefined)).toEqual([])
  })
})

describe("lists", () => {
  it("moves an item and ignores places that don't exist", () => {
    const list = ["a", "b", "c"]
    expect(moveListItem(list, 0, 2)).toEqual(["b", "c", "a"])
    expect(moveListItem(list, 0, 3)).toBe(list)
    expect(moveListItem(list, 1, 1)).toBe(list)
  })
})

describe("files", () => {
  it("writes a size in a few characters", () => {
    expect(formatControlBytes(640)).toBe("640 B")
    expect(formatControlBytes(3400)).toBe("3.4 KB")
    expect(formatControlBytes(999_900)).toBe("1 MB")
    expect(formatControlBytes(12_000_000)).toBe("12 MB")
  })

  it("names an image after its address", () => {
    expect(getFileNameFromUrl("https://x.test/a/cover%20one.png?w=2")).toBe(
      "cover one.png"
    )
    expect(getFileNameFromUrl("blob:https://x.test/1-2")).toBe("Image")
    expect(getFileNameFromUrl("https://x.test/100%.png")).toBe("100%.png")
  })
})

describe("variables", () => {
  it("replaces every bound value, however deep, and leaves the rest", () => {
    const variables = [{ name: "space-4", label: "space/4", value: 16 }]
    expect(
      resolveControlVariables(
        {
          gap: { variable: "space-4" },
          shadow: [{ x: { variable: "space-4" }, y: 2 }],
          radius: 4,
        },
        variables
      )
    ).toEqual({ gap: 16, shadow: [{ x: 16, y: 2 }], radius: 4 })
  })
})
