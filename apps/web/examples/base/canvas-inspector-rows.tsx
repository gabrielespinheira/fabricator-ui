"use client"

import {
  type CanvasNodeRecord,
  defineCanvasKit,
  defineCanvasNode,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import { CanvasInspectorFields } from "@/styles/base-fabricator/ui/canvas-inspector"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"

const room = defineCanvasNode({
  type: "room",
  label: "Room",
  isColorable: true,
  data: { title: "Room", seats: 8, shape: "square", hasScreen: true },
  fields: [
    { type: "text", name: "title", label: "Name" },
    {
      type: "slider",
      name: "seats",
      label: "Seats",
      min: 2,
      max: 20,
    },
    {
      type: "segmented",
      name: "shape",
      label: "Table",
      options: [
        { value: "round", label: "Round" },
        { value: "square", label: "Square" },
      ],
    },
    { type: "switch", name: "hasScreen", label: "Has a screen" },
  ],
})

const kits = [defineCanvasKit({ name: "rooms", nodes: [room] })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "atlas",
    type: "room",
    position: { x: 0, y: 0 },
    color: "blue",
    selected: true,
    data: { title: "Atlas", seats: 12, shape: "round", hasScreen: true },
  },
]

// The rows with a card of your own around them, wherever the canvas is.
export function CanvasInspectorRows() {
  const canvas = useCanvasController({ kits, defaultNodes: nodes })
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Meeting room</CardTitle>
      </CardHeader>
      <CardContent className="px-1">
        <CanvasInspectorFields controller={canvas} />
      </CardContent>
    </Card>
  )
}
