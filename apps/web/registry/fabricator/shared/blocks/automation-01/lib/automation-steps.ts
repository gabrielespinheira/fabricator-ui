import { type CanvasStep } from "@/registry/bases/__base__/lib/canvas-automation-model"
import { type CanvasField } from "@/registry/bases/__base__/lib/canvas-kit-model"

// What this product's automations are made of. A step is one entry: how it
// reads in the library and on its card, the rows it has in the panel, and how
// it joins a flow. Its icon is a name: components/automation-kit.tsx puts the
// picture to it and makes the kit, which draws the cards and wires the ports.

const GROUPS = {
  triggers: "Triggers",
  actions: "Actions",
  ai: "AI",
  logic: "Logic",
}

const NAME: CanvasField = { type: "text", name: "title", label: "Name" }

function text(name: string, label: string, placeholder?: string): CanvasField {
  return { type: "text", name, label, placeholder }
}

function choice(name: string, label: string, options: string[]): CanvasField {
  return { type: "select", name, label, options }
}

/** Says what to do until a setting is filled in. */
function needs(name: string, message: string): CanvasStep["validate"] {
  return ({ [name]: value }) => Boolean(value) || message
}

/** The icons the steps name, by what they stand for. */
export type AutomationStepIcon =
  | "agent"
  | "approval"
  | "bell"
  | "bug"
  | "card"
  | "chat"
  | "code"
  | "condition"
  | "database"
  | "http"
  | "mail"
  | "memory"
  | "merge"
  | "model"
  | "receipt"
  | "router"
  | "schedule"
  | "search"
  | "user"
  | "wait"
  | "webhook"

export type AutomationStep = Omit<CanvasStep, "icon" | "data"> & {
  icon: AutomationStepIcon
  data: Record<string, unknown>
}

/** A step that runs in an app, which its card names. */
function defineStep({
  app,
  data,
  fields,
  ...step
}: Omit<AutomationStep, "data" | "fields"> & {
  app: string
  /** Its settings when it's added. */
  data?: Record<string, unknown>
  fields: readonly CanvasField[]
}): AutomationStep {
  return {
    ...step,
    data: { title: step.label, app, ...data },
    fields: [NAME, ...fields],
  }
}

const TRIGGERS: AutomationStep[] = [
  defineStep({
    type: "ticket",
    label: "New ticket",
    description: "Runs when a customer writes to support.",
    app: "Help desk",
    icon: "webhook",
    group: GROUPS.triggers,
    color: "blue",
    isStart: true,
    data: { inbox: "support@acme.com", channels: "Email and chat" },
    fields: [
      text("inbox", "Inbox"),
      choice("channels", "Channels", ["Email", "Chat", "Email and chat"]),
    ],
  }),
  defineStep({
    type: "schedule",
    label: "On a schedule",
    description: "Runs at the times you set.",
    app: "Schedule",
    icon: "schedule",
    group: GROUPS.triggers,
    color: "blue",
    isStart: true,
    data: { every: "Weekday", at: "9:00" },
    fields: [
      choice("every", "Every", ["Hour", "Day", "Weekday", "Week"]),
      text("at", "At"),
    ],
  }),
  defineStep({
    type: "webhook",
    label: "Webhook",
    description: "Runs when another app calls its URL.",
    app: "Webhook",
    icon: "webhook",
    group: GROUPS.triggers,
    color: "blue",
    isStart: true,
    data: { method: "POST" },
    fields: [choice("method", "Method", ["GET", "POST"])],
  }),
]

