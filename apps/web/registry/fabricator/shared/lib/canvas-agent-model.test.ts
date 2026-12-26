import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  createCanvasAgentTools,
  getCanvasProposals,
} from "./canvas-agent-model"
import { getKindSchema, getNodeSchema } from "./canvas-agent-schema"
import { createCanvasController } from "./canvas-controller"
import { diffCanvas } from "./canvas-diff"
import {
  type CanvasKit,
  defineCanvasKit,
  defineCanvasNode,
} from "./canvas-kit-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"

const flow = [
  { kind: "target" as const, side: "top" as const },
  { kind: "source" as const, side: "bottom" as const },
]
const STEPS = defineCanvasKit({
  name: "steps",
  nodes: [
    defineCanvasNode({
      type: "check",
      label: "Check",
      description: "Looks something up",
      data: { title: "", limit: 80, team: "" },
      size: { width: 200, height: 60 },
      ports: flow,
      fields: [
        { type: "text", name: "title", label: "Name" },
        { type: "slider", name: "limit", label: "Limit", min: 0, max: 100 },
        {
          type: "select",
          name: "team",
          label: "Team",
          options: [
            { value: "fin", label: "Finance team" },
            { value: "ops", label: "Operations" },
          ],
        },
      ],
    }),
    defineCanvasNode({
      type: "branch",
      label: "Branch",
      data: { title: "" },
      size: { width: 200, height: 60 },
      ports: [
        flow[0],
        { id: "yes", kind: "source", side: "bottom", label: "Yes", max: 1 },
        { id: "no", kind: "source", side: "bottom", label: "No", max: 1 },
      ],
    }),
  ],
})

const node = (id: string, y: number, extra: Partial<CanvasNode> = {}) =>
  ({
    id,
    type: "check",
    position: { x: 0, y },
    data: { title: id, limit: 80, team: "" },
    width: 200,
    height: 60,
    ...extra,
  }) satisfies CanvasNode
const line = (
  source: string,
  target: string,
  sourceHandle: string | null = null
): CanvasEdge => ({
  id: `${source}-${target}`,
  source,
  sourceHandle,
  target,
  targetHandle: null,
})

const NODES = [
  node("order", 0),
  node("big", 140, { type: "branch", data: { title: "Over $200?" } }),
  node("approve", 280),
  node("refund", 420),
]
const EDGES = [
  line("order", "big"),
  line("big", "approve", "yes"),
  line("approve", "refund"),
]

let count = 0
function setup(
  options: Parameters<typeof createCanvasController>[0] = {},
  kits: CanvasKit[] = [STEPS]
) {
  count = 0
  const canvas = createCanvasController({
    defaultNodes: NODES,
    defaultEdges: EDGES,
    kits,
    allowCycles: false,
    createId: () => `n${(count += 1)}`,
    ...options,
  })
  const proposals = getCanvasProposals(canvas)
  return {
    ...canvas,
    proposals,
    tools: createCanvasAgentTools({
      api: canvas.api,
      store: canvas.store,
    } as never),
    states: () => proposals.store.get().changes.map(({ state }) => state),
    graph: () => ({
      nodes: canvas.api.getNodes(),
      edges: canvas.api.getEdges(),
    }),
  }
}

