"use client"

import {
  Canvas,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { whiteboardKit } from "@/styles/base-fabricator/ui/canvas-whiteboard"

const kits = [whiteboardKit]

const nodes: CanvasNodeRecord[] = [
  {
    id: "faster",
    type: "note",
    position: { x: 0, y: 0 },
    width: 144,
    height: 120,
    color: "yellow",
    data: { text: "Search finds things on the first try" },
  },
  {
    id: "phone",
    type: "note",
    position: { x: 164, y: 24 },
    width: 144,
    height: 120,
    color: "purple",
    data: { text: "Works on a phone with one hand" },
  },
  {
    id: "line",
    type: "ink",
    position: { x: 6, y: 134 },
    width: 132,
    height: 14,
    color: "red",
    data: {
      points: [
        [4, 8],
        [40, 4],
        [82, 9],
        [128, 5],
      ],
      box: [132, 14],
      width: 4,
    },
  },
  {
    id: "first",
    type: "text",
    position: { x: 24, y: 158 },
    data: { text: "This one first" },
  },
]

export function CanvasWhiteboardStatic() {
  return (
    <Canvas
      kits={kits}
      defaultNodes={nodes}
      mode="static"
      background="dots"
      label="What we want from search"
      className="h-64 min-h-0 w-full rounded-xl"
    />
  )
}
