import { describe, expect, it } from "vitest"

import {
  getEdgesBetween,
  getMarqueeHits,
  getMarqueeTargets,
} from "./canvas-marquee"
import { type CanvasNode } from "./canvas-model"

function node(
  id: string,
  x: number,
  y: number,
  more: Partial<CanvasNode> = {}
) {
  return {
    id,
    position: { x, y },
    width: 100,
    height: 50,
    data: {},
    ...more,
  } satisfies CanvasNode
}

const isGroup = ({ type }: CanvasNode) => type === "group"
const pick = (
  nodes: CanvasNode[],
  x: number,
  y: number,
  width: number,
  height: number
) => getMarqueeHits(getMarqueeTargets(nodes, isGroup), { x, y, width, height })

describe("a box over nodes", () => {
  const nodes = [node("a", 0, 0), node("b", 200, 0), node("c", 400, 0)]

  it("picks what it touches", () => {
    expect(pick(nodes, 50, 10, 200, 10)).toEqual(["a", "b"])
    expect(pick(nodes, 110, 0, 80, 50)).toEqual([])
  })

  it("leaves out hidden, locked and unselectable nodes", () => {
    const some = [
      node("a", 0, 0, { hidden: true }),
      node("b", 200, 0, { locked: true }),
      node("c", 400, 0, { selectable: false }),
      node("d", 600, 0),
    ]
    expect(pick(some, -10, -10, 1000, 100)).toEqual(["d"])
  })
})

describe("a box over a group", () => {
  const nodes = [
    node("frame", 0, 0, { type: "group", width: 400, height: 300 }),
    node("in", 20, 40, { parentId: "frame" }),
    node("also", 200, 40, { parentId: "frame" }),
    node("out", 600, 0),
  ]

  it("picks what's inside while the group isn't all in the box", () => {
    expect(pick(nodes, 10, 30, 150, 80)).toEqual(["in"])
  })

  it("picks the whole group, and not what it carries, once it is", () => {
    expect(pick(nodes, -10, -10, 500, 400)).toEqual(["frame"])
    expect(pick(nodes, -10, -10, 900, 400)).toEqual(["frame", "out"])
  })

  it("treats a closed group as one step", () => {
    const closed = nodes.map((item) =>
      item.id === "frame"
        ? { ...item, collapsed: true, width: 100, height: 50 }
        : item
    )
    expect(pick(closed, 80, 20, 5, 5)).toEqual(["frame"])
    // Where one it holds was, before it closed.
    expect(pick(closed, 210, 50, 40, 20)).toEqual([])
  })
})

describe("lines between picked nodes", () => {
  it("takes a line only when both its ends are picked", () => {
    const edges = [
      { id: "ab", source: "a", target: "b" },
      { id: "bc", source: "b", target: "c" },
    ]
    expect(getEdgesBetween(edges, ["a", "b"])).toEqual(["ab"])
    expect(getEdgesBetween(edges, ["b"])).toEqual([])
  })
})
