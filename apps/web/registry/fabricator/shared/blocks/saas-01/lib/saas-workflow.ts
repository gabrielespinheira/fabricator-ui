import {
  type CanvasRunEvent,
  type CanvasStep,
} from "@/registry/bases/__base__/lib/canvas-automation-model"
import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

// The "Fix shipped" workflow. Merging the fix in Files runs it, and the
// reducer in saas-model does what each of its steps says.

type StepIcon =
  "board" | "customers" | "files" | "idle" | "messages" | "support"

export const WORKFLOW_STEPS: (Omit<CanvasStep, "icon"> & {
  icon: StepIcon
  data: Record<string, unknown>
})[] = [
  {
    type: "merged",
    label: "Fix merged",
    description: "Runs when a branch linked to a ticket merges.",
    icon: "files",
    group: "Triggers",
    color: "blue",
    isStart: true,
    data: { title: "Fix merged", app: "Files", branch: "fix/export-batches" },
    fields: [{ type: "text", name: "branch", label: "Branch" }],
  },
  {
    type: "ticket",
    label: "Move a ticket",
    description: "Moves the linked ticket to a column.",
    icon: "board",
    group: "Actions",
    color: "purple",
    data: { title: "Move ACME-482", app: "Board", column: "Done" },
    fields: [
      {
        type: "select",
        name: "column",
        label: "To",
        options: ["Planned", "In progress", "In review", "Done"],
      },
    ],
  },
  {
    type: "reply",
    label: "Reply to the customer",
    description: "Assist answers in their case.",
    icon: "support",
    group: "Actions",
    color: "green",
    data: {
      title: "Tell the customer",
      app: "Support",
      tone: "Friendly",
      isReviewed: false,
    },
    fields: [
      {
        type: "select",
        name: "tone",
        label: "Tone",
        options: ["Friendly", "Formal", "Short"],
      },
      { type: "switch", name: "isReviewed", label: "Ask me before sending" },
    ],
  },
  {
    type: "post",
    label: "Post in a chat",
    description: "Tells the team in Messages.",
    icon: "messages",
    group: "Actions",
    color: "orange",
    data: { title: "Tell the team", app: "Messages", chat: "Northwind team" },
    fields: [
      {
        type: "select",
        name: "chat",
        label: "Chat",
        options: ["Northwind team", "Design crit"],
      },
    ],
  },
  {
    type: "health",
    label: "Set health",
    description: "Updates the customer’s health.",
    icon: "customers",
    group: "Actions",
    color: "teal",
    data: { title: "Clear the risk", app: "Customers", health: "Healthy" },
    fields: [
      {
        type: "select",
        name: "health",
        label: "Health",
        options: ["At risk", "Watch", "Healthy"],
      },
    ],
  },
  {
    type: "wait",
    label: "Wait",
    description: "Pauses before the next step.",
    icon: "idle",
    group: "Actions",
    data: { title: "Wait", time: "1 hour" },
    fields: [{ type: "text", name: "time", label: "For" }],
  },
]

const step = (type: string, x: number, y: number): CanvasNode => {
  const kind = WORKFLOW_STEPS.find((entry) => entry.type === type)
  return {
    id: type,
    type,
    position: { x, y },
    color: kind?.color,
    data: { ...kind?.data, description: kind?.description },
  }
}

export const WORKFLOW_NODES: CanvasNode[] = [
  step("merged", 0, 160),
  step("ticket", 300, 160),
  step("reply", 600, 20),
  step("post", 600, 160),
  step("health", 600, 300),
]

export const WORKFLOW_EDGES: CanvasEdge[] = [
  ["merged", "ticket"],
  ["ticket", "reply"],
  ["ticket", "post"],
  ["ticket", "health"],
].map(([source = "", target = ""]) => ({
  id: `${source}-${target}`,
  source,
  target,
}))

/** What each step returned, in the order they run. */
export const WORKFLOW_RESULTS = [
  { stepId: "merged", output: "fix/export-batches", durationMs: 40 },
  { stepId: "ticket", output: "ACME-482, now Done", durationMs: 210 },
  { stepId: "reply", output: "Sent to Sofia Marques", durationMs: 1300 },
  { stepId: "post", output: "Posted by Assist", durationMs: 180 },
  { stepId: "health", output: "Northwind, now Healthy", durationMs: 120 },
]

/** A run that already happened, as the canvas shows it. */
export const WORKFLOW_RUN: CanvasRunEvent[] = [
  { type: "run-start" },
  ...WORKFLOW_RESULTS.map((result) => ({
    type: "step-finish" as const,
    ...result,
  })),
  { type: "run-finish" },
]

/** How long a test run takes over each step, in milliseconds. */
export const WORKFLOW_STEP_TIME = 450
