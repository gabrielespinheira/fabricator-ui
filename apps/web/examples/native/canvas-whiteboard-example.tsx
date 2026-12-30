import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/registry/native/ui/canvas"
import {
  createWhiteboardKit,
  whiteboardKit,
} from "@/registry/native/ui/canvas-whiteboard"
import { Toaster } from "@/registry/native/ui/toast"

const kits = [whiteboardKit]

/** A ring drawn by hand: once round and a bit, never quite closed. */
const RING = Array.from({ length: 27 }, (_, step) => {
  const angle = -2.5 + (step / 26) * 6.9
  return [
    Math.round(82 + Math.cos(angle) * (70 + step * 0.35)),
    Math.round(30 + Math.sin(angle) * (20 + step * 0.25)),
  ]
})

const nodes: CanvasNodeRecord[] = [
  {
    id: "title",
    type: "text",
    position: { x: 0, y: -64 },
    data: { text: "What went well?", size: "lg" },
  },
  {
    id: "mark",
    type: "ink",
    position: { x: 2, y: -42 },
    width: 172,
    height: 18,
    color: "yellow",
    data: {
      points: [
        [9, 11],
        [52, 8],
        [101, 10],
        [163, 7],
      ],
      box: [172, 18],
      width: 16,
      isMarker: true,
    },
  },
  {
    id: "docs",
    type: "note",
    position: { x: 0, y: 0 },
    width: 168,
    height: 132,
    color: "yellow",
    data: { text: "New docs cut support questions in half" },
  },
  {
    id: "pairing",
    type: "note",
    position: { x: 188, y: 16 },
    width: 168,
    height: 132,
    color: "green",
    data: { text: "Pairing on Tuesdays" },
  },
  {
    id: "keep",
    type: "text",
    position: { x: 214, y: 194 },
    data: { text: "Keep this one" },
  },
  {
    id: "ring",
    type: "ink",
    position: { x: 186, y: 178 },
    width: 164,
    height: 60,
    color: "red",
    data: { points: RING, box: [164, 60], width: 4 },
  },
  {
    id: "points-at",
    type: "arrow",
    position: { x: 250, y: 152 },
    width: 24,
    height: 28,
    data: { from: [0.4, 1], to: [0.6, 0] },
  },
]

function Retro() {
  return (
    <Example title="Retro board">
      <Canvas
        label="Retro board"
        kits={kits}
        defaultNodes={nodes}
        selectionBar
        className="h-[540px] w-full rounded-xl"
      />
    </Example>
  )
}

const sketchKits = [createWhiteboardKit({ look: "sketch" })]

const sketchNodes: CanvasNodeRecord[] = [
  {
    id: "title",
    type: "text",
    position: { x: 0, y: -60 },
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
    position: { x: 204, y: 140 },
    width: 152,
    height: 108,
    color: "orange",
    data: { text: "Resize", fill: "solid" },
  },
  {
    id: "store",
    type: "cylinder",
    position: { x: 8, y: 148 },
    width: 120,
    height: 92,
    color: "green",
    data: { text: "Storage", fill: "cross" },
  },
  {
    id: "note",
    type: "note",
    position: { x: 0, y: 296 },
    width: 184,
    height: 104,
    color: "yellow",
    data: { text: "What if the phone goes offline halfway?" },
  },
]

const line = { type: "bezier", markers: { end: "arrow" } } as const

const sketchEdges: CanvasEdgeRecord[] = [
  {
    ...line,
    id: "phone-queue",
    source: "phone",
    target: "queue",
    label: "upload",
  },
  { ...line, id: "queue-resize", source: "queue", target: "resize" },
  {
    ...line,
    id: "resize-store",
    source: "resize",
    target: "store",
    line: { dash: "dashed" },
  },
]

function Sketch() {
  return (
    <Example title="Hand-drawn">
      <Canvas
        label="How a photo gets online"
        kits={sketchKits}
        defaultNodes={sketchNodes}
        defaultEdges={sketchEdges}
        selectionBar
        className="h-[540px] w-full rounded-xl"
      />
    </Example>
  )
}

export function CanvasWhiteboardExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Retro />
      <Sketch />
    </ExampleWrapper>
  )
}
