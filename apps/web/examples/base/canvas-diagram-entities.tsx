"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import {
  diagramKit,
  type DiagramTableRow,
} from "@/styles/base-fabricator/ui/canvas-diagram"

/** Rows as "name type", with the row's key when it has one. */
function rows(
  ...columns: [string, string, DiagramTableRow["key"]?][]
): DiagramTableRow[] {
  return columns.map(([name, type, key]) => ({ id: name, name, type, key }))
}

const nodes: CanvasNodeRecord[] = [
  {
    id: "customers",
    type: "table",
    position: { x: 0, y: 40 },
    data: {
      title: "customers",
      rows: rows(
        ["id", "uuid", "primary"],
        ["email", "text", "unique"],
        ["name", "text"]
      ),
    },
  },
  {
    id: "orders",
    type: "table",
    position: { x: 320, y: 0 },
    color: "blue",
    data: {
      title: "orders",
      rows: rows(
        ["id", "uuid", "primary"],
        ["customer_id", "uuid", "foreign"],
        ["total", "numeric"],
        ["placed_at", "timestamptz"]
      ),
    },
  },
  {
    id: "items",
    type: "table",
    position: { x: 640, y: 40 },
    color: "blue",
    data: {
      title: "order_items",
      rows: rows(
        ["order_id", "uuid", "foreign"],
        ["product_id", "uuid", "foreign"],
        ["quantity", "int"]
      ),
    },
  },
  {
    id: "products",
    type: "table",
    position: { x: 320, y: 240 },
    color: "green",
    data: {
      title: "products",
      rows: rows(
        ["id", "uuid", "primary"],
        ["sku", "text", "unique"],
        ["price", "numeric"]
      ),
    },
  },
]

/** Many of `source` belong to one of `target`, joined at the rows named. */
function relation(
  source: string,
  row: string,
  target: string
): CanvasEdgeRecord {
  return {
    id: `${source}-${target}`,
    type: "relation",
    source,
    sourceHandle: row,
    target,
    targetHandle: "id",
    markers: { start: "many", end: "one" },
  }
}

const edges = [
  relation("orders", "customer_id", "customers"),
  relation("items", "order_id", "orders"),
  relation("items", "product_id", "products"),
]

export function CanvasDiagramEntities() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      kits={[diagramKit]}
      guides
      label="Store database"
      className="h-[520px] w-full rounded-xl"
    />
  )
}
