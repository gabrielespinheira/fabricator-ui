import { describe, expect, it } from "vitest"

import {
  applyRunEvents,
  type AutomationKitOptions,
  type CanvasRunEvent,
  commitRunEvents,
  createAutomationKit,
  defineCanvasStep,
  formatRunDuration,
  getStepLayout,
} from "./canvas-automation-model"
import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import { getKindPorts } from "./canvas-kit-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"

const Nothing = () => null
const kit = (options?: AutomationKitOptions) =>
  createAutomationKit(
    {
      components: { step: Nothing, resource: Nothing },
      icons: {
        webhook: null,
        schedule: null,
        agent: null,
        branch: null,
        wait: null,
        approval: null,
        request: null,
        email: null,
      },
    },
    options
  )

const node = (
  id: string,
  type: string,
  x: number,
  y: number,
  data: Record<string, unknown> = {}
): CanvasNode => ({
  id,
  type,
  position: { x, y },
  data: { title: id, ...data },
  measured: { width: 240, height: 80 },
})

const line = (
  source: string,
  target: string,
  more: Partial<CanvasEdge> = {}
): CanvasEdge => ({ id: `${source}-${target}`, source, target, ...more })

const YES_NO = {
  branches: [
    { id: "yes", label: "Yes" },
    { id: "no", label: "No" },
  ],
}

const nodes = [
  node("start", "webhook", 0, 0),
  node("over", "branch", 320, 0, YES_NO),
  node("ask", "approval", 640, -100, { approver: "Mira" }),
  node("send", "email", 640, 100, { to: "a@acme.com" }),
  { ...node("note", "note", 0, 300), data: { text: "Check on Fridays" } },
]
const edges = [
  line("start", "over"),
  line("over", "ask", { sourceHandle: "yes" }),
  line("over", "send", { sourceHandle: "no" }),
]

function setup(options: CanvasControllerOptions = {}) {
  let nextId = 0
  const { api, store } = createCanvasController({
    kits: [kit()],
    defaultNodes: nodes,
    defaultEdges: edges,
    createId: () => `new-${(nextId += 1)}`,
    ...options,
  })
  return { api, state: () => store.get() }
}

describe("a step's ports", () => {
  const portsOf = (options: AutomationKitOptions, type: string, data = {}) =>
    getKindPorts(
      kit(options).nodes.find((item) => item.type === type),
      data
    )

  it("leave out the way in of a start, and name every branch", () => {
    expect(portsOf({}, "webhook")).toMatchObject([
      { kind: "source", side: "right" },
    ])
    expect(portsOf({ direction: "down" }, "branch", YES_NO)).toMatchObject([
      { kind: "target", side: "top" },
      { id: "yes", kind: "source", side: "bottom", max: 1 },
      { id: "no", kind: "source", side: "bottom", max: 1 },
    ])
  })

  it("keep what an agent uses apart from the flow", () => {
    const steps = [
      defineCanvasStep({
        type: "reader",
        label: "Reader",
        data: {},
        uses: [{ id: "model", label: "Model", max: 1 }],
      }),
      defineCanvasStep({
        type: "model",
        label: "Model",
        data: {},
        provides: "model",
      }),
    ]
    const canvas = setup({
      kits: [kit({ steps })],
      defaultNodes: [
        node("start", "webhook", 0, 0),
        node("reader", "reader", 300, 0),
        node("model", "model", 300, 200),
      ],
      defaultEdges: [],
    })
    const canJoin = (
      source: string,
      target: string,
      targetHandle: string | null,
      sourceHandle: string | null = null
    ) =>
      canvas.api.validate({ source, sourceHandle, target, targetHandle })
        .isValid
    expect(canJoin("model", "reader", "model", "model")).toBe(true)
    expect(canJoin("model", "reader", null, "model")).toBe(false)
    expect(canJoin("start", "reader", "model")).toBe(false)
    expect(canJoin("start", "reader", null)).toBe(true)
  })

  it("tell a card which way it reads", () => {
    const read = (options: AutomationKitOptions, type: string) =>
      getStepLayout(portsOf(options, type, YES_NO))
    expect(read({}, "branch")).toMatchObject({ direction: "right" })
    expect(read({}, "branch").branches).toHaveLength(2)
    expect(read({ direction: "down" }, "email")).toMatchObject({
      direction: "down",
      branches: [],
    })
    expect(read({ direction: "down" }, "webhook").direction).toBe("down")
  })
})

