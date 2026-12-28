import { describe, expect, test } from "vitest"

import { importCanvas, MERMAID, writeCanvas } from "./canvas-export-model"
import { defineCanvasKit } from "./canvas-kit-model"
import { getNodesBounds, indexNodes } from "./canvas-model"

const shape = (type: string) => ({
  type,
  label: type,
  text: "text" as const,
  anchors: "outline" as const,
  outline: ({ width, height }: { width: number; height: number }) => ({
    path: `M0 0H${width}V${height}H0Z`,
  }),
})

const KIT = defineCanvasKit({
  name: "shapes",
  nodes: [
    ...["rectangle", "square", "pill", "diamond", "ellipse", "cylinder"].map(
      shape
    ),
    ...["hexagon", "parallelogram", "trapezoid", "document"].map(shape),
    {
      type: "group",
      label: "Frame",
      text: "label",
      container: true,
      anchors: "outline",
    },
    { type: "table", label: "Table", edge: "relation" },
  ],
  edges: [{ type: "relation", label: "Relation", route: "orthogonal" }],
})

function read(text: string) {
  const result = importCanvas(text, { kits: [KIT] })
  if (!result.success) throw new Error(result.error)
  const nodes = new Map(result.nodes.map((node) => [node.id, node]))
  return { ...result, byId: nodes }
}

const write = async (graph: Parameters<typeof writeCanvas>[0]) =>
  (await writeCanvas(graph, [MERMAID], { format: "mermaid", kits: [KIT] }))
    .content

describe("reading a flowchart", () => {
  test("takes each pair of brackets as its shape", () => {
    const { byId, notes } = read(`flowchart LR
      a[Square] --> b(Rounded)
      b --> c([Pill]) & d[(Stock)]
      e{Paid?} --> f((Round))
      g{{Prepare}} --> h[/In/]
      i[/Wide\\] --> j>Flag]
      k@{ shape: doc, label: "Packing, slip" }`)
    expect(notes).toEqual([])
    const kinds = [...byId].map(([id, node]) => [id, node.type, node.data.text])
    expect(kinds).toEqual([
      ["a", "square", "Square"],
      ["b", "rectangle", "Rounded"],
      ["c", "pill", "Pill"],
      ["d", "cylinder", "Stock"],
      ["e", "diamond", "Paid?"],
      ["f", "ellipse", "Round"],
      ["g", "hexagon", "Prepare"],
      ["h", "parallelogram", "In"],
      ["i", "trapezoid", "Wide"],
      ["j", "square", "Flag"],
      ["k", "document", "Packing, slip"],
    ])
  })

  test("reads lines, heads and labels", () => {
    const { edges, notes } = read(`graph TD
      A-->B
      B -->|Yes| C
      B -- No, thanks --> D
      C -.-> D
      C == quickly ==> E
      D --- E
      E <--> F
      F --x G
      A -. maybe .-> G
      A ~~~ E`)
    expect(notes).toEqual([])
    expect(
      edges.map(({ source, target, markers, line, label }) => [
        `${source}${target}`,
        markers?.start,
        markers?.end,
        line?.dash ?? line?.width ?? "",
        label ?? "",
      ])
    ).toEqual([
      ["AB", "none", "arrow", "", ""],
      ["BC", "none", "arrow", "", "Yes"],
      ["BD", "none", "arrow", "", "No, thanks"],
      ["CD", "none", "arrow", "dashed", ""],
      ["CE", "none", "arrow", "thick", "quickly"],
      ["DE", "none", "none", "", ""],
      ["EF", "arrow", "arrow", "", ""],
      ["FG", "none", "bar", "", ""],
      ["AG", "none", "arrow", "dashed", "maybe"],
    ])
  })

  test("reads chains, comments, quotes and entities", () => {
    const { byId, edges, notes } = read(`---
title: Orders
---
flowchart LR; %% ignored
%% a comment
A["Say #quot;hi#quot;<br/>twice"] --> B["a; b (c)"] --> C:::loud; C --> A`)
    expect(notes.map(({ line }) => line)).toEqual([4])
    expect(byId.get("A")?.data.text).toBe('Say "hi"\ntwice')
    expect(byId.get("B")?.data.text).toBe("a; b (c)")
    expect(edges).toHaveLength(3)
  })

  test("puts a subgraph's nodes inside a frame that holds them", () => {
    const { byId, nodes, edges } = read(`flowchart TD
      start --> pack
      subgraph ship [Fulfilment]
        direction LR
        pack[Pack] --> label[Label]
        subgraph van
          load
        end
      end
      label --> load
      ship --> done`)
    expect(byId.get("ship")).toMatchObject({
      type: "group",
      data: { label: "Fulfilment" },
    })
    expect(byId.get("pack")?.parentId).toBe("ship")
    expect(byId.get("van")?.parentId).toBe("ship")
    expect(byId.get("load")?.parentId).toBe("van")
    expect(byId.get("start")?.parentId).toBeUndefined()
    expect(edges).toHaveLength(4)
    const frame = byId.get("ship")
    const inside = getNodesBounds(
      nodes.filter(({ parentId }) => parentId === "ship"),
      indexNodes(nodes.map((node) => ({ ...node, parentId: undefined })))
    )
    expect(inside && inside.x >= 0 && inside.y >= 24).toBe(true)
    expect((inside?.x ?? 0) + (inside?.width ?? 0)).toBeLessThanOrEqual(
      frame?.width ?? 0
    )
  })

  test("lists what it can't read by line and keeps the rest", () => {
    const { nodes, notes } = read(`flowchart TD
      A --> B
      A -->
      classDef loud fill:#f00
      B ==> C
      ??? what`)
    expect(nodes.map(({ id }) => id)).toEqual(["A", "B", "C"])
    expect(notes.map(({ line }) => line)).toEqual([3, 4, 6])
  })

  test("leaves other diagrams and plain text alone", () => {
    expect(importCanvas("sequenceDiagram\nA->>B: Hi").success).toBe(false)
    expect(importCanvas("graphs are useful").success).toBe(false)
  })
})

