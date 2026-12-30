import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import {
  type ChainStep,
  type ChainToolStep,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import {
  type getThreadUsage,
  type ThreadMessage,
  type ThreadStatus,
} from "@/registry/bases/__base__/lib/thread-model"

// What the page says about a session, from its messages: its line in the
// sidebar, and what the line over the composer shows beside the plan (the
// commands the agent left running, and the goal the person set with /goal).

/** A session's line in the sidebar. */
export type AgentSessionEntry = {
  id: string
  title: string
  status: AgentStatus
}

export const SESSION_STATUS_LABELS: Partial<Record<AgentStatus, string>> = {
  running: "Working",
  pending: "Waiting for you",
  success: "Done",
  error: "Failed",
  cancelled: "Stopped",
}

/** Where the agent stands, from its thread: waiting on a person comes first. */
export function toSessionStatus(status: ThreadStatus): AgentStatus {
  if (status === "awaiting") return "pending"
  if (status === "submitted" || status === "streaming") return "running"
  if (status === "error") return "error"
  return "success"
}

const TITLE_LENGTH = 48

/** A new session's name: its first message's first line. */
export function toSessionTitle(text: string) {
  const line = text.trim().split("\n")[0] ?? ""
  return line.length > TITLE_LENGTH
    ? `${line.slice(0, TITLE_LENGTH - 1).trimEnd()}…`
    : line
}

/** What fills the context window, for the meter beside send. */
export type AgentUsage = NonNullable<ReturnType<typeof getThreadUsage>>

export type AgentTask = {
  id: string
  description: string
  command: string
  /** What it printed so far. */
  output?: string
  startedAt: number
}

export type AgentGoal = {
  objective: string
  /** Why it's set and how the agent treats it. */
  reason: string
  startedAt: number
  isPaused: boolean
  /** When the agent last found it holding; it stops working toward it. */
  metAt?: number
}

function* walk(steps: readonly ChainStep[]): Generator<ChainStep> {
  for (const step of steps) {
    yield step
    if (step.type === "tool" && step.steps) yield* walk(step.steps)
  }
}

function readCommand(step: ChainToolStep) {
  const input = step.input as Record<string, unknown> | undefined
  const command = input?.command
  return typeof command === "string" ? command : step.name
}

function readDescription(step: ChainToolStep, command: string) {
  const input = step.input as Record<string, unknown> | undefined
  const description = input?.description
  return typeof description === "string" && description ? description : command
}

/**
 * The background tasks the agent started in this session and the person
 * hasn't stopped, oldest first. A call marked `background` keeps running
 * after its turn ends, so its line in the reply settles but the task doesn't.
 */
export function getAgentTasks(
  messages: readonly ThreadMessage[],
  stopped: ReadonlySet<string> = new Set()
): AgentTask[] {
  const tasks: AgentTask[] = []
  for (const message of messages) {
    if (message.role !== "assistant") continue
    for (const step of walk(message.run.steps)) {
      if (step.type !== "tool" || !step.background) continue
      if (step.status === "error" || step.status === "cancelled") continue
      const id = `${message.id}:${step.id}`
      if (stopped.has(id)) continue
      const command = readCommand(step)
      tasks.push({
        id,
        command,
        description: readDescription(step, command),
        output: typeof step.output === "string" ? step.output : undefined,
        startedAt: step.startedAt ?? message.run.startedAt ?? 0,
      })
    }
  }
  return tasks
}

/** `/goal <objective>` sets a goal; anything else leaves it. */
export function parseGoalCommand(text: string) {
  const objective = text.match(/^\/goal\s+([\s\S]+)$/)?.[1]?.trim()
  return objective ? objective : undefined
}

/** The goal a person sets with /goal, from now. */
export function createAgentGoal(objective: string): AgentGoal {
  return {
    objective,
    reason:
      "Set with /goal. The agent checks it after each turn and keeps going until it holds.",
    startedAt: Date.now(),
    isPaused: false,
  }
}

const TEST_COMMAND = /\btest\b/

/**
 * Whether the session's latest test run finished with every test passing:
 * the check this stand-in agent makes against a goal once a turn ends.
 */
export function hasPassingTests(messages: readonly ThreadMessage[]) {
  const latest = messages
    .flatMap((message) =>
      message.role === "assistant" ? [...walk(message.run.steps)] : []
    )
    .findLast(
      (step) =>
        step.type === "tool" &&
        step.kind === "terminal" &&
        !step.background &&
        TEST_COMMAND.test(readCommand(step))
    )
  return latest?.status === "success"
}