const ACTIONS: AutomationStep[] = [
  defineStep({
    type: "http",
    label: "HTTP request",
    description: "Calls any API and passes on its answer.",
    app: "HTTP",
    icon: "http",
    group: GROUPS.actions,
    color: "teal",
    data: { method: "GET", url: "" },
    fields: [
      choice("method", "Method", ["GET", "POST", "PUT", "DELETE"]),
      text("url", "URL", "https://api.acme.com/orders"),
    ],
    validate: needs("url", "Add the URL it calls."),
  }),
  defineStep({
    type: "email",
    label: "Send email",
    description: "Sends an email from your domain.",
    app: "Email",
    icon: "mail",
    group: GROUPS.actions,
    color: "teal",
    data: { from: "", template: "Plain" },
    fields: [
      choice("from", "From", ["Billing team", "Support team"]),
      choice("template", "Template", ["Plain", "Refund issued"]),
    ],
    validate: needs("from", "Choose who it’s sent from."),
  }),
  defineStep({
    type: "message",
    label: "Post a message",
    description: "Posts in a chat channel.",
    app: "Chat",
    icon: "chat",
    group: GROUPS.actions,
    color: "teal",
    data: { channel: "" },
    fields: [text("channel", "Channel", "#support")],
    validate: needs("channel", "Choose the channel it posts in."),
  }),
  defineStep({
    type: "customer",
    label: "Find customer",
    description: "Looks up the sender's plan, spend and open tickets.",
    app: "CRM",
    icon: "user",
    group: GROUPS.actions,
    color: "teal",
    data: { match: "Email", missing: "Create a contact" },
    fields: [
      choice("match", "Match on", ["Email", "Phone"]),
      choice("missing", "If missing", ["Create a contact", "Stop the run"]),
    ],
  }),
  defineStep({
    type: "invoice",
    label: "Find invoice",
    description: "Finds the charge the customer wrote about.",
    app: "Payments",
    icon: "receipt",
    group: GROUPS.actions,
    color: "teal",
    data: { days: 90 },
    fields: [
      { type: "number", name: "days", label: "Within", unit: "days", min: 1 },
    ],
  }),
  defineStep({
    type: "refund",
    label: "Refund payment",
    description: "Refunds the duplicate charge to the card.",
    app: "Payments",
    icon: "card",
    group: GROUPS.actions,
    color: "teal",
    data: { amount: "Full charge", reason: "Duplicate" },
    fields: [
      choice("amount", "Amount", ["Full charge", "Half"]),
      choice("reason", "Reason", ["Duplicate", "Requested", "Fraud"]),
    ],
  }),
  defineStep({
    type: "issue",
    label: "Create issue",
    description: "Files the bug with the ticket's steps attached.",
    app: "Issue tracker",
    icon: "bug",
    group: GROUPS.actions,
    color: "teal",
    data: { team: "Platform", priority: "From urgency" },
    fields: [
      choice("team", "Team", ["Platform", "Mobile", "Web"]),
      choice("priority", "Priority", ["From urgency", "High", "Low"]),
    ],
  }),
  defineStep({
    type: "assign",
    label: "Assign to on-call",
    description: "Gives the ticket to whoever is on call.",
    app: "Help desk",
    icon: "bell",
    group: GROUPS.actions,
    color: "teal",
    data: { rota: "Support primary" },
    fields: [choice("rota", "Rota", ["Support primary", "Support secondary"])],
  }),
  defineStep({
    type: "update",
    label: "Update ticket",
    description: "Saves the labels, links and outcome on the ticket.",
    app: "Help desk",
    icon: "merge",
    group: GROUPS.actions,
    color: "teal",
    data: { status: "Pending", isTagged: true },
    fields: [
      choice("status", "Status", ["Open", "Pending", "Solved"]),
      { type: "switch", name: "isTagged", label: "Add tags" },
    ],
  }),
  defineStep({
    type: "row",
    label: "Log to warehouse",
    description: "Adds the run to the support dashboard.",
    app: "Warehouse",
    icon: "database",
    group: GROUPS.actions,
    color: "teal",
    data: { table: "support_runs" },
    fields: [text("table", "Table")],
  }),
  defineStep({
    type: "code",
    label: "Run code",
    description: "Transforms data with a short script.",
    app: "Code",
    icon: "code",
    group: GROUPS.actions,
    color: "teal",
    data: { language: "TypeScript", code: "" },
    fields: [
      choice("language", "Language", ["TypeScript", "Python"]),
      { type: "textarea", name: "code", label: "Script" },
    ],
  }),
]

/** What an agent takes from below. Each only fits its own port. */
const AGENT_USES: CanvasStep["uses"] = [
  { id: "model", label: "Model", max: 1 },
  { id: "memory", label: "Memory", max: 1 },
  { id: "tool", label: "Tools" },
]

