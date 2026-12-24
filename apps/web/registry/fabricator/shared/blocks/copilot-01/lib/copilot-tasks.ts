// The page the copilot sits beside: a project's tasks. Pure, so the table,
// the suggestions and the proposal all read the same rows.

export type CopilotTaskStatus = "todo" | "in-progress" | "review" | "done"
export type CopilotTaskPriority = "low" | "medium" | "high" | "urgent"

export type CopilotTask = {
  id: string
  title: string
  status: CopilotTaskStatus
  owner: string
  priority: CopilotTaskPriority
  /** An ISO date. */
  due: string
}

/** A change the copilot proposes: one field of one task. */
export type CopilotChange = {
  id: string
  field: "owner" | "due"
  to: string
}

export const COPILOT_PROJECT = "Spring launch"

/** "Today" for the sample, so the block reads the same on any day. */
export const COPILOT_NOW = Date.UTC(2026, 2, 16)

const DAY = 86_400_000

function day(offset: number) {
  return new Date(COPILOT_NOW + offset * DAY).toISOString().slice(0, 10)
}

export const COPILOT_PEOPLE = [
  "Maya Chen",
  "Leo Hartman",
  "Priya Raman",
  "Tom Okafor",
]

export const COPILOT_TASKS: CopilotTask[] = [
  {
    id: "t-1",
    title: "Final pricing page copy",
    status: "in-progress",
    owner: "Priya Raman",
    priority: "urgent",
    due: day(-1),
  },
  {
    id: "t-2",
    title: "Launch email to beta users",
    status: "todo",
    owner: "Priya Raman",
    priority: "high",
    due: day(1),
  },
  {
    id: "t-3",
    title: "Changelog post",
    status: "todo",
    owner: "Priya Raman",
    priority: "medium",
    due: day(2),
  },
  {
    id: "t-4",
    title: "Press kit screenshots",
    status: "todo",
    owner: "Priya Raman",
    priority: "low",
    due: day(3),
  },
  {
    id: "t-5",
    title: "Billing migration dry run",
    status: "review",
    owner: "Leo Hartman",
    priority: "high",
    due: day(0),
  },
  {
    id: "t-6",
    title: "Status page copy",
    status: "todo",
    owner: "Priya Raman",
    priority: "low",
    due: day(4),
  },
  {
    id: "t-7",
    title: "Onboarding checklist",
    status: "done",
    owner: "Maya Chen",
    priority: "medium",
    due: day(-3),
  },
  {
    id: "t-8",
    title: "Support macros for launch week",
    status: "in-progress",
    owner: "Tom Okafor",
    priority: "medium",
    due: day(2),
  },
  {
    id: "t-9",
    title: "Launch-day runbook",
    status: "todo",
    owner: "Maya Chen",
    priority: "high",
    due: day(3),
  },
  {
    id: "t-10",
    title: "Social posts",
    status: "todo",
    owner: "Tom Okafor",
    priority: "low",
    due: day(5),
  },
]

const PRIORITY_RANK: Record<CopilotTaskPriority, number> = {
  urgent: 3,
  high: 2,
  medium: 1,
  low: 0,
}

export function isOpen(task: CopilotTask) {
  return task.status !== "done"
}

export function isOverdue(task: CopilotTask, now = COPILOT_NOW) {
  return isOpen(task) && Date.parse(task.due) < now
}

/** Open tasks per person, everyone on the project included. */
export function getOwnerLoad(tasks: readonly CopilotTask[]) {
  const load = new Map(COPILOT_PEOPLE.map((person) => [person, 0]))
  for (const task of tasks) {
    if (isOpen(task)) load.set(task.owner, (load.get(task.owner) ?? 0) + 1)
  }
  return load
}

function getBusiest(tasks: readonly CopilotTask[]) {
  const load = [...getOwnerLoad(tasks)].sort((a, b) => b[1] - a[1])
  return { busiest: load[0], lightest: load[load.length - 1] }
}

/**
 * Moves the busiest person's least urgent open tasks to whoever has the
 * fewest, one at a time, until no one carries two more than another.
 */
export function planRebalance(tasks: readonly CopilotTask[]): CopilotChange[] {
  const changes: CopilotChange[] = []
  let current = [...tasks]
  for (let guard = 0; guard < tasks.length; guard++) {
    const { busiest, lightest } = getBusiest(current)
    if (!busiest || !lightest || busiest[1] - lightest[1] < 2) break
    const task = current
      .filter((item) => isOpen(item) && item.owner === busiest[0])
      .sort(
        (a, b) =>
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
          Date.parse(b.due) - Date.parse(a.due)
      )[0]
    if (!task) break
    const change = { id: task.id, field: "owner" as const, to: lightest[0] }
    changes.push(change)
    current = applyChanges(current, [change])
  }
  return changes
}

export function applyChanges(
  tasks: readonly CopilotTask[],
  changes: readonly CopilotChange[]
): CopilotTask[] {
  const byId = new Map(changes.map((change) => [change.id, change]))
  return tasks.map((task) => {
    const change = byId.get(task.id)
    return change ? { ...task, [change.field]: change.to } : task
  })
}

/** One line per change, for the proposal and the answer that follows it. */
export function describeChange(
  tasks: readonly CopilotTask[],
  change: CopilotChange
) {
  const task = tasks.find((item) => item.id === change.id)
  return {
    title: task?.title ?? change.id,
    from: task?.[change.field] ?? "",
    to: change.to,
  }
}

/** Suggestions drawn from what's on the page right now. */
export function getPageSuggestions(tasks: readonly CopilotTask[]) {
  const suggestions: string[] = []
  const overdue = tasks.filter((task) => isOverdue(task))
  if (overdue.length > 0) suggestions.push("What's overdue, and why?")
  const { busiest, lightest } = getBusiest(tasks)
  if (busiest && lightest && busiest[1] - lightest[1] >= 2) {
    suggestions.push(`Rebalance ${busiest[0].split(" ")[0]}'s tasks`)
  }
  suggestions.push("Summarise what's left before launch")
  return suggestions
}
