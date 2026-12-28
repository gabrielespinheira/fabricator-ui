"use client"

import * as React from "react"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  CanvasPanel,
  CanvasToolbar,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import { createAutomationKit } from "@/styles/base-fabricator/ui/canvas-automation"
import {
  CanvasComments,
  CanvasLive,
  type CanvasLiveMessage,
  type CanvasLivePort,
  CanvasPeople,
  type CanvasPerson,
  useCanvasLive,
} from "@/styles/base-fabricator/ui/canvas-live"

const kits = [createAutomationKit({ direction: "down" })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "form",
    type: "webhook",
    color: "blue",
    position: { x: 0, y: 0 },
    data: { title: "Demo requested" },
  },
  {
    id: "research",
    type: "agent",
    color: "purple",
    position: { x: 0, y: 160 },
    data: {
      title: "Research the company",
      prompt: "Find what they sell and how many people work there.",
    },
  },
  {
    id: "email",
    type: "email",
    color: "green",
    position: { x: 0, y: 320 },
    data: { title: "Send the invite", to: "The person who asked" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "form-research", source: "form", target: "research" },
  { id: "research-email", source: "research", target: "email" },
]

type Listener = (message: CanvasLiveMessage) => void

/** Hands messages from one canvas on this page to the other. */
function createPagePort(room: Set<Listener>): CanvasLivePort {
  let own: Listener | null = null
  return {
    send: (message) => {
      for (const listener of room) if (listener !== own) listener(message)
    },
    subscribe: ({ message, status }) => {
      own = message
      room.add(message)
      status("open")
      return () => {
        room.delete(message)
      }
    },
  }
}

const room = new Set<Listener>()
const maya = {
  port: createPagePort(room),
  person: { id: "maya", name: "Maya Chen" },
}
const leo = {
  port: createPagePort(room),
  person: { id: "leo", name: "Leo Park" },
}

function Desk({
  port,
  person,
}: {
  port: CanvasLivePort
  person: CanvasPerson
}) {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  useCanvasLive(canvas, { port, person })
  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between gap-(--density-gap-8) px-3">
        <h3 className="truncate type-sm font-medium">{person.name}</h3>
        <CanvasPeople controller={canvas} />
      </header>
      <Canvas
        controller={canvas}
        label={`Invite flow, as ${person.name} sees it`}
        toolbar={false}
        className="min-h-0 flex-1"
      >
        <CanvasLive />
        <CanvasComments />
        <CanvasPanel position="bottom-center">
          <CanvasToolbar items={["select", "hand", "comment"]} />
        </CanvasPanel>
      </Canvas>
    </section>
  )
}

export function CanvasLiveRoom() {
  return (
    <div className="@container flex h-[36rem] w-full max-w-5xl flex-col divide-y rounded-xl border sm:flex-row sm:divide-x sm:divide-y-0">
      <Desk {...maya} />
      <Desk {...leo} />
    </div>
  )
}
