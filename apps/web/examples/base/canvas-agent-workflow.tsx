"use client"

import * as React from "react"
import { UndoIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Canvas,
  CanvasControls,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import {
  CanvasProposalBar,
  createCanvasAgentTools,
  useCanvasProposals,
} from "@/styles/base-fabricator/ui/canvas-agent"
import {
  createAutomationKit,
  defineCanvasStep,
} from "@/styles/base-fabricator/ui/canvas-automation"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  type ChatInputStatus,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/styles/base-fabricator/ui/chat-input"

const refund = defineCanvasStep({
  type: "refund",
  label: "Send refund",
  description: "Pays the customer back",
  group: "Payments",
  color: "green",
  data: { title: "Send refund", app: "Payments" },
  fields: [{ type: "text", name: "title", label: "Name" }],
})

const kits = [createAutomationKit({ steps: [refund] })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "request",
    type: "webhook",
    color: "blue",
    position: { x: 0, y: 90 },
    data: { title: "Refund requested" },
  },
  {
    id: "amount",
    type: "branch",
    color: "orange",
    position: { x: 300, y: 80 },
    data: {
      title: "Over $200?",
      branches: [
        { id: "yes", label: "Yes" },
        { id: "no", label: "No" },
      ],
    },
  },
  {
    id: "approval",
    type: "approval",
    color: "yellow",
    position: { x: 620, y: 0 },
    data: { title: "Ask for approval", approver: "Maya Chen" },
  },
  {
    id: "refund",
    type: "refund",
    color: "green",
    position: { x: 940, y: 90 },
    data: { title: "Send refund", app: "Payments" },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "request", target: "amount" },
  { id: "2", source: "amount", sourceHandle: "yes", target: "approval" },
  { id: "3", source: "amount", sourceHandle: "no", target: "refund" },
  { id: "4", source: "approval", target: "refund" },
]

const PROMPT =
  "Check refunds over $200 for fraud before anyone approves them. Tell Finance when one fails."

// What a model answers `propose_changes` with. The last one would make a loop,
// so it's left out and the model is told why.
const ANSWER = {
  changes: [
    {
      action: "add",
      id: "fraud",
      node: {
        type: "branch",
        data: {
          title: "Looks like fraud?",
          branches: [
            { id: "no", label: "No" },
            { id: "yes", label: "Yes" },
          ],
        },
      },
      after: { node: "amount", port: "yes" },
      before: "approval",
    },
    {
      action: "change",
      id: "approval",
      data: { approver: "Finance team" },
    },
    {
      action: "add",
      node: {
        type: "email",
        data: { title: "Tell Finance", to: "Finance", subject: "Refund held" },
      },
      after: { node: "fraud", port: "yes" },
    },
    { action: "connect", from: "refund", to: "amount" },
  ],
}

// A scripted agent stands in for a model. A real one gets the two tools' names,
// descriptions and schemas with the prompt, and `execute` runs what it calls.
export function CanvasAgentWorkflow() {
  const canvas = useCanvasController({
    defaultNodes: nodes,
    defaultEdges: edges,
    kits,
    allowCycles: false,
  })
  const { changes, openCount } = useCanvasProposals(canvas)
  const [prompt, setPrompt] = React.useState(PROMPT)
  const [status, setStatus] = React.useState<ChatInputStatus>("ready")
  const timer = React.useRef(0)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  const ask = () => {
    const tools = createCanvasAgentTools(canvas)
    setStatus("submitted")
    timer.current = window.setTimeout(() => {
      tools.propose_changes.execute(ANSWER)
      setStatus("ready")
    }, 900)
  }

  const accepted = changes.filter(({ state }) => state === "accepted").length
  const answer =
    status !== "ready"
      ? "Reading the workflow…"
      : openCount > 0
        ? "I added a fraud check, sent failures to Finance and made the Finance team the approver. Nothing changes until you accept it."
        : changes.length > 0
          ? `${accepted} of ${changes.length} changes made.`
          : "Ask for a change. It’s drawn on the canvas for you to accept."

  return (
    <div className="flex w-full flex-col gap-(--density-gap-12)">
      <Canvas
        controller={canvas}
        label="Refund workflow"
        className="h-[440px] w-full rounded-xl"
      >
        <CanvasControls />
        <CanvasProposalBar />
      </Canvas>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-(--density-gap-8)">
        <div className="flex min-h-10 items-center gap-(--density-gap-8) px-1">
          <p role="status" className="flex-1 text-pretty text-muted-foreground">
            {answer}
          </p>
          {accepted > 0 && canvas.canUndo && (
            <Button variant="outline" size="sm" onClick={canvas.undo}>
              <UndoIcon data-icon="inline-start" />
              Undo
            </Button>
          )}
        </div>
        <ChatInput
          value={prompt}
          onValueChange={setPrompt}
          status={status}
          onSubmit={ask}
          onStop={() => {
            window.clearTimeout(timer.current)
            setStatus("ready")
          }}
        >
          <ChatInputTextarea placeholder="Ask for a change" />
          <ChatInputFooter>
            <ChatInputTools />
            <ChatInputActions>
              <ChatInputSubmit />
            </ChatInputActions>
          </ChatInputFooter>
        </ChatInput>
      </div>
    </div>
  )
}
