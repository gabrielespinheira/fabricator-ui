import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Canvas,
  CanvasControls,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import {
  CanvasProposalBar,
  createCanvasAgentTools,
  useCanvasProposals,
} from "@/registry/native/ui/canvas-agent"
import {
  createAutomationKit,
  defineCanvasStep,
} from "@/registry/native/ui/canvas-automation"
import { Text } from "@/registry/native/ui/text"
import { Toaster } from "@/registry/native/ui/toast"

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
function Review() {
  const canvas = useCanvasController({
    defaultNodes: nodes,
    defaultEdges: edges,
    kits,
    allowCycles: false,
  })
  const { changes, openCount } = useCanvasProposals(canvas)
  const accepted = changes.filter(({ state }) => state === "accepted").length
  const answer =
    openCount > 0
      ? "I added a fraud check and sent failures to Finance. Nothing changes until you accept it."
      : changes.length > 0
        ? `${accepted} of ${changes.length} changes made.`
        : "Refunds over $200 need a fraud check."

  return (
    <Example title="A change to review">
      <Canvas
        controller={canvas}
        label="Refund workflow"
        className="h-[460px] w-full rounded-xl"
      >
        <CanvasControls />
        <CanvasProposalBar />
      </Canvas>
      <View className="w-full gap-3 pt-3">
        <Button
          variant="outline"
          disabled={openCount > 0}
          onPress={() =>
            createCanvasAgentTools(canvas).propose_changes.execute(ANSWER)
          }
        >
          Ask the agent
        </Button>
        <Text className="text-muted-foreground">{answer}</Text>
      </View>
    </Example>
  )
}

export function CanvasAgentExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Review />
    </ExampleWrapper>
  )
}
