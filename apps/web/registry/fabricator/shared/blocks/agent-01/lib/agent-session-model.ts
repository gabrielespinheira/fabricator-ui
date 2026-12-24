import {
  type ChainStep,
  type ChainToolStep,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type ThreadMessage } from "@/registry/bases/__base__/lib/thread-model"

// What the composer's trays show, from the session's messages: the commands
// the agent left running, and the goal the person set with /goal.

export type AgentTask = {
  id: string
  description: string
  command: string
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
 * after its turn ends, so its line on the rail settles but the task doesn't.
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

type TestSuites = readonly { tests: readonly { status: string }[] }[]

/**
 * Whether the session's latest test run finished with every test passing:
 * the check this stand-in agent makes against a goal once a turn ends.
 * `stepName` names the data step that carries the run's suites.
 */
export function hasPassingTests(
  messages: readonly ThreadMessage[],
  stepName: string
) {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!
    if (message.role !== "assistant") continue
    const steps = [...walk(message.run.steps)]
    for (let at = steps.length - 1; at >= 0; at--) {
      const step = steps[at]!
      if (step.type !== "data" || step.name !== stepName) continue
      if (step.status !== "success") return false
      const tests =
        (step.data as { suites?: TestSuites } | undefined)?.suites?.flatMap(
          (suite) => suite.tests
        ) ?? []
      return tests.length > 0 && tests.every((test) => test.status === "passed")
    }
  }
  return false
}
