"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import {
  applyRunEvents,
  createAutomationKit,
} from "@/styles/base-fabricator/ui/canvas-automation"

const kits = [createAutomationKit({ direction: "down" })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "form",
    type: "webhook",
    color: "blue",
    position: { x: 160, y: 0 },
    data: { title: "Form sent" },
  },
  {
    id: "size",
    type: "branch",
    color: "orange",
    position: { x: 160, y: 136 },
    data: {
      title: "Over 50 people?",
      branches: [
        { id: "yes", label: "Yes" },
        { id: "no", label: "No" },
      ],
    },
  },
  {
    id: "call",
    type: "approval",
    color: "yellow",
    position: { x: 0, y: 312 },
    data: { title: "Book a call", approver: "Maya Chen" },
  },
  {
    id: "trial",
    type: "email",
    color: "green",
    position: { x: 320, y: 312 },
    data: { title: "Send a trial", to: "Whoever asked" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "form", target: "size" },
  { id: "2", source: "size", sourceHandle: "yes", target: "call" },
  { id: "3", source: "size", sourceHandle: "no", target: "trial" },
]

// The events a run left in your log, put on the graph in one go.
const graph = applyRunEvents({ nodes, edges }, [
  { type: "run-start" },
  { type: "step-finish", stepId: "form", output: "Ana Souza", durationMs: 40 },
  {
    type: "step-finish",
    stepId: "size",
    output: "No, 12 people",
    durationMs: 8,
    branches: ["no"],
  },
  { type: "step-finish", stepId: "trial", output: "Sent", durationMs: 610 },
  { type: "run-finish" },
])

export function CanvasAutomationRun() {
  return (
    <Canvas
      kits={kits}
      defaultNodes={graph.nodes}
      defaultEdges={graph.edges}
      mode="static"
      background="dots"
      label="How the last run went"
      className="h-96 min-h-0 w-full rounded-xl"
    />
  )
}
