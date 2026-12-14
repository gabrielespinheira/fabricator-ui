// What Tool Call reads from an agent run: a status and an approval from the
// SDK's tool part state, the tail of a long output, a target split into what
// reads first and what reads quieter, the arguments as rows, and one summary
// for a group of calls.

import { toAgentStatus, type AgentStatus } from "./agent-status-model"

/** What a call does, which picks its icon and its words in a group. */
type ToolCallKind =
  | "terminal"
  | "request"
  | "read"
  | "edit"
  | "search"
  | "web"
  | "agent"
  | "mcp"
  | "thinking"
  | "custom"

/** Where a call that needs the person's permission stands. */
type ToolCallApproval = "requested" | "approved" | "denied"

// AI SDK tool parts (`tool-<name>`) move through these states; the approval
// states arrive when a tool needs the person's permission. `pending_approval`
// and `declined` are the names agent CLIs use.
const AI_SDK_TOOL_STATES: Readonly<Record<string, AgentStatus>> = {
  "input-streaming": "pending",
  "input-available": "running",
  "approval-requested": "pending",
  "approval-responded": "running",
  "output-available": "success",
  "output-error": "error",
  "output-denied": "cancelled",
  pending_approval: "pending",
  declined: "cancelled",
}

const APPROVAL_STATES: Readonly<Record<string, ToolCallApproval>> = {
  "approval-requested": "requested",
  pending_approval: "requested",
  "approval-responded": "approved",
  "output-denied": "denied",
  declined: "denied",
}

/** A tool part's state (AI SDK or the shared names) as an agent status. */
function getToolCallStatus(state: string): AgentStatus {
  return AI_SDK_TOOL_STATES[state] ?? toAgentStatus(state)
}

/** Where a tool part's approval stands, or nothing when it never asked. */
function getToolCallApproval(state: string): ToolCallApproval | undefined {
  return APPROVAL_STATES[state]
}

/**
 * What the leading slot shows: the state while it matters (waiting, running,
 * failed, warned, or asking), and the tool's own icon once it settles quietly.
 */
function getToolCallMark(
  status: AgentStatus,
  approval?: ToolCallApproval
): AgentStatus | "approval" | "kind" {
  if (approval === "requested") return "approval"
  if (status === "success" || status === "cancelled" || status === "skipped") {
    return "kind"
  }
  return status
}

/**
 * The last `maxLines` lines of an output, where a failure says why, and how
 * many lines were left out above them.
 */
function getToolOutputTail(output: string, maxLines?: number) {
  const lines = output.replace(/\n$/, "").split("\n")
  const totalLines = lines.length
  if (maxLines === undefined || totalLines <= maxLines) {
    return { text: lines.join("\n"), hiddenLines: 0, totalLines }
  }
  return {
    text: lines.slice(totalLines - maxLines).join("\n"),
    hiddenLines: totalLines - maxLines,
    totalLines,
  }
}

type ToolCallTargetKind = "file" | "code" | "url" | "quote" | "text"

/**
 * What a call acted on, as the part that reads first and the part that reads
 * quieter: a file's name then its folder, a command's program then its
 * arguments, a URL's host then its path.
 */
function getToolCallTarget(kind: ToolCallTargetKind, value: string) {
  if (kind === "file") {
    const slash = value.lastIndexOf("/")
    return {
      primary: value.slice(slash + 1),
      secondary: value.slice(0, slash + 1),
    }
  }
  if (kind === "code") {
    const space = value.indexOf(" ")
    return space < 0
      ? { primary: value, secondary: "" }
      : { primary: value.slice(0, space), secondary: value.slice(space + 1) }
  }
  if (kind === "url") {
    try {
      const url = new URL(value)
      const path = url.pathname === "/" ? "" : url.pathname
      return {
        primary: url.hostname.replace(/^www\./, ""),
        secondary: `${path}${url.search}`,
      }
    } catch {
      return { primary: value, secondary: "" }
    }
  }
  if (kind === "quote") return { primary: `“${value}”`, secondary: "" }
  return { primary: value, secondary: "" }
}

type ToolCallArgument = {
  key: string
  label: string
  value: string
  /** A string the tool was given, as written; anything else prints as JSON. */
  isText: boolean
}

/** A call's arguments as rows: a readable label and the value as text. */
function getToolCallArguments(input: unknown): ToolCallArgument[] {
  if (!input || typeof input !== "object" || Array.isArray(input)) return []
  return Object.entries(input).flatMap(([key, value]) =>
    value === undefined
      ? []
      : [
          {
            key,
            label: key.replaceAll("_", " "),
            value: typeof value === "string" ? value : JSON.stringify(value),
            isText: typeof value === "string",
          },
        ]
  )
}

