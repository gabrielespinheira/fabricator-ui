// What Todo List reads from an agent's plan: the shared status of each
// task, how far along it is, and one polite announcement per change. The
// item shape matches the Claude Agent SDK's TodoWrite and the AI SDK's todo
// tools: `content`, `status` and the `activeForm` shown while it runs.

import { toAgentStatus, type AgentStatus } from "./agent-status-model"

type TodoStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "failed"

type TodoItem = {
  /** Stable across updates; the content when left out. */
  id?: string
  content: string
  status: TodoStatus
  /** The task as it runs: "Writing tests" for "Write tests". */
  activeForm?: string
  /** A short reason after the name, such as why it failed. */
  detail?: string
}

function getTodoStatus(status: TodoStatus): AgentStatus {
  return toAgentStatus(status)
}

function getTodoId(item: TodoItem) {
  return item.id ?? item.content
}

/** "2 of 5": cancelled tasks leave the total, the running one is current. */
function getTodoProgress(items: readonly TodoItem[]) {
  const counted = items.filter((item) => item.status !== "cancelled")
  const completed = counted.filter((item) => item.status === "completed").length
  const current = items.find((item) => item.status === "in_progress")
  return {
    completed,
    total: counted.length,
    currentId: current ? getTodoId(current) : undefined,
    isDone: counted.length > 0 && completed === counted.length,
  }
}

/** The plan's status for its header and fold. */
function getTodoListStatus(
  items: readonly TodoItem[],
  isStopped: boolean
): AgentStatus {
  if (items.some((item) => item.status === "failed")) return "error"
  if (isStopped) return "cancelled"
  if (getTodoProgress(items).isDone) return "success"
  return items.some((item) => item.status !== "pending") ? "running" : "pending"
}

const ANNOUNCED_PREFIX: Partial<Record<TodoStatus, string>> = {
  in_progress: "Started",
  completed: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
}

/**
 * One sentence for screen readers about what changed between two versions of
 * the plan. A burst of changes announces only the latest: a task started
 * wins over the one that finished just before it.
 */
function getTodoAnnouncement(
  previous: readonly TodoItem[],
  next: readonly TodoItem[]
) {
  const before = new Map(previous.map((item) => [getTodoId(item), item]))
  let latest: string | undefined
  for (const item of next) {
    const old = before.get(getTodoId(item))
    if (!old) {
      latest = `Added: ${item.content}`
      continue
    }
    if (old.status === item.status) continue
    const prefix = ANNOUNCED_PREFIX[item.status]
    if (!prefix) continue
    const name =
      item.status === "in_progress"
        ? (item.activeForm ?? item.content)
        : item.content
    if (item.status === "in_progress" || latest === undefined) {
      latest = `${prefix}: ${name}`
    }
  }
  return latest
}

export {
  getTodoAnnouncement,
  getTodoId,
  getTodoListStatus,
  getTodoProgress,
  getTodoStatus,
  type TodoItem,
  type TodoStatus,
}
