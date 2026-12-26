import { describe, expect, it } from "bun:test"

import {
  defineCanvasKit,
  defineCanvasNode,
  resolveCanvasKits,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  type CanvasEdge,
  type CanvasNode,
  type CanvasRect,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  findLineAt,
  getJoinedEdgeIds,
  getLayers,
  getMapFit,
  getPlacedAnchor,
  getPlacedHandle,
  getTouchNodes,
  placeNodes,
} from "@/registry/native/lib/canvas-placed-model"
import { type CanvasTouchHandle } from "@/registry/native/lib/canvas-touch-model"

const kit = resolveCanvasKits([
  defineCanvasKit({
    name: "test",
    nodes: [
      defineCanvasNode({
        type: "frame",
        label: "Frame",
        data: {},
        container: {},
      }),
      defineCanvasNode({
        type: "diamond",
        label: "Decision",
        data: {},
        anchors: "outline",
        outline: ({ width, height }) => ({
          path: `M${width / 2} 0L${width} ${height / 2}L${width / 2} ${height}L0 ${height / 2}Z`,
        }),
      }),
    ],
  }),
])

function node(id: string, x: number, rest: Partial<CanvasNode> = {}) {
  return {
    id,
    position: { x, y: 0 },
    measured: { width: 100, height: 40 },
    data: {},
    ...rest,
  } satisfies CanvasNode
}

const ports: CanvasTouchHandle[] = [
  { id: null, kind: "target", side: "left", x: 0, y: 20 },
  { id: "yes", kind: "source", side: "right", x: 100, y: 10 },
  { id: "no", kind: "source", side: "right", x: 100, y: 30 },
]

const none = new Map()
const options = {
  isEditable: true,
  getPlace: (_id: string, start: { x: number; y: number }) => ({
    get: () => start,
    set: () => {},
  }),
  getStroke: () => undefined,
  getResize: () => null,
  getPartHost: () => null,
}

describe("placeNodes", () => {
  it("counts a node from the group it's in and leaves hidden ones out", () => {
    const placed = placeNodes(
      [
        node("g", 200, { type: "frame" }),
        node("a", 30, { parentId: "g" }),
        node("b", 0, { hidden: true }),
      ],
      kit,
      none,
      none
    )
    expect(placed.get("a")?.box).toEqual({
      x: 230,
      y: 0,
      width: 100,
      height: 40,
    })
    expect(placed.has("b")).toBe(false)
    expect(placed.get("g")?.isOpen).toBe(true)
  })

  it("takes the size its view measured when the graph has none", () => {
    const placed = placeNodes(
      [node("a", 0, { measured: undefined })],
      kit,
      new Map([["a", { width: 80, height: 30 }]]),
      none
    )
    expect(placed.get("a")?.box.width).toBe(80)
  })

  it("keeps what didn't change, so nothing about it is drawn again", () => {
    const a = node("a", 0)
    const handles = new Map([["a", ports]])
    const first = placeNodes([a], kit, none, handles)
    const second = placeNodes([a, node("b", 200)], kit, none, handles, first)
    expect(second.get("a")).toBe(first.get("a"))
    const moved = placeNodes([{ ...a }], kit, none, handles, first)
    expect(moved.get("a")).not.toBe(first.get("a"))
  })
})

describe("anchors", () => {
  it("finds a port by its id, else the first of its kind", () => {
    const placed = placeNodes(
      [node("a", 10)],
      kit,
      none,
      new Map([["a", ports]])
    ).get("a")
    if (!placed) throw new Error("not placed")
    expect(getPlacedHandle(placed, "source", "no")).toEqual({
      x: 110,
      y: 30,
      side: "right",
    })
    expect(getPlacedHandle(placed, "source", null)?.y).toBe(10)
    expect(getPlacedHandle(placed, "source", "gone")).toBeUndefined()
  })

  it("gives a shape four sides to start a line from and meets it on its edge", () => {
    const placed = placeNodes(
      [node("d", 0, { type: "diamond" })],
      kit,
      none,
      none
    ).get("d")
    if (!placed) throw new Error("not placed")
    expect(placed.handles.map(({ id }) => id)).toEqual([
      "top",
      "right",
      "bottom",
      "left",
    ])
    const anchor = getPlacedAnchor(placed, "source", null)
    expect(anchor.polygon?.length).toBeGreaterThan(0)
    expect(anchor.handle).toBeFalsy()
  })
})

