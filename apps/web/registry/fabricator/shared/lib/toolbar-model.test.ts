import { describe, expect, it } from "vitest"

import {
  getToolbarAxis,
  getToolbarEdgeDistances,
  getToolbarSeparatorOrientation,
  getToolbarToggleValue,
  isToolbarFieldKey,
  isToolbarScrollable,
} from "@/registry/fabricator/shared/lib/toolbar-model"

describe("getToolbarSeparatorOrientation", () => {
  it("stands across a horizontal toolbar", () => {
    expect(getToolbarSeparatorOrientation("horizontal")).toBe("vertical")
  })

  it("lies across a vertical toolbar", () => {
    expect(getToolbarSeparatorOrientation("vertical")).toBe("horizontal")
  })
})

describe("getToolbarAxis", () => {
  it("follows the toolbar's orientation", () => {
    expect(getToolbarAxis("horizontal")).toBe("x")
    expect(getToolbarAxis("vertical")).toBe("y")
  })
})

describe("getToolbarToggleValue", () => {
  it("presses one item at a time in a single group", () => {
    expect(
      getToolbarToggleValue({
        value: ["left"],
        item: "center",
        pressed: true,
        multiple: false,
      })
    ).toEqual(["center"])
  })

  it("releases the pressed item in a single group", () => {
    expect(
      getToolbarToggleValue({
        value: ["left"],
        item: "left",
        pressed: false,
        multiple: false,
      })
    ).toEqual([])
  })

  it("adds a pressed item in a multiple group, keeping the others", () => {
    expect(
      getToolbarToggleValue({
        value: ["bold"],
        item: "italic",
        pressed: true,
        multiple: true,
      })
    ).toEqual(["bold", "italic"])
  })

  it("removes a released item in a multiple group", () => {
    expect(
      getToolbarToggleValue({
        value: ["bold", "italic"],
        item: "bold",
        pressed: false,
        multiple: true,
      })
    ).toEqual(["italic"])
  })

  it("never lists an item twice", () => {
    expect(
      getToolbarToggleValue({
        value: ["bold"],
        item: "bold",
        pressed: true,
        multiple: true,
      })
    ).toEqual(["bold"])
  })
})

describe("isToolbarFieldKey", () => {
  const field = { selectionStart: 3, selectionEnd: 3, length: 6 }

  it("keeps a horizontal arrow in the field while the caret can move", () => {
    expect(
      isToolbarFieldKey({
        key: "ArrowLeft",
        orientation: "horizontal",
        ...field,
      })
    ).toBe(true)
    expect(
      isToolbarFieldKey({
        key: "ArrowRight",
        orientation: "horizontal",
        ...field,
      })
    ).toBe(true)
  })

  it("lets the toolbar move on from the field's start and end", () => {
    expect(
      isToolbarFieldKey({
        key: "ArrowLeft",
        orientation: "horizontal",
        selectionStart: 0,
        selectionEnd: 0,
        length: 6,
      })
    ).toBe(false)
    expect(
      isToolbarFieldKey({
        key: "ArrowRight",
        orientation: "horizontal",
        selectionStart: 6,
        selectionEnd: 6,
        length: 6,
      })
    ).toBe(false)
  })

  it("keeps an arrow that collapses a selection", () => {
    expect(
      isToolbarFieldKey({
        key: "ArrowLeft",
        orientation: "horizontal",
        selectionStart: 0,
        selectionEnd: 4,
        length: 6,
      })
    ).toBe(true)
  })

  it("leaves the arrows along a vertical toolbar and other keys to the toolbar", () => {
    expect(
      isToolbarFieldKey({ key: "ArrowDown", orientation: "vertical", ...field })
    ).toBe(false)
    expect(
      isToolbarFieldKey({ key: "Tab", orientation: "horizontal", ...field })
    ).toBe(false)
  })
})

describe("isToolbarScrollable", () => {
  it("scrolls once its items run past the toolbar", () => {
    expect(isToolbarScrollable({ content: 352, viewport: 300 })).toBe(true)
  })

  it("stays still when its items fit", () => {
    expect(isToolbarScrollable({ content: 300, viewport: 300 })).toBe(false)
    expect(isToolbarScrollable({ content: 240, viewport: 300 })).toBe(false)
  })

  it("ignores a sub-pixel difference from rounding", () => {
    expect(isToolbarScrollable({ content: 300.4, viewport: 300 })).toBe(false)
  })
})

describe("getToolbarEdgeDistances", () => {
  it("measures how much content is past each edge", () => {
    expect(
      getToolbarEdgeDistances({ offset: 20, content: 352, viewport: 300 })
    ).toEqual({ fromStart: 20, toEnd: 32 })
  })

  it("has nothing past either edge when the items fit", () => {
    expect(
      getToolbarEdgeDistances({ offset: 0, content: 240, viewport: 300 })
    ).toEqual({ fromStart: 0, toEnd: 0 })
  })

  it("clamps an overscroll bounce to the edge", () => {
    expect(
      getToolbarEdgeDistances({ offset: -12, content: 352, viewport: 300 })
    ).toEqual({ fromStart: 0, toEnd: 52 })
    expect(
      getToolbarEdgeDistances({ offset: 64, content: 352, viewport: 300 })
    ).toEqual({ fromStart: 52, toEnd: 0 })
  })
})