describe("reading an entity diagram", () => {
  const SOURCE = `erDiagram
    customers ||--o{ orders : places
    orders ||--|{ order_items : holds
    orders {
      uuid id PK
      uuid customer_id FK "who bought"
      numeric total
    }
    customers["Customers"] {
      uuid id PK
      text email UK
    }
    order_items }o..|| products : ""
    orders wat`

  test("gives tables their rows and joins the ones a key names", () => {
    const { byId, edges, notes } = read(SOURCE)
    expect(byId.get("orders")).toMatchObject({
      type: "table",
      data: {
        title: "orders",
        rows: [
          { id: "id", name: "id", type: "uuid", key: "primary" },
          { name: "customer_id", key: "foreign" },
          { name: "total", type: "numeric" },
        ],
      },
    })
    expect(byId.get("customers")?.data.title).toBe("Customers")
    expect(edges[0]).toMatchObject({
      type: "relation",
      source: "customers",
      sourceHandle: "id",
      target: "orders",
      targetHandle: "customer_id",
      markers: { start: "one", end: "zero-or-many" },
      label: "places",
    })
    expect(edges[2]).toMatchObject({
      markers: { start: "zero-or-many", end: "one" },
      line: { dash: "dashed" },
    })
    expect(notes.map(({ line }) => line)).toEqual([14])
  })

  test("writes the same diagram back", async () => {
    const first = read(SOURCE)
    const text = await write(first)
    expect(text).toContain("uuid customer_id FK")
    expect(text).toContain('customers ||--o{ orders : "places"')
    const second = read(text)
    expect(second.notes).toEqual([])
    expect(second.edges.map(({ markers }) => markers)).toEqual(
      first.edges.map(({ markers }) => markers)
    )
    expect(
      new Map(second.nodes.map(({ id, data }) => [id, data.rows]))
    ).toEqual(new Map(first.nodes.map(({ id, data }) => [id, data.rows])))
  })
})

test("a flowchart survives being written and read again", async () => {
  const first = read(`flowchart LR
    a([Order placed]) --> b{In stock?}
    b -->|Yes| c[Pack]
    b -.->|No| d["Say #quot;sorry#quot;"]
    subgraph out [Outside]
      d --> e[/Email/]
    end`)
  const text = await write(first)
  const second = read(text)
  expect(second.notes).toEqual([])
  const shapes = ({ nodes }: typeof first) =>
    nodes
      .map(({ id, type, data, parentId }) =>
        [id, type, data.text ?? data.label, parentId].join("|")
      )
      .sort()
  expect(shapes(second)).toEqual(shapes(first))
  const lines = ({ edges }: typeof first) =>
    edges
      .map(({ source, target, label, line }) =>
        [source, target, label, line?.dash].join("|")
      )
      .sort()
  expect(lines(second)).toEqual(lines(first))
})
