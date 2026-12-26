import { describe, expect, it } from "vitest"

import { getAlignChanges, getDistributeChanges } from "./canvas-arrange"
import {
  applyCanvasNodeChanges,
  type CanvasNode,
  getNodeRect,
  indexNodes,
} from "./canvas-model"

function node(
  id: string,
  x: number,
  y: number,
  width: number,
  extra: Partial<CanvasNode> = {}
): CanvasNode {
  return { id, position: { x, y }, data: {}, width, height: 40, ...extra }
}

const rects = (nodes: CanvasNode[]) => {
  const byId = indexNodes(nodes)
  return Object.fromEntries(
    nodes.map((item) => [item.id, getNodeRect(item, byId)])
  )
}

describe("getAlignChanges", () => {
  const nodes = [
    node("group", 300, 100, 400, { height: 300 }),
    node("inside", 10, 20, 100, { parentId: "group" }),
    node("free", 0, 0, 60),
    node("locked", 50, 500, 60, { locked: true }),
  ]

  it("lines up nodes from different groups on the canvas", () => {
    const next = applyCanvasNodeChanges(
      nodes,
      getAlignChanges(nodes, ["inside", "free"], "right")
    )
    const placed = rects(next)
    expect(placed.free.x + placed.free.width).toBe(410)
    expect(placed.inside.x + placed.inside.width).toBe(410)
    expect(placed.inside.y).toBe(120)
  })

  it("moves a group with what it holds, once", () => {
    const changes = getAlignChanges(nodes, ["group", "inside", "free"], "left")
    expect(changes.map(({ id }) => id)).toEqual(["group"])
  })

  it("leaves a locked node, and needs two to line up", () => {
    expect(getAlignChanges(nodes, ["free", "locked"], "left")).toEqual([])
  })
})

describe("getDistributeChanges", () => {
  it("gives nodes of different widths equal gaps and keeps the ends", () => {
    const nodes = [
      node("a", 0, 0, 100),
      node("b", 120, 0, 40),
      node("c", 500, 0, 100),
    ]
    const placed = rects(
      applyCanvasNodeChanges(
        nodes,
        getDistributeChanges(nodes, ["a", "b", "c"], "horizontal")
      )
    )
    expect(placed.a.x).toBe(0)
    expect(placed.c.x).toBe(500)
    expect(placed.b.x - 100).toBe(500 - (placed.b.x + 40))
  })
})
