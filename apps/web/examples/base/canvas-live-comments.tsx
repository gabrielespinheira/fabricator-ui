"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import { diagramKit } from "@/styles/base-fabricator/ui/canvas-diagram"
import {
  type CanvasComment,
  CanvasCommentList,
  CanvasComments,
  type CanvasLivePort,
  useCanvasLive,
} from "@/styles/base-fabricator/ui/canvas-live"

const kits = [diagramKit]

const nodes: CanvasNodeRecord[] = [
  {
    id: "plan",
    type: "rectangle",
    position: { x: 0, y: 0 },
    color: "blue",
    data: { text: "Plan the week" },
  },
  {
    id: "ship",
    type: "rectangle",
    position: { x: 0, y: 128 },
    color: "green",
    data: { text: "Ship on Thursday" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "plan", target: "ship", markers: { end: "arrow" } },
]

const leo = { id: "leo", name: "Leo Park", color: "teal" as const }
const priya = { id: "priya", name: "Priya Nair", color: "orange" as const }

// As your app saved them. `onCommentsChange` hands them back when one changes.
const saved: CanvasComment[] = [
  {
    id: "day",
    nodeId: "ship",
    x: 132,
    y: 8,
    messages: [
      {
        id: "1",
        author: leo,
        text: "Can we make it Wednesday? Support is thin on Fridays.",
        createdAt: Date.UTC(2026, 11, 21, 9, 30),
      },
      {
        id: "2",
        author: priya,
        text: "Wednesday works for me.",
        createdAt: Date.UTC(2026, 11, 21, 9, 42),
      },
    ],
  },
]

/** One person on their own: nobody to send to, nobody to hear from. */
const port: CanvasLivePort = {
  send: () => {},
  subscribe: ({ status }) => {
    status("open")
    return () => {}
  },
}

const maya = { id: "maya", name: "Maya Chen" }

export function CanvasLiveComments() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  useCanvasLive(canvas, { port, person: maya, comments: saved })
  return (
    <div className="flex w-full flex-col gap-(--density-gap-8)">
      <Canvas
        controller={canvas}
        controls={false}
        minimap={false}
        toolbar={false}
        label="This week"
        className="h-64 min-h-0 w-full rounded-xl"
      >
        <CanvasComments />
      </Canvas>
      <CanvasCommentList controller={canvas} />
    </div>
  )
}
