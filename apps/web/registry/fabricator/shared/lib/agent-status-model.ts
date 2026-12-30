// The status every agent part reports with (a tool call, a task, a test, a
// workflow step, a span), so running work reads the same everywhere. Each
// part keeps its own names at its edge (`completed`, `passed`, `denied`)
// and maps them here.

const AGENT_STATUSES = [
  "pending",
  "running",
  "success",
  "warning",
  "error",
  "cancelled",
  "skipped",
] as const

type AgentStatus = (typeof AGENT_STATUSES)[number]

const AGENT_STATUS_ALIASES: Readonly<Record<string, AgentStatus>> = {
  idle: "pending",
  queued: "pending",
  waiting: "pending",
  in_progress: "running",
  "in-progress": "running",
  streaming: "running",
  completed: "success",
  complete: "success",
  done: "success",
  passed: "success",
  failed: "error",
  denied: "cancelled",
  stopped: "cancelled",
}

class UnknownAgentStatusError extends Error {
  readonly value: string

  constructor(value: string) {
    super(`Unknown agent status "${value}"`)
    this.value = value
    this.name = "UnknownAgentStatusError"
  }
}

function isAgentStatus(value: string): value is AgentStatus {
  return AGENT_STATUSES.some((status) => status === value)
}

/** Turns a status from an SDK or a runner into the shared vocabulary. */
function toAgentStatus(value: string): AgentStatus {
  if (isAgentStatus(value)) return value
  const alias = AGENT_STATUS_ALIASES[value]
  if (!alias) throw new UnknownAgentStatusError(value)
  return alias
}

/** Whether the work has an outcome, so a live part can stop ticking. */
function isAgentStatusSettled(status: AgentStatus) {
  return status !== "pending" && status !== "running"
}

/**
 * Whether a part that folds on completion should close now: its work just
 * finished cleanly, and the person didn't open it themselves. Errors and
 * warnings stay open so the reason stays in view.
 */
function shouldFoldOnSettle({
  previous,
  next,
  collapseOnComplete,
  isOpenedByHand,
}: {
  previous: AgentStatus
  next: AgentStatus
  collapseOnComplete: boolean
  isOpenedByHand: boolean
}) {
  if (!collapseOnComplete || isOpenedByHand) return false
  if (isAgentStatusSettled(previous)) return false
  return next === "success" || next === "skipped" || next === "cancelled"
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

/** "412ms", "1.2s", "42s", "3m 12s", "1h 3m": short enough for a header. */
function formatAgentDuration(milliseconds: number) {
  if (milliseconds < SECOND) return `${Math.round(milliseconds)}ms`
  if (milliseconds < 10 * SECOND) {
    const seconds = Math.round(milliseconds / 100) / 10
    return seconds >= 10 ? "10s" : `${seconds}s`
  }
  if (milliseconds < MINUTE) return `${Math.round(milliseconds / SECOND)}s`
  if (milliseconds < HOUR) {
    const minutes = Math.floor(milliseconds / MINUTE)
    const seconds = Math.round((milliseconds % MINUTE) / SECOND)
    return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`
  }
  const hours = Math.floor(milliseconds / HOUR)
  const minutes = Math.round((milliseconds % HOUR) / MINUTE)
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

export {
  AGENT_STATUSES,
  formatAgentDuration,
  isAgentStatusSettled,
  shouldFoldOnSettle,
  toAgentStatus,
  UnknownAgentStatusError,
  type AgentStatus,
}
