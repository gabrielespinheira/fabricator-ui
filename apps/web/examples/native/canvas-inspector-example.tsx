import { Example, ExampleWrapper } from "@/examples/native/example"
import { ClipboardCheckIcon } from "@fabricator-ui/icons-react-native"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  defineCanvasKit,
  defineCanvasNode,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import { CanvasInspector } from "@/registry/native/ui/canvas-inspector"
import { Toaster } from "@/registry/native/ui/toast"

type TaskData = {
  title: string
  owner: string
  priority: string
  days: number
  isBlocking: boolean
  notes: string
}

// Its fields are the inspector's rows, and what `validate` says shows over
// them, under the card and in the issues list.
const task = defineCanvasNode<TaskData>({
  type: "task",
  label: "Task",
  icon: <ClipboardCheckIcon />,
  data: {
    title: "New task",
    owner: "",
    priority: "normal",
    days: 1,
    isBlocking: false,
    notes: "",
  },
  isColorable: true,
  ports: [
    { kind: "target", side: "left" },
    { kind: "source", side: "right" },
  ],
  getDescription: ({ owner, days }) =>
    `${owner || "Nobody yet"}, ${days} ${days === 1 ? "day" : "days"}`,
  validate: ({ owner }) => (owner ? true : "Choose who does it."),
  fields: [
    { type: "text", name: "title", label: "Name" },
    {
      type: "select",
      name: "owner",
      label: "Owner",
      placeholder: "Choose",
      options: ["Maya Chen", "Jonas Weber", "Priya Nair"],
    },
    {
      type: "segmented",
      name: "priority",
      label: "Priority",
      options: [
        { value: "low", label: "Low" },
        { value: "normal", label: "Normal" },
        { value: "high", label: "High" },
      ],
    },
    { type: "number", name: "days", label: "Days", min: 1, max: 30 },
    { type: "switch", name: "isBlocking", label: "Blocks launch" },
    {
      type: "textarea",
      name: "notes",
      label: "Notes",
      placeholder: "What done looks like",
    },
  ],
})

const kits = [defineCanvasKit({ name: "tasks", nodes: [task] })]

const nodes: CanvasNodeRecord[] = [
  {
    id: "copy",
    type: "task",
    position: { x: 0, y: 0 },
    color: "blue",
    selected: true,
    data: {
      title: "Write the page",
      owner: "Maya Chen",
      priority: "high",
      days: 3,
      isBlocking: true,
      notes: "Headline, three sections and the questions people ask.",
    },
  },
  {
    id: "shots",
    type: "task",
    position: { x: 0, y: 152 },
    color: "purple",
    data: {
      title: "Take the screenshots",
      owner: "",
      priority: "normal",
      days: 2,
      isBlocking: false,
      notes: "",
    },
  },
  {
    id: "publish",
    type: "task",
    position: { x: 320, y: 76 },
    color: "green",
    data: {
      title: "Publish",
      owner: "Jonas Weber",
      priority: "normal",
      days: 1,
      isBlocking: true,
      notes: "",
    },
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "copy-publish", source: "copy", target: "publish" },
  { id: "shots-publish", source: "shots", target: "publish" },
]

function Tasks() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  return (
    <Example title="A launch plan">
      <Canvas
        controller={canvas}
        label="Launch plan"
        className="h-[480px] w-full rounded-xl"
      />
      <CanvasInspector controller={canvas} variant="sheet" lineStyles />
    </Example>
  )
}

export function CanvasInspectorExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Tasks />
    </ExampleWrapper>
  )
}
