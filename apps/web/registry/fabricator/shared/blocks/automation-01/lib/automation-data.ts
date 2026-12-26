// The automation block's sample workflow: support tickets come in, an agent
// reads them, and a router sends each down its own lane. Replace with your
// workflows, loaded and saved through your backend.

import { type AutomationSample } from "@/registry/bases/__base__/blocks/automation-01/lib/automation-model"
import { AUTOMATION_STEPS } from "@/registry/bases/__base__/blocks/automation-01/lib/automation-steps"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

export const AUTOMATION_NAME = "Support triage"

export const AUTOMATION_ACCOUNT = {
  name: "Maya Chen",
  email: "maya@acme.com",
  avatarUrl:
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=160&h=160&fit=crop&auto=format&q=80",
}

/** The open workflow's numbers, from your run history. */
export const AUTOMATION_STATS = [
  { label: "Runs this week", value: "1,284" },
  { label: "Success rate", value: "98.6%" },
]

export const AUTOMATION_WORKFLOWS = [
  { id: "support-triage", name: "Support triage", runs: 1284 },
  { id: "lead-routing", name: "Lead routing", runs: 412 },
  { id: "invoice-reminders", name: "Invoice reminders", runs: 96 },
  { id: "weekly-digest", name: "Weekly digest", runs: 12 },
]

/** The ticket a test run uses, the routes it takes and what each step returns. */
export const AUTOMATION_SAMPLE: AutomationSample = {
  title: "Charged twice for March",
  choices: { "route-topic": "billing", "under-limit": "yes" },
  results: {
    "new-ticket": { durationMs: 40, output: "Ticket #4821 from Lena Ortiz" },
    "find-customer": { durationMs: 320, output: "Pro plan · $2,140 lifetime" },
    model: { durationMs: 0, output: "1,204 tokens" },
    memory: { durationMs: 0, output: "3 earlier tickets" },
    "help-center": { durationMs: 0, output: "2 articles" },
    classify: { durationMs: 2100, output: "Billing · high urgency · upset" },
    "route-topic": { durationMs: 10, output: "Billing" },
    "find-invoice": {
      durationMs: 540,
      output: "INV-2291 · $39.00 · paid twice",
    },
    "under-limit": { durationMs: 5, output: "Yes" },
    "refund-payment": { durationMs: 880, output: "Refund re_3Pq · $39.00" },
    "reply-refund": { durationMs: 410, output: "Sent to lena@ortiz.studio" },
    "update-ticket": { durationMs: 270, output: "Ticket #4821 updated" },
    "log-run": { durationMs: 190, output: "1 row" },
  },
}

const COLUMN = 300

function step(
  id: string,
  type: string,
  x: number,
  y: number,
  data?: CanvasData
): CanvasNode {
  const kind = AUTOMATION_STEPS.find((entry) => entry.type === type)
  return {
    id,
    type,
    position: { x, y },
    color: kind?.color,
    data: Object.assign({}, kind?.data, data),
  }
}

// The billing lane sits in a group; its steps are placed inside it.
function inBilling(node: CanvasNode): CanvasNode {
  return { ...node, parentId: "billing" }
}

