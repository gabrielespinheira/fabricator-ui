import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  ArmchairIcon,
  FilterIcon,
  MailIcon,
  SparklesIcon,
  WebhookIcon,
} from "@fabricator-ui/icons-react-native"

import {
  Canvas,
  type CanvasEdgeRecord,
  CanvasHandle,
  CanvasLibrary,
  type CanvasLibraryItem,
  CanvasNode,
  type CanvasNodeComponent,
  CanvasNodeContent,
  CanvasNodeDescription,
  CanvasNodeFooter,
  CanvasNodeHeader,
  CanvasNodeIcon,
  type CanvasNodeProps,
  type CanvasNodeRecord,
  CanvasNodeStatus,
  CanvasNodeTitle,
  CanvasPanel,
  type CanvasRule,
  CanvasSearch,
  defineCanvasKit,
  defineCanvasNode,
  defineCanvasTool,
  useCanvasController,
  useCanvasValue,
} from "@/registry/native/ui/canvas"
import { exportKit } from "@/registry/native/ui/canvas-export"
import { CanvasInspector } from "@/registry/native/ui/canvas-inspector"
import { Text } from "@/registry/native/ui/text"
import { Toaster } from "@/registry/native/ui/toast"

type StepKind = "trigger" | "ai" | "filter" | "action"

const ICONS: Record<StepKind, React.ReactNode> = {
  trigger: <WebhookIcon size={16} />,
  ai: <SparklesIcon size={16} />,
  filter: <FilterIcon size={16} />,
  action: <MailIcon size={16} />,
}

function isStepKind(value: unknown): value is StepKind {
  return (
    value === "trigger" ||
    value === "ai" ||
    value === "filter" ||
    value === "action"
  )
}

function StepNode({ data }: CanvasNodeProps) {
  const kind = isStepKind(data.kind) ? data.kind : "action"
  return (
    <CanvasNode>
      <CanvasNodeHeader>
        <CanvasNodeIcon>{ICONS[kind]}</CanvasNodeIcon>
        <CanvasNodeTitle>{String(data.title)}</CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      <CanvasNodeContent>
        <CanvasNodeDescription>
          {String(data.description)}
        </CanvasNodeDescription>
      </CanvasNodeContent>
      <CanvasNodeFooter />
      {typeof data.input === "string" && (
        <CanvasHandle kind="target" side="left" accepts={[data.input]} />
      )}
      {typeof data.output === "string" && (
        <CanvasHandle kind="source" side="right" produces={data.output} />
      )}
    </CanvasNode>
  )
}

const nodeTypes: Record<string, CanvasNodeComponent> = { step: StepNode }

const nodes = [
  {
    id: "ticket",
    type: "step",
    position: { x: 0, y: 120 },
    color: "blue" as const,
    status: "success" as const,
    data: {
      title: "New ticket",
      description: "Runs when a customer writes to support.",
      kind: "trigger",
      output: "ticket",
    },
  },
  {
    id: "classify",
    type: "step",
    position: { x: 320, y: 120 },
    color: "purple" as const,
    status: "running" as const,
    data: {
      title: "Classify",
      description: "Labels the topic and urgency.",
      kind: "ai",
      input: "ticket",
      output: "ticket",
    },
  },
  {
    id: "billing",
    type: "step",
    position: { x: 640, y: 0 },
    color: "orange" as const,
    data: {
      title: "Billing only",
      description: "Lets through invoices and refunds.",
      kind: "filter",
      input: "ticket",
      output: "ticket",
    },
  },
  {
    id: "draft",
    type: "step",
    position: { x: 640, y: 240 },
    color: "purple" as const,
    data: {
      title: "Draft a reply",
      description: "Writes an answer from the help center.",
      kind: "ai",
      input: "ticket",
      output: "text",
    },
  },
  {
    id: "send",
    type: "step",
    position: { x: 960, y: 240 },
    color: "green" as const,
    invalid: "Choose who the reply is sent from.",
    data: {
      title: "Send email",
      description: "Replies to the customer.",
      kind: "action",
      input: "text",
    },
  },
]

const edges: CanvasEdgeRecord[] = [
  {
    id: "ticket-classify",
    source: "ticket",
    target: "classify",
    animated: true,
  },
  {
    id: "classify-billing",
    source: "classify",
    target: "billing",
    label: "Billing",
  },
  {
    id: "classify-draft",
    source: "classify",
    target: "draft",
    type: "smoothstep",
  },
  { id: "draft-send", source: "draft", target: "send" },
]

