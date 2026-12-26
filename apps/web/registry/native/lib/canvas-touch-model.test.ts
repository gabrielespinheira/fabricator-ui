import { describe, expect, it } from "vitest"

import { getOutlinePolygon } from "@/registry/fabricator/shared/lib/canvas-outline"
import {
  type CanvasLineTarget,
  type CanvasTouchNode,
  findCornerAt,
  findHandleAt,
  findLineTarget,
  findNodeAt,
  getCarriedIds,
  getDragRoots,
  getPinShift,
  getResizedBox,
  getTouchAnchor,
  isFillingView,
} from "@/registry/native/lib/canvas-touch-model"

function node(
  id: string,
  x: number,
  y: number,
  rest: Partial<CanvasTouchNode> = {}
): CanvasTouchNode {
  return {
    id,
    parentId: null,
    place: { get: () => ({ x, y }), set: () => {} },
    width: 200,
    height: 60,
    polygon: null,
    isOpen: false,
    isMovable: true,
    isSelected: false,
    isConnectable: true,
    isOutlined: false,
    isHeld: false,
    resize: null,
    held: null,
    hasParts: false,
    handles: [
      { id: null, kind: "target", side: "left", x: 0, y: 30 },
      { id: null, kind: "source", side: "right", x: 200, y: 30 },
    ],
    ...rest,
  }
}

const diamond = getOutlinePolygon("M50 0L100 50L50 100L0 50Z")

describe("findNodeAt", () => {
  it("takes the first of the list, which is the topmost", () => {
    const nodes = [node("b", 20, 20), node("a", 0, 0)]
    expect(findNodeAt(nodes, { x: 40, y: 40 }, 1)).toBe(0)
    expect(findNodeAt(nodes, { x: 5, y: 5 }, 1)).toBe(1)
  })

  it("misses the free corner of a shape for what's under it", () => {
    const shape = node("s", 0, 0, {
      width: 100,
      height: 100,
      polygon: diamond,
    })
    const under = node("u", 0, 0, { width: 100, height: 100 })
    expect(findNodeAt([shape, under], { x: 50, y: 50 }, 1)).toBe(0)
    expect(findNodeAt([shape, under], { x: 2, y: 2 }, 1)).toBe(1)
  })

  it("forgives a near miss of a node inside an open group", () => {
    const group = node("g", 0, 0, { width: 400, height: 400, isOpen: true })
    const nodes = [node("a", 100, 100), group]
    expect(findNodeAt(nodes, { x: 95, y: 120 }, 1)).toBe(0)
    expect(findNodeAt(nodes, { x: 80, y: 120 }, 1)).toBe(1)
    // The same miss is wider on the canvas when zoomed out.
    expect(findNodeAt(nodes, { x: 80, y: 120 }, 0.3)).toBe(0)
  })

  it("presses a drawn line only near it", () => {
    const ink = node("i", 0, 0, {
      width: 100,
      height: 100,
      stroke: {
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
        ],
        reach: 6,
      },
    })
    expect(findNodeAt([ink], { x: 52, y: 48 }, 1)).toBe(0)
    expect(findNodeAt([ink], { x: 90, y: 10 }, 1)).toBe(-1)
  })
})

describe("findHandleAt", () => {
  it("reaches further off a node than on it", () => {
    const nodes = [node("a", 0, 0)]
    expect(findHandleAt(nodes, { x: 220, y: 30 }, 1)?.handle.kind).toBe(
      "source"
    )
    expect(findHandleAt(nodes, { x: 180, y: 30 }, 1)).toBeNull()
    expect(findHandleAt(nodes, { x: 192, y: 30 }, 1)?.handle.kind).toBe(
      "source"
    )
  })

  it("leaves a zoomed out node free to drag", () => {
    // 200 wide at 20%: 40 points on screen.
    const nodes = [node("a", 0, 0)]
    expect(findHandleAt(nodes, { x: 40, y: 30 }, 0.2)).toBeNull()
    expect(findHandleAt(nodes, { x: 60, y: 30 }, 0.2)).toBeNull()
  })

  it("doesn't reach a handle another node covers", () => {
    const nodes = [node("top", 190, 0), node("a", 0, 0)]
    const found = findHandleAt(nodes, { x: 200, y: 50 }, 1)
    expect(found?.node.id).not.toBe("a")
  })

  it("offers a shape's sides once it's selected", () => {
    const sides = node("s", 0, 0, {
      isOutlined: true,
      handles: [
        { id: "top", kind: "source", side: "top", x: 100, y: 0, isSide: true },
      ],
    })
    expect(findHandleAt([sides], { x: 100, y: -8 }, 1)).toBeNull()
    expect(
      findHandleAt([{ ...sides, isSelected: true }], { x: 100, y: -8 }, 1)
        ?.handle.id
    ).toBe("top")
  })
})

