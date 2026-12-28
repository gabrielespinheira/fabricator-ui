import { describe, expect, it } from "vitest"

import {
  applyCanvasNodeChanges,
  type CanvasEdge,
  type CanvasNode,
  getNodeRect,
  indexNodes,
} from "./canvas-model"
import {
  createVisibleGraph,
  getDraftGraph,
  getReparentChanges,
  sortParentsFirst,
} from "./canvas-structure"

function node(
  id: string,
  x: number,
  y: number,
  extra: Partial<CanvasNode> = {}
): CanvasNode {
  return {
    id,
    position: { x, y },
    data: {},
    width: 100,
    height: 40,
    ...extra,
  }
}

const group = (id: string, x: number, extra: Partial<CanvasNode> = {}) =>
  node(id, x, 0, { type: "group", width: 300, height: 200, ...extra })

function drop(nodes: CanvasNode[], ids: string[]) {
  return applyCanvasNodeChanges(nodes, getReparentChanges(nodes, ids))
}

describe("getReparentChanges", () => {
  it("puts a node dropped on a group inside it, where it was dropped", () => {
    const nodes = [node("step", 420, 60), group("billing", 400)]
    const next = drop(nodes, ["step"])
    const step = next.find(({ id }) => id === "step")
    expect(step?.parentId).toBe("billing")
    expect(step?.position).toEqual({ x: 20, y: 60 })
    if (step) {
      expect(getNodeRect(step, indexNodes(next))).toMatchObject({
        x: 420,
        y: 60,
      })
    }
  })

  it("takes it out again when it's dragged away", () => {
    const nodes = [
      group("billing", 400),
      node("step", -200, 60, { parentId: "billing" }),
    ]
    const step = drop(nodes, ["step"])[1]
    expect(step?.parentId).toBeUndefined()
    expect(step?.position).toEqual({ x: 200, y: 60 })
  })

  it("goes into the innermost group and moves with its own children", () => {
    const nodes = [
      group("outer", 0, { width: 600, height: 400 }),
      group("inner", 50, { parentId: "outer", width: 300, height: 200 }),
      node("step", 100, 80),
    ]
    expect(drop(nodes, ["step"])[2]?.parentId).toBe("inner")
    // A group dropped on its own child doesn't go into it.
    expect(getReparentChanges(nodes, ["outer"])).toEqual([])
  })

  it("leaves a node with a parent that isn't a container", () => {
    const nodes = [
      node("agent", 0, 0),
      node("memory", 0, 300, { parentId: "agent" }),
      group("billing", 0, { position: { x: 0, y: 260 } }),
    ]
    expect(getReparentChanges(nodes, ["memory"])).toEqual([])
  })

  it("asks the kit's rule which kinds a container takes", () => {
    const nodes = [
      node("table", 0, 0, { type: "table", width: 300, height: 200 }),
      node("seat", 20, 20, { type: "seat" }),
      node("note", 20, 20, { type: "note" }),
    ]
    const changes = getReparentChanges(
      nodes,
      ["seat", "note"],
      (container, item) =>
        container.type === "table" ? item.type === "seat" : null
    )
    expect(changes.map(({ id }) => id)).toEqual(["seat"])
  })
})

describe("sortParentsFirst", () => {
  it("moves a parent before its children and keeps a sorted list as it is", () => {
    const nodes = [
      node("child", 0, 0, { parentId: "parent" }),
      node("free", 0, 0),
      group("parent", 0),
    ]
    expect(sortParentsFirst(nodes).map(({ id }) => id)).toEqual([
      "parent",
      "child",
      "free",
    ])
    const sorted = sortParentsFirst(nodes)
    expect(sortParentsFirst(sorted)).toBe(sorted)
  })

  it("survives two nodes that name each other as parents", () => {
    const nodes = [
      node("a", 0, 0, { parentId: "b" }),
      node("b", 0, 0, { parentId: "a" }),
    ]
    expect(sortParentsFirst(nodes)).toHaveLength(2)
  })
})

describe("createVisibleGraph", () => {
  const nodes = [
    group("billing", 0, { collapsed: true }),
    node("charge", 20, 20, { parentId: "billing" }),
    node("receipt", 20, 90, { parentId: "billing" }),
    node("start", -300, 0),
    node("end", 600, 0),
  ]
  const edges: CanvasEdge[] = [
    { id: "in", source: "start", target: "charge" },
    { id: "in-2", source: "start", target: "receipt" },
    { id: "inside", source: "charge", target: "receipt" },
    { id: "out", source: "receipt", target: "end", sourceHandle: "sent" },
  ]

  it("hides what a collapsed group holds and joins its lines to the group", () => {
    const visible = createVisibleGraph()(nodes, edges)
    expect(
      visible.nodes.filter((item) => item.hidden).map(({ id }) => id)
    ).toEqual(["charge", "receipt"])
    expect(visible.nodes[0]).toMatchObject({ width: undefined })
    expect(
      visible.edges
        .filter((item) => !item.hidden)
        .map(({ id, source, target }) => [id, source, target])
    ).toEqual([
      ["in", "start", "billing"],
      ["out", "billing", "end"],
    ])
  })

  it("keeps identities when only an unrelated node changes", () => {
    const draw = createVisibleGraph()
    const first = draw(nodes, edges)
    const moved = applyCanvasNodeChanges(nodes, [
      { id: "end", type: "position", position: { x: 640, y: 0 } },
    ])
    const second = draw(moved, edges)
    expect(second.nodes.slice(0, 4)).toEqual(first.nodes.slice(0, 4))
    for (const index of [0, 1, 2, 3])
      expect(second.nodes[index]).toBe(first.nodes[index])
    expect(second.edges.every((edge, i) => edge === first.edges[i])).toBe(true)
  })

  it("returns the graph itself when nothing is collapsed", () => {
    const open = nodes.map((item) => ({ ...item, collapsed: false }))
    const visible = createVisibleGraph()(open, edges)
    expect(visible.nodes).toBe(open)
    expect(visible.edges).toBe(edges)
  })
})

describe("getDraftGraph", () => {
  const nodes = [node("a", 0, 0, { measured: { width: 90, height: 30 } })]
  const edges: CanvasEdge[] = [{ id: "e", source: "a", target: "b" }]

  it("is the graph itself without a draft", () => {
    const drawn = getDraftGraph(nodes, edges, null)
    expect(drawn.nodes).toBe(nodes)
    expect(drawn.edges).toBe(edges)
  })

  it("draws a change in place and an addition on top, neither to be touched", () => {
    const drawn = getDraftGraph(nodes, edges, {
      nodes: [node("a", 50, 0, { data: { title: "New" } }), node("b", 200, 0)],
      edges: [{ id: "f", source: "a", target: "b" }],
    })
    expect(drawn.nodes.map(({ id }) => id)).toEqual(["a", "b"])
    expect(drawn.nodes[0]).toMatchObject({
      position: { x: 50, y: 0 },
      data: { title: "New" },
      measured: { width: 90, height: 30 },
      draggable: false,
      connectable: false,
    })
    expect(drawn.edges.map(({ id }) => id)).toEqual(["e", "f"])
    expect(drawn.edges[0]).toBe(edges[0])
    expect(drawn.edges[1]?.selectable).toBe(false)
  })
})