let nextId = 1
const library: CanvasLibraryItem[] = [
  {
    id: "ai",
    label: "AI step",
    description: "Ask a model to read or write",
    icon: <SparklesIcon size={16} />,
    create: (position) => ({
      id: `ai-${nextId++}`,
      type: "step",
      position,
      color: "purple",
      data: {
        title: "AI step",
        description: "Describe what the model should do.",
        kind: "ai",
        input: "ticket",
        output: "text",
      },
    }),
  },
]

const flow = [
  { id: "a", position: { x: 0, y: 0 }, data: { title: "Web app" } },
  { id: "b", position: { x: 260, y: 0 }, data: { title: "API" } },
  { id: "c", position: { x: 520, y: 0 }, data: { title: "Database" } },
]
const flowEdges: CanvasEdgeRecord[] = [
  { id: "a-b", source: "a", target: "b", label: "HTTPS" },
  { id: "b-c", source: "b", target: "c", label: "SQL" },
]

type TableData = { name: string; shape: "round" | "long"; seats: number }

const CHAIR = 10
const REACH = 26 // from a table's edge to the far side of its chairs
const DEPTH = 72 // of a long table

function circle(x: number, y: number, radius: number) {
  const arc = `A${radius} ${radius} 0 1 1`
  return `M${x - radius} ${y}${arc} ${x + radius} ${y}${arc} ${x - radius} ${y}Z`
}

/** How big a table is with its chairs around it, and what to draw. */
function getTable({ shape, seats }: TableData) {
  if (shape === "round") {
    const radius = Math.max(44, seats * 5)
    const middle = radius + REACH
    const chairs = Array.from({ length: seats }, (_, index) => {
      const angle = (index / seats) * 2 * Math.PI - Math.PI / 2
      const away = middle - CHAIR
      return circle(
        middle + Math.cos(angle) * away,
        middle + Math.sin(angle) * away,
        CHAIR
      )
    })
    return {
      size: { width: middle * 2, height: middle * 2 },
      path: circle(middle, middle, radius) + chairs.join(""),
    }
  }
  const across = Math.ceil(seats / 2)
  const width = Math.max(112, across * 32)
  const chairs = Array.from({ length: seats }, (_, index) => {
    const isBelow = index >= across
    const inRow = isBelow ? seats - across : across
    const step = width / inRow
    return circle(
      step * ((isBelow ? index - across : index) + 0.5),
      isBelow ? DEPTH + REACH * 2 - CHAIR : CHAIR,
      CHAIR
    )
  })
  return {
    size: { width, height: DEPTH + REACH * 2 },
    path: `M0 ${REACH}H${width}V${REACH + DEPTH}H0Z${chairs.join("")}`,
  }
}

function isTable(node: CanvasNodeRecord): node is CanvasNodeRecord<TableData> {
  return node.type === "table"
}

const ROUND: TableData = { name: "Table", shape: "round", seats: 6 }

// No component: a kind with an outline is drawn from it, on the web, on React
// Native and in an exported picture.
const table = defineCanvasNode<TableData>({
  type: "table",
  label: "Table",
  icon: <ArmchairIcon />,
  data: ROUND,
  color: "teal",
  isColorable: true,
  anchors: "none",
  size: (data) => getTable(data).size,
  outline: (_, data) => ({ path: getTable(data).path }),
  text: "name",
  getDescription: ({ seats }) => `${seats} seats`,
  validate: ({ seats }) => seats > 1 || "One guest would sit alone.",
  fields: [
    { type: "text", name: "name", label: "Name" },
    {
      type: "segmented",
      name: "shape",
      label: "Shape",
      options: [
        { value: "round", label: "Round" },
        { value: "long", label: "Long" },
      ],
    },
    { type: "number", name: "seats", label: "Seats", min: 1, max: 16 },
  ],
})

const tableTool = defineCanvasTool({
  id: "table",
  label: "Table",
  icon: <ArmchairIcon />,
  shortcut: "t",
  gesture: "place",
  size: getTable(ROUND).size,
  commit: ({ rect }, { api }) => {
    const id = api.createId()
    const name = `Table ${api.getNodes().filter(isTable).length + 1}`
    const isAdded = api.addNodes([
      {
        id,
        type: "table",
        position: { x: rect.x, y: rect.y },
        color: "teal",
        data: { ...ROUND, name },
      },
    ])
    if (isAdded) api.select({ nodeIds: [id] })
  },
})

