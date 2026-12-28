"use client"

import { ClipboardCheckIcon } from "@fabricator-ui/icons"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  defineCanvasKit,
  defineCanvasNode,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import { CanvasInspector } from "@/styles/base-fabricator/ui/canvas-inspector"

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

export function CanvasInspectorDemo() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  return (
    <div className="flex h-[560px] w-full gap-(--density-gap-12)">
      <Canvas
        controller={canvas}
        label="Launch plan"
        className="min-w-0 flex-1 rounded-xl"
      />
      <CanvasInspector
        controller={canvas}
        lineStyles
        className="w-72 shrink-0"
      />
    </div>
  )
}
