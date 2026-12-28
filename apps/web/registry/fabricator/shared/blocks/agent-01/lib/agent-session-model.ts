import {
  type ChainStep,
  type ChainToolStep,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type ThreadMessage } from "@/registry/bases/__base__/lib/thread-model"

// What the line over the composer shows beside the plan, from the session's
// messages: the commands the agent left running, and the goal the person set
// with /goal.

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
