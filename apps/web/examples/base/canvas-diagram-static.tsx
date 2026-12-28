"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { diagramKit } from "@/styles/base-fabricator/ui/canvas-diagram"

// A diagram as a picture in a page: nothing to edit, and it refits when its box
// changes size.
const nodes: CanvasNodeRecord[] = [
  {
    id: "order",
    type: "pill",
    position: { x: 0, y: 26 },
    color: "green",
    data: { text: "Order" },
  },
  {
    id: "stock",
    type: "diamond",
    position: { x: 184, y: 0 },
    width: 136,
    height: 112,
    color: "orange",
    data: { text: "In stock?" },
  },
  {
    id: "ship",
    type: "rectangle",
    position: { x: 384, y: -28 },
    color: "blue",
    data: { text: "Ship it" },
  },
  {
    id: "wait",
    type: "rectangle",
    position: { x: 384, y: 92 },
    data: { text: "Tell them when" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "order", target: "stock", markers: { end: "arrow" } },
  {
    id: "2",
    type: "orthogonal",
    source: "stock",
    target: "ship",
    label: "Yes",
    markers: { end: "arrow" },
  },
  {
    id: "3",
    type: "orthogonal",
    source: "stock",
    target: "wait",
    label: "No",
    markers: { end: "arrow" },
  },
]

export function CanvasDiagramStatic() {
  return (
    <Canvas
      kits={[diagramKit]}
      defaultNodes={nodes}
      defaultEdges={edges}
      mode="static"
      background="none"
      label="What happens to an order"
      className="h-56 min-h-0 w-full rounded-xl"
    />
  )
}