const FRAUD = {
  action: "add",
  id: "fraud",
  node: { type: "check", data: { title: "Fraud check" } },
  after: { node: "big", port: "yes" },
  before: "approve",
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe("a proposal", () => {
  it("leaves the graph as it was, and says what each change does", () => {
    const { proposals, graph, store } = setup()
    const before = graph()
    const changes = proposals.propose([
      FRAUD,
      { action: "change", id: "approve", data: { team: "fin", limit: 40 } },
      {
        action: "add",
        id: "tell",
        node: { type: "check", data: { title: "Tell Finance" } },
        after: "fraud",
      },
    ])
    expect(graph()).toEqual(before)
    expect(
      changes.map(({ title, description }) => [title, description])
    ).toEqual([
      ["Add Fraud check", "Between Over $200? and approve"],
      ["Change approve", "Limit: 40, Team: Finance team"],
      ["Add Tell Finance", "After Fraud check"],
    ])
    expect(changes[2]?.needs).toEqual([changes[0]?.id])
    const { draft } = store.get()
    expect(draft?.marks.get("n1")).toBe("added")
    expect(draft?.marks.get("approve")).toBe("changed")
    expect(draft?.marks.get("big-approve")).toBeDefined()
    expect(draft?.currentIds?.has("n1")).toBe(true)
  })

  it("lands in one undo step, with the line it takes the place of", () => {
    const { api, proposals, graph, states } = setup()
    const before = graph()
    proposals.propose([FRAUD])
    proposals.accept()
    expect(states()).toEqual(["accepted"])
    const ends = api
      .getEdges()
      .map(({ source, target }) => `${source}>${target}`)
    expect(ends).toEqual(expect.arrayContaining(["big>n1", "n1>approve"]))
    expect(ends).not.toContain("big>approve")
    api.undo()
    expect(diffCanvas(before, graph()).marks.size).toBe(0)
  })

  it("takes what a change needs along, and drops what needs a rejected one", () => {
    const steps = [
      FRAUD,
      { action: "change", id: "refund", data: { limit: 10 } },
      { action: "add", node: { type: "check" }, after: "fraud" },
    ]
    const first = setup()
    const [, , last] = first.proposals.propose(steps)
    first.proposals.accept(last?.id)
    expect(first.states()).toEqual(["accepted", "open", "accepted"])
    const second = setup()
    const [fraud] = second.proposals.propose(steps)
    second.proposals.reject(fraud?.id)
    expect(second.states()).toEqual(["rejected", "open", "rejected"])
    second.proposals.rejectAll()
    expect(second.store.get().draft).toBeNull()
    expect(second.store.get().canUndo).toBe(false)
  })

  it("goes from one open change to the next", () => {
    const { proposals } = setup()
    const [a, b] = proposals.propose([
      { action: "change", id: "order", data: { limit: 1 } },
      { action: "change", id: "refund", data: { limit: 1 } },
    ])
    const current = () => proposals.store.get().currentId
    expect(current()).toBe(a?.id)
    proposals.step(-1)
    expect(current()).toBe(b?.id)
    proposals.accept()
    expect(current()).toBe(a?.id)
  })
})

describe("what an agent gets wrong", () => {
  it("is left out with the reason a person would get", () => {
    const { proposals, states } = setup({
      validateConnection: ({ source }) =>
        source === "order" ? "An order is looked at first" : true,
    })
    const changes = proposals.propose([
      { action: "connect", from: "refund", to: "big" },
      { action: "connect", from: "order", to: "refund" },
      { action: "add", node: { type: "rocket" } },
      { action: "change", id: "gone", data: { limit: 2 } },
      { action: "change", id: "order", data: { limit: 400 } },
      { action: "change", id: "order", data: { team: "legal" } },
      { action: "change", id: "order", data: { colour: "red" } },
      {
        action: "add",
        node: { type: "check" },
        after: { node: "big", port: "maybe" },
      },
      { action: "paint" },
      "nonsense",
    ])
    expect(states().every((state) => state === "refused")).toBe(true)
    expect(changes.map(({ title, reason }) => `${title}: ${reason}`)).toEqual([
      "Connect refund to Over $200?: This would make a loop",
      "Connect order to refund: An order is looked at first",
      "Add rocket: There's no kind called rocket",
      "Change gone: gone isn't on the canvas",
      "Change order: Limit can't be over 100.",
      `Change order: Team doesn't have "legal" as a choice.`,
      "Change order: There's nothing called colour to set",
      "Add Check: Nothing on Over $200? takes that line",
      "Change paint: It isn't a change the canvas knows",
      "Change : It isn't a change the canvas knows",
    ])
  })

  it("leaves nothing of a step that failed half way", () => {
    const { proposals } = setup()
    const [half, next] = proposals.propose([
      { ...FRAUD, id: "x", after: "refund", before: "order" },
      { action: "change", id: "order", data: { limit: 3 } },
    ])
    expect(half?.state).toBe("refused")
    expect(half?.nodeChanges).toEqual([])
    expect(next?.nodeChanges).toHaveLength(1)
  })

  it("can't go round a kit's rule or a lock", () => {
    const kit = defineCanvasKit({
      name: "limits",
      rules: [
        ({ kind, graph }) =>
          kind === "add" && graph.nodes.length > 4 ? "Four is enough" : true,
      ],
    })
    const locked = NODES.map((item) =>
      item.id === "refund" ? { ...item, locked: true } : item
    )
    const { proposals } = setup({ defaultNodes: locked }, [STEPS, kit])
    const changes = proposals.propose([
      { action: "add", node: { type: "check" } },
      { action: "remove", id: "refund" },
    ])
    expect(changes.map(({ reason }) => reason)).toEqual([
      "Four is enough",
      "refund is locked",
    ])
  })
})

describe("a canvas that moved on", () => {
  it("checks each change again as it lands", () => {
    const { api, proposals, states } = setup()
    proposals.propose([
      { action: "change", id: "approve", data: { limit: 5 } },
      { action: "change", id: "refund", data: { limit: 6 } },
      { action: "connect", from: { node: "big", port: "no" }, to: "refund" },
    ])
    api.deleteElements({ nodeIds: ["approve"] })
    api.connect(line("big", "refund", "no") as never)
    proposals.acceptAll()
    expect(states()).toEqual(["refused", "accepted", "refused"])
    expect(proposals.store.get().changes.map(({ reason }) => reason)).toEqual([
      "approve isn't on the canvas",
      undefined,
      "These are already connected",
    ])
    expect(api.getNode("refund")?.data.limit).toBe(6)
  })

  it("keeps what a person set in the meantime", () => {
    const { api, proposals } = setup()
    proposals.propose([{ action: "change", id: "order", data: { limit: 5 } }])
    api.updateNodeData("order", { title: "The order" })
    proposals.accept()
    expect(api.getNode("order")?.data).toMatchObject({
      title: "The order",
      limit: 5,
    })
  })

  it("draws itself again over what changed, and after a tool's own draft", () => {
    const { api, store, proposals } = setup()
    proposals.propose([FRAUD])
    api.updateNodeData("refund", { title: "Pay it back" })
    expect(store.get().draft?.marks.get("n1")).toBe("added")
    const erasing = { nodes: [], edges: [], marks: new Map() }
    api.setDraft(erasing)
    expect(store.get().draft).toBe(erasing)
    api.setDraft(null)
    expect(store.get().draft?.marks.get("n1")).toBe("added")
    proposals.clear()
    expect(store.get().draft).toBeNull()
  })
})

describe("the tools", () => {
  it("read the canvas as text", () => {
    const { tools, api } = setup()
    api.select({ nodeIds: ["big"] })
    const text = tools.read_canvas.execute({})
    expect(text).toContain("4 nodes, 3 lines. Selected: big.")
    expect(text).toContain(
      "- big [branch] Over $200?, ports out:yes (Yes) out:no (No)"
    )
    expect(text).toContain("- big-approve, big:yes -> approve")
    const one = tools.read_canvas.execute({ nodes: ["order"] })
    expect(one).toContain('{"title":"order","limit":80}')
    expect(one).not.toContain("- refund [")
  })

  it("describe every kind by its fields", () => {
    const { store, tools } = setup()
    const check = store.get().kit.nodes.get("check")
    expect(check && getKindSchema(check).properties).toMatchObject({
      limit: { type: "number", minimum: 0, maximum: 100 },
      team: { enum: ["fin", "ops"] },
    })
    const kinds = getNodeSchema(store.get().kit).anyOf ?? []
    expect(kinds.map(({ properties }) => properties?.type?.const)).toEqual(
      expect.arrayContaining(["check", "branch"])
    )
    expect(JSON.parse(JSON.stringify(tools))).toMatchObject({
      propose_changes: { inputSchema: { required: ["changes"] } },
    })
  })

  it("tell the agent what waits, what its ids are and what was left out", () => {
    const { tools } = setup()
    const answer = tools.propose_changes.execute({
      changes: [FRAUD, { action: "connect", from: "refund", to: "big" }],
    })
    expect(answer).toContain(
      "Waiting for the person to accept: Add Fraud check"
    )
    expect(answer).toContain("fraud is n1")
    expect(answer).toContain(
      "- Connect refund to Over $200?: This would make a loop"
    )
    // It can go on from its own names in the next call.
    expect(
      tools.propose_changes.execute({
        changes: [{ action: "add", node: { type: "check" }, after: "fraud" }],
      })
    ).toContain("Add Check")
  })

  it("propose nothing on a canvas that's only for viewing", () => {
    const { tools, store } = setup({ mode: "view", viewReason: "Ask Maya." })
    expect(tools.propose_changes.execute({ changes: [FRAUD] })).toBe(
      "Ask Maya."
    )
    expect(store.get().draft).toBeNull()
  })
})

describe("two versions of a canvas", () => {
  it("differ by what was added, changed and taken away", () => {
    const after = {
      nodes: [
        { ...NODES[0], position: { x: 50, y: 0 } },
        { ...NODES[1], data: { title: "Over $500?" } },
        NODES[3],
        node("new", 600),
      ],
      edges: [EDGES[0]],
    }
    const diff = diffCanvas({ nodes: NODES, edges: EDGES }, after)
    expect(Object.fromEntries(diff.marks)).toEqual({
      big: "changed",
      new: "added",
      approve: "removed",
      "big-approve": "removed",
      "approve-refund": "removed",
    })
    // The move is in the changes, and isn't pointed out.
    expect(diff.nodeChanges).toContainEqual({
      id: "order",
      type: "update",
      item: { position: { x: 50, y: 0 } },
    })
    const { api } = setup()
    api.commit(diff.nodeChanges, diff.edgeChanges)
    expect(
      diffCanvas({ nodes: api.getNodes(), edges: api.getEdges() }, after).marks
        .size
    ).toBe(0)
  })
})
