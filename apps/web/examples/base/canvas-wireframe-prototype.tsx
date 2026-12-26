"use client"

import {
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import {
  CanvasPrototype,
  wireframeKit,
} from "@/styles/base-fabricator/ui/canvas-wireframe"

const kits = [wireframeKit]

const nodes: CanvasNodeRecord[] = [
  {
    id: "home",
    type: "screen",
    position: { x: 0, y: 0 },
    data: {
      title: "Class",
      path: "/class",
      device: "iphone",
      content: [
        { id: "title", type: "heading", data: { text: "Morning yoga" } },
        {
          id: "about",
          type: "text",
          data: { text: "Slow stretches to start the day." },
        },
        {
          id: "teacher",
          type: "person",
          data: { title: "Priya Nair", detail: "Your teacher" },
        },
        {
          id: "when",
          type: "item",
          data: {
            icon: "clock",
            title: "Thursday at 7:00",
            detail: "45 minutes",
            value: "",
          },
        },
        {
          id: "where",
          type: "item",
          data: {
            icon: "map-pin",
            title: "Studio 2",
            detail: "Mats are there",
            value: "",
          },
        },
        {
          id: "places",
          type: "badge",
          data: { text: "4 places left", tone: "success" },
        },
        { id: "space", type: "spacer" },
        { id: "book", type: "button", data: { text: "Book a place" } },
      ],
    },
  },
  {
    id: "done",
    type: "screen",
    position: { x: 520, y: 0 },
    data: {
      title: "Booked",
      path: "/class/booked",
      device: "iphone",
      content: [
        { id: "title", type: "heading", data: { text: "You’re in" } },
        {
          id: "note",
          type: "text",
          data: {
            text: "Thursday at 7:00 in Studio 2. We’ll remind you an hour before.",
          },
        },
        { id: "space", type: "spacer" },
        {
          id: "back",
          type: "button",
          data: { text: "Back to the class", look: "outline" },
        },
      ],
    },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "home", sourceHandle: "book", target: "done" },
  { id: "2", source: "done", sourceHandle: "back", target: "home" },
]

// No canvas around it: the prototype plays whatever the controller holds.
export function CanvasWireframePrototype() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  return (
    <CanvasPrototype
      controller={canvas}
      startId="home"
      className="h-[480px] w-full"
    />
  )
}