describe("building a flow", () => {
  const library = (canvas: ReturnType<typeof setup>, id: string) => {
    const entry = canvas.state().library.find((item) => item.id === id)
    if (!entry) throw new Error(`No ${id} in the library`)
    return entry
  }

  it("joins a new step to the one that's selected, at its first free way out", () => {
    const canvas = setup({
      defaultNodes: nodes.slice(0, 2),
      defaultEdges: edges.slice(0, 1),
    })
    canvas.api.select({ nodeIds: ["over"] })
    canvas.api.addLibraryItem(library(canvas, "wait"))
    canvas.api.select({ nodeIds: ["over"] })
    canvas.api.addLibraryItem(library(canvas, "email"))
    expect(
      canvas
        .state()
        .edges.map(({ source, sourceHandle, target }) => [
          source,
          sourceHandle ?? null,
          target,
        ])
    ).toEqual([
      ["start", null, "over"],
      ["over", "yes", "new-1"],
      ["over", "no", "new-2"],
    ])
    const [, over, wait] = canvas.state().nodes
    expect(wait?.position.x).toBeGreaterThan((over?.position.x ?? 0) + 240)
    canvas.api.undo()
    canvas.api.undo()
    expect(canvas.state().nodes).toHaveLength(2)
    expect(canvas.state().canUndo).toBe(false)
  })

  it("only adds it when nothing is free, or it starts a flow", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["over"] })
    canvas.api.addLibraryItem(library(canvas, "wait"))
    canvas.api.select({ nodeIds: ["ask"] })
    canvas.api.addLibraryItem(library(canvas, "schedule"))
    expect(canvas.state().edges).toHaveLength(3)
    expect(canvas.state().nodes).toHaveLength(7)
  })

  it("takes a branch's line with it, in one step", () => {
    const canvas = setup()
    canvas.api.updateNodeData("over", { branches: YES_NO.branches.slice(1) })
    expect(canvas.state().edges.map(({ id }) => id)).toEqual([
      "start-over",
      "over-send",
    ])
    canvas.api.undo()
    expect(canvas.state().edges).toHaveLength(3)
    expect(canvas.api.getNode("over")?.data).toMatchObject(YES_NO)
  })

  it("says what's missing until a step is set up", () => {
    const canvas = setup({
      defaultNodes: [node("ask", "approval", 0, 0)],
      defaultEdges: [],
    })
    const getIssue = () => canvas.api.getNodeMeta("ask")?.issue
    expect(getIssue()).toBe("Choose who approves it.")
    canvas.api.updateNodeData("ask", { approver: "Mira" })
    expect(getIssue()).toBeUndefined()
  })

  it("offers its own steps first and leaves out the ones named", () => {
    const steps = [defineCanvasStep({ type: "refund", label: "Refund" })]
    const types = kit({ steps, exclude: ["email", "wait"] }).nodes.map(
      ({ type }) => type
    )
    expect(types[0]).toBe("refund")
    expect(types).not.toContain("email")
    expect(kit({ steps, exclude: true }).nodes).toHaveLength(1)
  })
})

describe("a run", () => {
  const events: CanvasRunEvent[] = [
    { type: "run-start" },
    { type: "step-start", stepId: "start" },
    { type: "step-finish", stepId: "start", output: "Order 1042" },
    { type: "step-start", stepId: "over" },
    {
      type: "step-finish",
      stepId: "over",
      output: "No",
      durationMs: 8,
      branches: ["no"],
    },
    { type: "step-start", stepId: "send" },
  ]
  const read = (graph: {
    nodes: readonly CanvasNode[]
    edges: readonly CanvasEdge[]
  }) => ({
    nodes: Object.fromEntries(graph.nodes.map((n) => [n.id, n.status])),
    edges: Object.fromEntries(graph.edges.map((e) => [e.id, e.state])),
  })

  it("lights up the way it went, and leaves notes alone", () => {
    const during = applyRunEvents({ nodes, edges }, events)
    expect(read(during)).toEqual({
      nodes: {
        start: "success",
        over: "success",
        ask: "idle",
        send: "running",
        note: undefined,
      },
      edges: {
        "start-over": "taken",
        "over-ask": "skipped",
        "over-send": "flowing",
      },
    })
    expect(during.nodes[1]?.result).toEqual({ output: "No", durationMs: 8 })
    const after = applyRunEvents(during, [
      { type: "step-finish", stepId: "send" },
      { type: "run-finish" },
    ])
    expect(read(after)).toMatchObject({
      nodes: { ask: "skipped", send: "success", note: undefined },
      edges: { "over-ask": "skipped", "over-send": "taken" },
    })
  })

  it("counts what a step used as part of the run", () => {
    const graph = {
      nodes: [
        ...nodes,
        { id: "model", position: { x: 0, y: 0 }, data: {} },
        { id: "spare", position: { x: 0, y: 0 }, data: {} },
      ],
      edges: [
        ...edges,
        {
          id: "model-send",
          source: "model",
          target: "send",
          sourceHandle: "model",
          targetHandle: "model",
        },
        {
          id: "spare-ask",
          source: "spare",
          target: "ask",
          sourceHandle: "model",
          targetHandle: "model",
        },
      ],
    }
    const after = applyRunEvents(graph, [
      ...events,
      { type: "step-finish", stepId: "send" },
      { type: "run-finish" },
    ])
    expect(read(after)).toMatchObject({
      nodes: { model: "idle", spare: "skipped" },
      edges: { "model-send": "taken", "spare-ask": "skipped" },
    })
  })

  it("stops where a step failed", () => {
    const after = applyRunEvents({ nodes, edges }, [
      ...events.slice(0, 2),
      {
        type: "step-finish",
        stepId: "start",
        status: "error",
        output: "Timed out",
      },
      { type: "run-finish" },
    ])
    expect(read(after)).toEqual({
      nodes: {
        start: "error",
        over: "skipped",
        ask: "skipped",
        send: "skipped",
        note: undefined,
      },
      edges: {
        "start-over": "skipped",
        "over-ask": "skipped",
        "over-send": "skipped",
      },
    })
  })

  it("can be cleared, and told again from the start", () => {
    const during = applyRunEvents({ nodes, edges }, events)
    expect(applyRunEvents(during, events)).toEqual(during)
    const cleared = applyRunEvents(during, [{ type: "run-clear" }])
    expect(cleared.nodes).toEqual(nodes)
  })

  it("changes only what an event is about, and is no undo step", () => {
    const canvas = setup()
    commitRunEvents(canvas.api, events.slice(0, 3))
    const before = canvas.state().nodes
    commitRunEvents(canvas.api, events.slice(3, 4))
    const after = canvas.state().nodes
    expect(after.filter((n, index) => n !== before[index])).toHaveLength(1)
    expect(canvas.state().canUndo).toBe(false)
  })
})

describe("formatRunDuration", () => {
  it("keeps to a few letters", () => {
    expect([40, 2140, 185_000].map(formatRunDuration)).toEqual([
      "40 ms",
      "2.1 s",
      "3 min",
    ])
  })
})
