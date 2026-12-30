"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { createWhiteboardKit } from "@/styles/base-fabricator/ui/canvas-whiteboard"

const kits = [createWhiteboardKit({ look: "sketch" })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "title",
    type: "text",
    position: { x: 0, y: -72 },
    data: { text: "How a photo gets online", size: "lg" },
  },
  {
    id: "phone",
    type: "rectangle",
    position: { x: 0, y: 0 },
    width: 136,
    height: 76,
    color: "blue",
    data: { text: "Phone", fill: "hatch" },
  },
  {
    id: "queue",
    type: "ellipse",
    position: { x: 212, y: 0 },
    width: 136,
    height: 76,
    data: { text: "Queue" },
  },
  {
    id: "resize",
    type: "diamond",
    position: { x: 420, y: -16 },
    width: 152,
    height: 108,
    color: "orange",
    data: { text: "Resize", fill: "solid" },
  },
  {
    id: "store",
    type: "cylinder",
    position: { x: 436, y: 172 },
    width: 120,
    height: 92,
    color: "green",
    data: { text: "Storage", fill: "cross" },
  },
  {
    id: "note",
    type: "note",
    position: { x: 0, y: 148 },
    width: 168,
    height: 116,
    color: "yellow",
    data: { text: "What if the phone goes offline halfway?" },
  },
  {
    id: "asks",
    type: "arrow",
    position: { x: 176, y: 92 },
    width: 96,
    height: 84,
    color: "red",
    data: { from: [0, 1], to: [1, 0], line: { width: "medium" } },
  },
]

const arrow = { type: "bezier", markers: { end: "arrow" } } as const

const edges: CanvasEdgeRecord[] = [
  {
    ...arrow,
    id: "phone-queue",
    source: "phone",
    target: "queue",
    label: "upload",
  },
  { ...arrow, id: "queue-resize", source: "queue", target: "resize" },
  {
    ...arrow,
    id: "resize-store",
    source: "resize",
    target: "store",
    line: { dash: "dashed" },
  },
]

export function CanvasWhiteboardSketch() {
  return (
    <Canvas
      label="How a photo gets online"
      kits={kits}
      defaultNodes={nodes}
      defaultEdges={edges}
      selectionBar
      className="h-[520px] w-full rounded-xl"
    />
  )
}
