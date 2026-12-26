"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { diagramKit } from "@/styles/base-fabricator/ui/canvas-diagram"

const nodes: CanvasNodeRecord[] = [
  {
    id: "fulfilment",
    type: "group",
    position: { x: 0, y: 0 },
    width: 640,
    height: 400,
    data: { label: "Fulfilment" },
  },
  {
    id: "placed",
    type: "pill",
    position: { x: 32, y: 56 },
    parentId: "fulfilment",
    color: "green",
    data: { text: "Order placed" },
  },
  {
    id: "reserve",
    type: "rectangle",
    position: { x: 32, y: 168 },
    parentId: "fulfilment",
    data: { text: "Reserve stock" },
  },
  {
    id: "stock",
    type: "diamond",
    position: { x: 240, y: 144 },
    width: 152,
    height: 108,
    parentId: "fulfilment",
    color: "orange",
    data: { text: "In stock?" },
  },
  {
    id: "pack",
    type: "rectangle",
    position: { x: 464, y: 168 },
    parentId: "fulfilment",
    data: { text: "Pack the order" },
  },
  {
    id: "late",
    type: "rectangle",
    position: { x: 244, y: 308 },
    parentId: "fulfilment",
    color: "blue",
    data: { text: "Email a new date" },
  },
  {
    id: "slip",
    type: "document",
    position: { x: 464, y: 296 },
    width: 144,
    height: 76,
    parentId: "fulfilment",
    data: { text: "Packing slip" },
  },
  {
    id: "warehouse",
    type: "cylinder",
    position: { x: 48, y: 288 },
    width: 112,
    height: 84,
    parentId: "fulfilment",
    color: "teal",
    data: { text: "Stock" },
  },
]

function arrow(
  source: string,
  target: string,
  extra?: Partial<CanvasEdgeRecord>
): CanvasEdgeRecord {
  return {
    id: `${source}-${target}`,
    type: "orthogonal",
    source,
    target,
    markers: { end: "arrow" },
    ...extra,
  }
}

const edges = [
  arrow("placed", "reserve"),
  arrow("reserve", "stock"),
  arrow("stock", "pack", { label: "Yes" }),
  arrow("stock", "late", { label: "No" }),
  arrow("pack", "slip"),
  arrow("reserve", "warehouse", { line: { dash: "dashed" } }),
]

export function CanvasDiagramFlowchart() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      kits={[diagramKit]}
      guides
      label="Order fulfilment"
      className="h-[560px] w-full rounded-xl"
    />
  )
}
