import { describe, expect, it } from "vitest"

import { createCanvasDocument, parseCanvasDocument } from "./canvas-document"
import { defineCanvasKit, defineCanvasNode } from "./canvas-kit-model"

const steps = defineCanvasKit({
  name: "steps",
  nodes: [
    defineCanvasNode({
      type: "wait",
      label: "Wait",
      fields: [{ type: "number", name: "minutes", label: "Minutes", min: 1 }],
      migrate: (data) => {
        if (typeof data.hours !== "number") return data
        const { hours, ...rest } = data
        return { ...rest, minutes: hours * 60 }
      },
    }),
  ],
})

function read(value: unknown) {
  const result = parseCanvasDocument(value, { kits: [steps] })
  if (!result.success) throw new Error(result.error)
  return result
}

const wait = (id: string, data: Record<string, unknown> = { minutes: 5 }) => ({
  id,
  type: "wait",
  position: { x: 0, y: 0 },
  data,
})

describe("createCanvasDocument", () => {
  it("leaves out what belongs to a session", () => {
    const { nodes, version } = createCanvasDocument(
      [
        {
          ...wait("a"),
          selected: true,
          dragging: false,
          measured: { width: 10, height: 10 },
          status: "running" as const,
        },
      ],
      []
    )
    expect(version).toBe(1)
    expect(nodes).toEqual([{ ...wait("a"), status: "running" }])
  })
})

describe("parseCanvasDocument", () => {
  it("reads back what it wrote", () => {
    const document = createCanvasDocument(
      [wait("a"), wait("b")],
      [{ id: "a-b", source: "a", target: "b" }],
      { x: 1, y: 2, zoom: 0.5 }
    )
    const result = read(JSON.stringify(document))
    expect(result.document).toEqual(document)
    expect(result.issues).toEqual([])
  })

  it("keeps a node of a kind it doesn't know exactly as it was", () => {
    const strange = {
      id: "x",
      type: "hologram",
      position: { x: 3, y: 4 },
      data: { nested: { deep: [1, 2] } },
      future: { field: true },
    }
    const { document, issues } = read({ version: 1, nodes: [strange] })
    expect(document.nodes[0]).toBe(strange)
    expect(issues).toMatchObject([
      { kind: "unknown-kind", id: "x", isDropped: false },
    ])
    expect(createCanvasDocument(document.nodes, []).nodes[0]).toEqual(strange)
  })

  it("drops one broken element and keeps the rest", () => {
    const { document, issues } = read({
      nodes: [wait("a"), { id: "b" }, wait("a"), wait("c")],
      edges: [
        { id: "1", source: "a", target: "c" },
        { id: "2", source: "a", target: "gone" },
        { id: "3" },
      ],
    })
    expect(document.nodes.map(({ id }) => id)).toEqual(["a", "c"])
    expect(document.edges.map(({ id }) => id)).toEqual(["1"])
    expect(issues.map(({ kind, index }) => [kind, index])).toEqual([
      ["broken-node", 1],
      ["repeated-id", 2],
      ["missing-end", 1],
      ["broken-edge", 2],
    ])
  })

  it("brings old data up to date and says what it can't hold", () => {
    const { document, issues } = read({
      nodes: [wait("a", { hours: 2 }), wait("b", { minutes: 0 })],
    })
    expect(document.nodes[0]?.data).toEqual({ minutes: 120 })
    expect(issues).toMatchObject([
      { kind: "bad-data", id: "b", message: "Minutes can't be under 1." },
    ])
  })

  it("frees a node whose parent is missing or inside itself", () => {
    const { document, issues } = read({
      nodes: [
        { ...wait("a"), parentId: "gone", extent: "parent" },
        { ...wait("b"), parentId: "c" },
        { ...wait("c"), parentId: "b" },
      ],
    })
    expect(document.nodes.every((node) => !("parentId" in node))).toBe(true)
    expect(issues).toHaveLength(3)
  })

  it("loads what an app on Canvas 1.0 saved, with nothing to report", () => {
    const saved = {
      nodes: [
        { id: "start", position: { x: 0, y: 0 }, data: { title: "Start" } },
        {
          id: "team",
          type: "group",
          position: { x: 200, y: 0 },
          data: { title: "Team" },
          width: 320,
          height: 220,
        },
        {
          id: "ask",
          parentId: "team",
          extent: "parent",
          position: { x: 24, y: 48 },
          data: { title: "Ask Lena", description: "She approves it" },
          status: "running",
        },
        {
          id: "memo",
          type: "note",
          position: { x: 0, y: 240 },
          data: { text: "Check the limit" },
        },
        {
          id: "next",
          type: "placeholder",
          position: { x: 600, y: 0 },
          data: { title: "Add a step" },
        },
        { id: "own", type: "mine", position: { x: 0, y: 400 }, data: { n: 1 } },
      ],
      edges: [
        { id: "e1", source: "start", target: "ask", label: "Then" },
        { id: "e2", source: "ask", target: "next", animated: true },
      ],
    }
    const text = JSON.stringify(saved)
    const result = parseCanvasDocument(text, { types: ["mine"] })
    if (!result.success) throw new Error(result.error)
    expect(result.issues).toEqual([])
    expect(result.document.nodes).toEqual(saved.nodes)
    expect(result.document.edges).toEqual(saved.edges)
  })

  it("says why a file can't be read at all", () => {
    expect(parseCanvasDocument("{")).toEqual({
      success: false,
      error: "This file isn't valid JSON.",
    })
    expect(parseCanvasDocument({ hello: 1 })).toMatchObject({ success: false })
    expect(parseCanvasDocument({ version: 9, nodes: [] })).toEqual({
      success: false,
      error: "This canvas was saved by a newer version. Update to open it.",
    })
  })
})
