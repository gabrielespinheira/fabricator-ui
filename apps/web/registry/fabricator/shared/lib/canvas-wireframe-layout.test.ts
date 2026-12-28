import { describe, expect, it } from "vitest"

import { type CanvasRect } from "./canvas-model"
import {
  getElementAt,
  getElementBoxes,
  getScreenDrop,
  getStartScreen,
  type ScreenView,
} from "./canvas-wireframe-layout"
import { type ElementKinds } from "./canvas-wireframe-model"
import { type CanvasElement } from "./canvas-wireframe-tree"

const KINDS = new Map([
  ["heading", { type: "heading" }],
  ["separator", { type: "separator" }],
  ["button", { type: "button", links: true }],
  ["card", { type: "card", accepts: true }],
  ["row", { type: "row", accepts: ["button"], direction: "row" }],
  ["top-bar", { type: "top-bar", pinned: "top" }],
  ["bottom-nav", { type: "bottom-nav", pinned: "bottom" }],
]) as unknown as ElementKinds

const ELEMENTS: CanvasElement[] = [
  { id: "bar", type: "top-bar" },
  { id: "title", type: "heading" },
  { id: "rule", type: "separator" },
  {
    id: "card",
    type: "card",
    children: [
      { id: "row", type: "row", children: [{ id: "pay", type: "button" }] },
    ],
  },
]

const at = (y: number, height: number, x = 10, width = 300): CanvasRect => ({
  x,
  y,
  width,
  height,
})
const RECTS: Record<string, CanvasRect> = {
  bar: at(0, 40, 0, 320),
  title: at(60, 30),
  rule: at(100, 1),
  card: at(120, 120),
  row: at(140, 60, 20, 280),
  pay: at(150, 40, 30, 100),
}
const ROOT = { x: 0, y: 0, width: 320, height: 600 }

const view: ScreenView = {
  elements: ELEMENTS,
  kinds: KINDS,
  layout: {
    boxes: getElementBoxes(ELEMENTS, KINDS, (id) => RECTS[id] ?? null),
    root: ROOT,
    hasAbove: false,
    hasBelow: false,
  },
}

describe("what's at a point of a screen", () => {
  it("is the innermost element", () => {
    expect(getElementAt(view, { x: 50, y: 160 })).toBe("pay")
    expect(getElementAt(view, { x: 200, y: 160 })).toBe("row")
    expect(getElementAt(view, { x: 200, y: 230 })).toBe("card")
  })

  it("can be a line one can hardly hit", () => {
    expect(getElementAt(view, { x: 50, y: 105 })).toBe("rule")
  })

  it("is nothing off the screen, or before it's drawn", () => {
    expect(getElementAt(view, { x: 50, y: 700 })).toBeNull()
    expect(getElementAt({ ...view, layout: null }, { x: 5, y: 5 })).toBeNull()
  })
})

describe("where an element lands", () => {
  it("is always the same place for a bar", () => {
    for (const y of [10, 300, 590]) {
      expect(getScreenDrop(view, { x: 50, y }, { type: "top-bar" }).index).toBe(
        0
      )
      expect(
        getScreenDrop(view, { x: 50, y }, { type: "bottom-nav" })
      ).toMatchObject({ parentId: null, index: 4 })
    }
  })

  it("is in a box only where the box takes it", () => {
    expect(
      getScreenDrop(view, { x: 200, y: 160 }, { type: "button" }).parentId
    ).toBe("row")
    expect(
      getScreenDrop(view, { x: 200, y: 160 }, { type: "heading" }).parentId
    ).toBe("card")
  })

  it("never is inside itself", () => {
    expect(
      getScreenDrop(view, { x: 200, y: 160 }, { type: "card", id: "card" })
        .parentId
    ).toBeNull()
  })
})

describe("a prototype", () => {
  it("starts at the selected screen, else the first across", () => {
    const screens = [
      { id: "b", position: { x: 500, y: 0 } },
      { id: "a", position: { x: 0, y: 40 } },
    ] as unknown as Parameters<typeof getStartScreen>[0]
    expect(getStartScreen(screens, [])).toBe("a")
    expect(getStartScreen(screens, ["b"])).toBe("b")
    expect(getStartScreen([], [])).toBeUndefined()
  })
})