const AI: AutomationStep[] = [
  defineStep({
    type: "agent",
    label: "AI agent",
    description: "Reasons over the input with tools you give it.",
    app: "AI agent",
    icon: "agent",
    group: GROUPS.ai,
    color: "purple",
    uses: AGENT_USES,
    data: { prompt: "" },
    fields: [
      {
        type: "textarea",
        name: "prompt",
        label: "Instructions",
        placeholder: "Label the ticket's topic and urgency.",
      },
    ],
    validate: needs("prompt", "Say what the agent should do."),
  }),
  defineStep({
    type: "writer",
    label: "Draft reply",
    description: "Writes an answer from the help center articles.",
    app: "AI step",
    icon: "model",
    group: GROUPS.ai,
    color: "purple",
    uses: AGENT_USES,
    data: { tone: "Warm", words: 150 },
    fields: [
      choice("tone", "Tone", ["Warm", "Neutral", "Formal"]),
      { type: "number", name: "words", label: "At most", unit: "words" },
    ],
  }),
  defineStep({
    type: "model",
    label: "Language model",
    description: "Reads and writes for an agent.",
    app: "Model",
    icon: "model",
    group: GROUPS.ai,
    color: "purple",
    provides: "model",
    data: { temperature: 0.2 },
    fields: [
      {
        type: "slider",
        name: "temperature",
        label: "Temperature",
        min: 0,
        max: 1,
        step: 0.1,
      },
    ],
  }),
  defineStep({
    type: "memory",
    label: "Ticket memory",
    description: "The customer's last tickets.",
    app: "Memory",
    icon: "memory",
    group: GROUPS.ai,
    color: "purple",
    provides: "memory",
    data: { tickets: 10 },
    fields: [{ type: "number", name: "tickets", label: "Tickets", min: 1 }],
  }),
  defineStep({
    type: "docs",
    label: "Help center",
    description: "Finds articles that answer the ticket.",
    app: "Tool",
    icon: "search",
    group: GROUPS.ai,
    color: "purple",
    provides: "tool",
    data: { collection: "Public articles" },
    fields: [
      choice("collection", "Collection", ["Public articles", "Runbooks"]),
    ],
  }),
]

const LOGIC: AutomationStep[] = [
  defineStep({
    type: "router",
    label: "Router",
    description: "Sends each item down its lane.",
    app: "Router",
    icon: "router",
    group: GROUPS.logic,
    color: "orange",
    branches: ({ routes }) =>
      Array.isArray(routes) ? (routes as { id: string; label: string }[]) : [],
    data: {
      on: "Topic label",
      routes: [
        { id: "one", label: "First" },
        { id: "other", label: "Anything else" },
      ],
    },
    fields: [
      choice("on", "Route on", ["Topic label", "Urgency", "Plan"]),
      {
        type: "list",
        name: "routes",
        label: "Routes",
        itemName: "Route",
        getItemLabel: (item) => (item as { label: string }).label,
        createItem: () => ({
          id: Math.random().toString(36).slice(2, 10),
          label: "New route",
        }),
        fields: [text("label", "Name")],
      },
    ],
  }),
  defineStep({
    type: "condition",
    label: "Condition",
    description: "Splits the flow on a yes or no.",
    app: "Condition",
    icon: "condition",
    group: GROUPS.logic,
    color: "orange",
    branches: [
      { id: "yes", label: "Yes" },
      { id: "no", label: "No" },
    ],
    data: { when: "" },
    fields: [text("when", "When", "Amount is under $50")],
    validate: needs("when", "Say what it checks."),
  }),
  defineStep({
    type: "approval",
    label: "Ask for approval",
    description: "Holds the run until someone approves it.",
    app: "Approvals",
    icon: "approval",
    group: GROUPS.logic,
    color: "yellow",
    data: { approvers: "Finance team", hours: 24 },
    fields: [
      choice("approvers", "Approvers", ["Finance team", "Tier 1"]),
      { type: "number", name: "hours", label: "Time out", unit: "hours" },
    ],
  }),
  defineStep({
    type: "wait",
    label: "Wait",
    description: "Pauses before the next step.",
    app: "Wait",
    icon: "wait",
    group: GROUPS.logic,
    color: "yellow",
    data: { hours: 1 },
    fields: [
      { type: "number", name: "hours", label: "For", unit: "hours", min: 1 },
    ],
  }),
]

export const AUTOMATION_STEPS = [...TRIGGERS, ...ACTIONS, ...AI, ...LOGIC]
