import { describe, expect, it } from "vitest"

import { NO_KITS } from "./canvas-kit-model"
import { CANVAS_LABELS } from "./canvas-labels"
import { type CanvasNode } from "./canvas-model"
import { createNodeMetaIndex } from "./canvas-node-meta"

const box = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  position: { x: 0, y: 0 },
  data: { title: id.toUpperCase() },
  ...extra,
})

const source = {
  nodes: [box("a"), box("b"), box("c")],
  edges: [{ id: "a-b", source: "a", target: "b" }],
  pending: new Set<string>(),
  labels: CANVAS_LABELS,
  kit: NO_KITS,
}

function start() {
  const index = createNodeMetaIndex()
  index.update(source)
  return index
}

describe("createNodeMetaIndex", () => {
  it("puts a node's connections, state and problem in words", () => {
    const index = start()
    expect(index.get("a")).toMatchObject({
      name: "A",
      description: "Out to B.",
    })
    index.update({
      ...source,
      nodes: [
        source.nodes[0] ?? box("a"),
        box("b", { status: "error", invalid: "No address" }),
        box("c"),
      ],
    })
    expect(index.get("b")).toMatchObject({
      description: "In from A. Failed No address",
      issue: "No address",
    })
  })

  it("reaches one node for a status, its neighbours for a name", () => {
    const [a = box("a"), b = box("b"), c = box("c")] = source.nodes
    const index = start()
    expect([
      ...index.update({
        ...source,
        nodes: [a, b, { ...c, status: "running" }],
      }),
    ]).toEqual(["c"])
    expect([
      ...index.update({
        ...source,
        nodes: [{ ...a, data: { title: "First" } }, b, c],
      }),
    ]).toEqual(["a", "b", "c"])
    expect(index.get("b")?.description).toBe("In from First.")
  })

  it("changes nothing for a node that only moved", () => {
    const index = start()
    const nodes = source.nodes.map((node) => ({
      ...node,
      position: { x: 50, y: 50 },
    }))
    expect([...index.update({ ...source, nodes })]).toEqual([])
  })

  it("follows new lines, waiting nodes and nodes that leave", () => {
    const index = start()
    const edges = [...source.edges, { id: "b-c", source: "b", target: "c" }]
    expect([...index.update({ ...source, edges })]).toEqual(["b", "c"])
    const pending = new Set(["c"])
    expect([...index.update({ ...source, edges, pending })]).toEqual(["c"])
    expect(index.get("c")?.isPending).toBe(true)
    index.update({ ...source, nodes: source.nodes.slice(0, 2) })
    expect(index.get("c")).toBeUndefined()
  })
})