/** One status for consecutive calls: the most urgent one wins. */
function getToolCallGroupStatus(statuses: readonly AgentStatus[]): AgentStatus {
  if (statuses.some((status) => status === "running")) return "running"
  if (statuses.every((status) => status === "pending")) return "pending"
  if (statuses.some((status) => status === "pending")) return "running"
  if (statuses.some((status) => status === "error")) return "error"
  if (statuses.some((status) => status === "warning")) return "warning"
  if (statuses.every((status) => status === "cancelled")) return "cancelled"
  return "success"
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

// A group in words, per kind: "read 3 files, ran 2 commands". Thinking isn't
// a tool, so it isn't counted.
const KIND_WORDS: Readonly<
  Record<Exclude<ToolCallKind, "thinking">, (count: number) => string>
> = {
  terminal: (count) => `ran ${plural(count, "command", "commands")}`,
  request: (count) => `made ${plural(count, "request", "requests")}`,
  read: (count) => `read ${plural(count, "file", "files")}`,
  edit: (count) => `edited ${plural(count, "file", "files")}`,
  search: (count) => `ran ${plural(count, "search", "searches")}`,
  web: (count) =>
    count === 1 ? "searched the web" : `searched the web ${count} times`,
  agent: (count) => `started ${plural(count, "agent", "agents")}`,
  mcp: (count) => `called ${plural(count, "tool", "tools")}`,
  custom: (count) => `used ${plural(count, "tool", "tools")}`,
}

type ToolCallSummaryInput = {
  kind?: ToolCallKind
  status: AgentStatus
  approval?: ToolCallApproval
  startedAt?: number
  endedAt?: number
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

/**
 * A group at a glance: its status, a title in words, the kind most of its
 * calls share (for the icon), failures, calls waiting for approval and the
 * time from the first start to the last end.
 */
function getToolCallGroupSummary(calls: readonly ToolCallSummaryInput[]) {
  const status = getToolCallGroupStatus(calls.map((call) => call.status))
  const counted = calls.filter((call) => call.kind !== "thinking")
  const counts = new Map<Exclude<ToolCallKind, "thinking">, number>()
  for (const call of counted) {
    const kind = call.kind === undefined ? "custom" : call.kind
    if (kind === "thinking") continue
    counts.set(kind, (counts.get(kind) ?? 0) + 1)
  }
  const isRunning = status === "running" || status === "pending"
  const title = isRunning
    ? `Running ${plural(counted.length, "tool", "tools")}`
    : capitalize(
        [...counts].map(([kind, count]) => KIND_WORDS[kind](count)).join(", ")
      )

  let kind: ToolCallKind = "custom"
  let most = 0
  for (const [entry, count] of counts) {
    if (count > most) {
      kind = entry
      most = count
    }
  }

  const waiting = calls.filter((call) => call.approval === "requested").length
  const starts = calls.map((call) => call.startedAt)
  const ends = calls.map((call) => call.endedAt)
  const hasStarts =
    calls.length > 0 && starts.every((start) => start !== undefined)
  const startedAt = hasStarts ? Math.min(...(starts as number[])) : undefined
  const endedAt =
    hasStarts && ends.every((end) => end !== undefined)
      ? Math.max(...(ends as number[]))
      : undefined

  return {
    status,
    title,
    kind,
    failed: calls.filter((call) => call.status === "error").length,
    waiting,
    approval: waiting > 0 ? ("requested" as const) : undefined,
    startedAt,
    endedAt,
  }
}

/**
 * How many of a running group's older calls wait behind a counter, so a long
 * run keeps the reply's height steady: only the newest `liveEdge` show.
 */
function getToolCallGroupWindow({
  total,
  liveEdge,
  isRunning,
  isExpanded,
}: {
  total: number
  liveEdge?: number
  isRunning: boolean
  isExpanded: boolean
}) {
  if (liveEdge === undefined || !isRunning || isExpanded) return { hidden: 0 }
  return { hidden: Math.max(0, total - liveEdge) }
}

export {
  getToolCallApproval,
  getToolCallArguments,
  getToolCallGroupStatus,
  getToolCallGroupSummary,
  getToolCallGroupWindow,
  getToolCallMark,
  getToolCallStatus,
  getToolCallTarget,
  getToolOutputTail,
  type ToolCallApproval,
  type ToolCallArgument,
  type ToolCallKind,
  type ToolCallTargetKind,
}
