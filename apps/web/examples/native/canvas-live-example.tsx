import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  CanvasPanel,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import { createAutomationKit } from "@/registry/native/ui/canvas-automation"
import {
  CanvasComments,
  CanvasLive,
  type CanvasLiveMessage,
  type CanvasLivePort,
  CanvasPeople,
  type CanvasPerson,
  useCanvasLive,
} from "@/registry/native/ui/canvas-live"
import { Text } from "@/registry/native/ui/text"
import { Toaster } from "@/registry/native/ui/toast"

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
      title: "Find the company",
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
    <Example title={`As ${person.name} sees it`}>
      <View className="h-12 w-full flex-row items-center justify-between gap-2">
        <Text weight="medium">Invite flow</Text>
        <CanvasPeople controller={canvas} />
      </View>
      <Canvas
        controller={canvas}
        label={`Invite flow, as ${person.name} sees it`}
        toolbar={false}
        className="h-[300px] w-full rounded-xl"
      >
        <CanvasLive />
        <CanvasComments />
        <CanvasPanel position="bottom-center">
          <CanvasToolbar items={["select", "hand", "comment"]} />
        </CanvasPanel>
      </Canvas>
    </Example>
  )
}

export function CanvasLiveExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Desk {...maya} />
      <Desk {...leo} />
    </ExampleWrapper>
  )
}