/** Asked before a table lands, whoever or whatever moves it. */
const tablesStayApart: CanvasRule = ({ kind, nodes, graph }) => {
  if (kind === "delete") return true
  const all = graph.nodes.filter(isTable)
  for (const moved of nodes.filter(isTable)) {
    const { width, height } = getTable(moved.data).size
    const { x, y } = moved.position
    const other = all.find(({ id, position, data }) => {
      const { size } = getTable(data)
      return (
        id !== moved.id &&
        x < position.x + size.width &&
        position.x < x + width &&
        y < position.y + size.height &&
        position.y < y + height
      )
    })
    if (other) return `${moved.data.name} would touch ${other.data.name}.`
  }
  return true
}

const seatingKit = defineCanvasKit({
  name: "seating",
  nodes: [table],
  tools: [tableTool],
  rules: [tablesStayApart],
  labels: { node: "table", nodes: "Tables" },
  empty: { title: "Place your first table" },
})

const kits = [seatingKit, exportKit]

const tables: CanvasNodeRecord<TableData>[] = [
  {
    id: "family",
    type: "table",
    position: { x: 0, y: 0 },
    color: "orange",
    data: { name: "Family", shape: "long", seats: 10 },
  },
  {
    id: "friends",
    type: "table",
    position: { x: 232, y: -8 },
    color: "teal",
    data: { name: "Friends", shape: "round", seats: 8 },
  },
  {
    id: "work",
    type: "table",
    position: { x: 8, y: 176 },
    color: "teal",
    data: { name: "Work", shape: "round", seats: 6 },
  },
]

function SeatingPlan() {
  const canvas = useCanvasController({ kits, defaultNodes: tables })
  const seats = useCanvasValue(canvas, (state) =>
    state.nodes.filter(isTable).reduce((sum, { data }) => sum + data.seats, 0)
  )
  return (
    <Example title="A kit of your own">
      <Text tone="muted" tabular>
        {seats} seats
      </Text>
      <Canvas
        controller={canvas}
        label="Seating plan"
        className="h-[480px] w-full rounded-xl"
      />
      <CanvasInspector controller={canvas} variant="sheet" />
    </Example>
  )
}

function CanvasExample() {
  return (
    <ExampleWrapper fit>
      <Toaster />
      <Example title="Workflow">
        <Canvas
          defaultNodes={nodes}
          defaultEdges={edges}
          nodeTypes={nodeTypes}
          library={library}
          edgeDefaults={{ type: "smoothstep" }}
          label="Support triage workflow"
          className="h-[520px] w-full rounded-xl"
        >
          <CanvasPanel position="top-end">
            <CanvasSearch />
          </CanvasPanel>
        </Canvas>
      </Example>
      <SeatingPlan />
      <Example title="View">
        <Canvas
          defaultNodes={flow}
          defaultEdges={flowEdges}
          mode="view"
          label="How requests reach the database"
          className="h-64 w-full rounded-xl"
        />
      </Example>
      <Example title="Static">
        <Canvas
          defaultNodes={flow}
          defaultEdges={flowEdges}
          mode="static"
          background="none"
          label="How requests reach the database"
          className="h-40 min-h-0 w-full rounded-xl"
        />
      </Example>
      <Example title="Empty">
        <Canvas
          defaultNodes={[]}
          library={library}
          label="New workflow"
          className="h-64 w-full rounded-xl"
        />
      </Example>
      <Example title="Library">
        <Canvas
          defaultNodes={nodes.slice(0, 2)}
          defaultEdges={edges.slice(0, 1)}
          nodeTypes={nodeTypes}
          label="Workflow with a library"
          className="h-96 w-full rounded-xl"
        >
          <CanvasPanel position="top-start">
            <CanvasLibrary items={library} />
          </CanvasPanel>
        </Canvas>
      </Example>
      <Example title="Loading and error">
        <Canvas
          defaultNodes={[]}
          loading
          label="Loading"
          className="h-40 min-h-0 w-full rounded-xl"
        />
        <Canvas
          defaultNodes={[]}
          error="The workflow service didn't answer."
          onRetry={() => {}}
          label="Failed"
          className="h-48 min-h-0 w-full rounded-xl"
        />
      </Example>
    </ExampleWrapper>
  )
}

export { CanvasExample }
