"use client"

import * as React from "react"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import {
  CanvasProposalBar,
  createCanvasAgentTools,
} from "@/styles/base-fabricator/ui/canvas-agent"
import { createAutomationKit } from "@/styles/base-fabricator/ui/canvas-automation"

const kits = [createAutomationKit({ direction: "down" })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "signup",
    type: "webhook",
    color: "blue",
    position: { x: 0, y: 0 },
    data: { title: "Someone signs up" },
  },
  {
    id: "welcome",
    type: "email",
    color: "green",
    position: { x: 0, y: 136 },
    data: { title: "Send a welcome", to: "New member" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "signup", target: "welcome" },
]

/** What an agent asked for: wait a day before the welcome goes out. */
const CHANGES = {
  changes: [
    {
      action: "add",
      node: { type: "wait", data: { title: "Wait a day" } },
      after: { node: "signup" },
      before: "welcome",
    },
  ],
}

export function CanvasAgentProposal() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  const { api, store } = canvas
  React.useEffect(() => {
    // Once, though React runs effects twice in development.
    if (store.get().draft) return
    createCanvasAgentTools({ api, store }).propose_changes.execute(CHANGES)
  }, [api, store])

  return (
    <Canvas
      controller={canvas}
      controls={false}
      minimap={false}
      toolbar={false}
      label="Welcome email"
      className="h-96 min-h-0 w-full rounded-xl"
    >
      <CanvasProposalBar />
    </Canvas>
  )
}