describe("resizing", () => {
  const rule = { minWidth: 120, minHeight: 40, isProportional: false }

  it("finds the corner of a selected node only", () => {
    const own = node("a", 0, 0, { resize: rule })
    expect(findCornerAt([own], { x: 205, y: 65 }, 1)).toBeNull()
    expect(
      findCornerAt([{ ...own, isSelected: true }], { x: 205, y: 65 }, 1)?.corner
    ).toEqual({ x: 1, y: 1 })
    expect(
      findCornerAt([{ ...own, isSelected: true }], { x: -5, y: -5 }, 1)?.corner
    ).toEqual({ x: -1, y: -1 })
  })

  it("keeps the opposite corner where it is, down to the least size", () => {
    const box = { x: 0, y: 0, width: 200, height: 60 }
    expect(
      getResizedBox(box, { x: -1, y: -1 }, { x: 150, y: 10 }, rule)
    ).toEqual({ x: 80, y: 10, width: 120, height: 50 })
    expect(
      getResizedBox(
        box,
        { x: 1, y: 1 },
        { x: 100, y: 0 },
        {
          ...rule,
          isProportional: true,
        }
      )
    ).toEqual({ x: 0, y: 0, width: 300, height: 90 })
  })
})

describe("what a drag moves", () => {
  const nodes = [
    node("child", 0, 0, { parentId: "group", isSelected: true }),
    node("group", 0, 0, { isOpen: true, isSelected: true }),
    node("other", 0, 0, { isSelected: true }),
    node("locked", 0, 0, { isSelected: true, isMovable: false }),
    node("alone", 0, 0),
  ]

  it("is the selection when it starts on it, and the node alone when not", () => {
    const [child, , , , alone] = nodes
    expect(child && getDragRoots(nodes, child)).toEqual(["group", "other"])
    expect(alone && getDragRoots(nodes, alone)).toEqual(["alone"])
  })

  it("takes along what a group holds", () => {
    expect(getCarriedIds(nodes, ["group"])).toEqual(["child", "group"])
  })

  it("ends when two nodes hold each other", () => {
    const loop = [
      node("a", 0, 0, { parentId: "b" }),
      node("b", 0, 0, { parentId: "a" }),
    ]
    expect(getCarriedIds(loop, ["c"])).toEqual([])
  })
})

describe("isFillingView", () => {
  it("is a large node nobody selected", () => {
    const screen = node("s", 0, 0, { width: 390, height: 700 })
    const frame = { width: 390, height: 700 }
    expect(isFillingView(screen, 0.6, frame)).toBe(true)
    expect(isFillingView(screen, 0.4, frame)).toBe(false)
    expect(isFillingView({ ...screen, isSelected: true }, 0.6, frame)).toBe(
      false
    )
  })
})

describe("lines", () => {
  const targets: CanvasLineTarget[] = [
    {
      nodeId: "b",
      handleId: "first",
      kind: "target",
      point: { x: 0, y: 10 },
    },
    {
      nodeId: "b",
      handleId: "second",
      kind: "target",
      point: { x: 0, y: 50 },
    },
    { nodeId: "b", handleId: null, kind: "target", point: null },
  ]

  it("joins the nearest handle, else the one for the whole node", () => {
    const nodes = [node("b", 300, 0)]
    expect(findLineTarget(targets, nodes, { x: 290, y: 8 }, 1)).toBe(0)
    expect(findLineTarget(targets, nodes, { x: 305, y: 48 }, 1)).toBe(1)
    expect(findLineTarget(targets, nodes, { x: 400, y: 30 }, 1)).toBe(2)
    expect(findLineTarget(targets, nodes, { x: 200, y: 30 }, 1)).toBe(-1)
  })

  it("doesn't join a handle under another node", () => {
    const nodes = [node("cover", 200, 0), node("b", 300, 0)]
    expect(findLineTarget(targets, nodes, { x: 295, y: 8 }, 1)).toBe(-1)
  })

  it("meets a card at its handle and a shape on its edge", () => {
    const card = node("a", 10, 20)
    expect(getTouchAnchor(card, "source", null).handle).toEqual({
      x: 210,
      y: 50,
      side: "right",
    })
    const shape = node("s", 0, 0, {
      isOutlined: true,
      polygon: diamond,
      handles: [
        { id: "top", kind: "source", side: "top", x: 50, y: 0, isSide: true },
      ],
    })
    expect(getTouchAnchor(shape, "source", null).side).toBeNull()
    expect(getTouchAnchor(shape, "source", "top").side).toBe("top")
    expect(getTouchAnchor(shape, "source", "top").handle).toBeUndefined()
    // A line that arrives keeps to its side too.
    expect(getTouchAnchor(shape, "target", "top").side).toBe("top")
  })
})

describe("getPinShift", () => {
  it("leaves a pin alone that the sheet doesn't cover", () => {
    expect(getPinShift(-40, 200)).toBe(0)
  })

  it("moves a covered pin clear of the sheet", () => {
    expect(getPinShift(80, 200)).toBe(80)
  })

  it("never moves it out of its canvas", () => {
    expect(getPinShift(420, 200)).toBe(200)
    expect(getPinShift(420, -10)).toBe(0)
  })
})