describe("getLayers", () => {
  const placed = placeNodes(
    [node("a", 0), node("g", 0, { type: "frame" }), node("far", 5000)],
    kit,
    none,
    none
  )

  it("draws open groups under the lines and the rest over them", () => {
    const { under, over } = getLayers(placed, null)
    expect(under.map((item) => item.node.id)).toEqual(["g"])
    expect(over.map((item) => item.node.id)).toEqual(["a", "far"])
  })

  it("leaves out what's far from the view, but not what has no size yet", () => {
    const area = { x: 0, y: 0, width: 300, height: 300 }
    const { over } = getLayers(placed, area)
    expect(over.map((item) => item.node.id)).toEqual(["a"])
    const unmeasured = placeNodes(
      [node("new", 5000, { measured: undefined })],
      kit,
      none,
      none
    )
    expect(getLayers(unmeasured, area).over).toHaveLength(1)
  })
})

describe("getTouchNodes", () => {
  it("has the topmost first: selected nodes over the rest of their layer", () => {
    const placed = placeNodes(
      [
        node("a", 0, { selected: true }),
        node("b", 0),
        node("g", 0, { type: "frame" }),
      ],
      kit,
      none,
      none
    )
    const list = getTouchNodes(getLayers(placed, null), none, options)
    expect(list.map(({ id }) => id)).toEqual(["a", "b", "g"])
  })

  it("keeps the entry of a node that didn't change", () => {
    const places = new Map([["a", options.getPlace("a", { x: 0, y: 0 })]])
    const same = {
      ...options,
      getPlace: (id: string, start: { x: number; y: number }) =>
        places.get(id) ?? options.getPlace(id, start),
    }
    const placed = placeNodes([node("a", 0)], kit, none, none)
    const first = getTouchNodes(getLayers(placed, null), none, same)
    const known = new Map(first.map((item) => [item.id, item]))
    const second = getTouchNodes(getLayers(placed, null), known, same)
    expect(second[0]).toBe(first[0])
  })

  it("holds a locked node still", () => {
    const placed = placeNodes([node("a", 0, { locked: true })], kit, none, none)
    const [item] = getTouchNodes(getLayers(placed, null), none, options)
    expect(item?.isMovable).toBe(false)
  })
})

describe("lines", () => {
  it("move with either of their ends", () => {
    const edges: CanvasEdge[] = [
      { id: "ab", source: "a", target: "b" },
      { id: "bc", source: "b", target: "c" },
    ]
    expect([...getJoinedEdgeIds(edges, new Set(["a"]))]).toEqual(["ab"])
    expect(getJoinedEdgeIds(edges, new Set(["b"])).size).toBe(2)
  })

  it("are pressed within reach, the nearest first", () => {
    const lines = new Map([
      ["top", { path: "M0 0L100 0" }],
      ["low", { path: "M0 10L100 10" }],
    ])
    expect(findLineAt(lines, { x: 50, y: 7 }, 8)).toBe("low")
    expect(findLineAt(lines, { x: 50, y: 30 }, 8)).toBeNull()
  })
})

describe("the map", () => {
  const map = { width: 132, height: 88 }
  const onMap = (rect: CanvasRect, fit: ReturnType<typeof getMapFit>) => ({
    left: rect.x * fit.scale + fit.x,
    top: rect.y * fit.scale + fit.y,
    right: (rect.x + rect.width) * fit.scale + fit.x,
    bottom: (rect.y + rect.height) * fit.scale + fit.y,
  })

  it("shows all of the content and the view, wherever the view is", () => {
    const content = { x: 100, y: -50, width: 900, height: 850 }
    for (const view of [
      { x: 0, y: 0, width: 1400, height: 1100 },
      { x: 300, y: 100, width: 200, height: 150 },
      { x: -4000, y: 2000, width: 1400, height: 1100 },
    ]) {
      const fit = getMapFit(content, view, map)
      for (const rect of [content, view]) {
        const { left, top, right, bottom } = onMap(rect, fit)
        expect(Math.min(left, top)).toBeGreaterThanOrEqual(7.99)
        expect(right).toBeLessThanOrEqual(map.width - 7.99)
        expect(bottom).toBeLessThanOrEqual(map.height - 7.99)
      }
    }
  })

  it("sits in the middle", () => {
    const content = { x: 100, y: 100, width: 500, height: 100 }
    const { left, right } = onMap(content, getMapFit(content, content, map))
    expect(left).toBeCloseTo(map.width - right)
  })
})
