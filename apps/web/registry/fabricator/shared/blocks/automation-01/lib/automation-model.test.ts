import { describe, expect, it } from "vitest"

import { applyRunEvents } from "@/registry/bases/__base__/lib/canvas-automation-model"
import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

import {
  AUTOMATION_EDGES,
  AUTOMATION_NODES,
  AUTOMATION_SAMPLE,
} from "./automation-data"
import { getRunPath, planTestRun } from "./automation-model"
import { AUTOMATION_STEPS } from "./automation-steps"

function step(id: string): CanvasNode {
  return { id, type: "step", position: { x: 0, y: 0 }, data: {} }
}

function edge(
  source: string,
  target: string,
  extra: Partial<CanvasEdge> = {}
): CanvasEdge {
  return { id: `${source}-${target}`, source, target, ...extra }
}

describe("getRunPath", () => {
  const nodes = [
    ...["start", "model", "agent", "route", "a1", "a2", "b1", "merge"].map(
      step
    ),
    { ...step("note"), type: "note" },
  ]
  const edges = [
    edge("start", "agent"),
    edge("model", "agent", { sourceHandle: "model", targetHandle: "model" }),
    edge("agent", "route"),
    edge("route", "a1", { sourceHandle: "a" }),
    edge("route", "b1", { sourceHandle: "b" }),
    edge("a1", "a2"),
    edge("a2", "merge"),
    edge("b1", "merge"),
  ]

  it("follows the chosen route and runs resources with their agent", () => {
    expect(getRunPath(nodes, edges, { route: "a" })).toEqual([
      "start",
      "model",
      "agent",
      "route",
      "a1",
      "a2",
      "merge",
    ])
  })

  it("makes a merge wait for every reached step before it", () => {
    const both = [...edges, edge("start", "b1")]
    const path = getRunPath(nodes, both, { route: "a" })
    expect(path.indexOf("merge")).toBeGreaterThan(path.indexOf("b1"))
    expect(path.indexOf("merge")).toBeGreaterThan(path.indexOf("a2"))
  })

  it("stops at a router with no chosen route", () => {
    expect(getRunPath(nodes, edges, {})).toEqual([
      "start",
      "model",
      "agent",
      "route",
    ])
  })
})

describe("the sample workflow", () => {
  it("is made of steps the library has", () => {
    const types = new Set(AUTOMATION_STEPS.map(({ type }) => type))
    for (const { id, type = "" } of AUTOMATION_NODES)
      if (type !== "group" && type !== "note")
        expect(types.has(type), id).toBe(true)
  })

  it("takes the sample ticket down the billing lane", () => {
    const { path, beats, durationMs } = planTestRun(
      AUTOMATION_NODES,
      AUTOMATION_EDGES,
      AUTOMATION_SAMPLE
    )
    expect(path[0]).toBe("new-ticket")
    expect(path).toContain("refund-payment")
    expect(path).not.toContain("create-issue")
    expect(path.at(-1)).toBe("log-run")
    // Everything it runs has something to show for it.
    expect(path.filter((id) => !AUTOMATION_SAMPLE.results[id])).toEqual([])
    expect(durationMs).toBe(4765)

    const after = applyRunEvents(
      { nodes: AUTOMATION_NODES, edges: AUTOMATION_EDGES },
      beats.flatMap(({ events }) => events)
    )
    const getStatus = (id: string) =>
      after.nodes.find((node) => node.id === id)?.status
    expect(getStatus("refund-payment")).toBe("success")
    expect(getStatus("create-issue")).toBe("skipped")
    expect(getStatus("review-note")).toBeUndefined()
  })
})
