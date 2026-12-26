import { describe, expect, it } from "vitest"

import {
  getExpectedSize,
  getFittingHandle,
  getPlaceForLine,
  getSplitChanges,
} from "./canvas-insert"
import {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
  type CanvasEdge,
  type CanvasHandleSpec,
  type CanvasNode,
} from "./canvas-model"

const box = (id: string, x: number, y = 0): CanvasNode => ({
  id,
  position: { x, y },
  data: {},
  width: 100,
  height: 40,
})

const line = (source: string, target: string): CanvasEdge => ({
  id: `${source}-${target}`,
  source,
  target,
})

function split(nodes: CanvasNode[], edges: CanvasEdge[], edgeId: string) {
  const changes = getSplitChanges(
    nodes,
    edges,
    edgeId,
    { id: "new", position: { x: 0, y: 0 }, data: {} },
    { width: 100, height: 40 }
  )
  if (!changes) throw new Error("No changes")
  return {
    nodes: applyCanvasNodeChanges(nodes, changes.nodeChanges),
    edges: applyCanvasEdgeChanges(edges, changes.edgeChanges),
  }
}

describe("getSplitChanges", () => {
  it("makes room by moving what follows, and nothing before", () => {
    const { nodes, edges } = split(
      [box("a", 0), box("b", 150), box("c", 300), box("other", 160, 300)],
      [line("a", "b"), line("b", "c")],
      "a-b"
    )
    const place = Object.fromEntries(
      nodes.map((node) => [node.id, node.position.x])
    )
    // 48 on each side of the new node.
    expect(place).toEqual({ a: 0, new: 148, b: 296, c: 446, other: 160 })
    expect(edges.map(({ source, target }) => [source, target])).toEqual([
      ["b", "c"],
      ["a", "new"],
      ["new", "b"],
    ])
  })

  it("leaves everything where it is when there's room", () => {
    const nodes = [box("a", 0), box("b", 600)]
    const after = split(nodes, [line("a", "b")], "a-b").nodes
    expect(after[1]).toBe(nodes[1])
    expect(after[2]?.position).toEqual({ x: 300, y: 0 })
  })

  it("keeps the words at each end with that end", () => {
    const { edges } = split(
      [box("a", 0), box("b", 600)],
      [
        {
          ...line("a", "b"),
          label: "then",
          labels: { start: "yes", end: "done" },
        },
      ],
      "a-b"
    )
    expect(edges[0]).toMatchObject({ label: "then" })
    expect(edges[0]?.labels).toEqual({ start: "yes", end: undefined })
    expect(edges[1]?.label).toBeUndefined()
    expect(edges[1]?.labels).toEqual({ end: "done" })
  })

  it("puts it inside the group both ends share", () => {
    const { nodes } = split(
      [
        { ...box("g", 100, 100), type: "group", width: 900, height: 300 },
        { ...box("a", 20, 20), parentId: "g" },
        { ...box("b", 600, 20), parentId: "g" },
      ],
      [line("a", "b")],
      "a-b"
    )
    expect(nodes[3]).toMatchObject({
      parentId: "g",
      position: { x: 310, y: 20 },
    })
  })
})

describe("getFittingHandle", () => {
  const handle = (
    id: string,
    kind: "source" | "target",
    types: Partial<CanvasHandleSpec>
  ): CanvasHandleSpec => ({ id, kind, nodeId: "n", side: "left", ...types })

  it("takes the first that speaks the other side's type", () => {
    const handles = [
      handle("text", "target", { accepts: ["text"] }),
      handle("image", "target", { accepts: ["image"] }),
    ]
    const from = handle("out", "source", { produces: "image" })
    expect(getFittingHandle(handles, "target", from)?.id).toBe("image")
    expect(
      getFittingHandle(
        handles,
        "target",
        handle("out", "source", { produces: "audio" })
      )
    ).toBeUndefined()
  })
})

describe("placing a node", () => {
  it("lands the handle on the line's end", () => {
    const size = { width: 100, height: 40 }
    const at = { x: 200, y: 200 }
    expect(getPlaceForLine(at, size, "left")).toEqual({ x: 200, y: 180 })
    expect(getPlaceForLine(at, size, "bottom")).toEqual({ x: 150, y: 160 })
  })

  it("expects a node to measure like the last of its kind", () => {
    const drawn = {
      ...box("a", 0),
      type: "wait",
      measured: { width: 220, height: 90 },
    }
    const next: CanvasNode = {
      id: "b",
      type: "wait",
      position: { x: 0, y: 0 },
      data: {},
    }
    expect(getExpectedSize(next, [drawn])).toEqual({ width: 220, height: 90 })
    expect(getExpectedSize({ ...next, width: 300 }, [])).toEqual({
      width: 300,
      height: 76,
    })
  })
})
