"use client"

import * as React from "react"
import {
  BotIcon,
  DatabaseIcon,
  PlayIcon,
  SparklesIcon,
} from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  CanvasPanel,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import {
  type CanvasRunEvent,
  commitRunEvents,
  createAutomationKit,
  defineCanvasStep,
} from "@/styles/base-fabricator/ui/canvas-automation"

// Three steps of your own: an agent with ports for what it uses, and what goes in
// them, beside the flow.
const assistant = defineCanvasStep({
  type: "assistant",
  label: "Assistant",
  description: "Reads and answers with the tools you give it",
  icon: <BotIcon />,
  color: "purple",
  uses: [
    { id: "model", label: "Model", max: 1 },
    { id: "tool", label: "Tools" },
  ],
  data: { title: "Assistant", prompt: "" },
  fields: [
    { type: "text", name: "title", label: "Name" },
    { type: "textarea", name: "prompt", label: "Instructions" },
  ],
  getDescription: ({ prompt }) => prompt,
})

const model = defineCanvasStep({
  type: "model",
  label: "Language model",
  icon: <SparklesIcon />,
  color: "purple",
  provides: "model",
  data: { title: "Sable large" },
  fields: [{ type: "text", name: "title", label: "Model" }],
})

const orders = defineCanvasStep({
  type: "orders",
  label: "Order lookup",
  icon: <DatabaseIcon />,
  color: "teal",
  provides: "tool",
  data: { title: "Order lookup" },
  fields: [{ type: "text", name: "title", label: "Name" }],
})

const kits = [createAutomationKit({ steps: [assistant, model, orders] })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "ticket",
    type: "webhook",
    color: "blue",
    position: { x: 0, y: 60 },
    data: { title: "New ticket", app: "Help desk" },
  },
  {
    id: "triage",
    type: "assistant",
    color: "purple",
    position: { x: 320, y: 40 },
    data: {
      title: "Read the ticket",
      prompt: "Find the order and say what the customer needs.",
    },
  },
  {
    id: "model",
    type: "model",
    color: "purple",
    position: { x: 300, y: 250 },
    data: { title: "Sable large" },
  },
  {
    id: "orders",
    type: "orders",
    color: "teal",
    position: { x: 500, y: 250 },
    data: { title: "Order lookup" },
  },
  {
    id: "refund",
    type: "branch",
    color: "orange",
    position: { x: 640, y: 50 },
    data: {
      title: "Wants a refund?",
      branches: [
        { id: "yes", label: "Yes" },
        { id: "no", label: "No" },
      ],
    },
  },
  {
    id: "approve",
    type: "approval",
    color: "yellow",
    position: { x: 960, y: -20 },
    data: { title: "Ask for approval", approver: "Maya Chen" },
  },
  {
    id: "reply",
    type: "email",
    color: "green",
    position: { x: 960, y: 170 },
    data: { title: "Send a reply", to: "Customer", subject: "Your order" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "ticket", target: "triage" },
  {
    id: "2",
    source: "model",
    sourceHandle: "model",
    target: "triage",
    targetHandle: "model",
  },
  {
    id: "3",
    source: "orders",
    sourceHandle: "tool",
    target: "triage",
    targetHandle: "tool",
  },
  { id: "4", source: "triage", target: "refund" },
  { id: "5", source: "refund", sourceHandle: "yes", target: "approve" },
  { id: "6", source: "refund", sourceHandle: "no", target: "reply" },
]

/** What a backend streams, a step at a time. */
const RUN: CanvasRunEvent[][] = [
  [{ type: "run-start" }, { type: "step-start", stepId: "ticket" }],
  [
    {
      type: "step-finish",
      stepId: "ticket",
      output: "Ticket 4821",
      durationMs: 40,
    },
    { type: "step-start", stepId: "triage" },
  ],
  [
    {
      type: "step-finish",
      stepId: "triage",
      output: "Asks when it ships",
      durationMs: 2300,
    },
    { type: "step-start", stepId: "refund" },
  ],
  [
    {
      type: "step-finish",
      stepId: "refund",
      output: "No",
      durationMs: 12,
      branches: ["no"],
    },
    { type: "step-start", stepId: "reply" },
  ],
  [
    {
      type: "step-finish",
      stepId: "reply",
      output: "Sent to Ana Souza",
      durationMs: 610,
    },
    { type: "run-finish" },
  ],
]

export function CanvasAutomationDemo() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  const [isRunning, setRunning] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const run = (beat = 0) => {
    const events = RUN[beat]
    setRunning(events !== undefined)
    if (!events) return
    commitRunEvents(canvas, events)
    timer.current = setTimeout(() => run(beat + 1), 900)
  }

  return (
    <Canvas
      controller={canvas}
      controls
      selectionBar
      className="h-[560px] w-full"
    >
      <CanvasPanel position="bottom-end">
        <Button size="sm" loading={isRunning} onClick={() => run()}>
          <PlayIcon data-icon="inline-start" />
          Run
        </Button>
      </CanvasPanel>
    </Canvas>
  )
}
