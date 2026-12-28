import { describe, expect, it } from "vitest"

import { type CanvasRule } from "./canvas-kit-model"
import { type CanvasNode } from "./canvas-model"
import { getRefusal, getRuleChanges } from "./canvas-rules"

const box = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  position: { x: 0, y: 0 },
  data: {},
  ...extra,
})

const kinds = (...args: Parameters<typeof getRuleChanges>) =>
  getRuleChanges(...args).map(({ kind, nodes, edges }) => [
    kind,
    ...nodes.map(({ id }) => id),
    ...edges.map(({ id }) => id),
  ])

describe("getRuleChanges", () => {
  const edge = { id: "a-b", source: "a", target: "b" }
  const before = { nodes: [box("a"), box("b")], edges: [edge] }

  it("sorts a change by what someone did", () => {
    const after = {
      nodes: [
        box("a", { position: { x: 9, y: 0 }, data: { title: "New" } }),
        box("c"),
      ],
      edges: [{ id: "a-c", source: "a", target: "c" }],
    }
    expect(
      kinds(before, after, {
        nodeIds: ["a", "b", "c"],
        edgeIds: ["a-b", "a-c"],
      })
    ).toEqual([
      ["delete", "b", "a-b"],
      ["add", "c", "a-c"],
      ["move", "a"],
      ["edit", "a"],
    ])
  })

  it("calls a line moved to another end a connection", () => {
    const after = { ...before, edges: [{ ...edge, target: "a" }] }
    expect(kinds(before, after, { nodeIds: [], edgeIds: ["a-b"] })).toEqual([
      ["connect", "a-b"],
    ])
  })

  it("says nothing about selecting", () => {
    const after = { ...before, nodes: [box("a", { selected: true }), box("b")] }
    expect(kinds(before, after, { nodeIds: ["a"], edgeIds: [] })).toEqual([])
  })
})

describe("getRefusal", () => {
  it("gives the first reason, with the graph as it would be", () => {
    const atMostTwo: CanvasRule = ({ kind, graph }) =>
      kind !== "add" || graph.nodes.length <= 2 || "Two nodes at most"
    const before = { nodes: [box("a"), box("b")], edges: [] }
    const after = { nodes: [...before.nodes, box("c")], edges: [] }
    const touched = { nodeIds: ["c"], edgeIds: [] }
    expect(getRefusal([() => true, atMostTwo], before, after, touched)).toBe(
      "Two nodes at most"
    )
    expect(getRefusal([], before, after, touched)).toBeNull()
  })
})