export const AUTOMATION_NODES: CanvasNode[] = [
  {
    id: "billing",
    type: "group",
    position: { x: 4 * COLUMN - 24, y: -340 },
    width: 4 * COLUMN + 8,
    height: 372,
    data: { label: "Billing" },
  },
  step("new-ticket", "ticket", 0, 120),
  step("find-customer", "customer", COLUMN, 120),
  step("classify", "agent", 2 * COLUMN, 104, {
    title: "Classify ticket",
    description: "Reads the ticket and labels its topic, urgency and mood.",
    prompt:
      "Label the ticket's topic, urgency and mood. Ask a person when you're less than 80% sure.",
  }),
  step("model", "model", 430, 340),
  step("memory", "memory", 632, 380),
  step("help-center", "docs", 834, 340),
  step("route-topic", "router", 3 * COLUMN, 96, {
    title: "Route by topic",
    description: "Sends each ticket down its lane.",
    routes: [
      { id: "billing", label: "Billing" },
      { id: "bug", label: "Bug report" },
      { id: "question", label: "Question" },
      { id: "other", label: "Anything else" },
    ],
  }),
  inBilling(step("find-invoice", "invoice", 24, 64)),
  inBilling(
    step("under-limit", "condition", COLUMN + 24, 64, {
      title: "Under $50?",
      description: "Small refunds go out without a person.",
      when: "Amount is under $50",
    })
  ),
  inBilling(step("refund-payment", "refund", 2 * COLUMN + 24, 24)),
  inBilling(
    step("reply-refund", "email", 3 * COLUMN + 24, 24, {
      title: "Reply with refund",
      description: "Tells the customer the money is on its way.",
      from: "Billing team",
      template: "Refund issued",
    })
  ),
  inBilling(
    step("ask-finance", "approval", 2 * COLUMN + 24, 196, {
      title: "Ask finance",
      description: "Posts the refund for a person to approve.",
    })
  ),
  step("create-issue", "issue", 4 * COLUMN, 96),
  step("post-bugs", "message", 5 * COLUMN, 96, {
    title: "Post to #bugs",
    description: "Tells the on-call engineer in chat.",
    channel: "#bugs",
  }),
  step("draft-reply", "writer", 4 * COLUMN, 264),
  step("wait-approval", "approval", 5 * COLUMN, 264, {
    title: "Wait for review",
    description: "Holds the draft until an agent approves it.",
    approvers: "Tier 1",
    hours: 4,
  }),
  // Nobody has said who it's from, so the workflow opens with one thing to fix.
  step("send-reply", "email", 6 * COLUMN, 264, {
    title: "Send reply",
    description: "Answers the customer on the ticket.",
  }),
  step("assign-oncall", "assign", 4 * COLUMN, 432),
  step("update-ticket", "update", 2440, 120),
  step("log-run", "row", 2440 + COLUMN, 120),
  {
    id: "review-note",
    type: "note",
    position: { x: 5 * COLUMN, y: 448 },
    width: 240,
    height: 96,
    data: {
      text: "Drafts wait for review until they pass 9 in 10 checks, then send on their own.",
    },
  },
]

/** From one step to the next, or from the route of this id. */
function flow(source: string, target: string, route?: string): CanvasEdge {
  return {
    id: `${source}-${target}`,
    type: "orthogonal",
    source,
    target,
    sourceHandle: route,
  }
}

/** From a model, a memory or a tool to the agent's port of that name. */
function uses(source: string, target: string, port: string): CanvasEdge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    sourceHandle: port,
    targetHandle: port,
  }
}

export const AUTOMATION_EDGES: CanvasEdge[] = [
  flow("new-ticket", "find-customer"),
  flow("find-customer", "classify"),
  uses("model", "classify", "model"),
  uses("memory", "classify", "memory"),
  uses("help-center", "classify", "tool"),
  flow("classify", "route-topic"),
  flow("route-topic", "find-invoice", "billing"),
  flow("route-topic", "create-issue", "bug"),
  flow("route-topic", "draft-reply", "question"),
  flow("route-topic", "assign-oncall", "other"),
  flow("find-invoice", "under-limit"),
  flow("under-limit", "refund-payment", "yes"),
  flow("under-limit", "ask-finance", "no"),
  flow("refund-payment", "reply-refund"),
  flow("reply-refund", "update-ticket"),
  flow("ask-finance", "update-ticket"),
  flow("create-issue", "post-bugs"),
  flow("post-bugs", "update-ticket"),
  flow("draft-reply", "wait-approval"),
  flow("wait-approval", "send-reply"),
  flow("send-reply", "update-ticket"),
  flow("assign-oncall", "update-ticket"),
  flow("update-ticket", "log-run"),
]
