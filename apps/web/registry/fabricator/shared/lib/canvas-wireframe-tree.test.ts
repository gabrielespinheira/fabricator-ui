import { describe, expect, it } from "vitest"

import {
  type CanvasElement,
  copyElement,
  type ElementBox,
  findElement,
  flattenElements,
  getElementDrop,
  getElementPath,
  getPressedElement,
  insertElement,
  placeElement,
  readElements,
  removeElement,
} from "./canvas-wireframe-tree"

const TREE: CanvasElement[] = [
  { id: "title", type: "heading" },
  {
    id: "card",
    type: "card",
    children: [
      { id: "name", type: "input" },
      { id: "row", type: "row", children: [{ id: "save", type: "button" }] },
    ],
  },
  { id: "foot", type: "text" },
]
const ids = (elements: readonly CanvasElement[] | null) =>
  elements && flattenElements(elements).map(({ id }) => id)

describe("a tree of elements", () => {
  it("reads only what is an element, however deep a file goes", () => {
    expect(
      readElements([null, "x", { id: 1, type: "a" }, { id: "a", type: "text" }])
    ).toEqual([{ id: "a", type: "text" }])
    expect(readElements({ id: "a" })).toEqual([])
    let deep: unknown = { id: "end", type: "stack" }
    for (let level = 0; level < 40; level += 1)
      deep = { id: `l${level}`, type: "stack", children: [deep] }
    expect(flattenElements(readElements([deep])).length).toBe(13)
  })

  it("finds one with what's round it", () => {
    const found = findElement(TREE, "row")
    expect(found?.parent?.id).toBe("card")
    expect(found?.index).toBe(1)
    expect(getElementPath(TREE, "save")).toEqual(["card", "row", "save"])
    expect(findElement(TREE, "gone")).toBeNull()
  })

  it("moves one, and never into itself", () => {
    expect(
      ids(placeElement(TREE, "foot", { parentId: "row", index: 0 }))
    ).toEqual(["title", "card", "name", "row", "foot", "save"])
    expect(placeElement(TREE, "card", { parentId: "row", index: 0 })).toBeNull()
    expect(
      placeElement(TREE, "card", { parentId: "card", index: 0 })
    ).toBeNull()
    expect(placeElement(TREE, "card", { parentId: null, index: 1 })).toBeNull()
  })

  it("leaves the tree it was given as it was", () => {
    const before = structuredClone(TREE)
    insertElement(
      TREE,
      { id: "new", type: "text" },
      { parentId: "row", index: 1 }
    )
    removeElement(TREE, "name")
    expect(TREE).toEqual(before)
    expect(ids(removeElement(TREE, "row"))).toEqual([
      "title",
      "card",
      "name",
      "foot",
    ])
  })

  it("copies one with ids of its own all the way in", () => {
    let count = 0
    const copy = copyElement(TREE[1], () => `c${(count += 1)}`)
    expect(ids([copy])).toEqual(["c1", "c2", "c3", "c4"])
  })
})

describe("what a press picks", () => {
  it("goes one level in each time", () => {
    expect(getPressedElement(TREE, "save", null)).toBe("card")
    expect(getPressedElement(TREE, "save", "card")).toBe("row")
    expect(getPressedElement(TREE, "save", "row")).toBe("save")
    expect(getPressedElement(TREE, "save", "save")).toBe("save")
  })

  it("reaches one beside what's picked at once", () => {
    expect(getPressedElement(TREE, "name", "row")).toBe("name")
    expect(getPressedElement(TREE, "title", "save")).toBe("title")
  })
})

describe("where something dropped lands", () => {
  const box = (
    id: string,
    parentId: string | null,
    y: number,
    height: number,
    extra: Partial<ElementBox> = {}
  ): ElementBox => ({
    id,
    parentId,
    rect: { x: 0, y, width: 300, height },
    direction: null,
    ...extra,
  })
  const root = { x: 0, y: 0, width: 300, height: 600 }
  const boxes = [
    box("bar", null, 0, 40, { isPinned: true }),
    box("title", null, 50, 30),
    box("card", null, 90, 200, { direction: "column" }),
    box("name", "card", 110, 40),
    box("row", "card", 170, 60, { direction: "row" }),
    {
      ...box("one", "row", 180, 40),
      rect: { x: 10, y: 180, width: 100, height: 40 },
    },
    {
      ...box("two", "row", 180, 40),
      rect: { x: 130, y: 180, width: 100, height: 40 },
    },
  ]

  it("goes between the two nearest, below the bar that stays on top", () => {
    expect(getElementDrop(boxes, root, { x: 100, y: 45 })).toMatchObject({
      parentId: null,
      index: 1,
    })
    expect(getElementDrop(boxes, root, { x: 100, y: 500 })).toMatchObject({
      parentId: null,
      index: 3,
    })
  })

  it("goes across in a row", () => {
    const drop = getElementDrop(boxes, root, { x: 120, y: 200 })
    expect(drop).toMatchObject({ parentId: "row", index: 1 })
    expect(drop.line).toEqual({ x: 120, y: 180, width: 0, height: 40 })
  })

  it("counts places without the one that moves", () => {
    expect(
      getElementDrop(boxes, root, { x: 100, y: 500 }, { movingId: "title" })
    ).toMatchObject({ parentId: null, index: 2 })
  })

  it("never lands in itself, or in a box that doesn't take it", () => {
    expect(
      getElementDrop(boxes, root, { x: 120, y: 200 }, { movingId: "card" })
        .parentId
    ).toBeNull()
    expect(
      getElementDrop(
        boxes,
        root,
        { x: 120, y: 200 },
        { canHold: (id) => id !== "row" }
      ).parentId
    ).toBe("card")
  })
})
