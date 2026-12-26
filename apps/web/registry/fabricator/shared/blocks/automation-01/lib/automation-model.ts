// What a test run does, apart from any screen: which steps a sample takes and
// the events it plays back. A real run's events come from your backend in the
// same shape, so this is the file to replace.

import { type CanvasRunEvent } from "@/registry/bases/__base__/lib/canvas-automation-model"
import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

/** The routes a run takes: a branching step's id to the route's id. */
export type AutomationChoices = Readonly<Record<string, string>>

export type AutomationSample = {
  title: string
  choices: AutomationChoices
  /** What each step returned, by its id. */
  results: Readonly<Record<string, { durationMs: number; output: string }>>
}

export type AutomationRun = {
  status: "running" | "success" | "stopped"
  /** Step ids in the order the run took them. */
  path: readonly string[]
  durationMs: number
}

/** A step the sample says nothing of, such as one added a minute ago. */
const NEW_RESULT = { durationMs: 200, output: "Done" }

/** A line into a named port brings a model or a tool, not the flow. */
export function isResourceEdge({ targetHandle }: CanvasEdge) {
  return Boolean(targetHandle)
}

/**
 * The steps a run takes, in the order they run. It starts at the steps
 * nothing leads to, follows only the chosen route out of a branch, and runs a
 * step once every step before it on the path has run, so a merge waits for
 * its branch. What an agent uses runs with it, just before it.
 */
export function getRunPath(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  choices: AutomationChoices
): string[] {
  const uses = edges.filter(isResourceEdge)
  const flow = edges.filter((edge) => !isResourceEdge(edge))
  const ids = new Set(flow.flatMap(({ source, target }) => [source, target]))
  const led = new Set(flow.map(({ target }) => target))
  // A route leaves from a port of its own, any other step from its only one.
  const taken = flow.filter(
    ({ source, sourceHandle }) =>
      !sourceHandle || sourceHandle === choices[source]
  )

  const reached = new Set<string>()
  const queue = nodes
    .filter(({ id }) => ids.has(id) && !led.has(id))
    .map(({ id }) => id)
  while (queue.length > 0) {
    const id = queue.shift()
    if (id === undefined || reached.has(id)) continue
    reached.add(id)
    for (const edge of taken) if (edge.source === id) queue.push(edge.target)
  }

  const waiting = new Map<string, number>()
  for (const { source, target } of taken)
    if (reached.has(source)) waiting.set(target, (waiting.get(target) ?? 0) + 1)
  const ready = [...reached].filter((id) => !waiting.get(id))
  const path: string[] = []
  while (ready.length > 0) {
    const id = ready.shift()
    if (id === undefined) break
    for (const edge of uses) if (edge.target === id) path.push(edge.source)
    path.push(id)
    for (const { source, target } of taken) {
      if (source !== id) continue
      const left = (waiting.get(target) ?? 0) - 1
      waiting.set(target, left)
      if (left === 0) ready.push(target)
    }
  }
  return path
}

/** What a test run shows, and how long to wait before each part of it. */
export function planTestRun(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  { choices, results }: AutomationSample
) {
  const path = getRunPath(nodes, edges, choices)
  const steps = path.map((stepId) => ({
    stepId,
    ...(results[stepId] ?? NEW_RESULT),
  }))
  const beats: { afterMs: number; events: CanvasRunEvent[] }[] = [
    { afterMs: 0, events: [{ type: "run-start" }] },
  ]
  for (const { stepId, durationMs, output } of steps) {
    const route = choices[stepId]
    beats.push(
      { afterMs: 0, events: [{ type: "step-start", stepId }] },
      {
        // Sped up, and slow enough to follow.
        afterMs: Math.min(900, Math.max(180, durationMs * 0.3)),
        events: [
          {
            type: "step-finish",
            stepId,
            output,
            durationMs,
            branches: route === undefined ? undefined : [route],
          },
        ],
      }
    )
  }
  beats.push({ afterMs: 0, events: [{ type: "run-finish" }] })
  return {
    path,
    durationMs: steps.reduce((total, step) => total + step.durationMs, 0),
    beats,
  }
}
