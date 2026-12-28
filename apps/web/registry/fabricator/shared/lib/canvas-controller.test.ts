import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type CanvasKeyPress } from "./canvas-command-model"
import {
  type CanvasController,
  type CanvasControllerOptions,
  type CanvasEngine,
  createCanvasController,
  getControllerHandle,
} from "./canvas-controller"
import { defineCanvasKit, defineCanvasNode } from "./canvas-kit-model"
import {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
  type CanvasEdge,
  type CanvasNode,
} from "./canvas-model"
import { type CanvasTool } from "./canvas-tool-model"

const box = (
  id: string,
  x = 0,
  y = 0,
  extra: Partial<CanvasNode> = {}
): CanvasNode => ({
  id,
  position: { x, y },
  data: { title: id.toUpperCase() },
  width: 100,
  height: 40,
  ...extra,
})

const line = (source: string, target: string): CanvasEdge => ({
  id: `${source}-${target}`,
  source,
  target,
})

let nextId = 0
function setup(options: CanvasControllerOptions = {}) {
  nextId = 0
  const handle = createCanvasController({
    defaultNodes: [box("a"), box("b", 300)],
    defaultEdges: [line("a", "b")],
    createId: () => `new-${(nextId += 1)}`,
    ...options,
  })
  return { ...handle, state: () => handle.store.get() }
}

/** An app holding the graph itself, as React state would. */
function setupControlled(
  options: CanvasControllerOptions = {},
  filter: (nodes: CanvasNode[]) => CanvasNode[] = (nodes) => nodes
) {
  let nodes = [box("a"), box("b", 300)]
  let edges = [line("a", "b")]
  const getOptions = (): CanvasControllerOptions => ({
    nodes,
    edges,
    onNodesChange: (changes) => {
      nodes = filter(applyCanvasNodeChanges(nodes, changes))
    },
    onEdgesChange: (changes) => {
      edges = applyCanvasEdgeChanges(edges, changes)
    },
    ...options,
  })
  const handle = createCanvasController(getOptions())
  return {
    ...handle,
    state: () => handle.store.get(),
    render: () => handle.setOptions(getOptions()),
  }
}

function createEngine(extra: Partial<CanvasEngine> = {}) {
  const focused: string[] = []
  const engine: CanvasEngine = {
    fitView: () => {},
    zoomIn: () => {},
    zoomOut: () => {},
    zoomTo: () => {},
    setViewport: () => {},
    getViewport: () => ({ x: 0, y: 0, zoom: 1 }),
    getSize: () => ({ width: 1000, height: 600 }),
    screenToCanvas: (point) => point,
    focusNode: (id) => focused.push(id),
    ...extra,
  }
  return { engine, focused }
}

const press = (
  key: string,
  modifiers: Partial<CanvasKeyPress> = {}
): CanvasKeyPress => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...modifiers,
})

const flush = async () => {
  for (let turn = 0; turn < 6; turn += 1) await Promise.resolve()
}

const drag = (
  { api }: ReturnType<typeof setup>,
  id: string,
  ...points: { x: number; y: number }[]
) => {
  points.forEach((position, index) =>
    api.applyNodeChanges([
      {
        id,
        type: "position",
        position,
        dragging: index < points.length - 1,
      },
    ])
  )
}

describe("the graph", () => {
  it("keeps its own graph and tells readers once per change", () => {
    const canvas = setup()
    let calls = 0
    canvas.store.subscribe(() => {
      calls += 1
    })
    canvas.api.updateNodeData("a", { title: "Start" })
    expect(canvas.state().nodes[0]?.data).toEqual({ title: "Start" })
    expect(canvas.state().canUndo).toBe(true)
    expect(calls).toBe(1)
  })

  it("leaves a controlled graph to the app, and sees its own edits at once", () => {
    const canvas = setupControlled()
    canvas.api.addNodes([box("c", 600)])
    // The app hasn't rendered yet, but the next call builds on the change.
    expect(canvas.state().nodes).toHaveLength(2)
    expect(canvas.api.getNodes()).toHaveLength(3)
    canvas.api.updateNodeData("c", { title: "Third" })
    canvas.render()
    expect(canvas.state().nodes[2]?.data).toEqual({ title: "Third" })
    expect(canvas.state().selection.nodeIds).toEqual(["c"])
  })

  it("goes back to what the app kept", () => {
    const canvas = setupControlled({}, (nodes) =>
      nodes.filter(({ id }) => id !== "c")
    )
    canvas.api.addNodes([box("c")])
    canvas.render()
    expect(canvas.api.getNodes().map(({ id }) => id)).toEqual(["a", "b"])
  })

  it("makes one undo step of a transaction", () => {
    const canvas = setup()
    canvas.api.transact(() => {
      canvas.api.addNodes([box("c", 600)])
      canvas.api.connect({
        source: "b",
        target: "c",
        sourceHandle: null,
        targetHandle: null,
      })
      canvas.api.updateNodeData("a", { title: "Start" })
    })
    canvas.api.undo()
    expect(canvas.state().nodes.map(({ id }) => id)).toEqual(["a", "b"])
    expect(canvas.state().edges).toHaveLength(1)
    expect(canvas.state().nodes[0]?.data.title).toBe("A")
    expect(canvas.state().canUndo).toBe(false)
    canvas.api.redo()
    expect(canvas.state().edges).toHaveLength(2)
  })

  it("starts over with a loaded document, and saves the same one", () => {
    const canvas = setup()
    canvas.api.addNodes([box("c")])
    canvas.api.load({ nodes: [box("x")], edges: [] })
    expect(canvas.state().canUndo).toBe(false)
    expect(canvas.api.toJSON()).toEqual({
      version: 1,
      nodes: [box("x")],
      edges: [],
    })
  })

  it("refuses two commands on one key while developing", () => {
    expect(() =>
      setup({
        commands: (defaults) => [
          ...defaults,
          { id: "mine", label: "Mine", shortcut: "c" },
        ],
      })
    ).toThrow('"connect" and "mine"')
  })
})

describe("options", () => {
  it("doesn't tell readers about words and commands written inline", () => {
    const options = () => ({
      labels: { node: "step", selected: (count: number) => `${count} steps` },
      commands: (defaults: readonly { id: string }[]) =>
        defaults.filter(({ id }) => id !== "cut"),
      kits: [],
    })
    const canvas = createCanvasController(options() as never)
    let calls = 0
    canvas.store.subscribe(() => {
      calls += 1
    })
    canvas.setOptions(options() as never)
    expect(calls).toBe(0)
    expect(canvas.store.get().labels.selected(3)).toBe("3 steps")
    expect(canvas.store.get().commands.some(({ id }) => id === "cut")).toBe(
      false
    )
  })

  it("runs a command as last given", () => {
    const calls: number[] = []
    const canvas = setup()
    for (const count of [1, 2])
      canvas.setOptions({
        commands: (defaults) => [
          ...defaults,
          { id: "count", label: "Count", run: () => calls.push(count) },
        ],
      })
    canvas.api.runCommand("count")
    expect(calls).toEqual([2])
  })

  it("adds what a host gives over the owner's", () => {
    const canvas = setup({ mode: "edit", gridSize: 10 })
    getControllerHandle(canvas.api)?.setHostOptions({
      mode: "view",
      gridSize: undefined,
    })
    expect(canvas.state()).toMatchObject({
      mode: "view",
      gridSize: 10,
      isEditable: false,
    })
  })

  it("draws a kit's kind with the app's own component", () => {
    const Own = () => null
    const canvas = setup({
      kits: [
        defineCanvasKit({
          name: "steps",
          nodes: [
            defineCanvasNode({
              type: "wait",
              label: "Wait",
              validate: () => "Not set up",
            }),
          ],
        }),
      ],
      nodeTypes: { wait: Own, extra: Own },
    })
    expect(canvas.api.getKind("wait")).toMatchObject({
      label: "Wait",
      component: Own,
    })
    expect(canvas.api.getKind("extra")?.component).toBe(Own)
    expect(canvas.api.getKind("gone")).toBeUndefined()
    // A kind that only has a component isn't something to add from a menu.
    expect(canvas.state().library.map(({ id }) => id)).toEqual(["wait"])
  })
})

describe("rules", () => {
  const seats = defineCanvasKit({
    name: "seats",
    nodes: [
      defineCanvasNode({ type: "table", label: "Table", container: true }),
      defineCanvasNode({ type: "guest", label: "Guest" }),
    ],
    rules: [
      ({ graph }) =>
        graph.nodes.filter((node) => node.parentId === "t").length <= 1 ||
        "This table is full",
    ],
  })
  const nodes = [
    box("t", 0, 0, { type: "table", width: 300, height: 200 }),
    box("one", 20, 20, { type: "guest", parentId: "t" }),
    box("two", 600, 0, { type: "guest" }),
  ]
  const options = { kits: [seats], defaultNodes: nodes, defaultEdges: [] }

  it("puts a dropped node inside, and back where it was when a rule says no", () => {
    const canvas = setup(options)
    drag(canvas, "two", { x: 100, y: 60 }, { x: 120, y: 80 })
    expect(canvas.api.getNode("two")).toMatchObject({
      position: { x: 600, y: 0 },
    })
    expect(canvas.api.getNode("two")?.parentId).toBeUndefined()
    expect(canvas.state().notice).toMatchObject({
      kind: "refused",
      message: "This table is full",
    })
    expect(canvas.state().canUndo).toBe(false)

    drag(canvas, "one", { x: 700, y: 300 }, { x: 700, y: 300 })
    expect(canvas.api.getNode("one")).toMatchObject({
      position: { x: 700, y: 300 },
    })
    drag(canvas, "two", { x: 100, y: 60 }, { x: 120, y: 80 })
    expect(canvas.api.getNode("two")).toMatchObject({
      parentId: "t",
      position: { x: 120, y: 80 },
    })
    canvas.api.undo()
    expect(canvas.api.getNode("two")).toMatchObject({
      position: { x: 600, y: 0 },
    })
    expect(canvas.api.getNode("two")?.parentId).toBeUndefined()
  })

  it("answers whether a change is allowed without making it", () => {
    const canvas = setup(options)
    expect(
      canvas.api.check([{ id: "two", type: "update", item: { parentId: "t" } }])
    ).toBe("This table is full")
    expect(canvas.state().notice).toBeNull()
  })

  it("sees new nodes inside what they land on", async () => {
    const canvas = setup(options)
    canvas.api.select({ nodeIds: ["one"] })
    await canvas.api.copy()
    // On the table, which is full.
    expect(await canvas.api.paste({ x: 40, y: 40 })).toBe(false)
    expect(canvas.api.getNodes()).toHaveLength(3)
    canvas.api.select({ nodeIds: ["two"] })
    canvas.api.moveNodes(["two"], { x: -500, y: 60 })
    expect(canvas.api.getNode("two")?.position).toEqual({ x: 600, y: 0 })

    canvas.api.deleteElements({ nodeIds: ["one"] })
    const guest = canvas.state().library.find(({ id }) => id === "guest")
    if (!guest) throw new Error("No guest")
    expect(canvas.api.addLibraryItem(guest, { x: 150, y: 100 })).toBe(true)
    expect(canvas.api.getNodes().at(-1)?.parentId).toBe("t")
    canvas.api.undo()
    expect(canvas.api.getNodes()).toHaveLength(2)
  })
})

describe("a drag", () => {
  it("is one undo step, whatever it passed through", () => {
    const canvas = setup()
    drag(canvas, "a", { x: 5, y: 0 }, { x: 40, y: 8 }, { x: 90, y: 12 })
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 90, y: 12 })
    canvas.api.undo()
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 0, y: 0 })
    expect(canvas.state().canUndo).toBe(false)
  })

  it("goes back on Escape, and ignores what the engine still reports", () => {
    const canvas = setup()
    canvas.api.applyNodeChanges([
      { id: "a", type: "position", position: { x: 50, y: 0 }, dragging: true },
    ])
    expect(canvas.api.handleKey(press("Escape"), { isMac: true })).toBe(true)
    canvas.api.applyNodeChanges([
      { id: "a", type: "position", position: { x: 80, y: 0 }, dragging: true },
    ])
    canvas.api.applyNodeChanges([
      { id: "a", type: "position", position: { x: 80, y: 0 }, dragging: false },
    ])
    expect(canvas.api.getNode("a")).toMatchObject({
      position: { x: 0, y: 0 },
      dragging: false,
    })
    expect(canvas.state().canUndo).toBe(false)
  })

  it("carries the bends of lines whose both ends move", () => {
    const bent = { ...line("a", "b"), waypoints: [{ x: 200, y: 100 }] }
    const canvas = setup({ defaultEdges: [bent] })
    const move = (dx: number, dragging: boolean) =>
      canvas.api.applyNodeChanges(
        [
          ["a", 0],
          ["b", 300],
        ].map(([id, x]) => ({
          id: String(id),
          type: "position" as const,
          position: { x: Number(x) + dx, y: 0 },
          dragging,
        }))
      )
    move(10, true)
    move(40, false)
    expect(canvas.state().edges[0]?.waypoints).toEqual([{ x: 240, y: 100 }])
    canvas.api.undo()
    expect(canvas.state().edges[0]?.waypoints).toEqual([{ x: 200, y: 100 }])
  })
})

describe("undo", () => {
  it("skips a step someone else has already changed all of", () => {
    const canvas = setup()
    canvas.api.updateNodeData("a", { title: "Mine" })
    canvas.api.updateNodeData("b", { title: "Mine too" })
    canvas.api.commit(
      [{ id: "b", type: "data", data: { title: "Theirs" } }],
      [],
      { history: false }
    )
    canvas.api.undo()
    expect(canvas.api.getNode("b")?.data.title).toBe("Theirs")
    expect(canvas.api.getNode("a")?.data.title).toBe("A")
  })

  it("remembers a nudge held down as one step", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a"] })
    for (let count = 0; count < 5; count += 1)
      canvas.api.handleKey(press("ArrowRight", { altKey: true }), {
        isMac: true,
      })
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 40, y: 0 })
    canvas.api.undo()
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 0, y: 0 })
  })
})

describe("async handlers", () => {
  it("shows a connection at once and takes it back when saving fails", async () => {
    let fail: (error: Error) => void = () => {}
    const canvas = setup({
      defaultEdges: [],
      onConnect: () =>
        new Promise<void>((_, reject) => {
          fail = reject
        }),
    })
    canvas.api.connect({
      source: "a",
      target: "b",
      sourceHandle: null,
      targetHandle: null,
    })
    expect(canvas.state().edges).toHaveLength(1)
    expect([...canvas.state().pending]).toEqual(["a-b"])
    expect(canvas.state().canUndo).toBe(false)
    fail(new Error("Offline"))
    await flush()
    expect(canvas.state().edges).toHaveLength(0)
    expect(canvas.state().notice).toMatchObject({ kind: "connect-failed" })
    canvas.state().notice?.retry?.()
    expect(canvas.state().edges).toHaveLength(1)
  })

  it("puts deleted nodes and their connections back when saving fails", async () => {
    const canvas = setup({ onDelete: () => Promise.reject(new Error("No")) })
    canvas.api.deleteElements({ nodeIds: ["a"] })
    expect(canvas.state().nodes).toHaveLength(1)
    await flush()
    expect(canvas.state().nodes.map(({ id }) => id)).toEqual(["a", "b"])
    expect(canvas.state().edges).toHaveLength(1)
  })
})

describe("layout", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("arranges in one step, and moves there", async () => {
    const canvas = setup({
      layout: ({ nodes }) =>
        new Map(nodes.map(({ id }, index) => [id, { x: 0, y: index * 100 }])),
    })
    expect(await canvas.api.layout()).toBe(true)
    expect(canvas.api.getNode("b")?.position).toEqual({ x: 0, y: 100 })
    expect(canvas.state().glide).toBe(1)
    canvas.api.undo()
    expect(canvas.api.getNode("b")?.position).toEqual({ x: 300, y: 0 })
  })

  it("says so when it takes a while, and can be cancelled", async () => {
    let signal: AbortSignal | undefined
    const canvas = setup({
      layout: (_graph, options) => {
        signal = options.signal
        return new Promise(() => {})
      },
    })
    void canvas.api.layout()
    expect(canvas.state().isArranging).toBe(false)
    vi.advanceTimersByTime(301)
    expect(canvas.state().isArranging).toBe(true)
    canvas.api.cancelLayout()
    expect(canvas.state().isArranging).toBe(false)
    expect(signal?.aborted).toBe(true)
  })

  it("drops an answer for a graph that has changed since", async () => {
    let finish: (
      positions: Map<string, { x: number; y: number }>
    ) => void = () => {}
    const canvas = setup({
      layout: () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    })
    const done = canvas.api.layout()
    canvas.api.addNodes([box("c", 600)])
    finish(new Map([["a", { x: 999, y: 999 }]]))
    expect(await done).toBe(false)
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 0, y: 0 })
  })

  it("offers to try again when it fails", async () => {
    let runs = 0
    const canvas = setup({
      layout: ({ nodes }) => {
        runs += 1
        if (runs === 1) throw new Error("Worker crashed")
        return new Map(nodes.map(({ id }) => [id, { x: 7, y: 7 }]))
      },
    })
    expect(await canvas.api.layout()).toBe(false)
    expect(canvas.state().notice).toMatchObject({ kind: "layout-failed" })
    canvas.state().notice?.retry?.()
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 7, y: 7 })
  })

  it("keeps a kit's own layout after every change to what's connected", () => {
    const canvas = setup({
      defaultEdges: [],
      kits: [
        defineCanvasKit({
          name: "row",
          layouts: [
            {
              id: "row",
              label: "Row",
              isAutomatic: true,
              engine: ({ nodes }) =>
                new Map(
                  nodes.map(({ id }, index) => [id, { x: index * 200, y: 0 }])
                ),
            },
          ],
        }),
      ],
    })
    canvas.api.addNodes([box("c", 55, 55)])
    expect(canvas.api.getNode("c")?.position).toEqual({ x: 400, y: 0 })
    canvas.api.undo()
    expect(canvas.api.getNodes().map(({ id }) => id)).toEqual(["a", "b"])
    // Dropping a node anywhere puts it back in line.
    drag(canvas, "a", { x: 40, y: 90 }, { x: 50, y: 90 })
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 0, y: 0 })
  })
})

describe("the clipboard", () => {
  it("pastes what was copied, and again further along", async () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a", "b"] })
    await canvas.api.copy()
    await canvas.api.paste()
    expect(canvas.state().nodes).toHaveLength(4)
    expect(canvas.state().edges).toHaveLength(2)
    expect(canvas.state().selection.nodeIds).toEqual(["new-1", "new-2"])
    canvas.api.undo()
    expect(canvas.state().nodes).toHaveLength(2)
  })

  it("goes to free space where a rule says things can't touch", async () => {
    const apart = defineCanvasKit({
      name: "apart",
      rules: [
        ({ nodes, graph }) =>
          graph.nodes.every(({ id, position }) =>
            nodes.every(
              (node) =>
                node.id === id ||
                Math.abs(node.position.x - position.x) >= 100 ||
                Math.abs(node.position.y - position.y) >= 40
            )
          ) || "They would touch.",
      ],
    })
    const canvas = setup({ kits: [apart] })
    canvas.api.select({ nodeIds: ["a"] })
    canvas.api.duplicate()
    expect(canvas.state().nodes).toHaveLength(3)
    await canvas.api.copy()
    await canvas.api.paste()
    expect(canvas.state().nodes).toHaveLength(4)
    expect(canvas.state().notice).toBeNull()
    expect(await canvas.api.paste({ x: 300, y: 0 })).toBe(false)
  })

  it("reads its own text back from the system as the nodes it copied", async () => {
    const written: string[] = []
    const canvas = setup({ nodeTypes: { own: () => null } })
    canvas.api.registerEngine(
      createEngine({ writeText: (text) => written.push(text) }).engine
    )
    const icon = () => "not JSON"
    canvas.api.addNodes([box("c", 0, 0, { type: "own", data: { icon } })])
    await canvas.api.copy()
    await canvas.api.pasteInput({ text: written[0] ?? "", files: [] })
    expect(canvas.state().nodes[3]?.data.icon).toBe(icon)
  })

  it("takes a copy from elsewhere only for kinds it can check", async () => {
    const from = setup({ nodeTypes: { own: () => null } })
    const written: string[] = []
    from.api.registerEngine(
      createEngine({ writeText: (text) => written.push(text) }).engine
    )
    from.api.select({ nodeIds: ["a"] })
    await from.api.copy()
    from.api.addNodes([box("c", 0, 0, { type: "own" })])
    await from.api.copy()

    const to = setup({ nodeTypes: { own: () => null } })
    const [plain = "", own = ""] = written
    expect(await to.api.pasteInput({ text: plain, files: [] })).toBe(true)
    expect(await to.api.pasteInput({ text: own, files: [] })).toBe(false)
    expect(to.state().nodes).toHaveLength(3)
  })

  it("asks the handlers about other text, then falls back to its own copy", async () => {
    const canvas = setup()
    const seen: string[] = []
    const stop = canvas.api.addPasteHandler(({ text }, api) => {
      seen.push(text)
      if (!text.startsWith("flowchart")) return false
      return api.addNodes([box("from-text")])
    })
    canvas.api.select({ nodeIds: ["a"] })
    await canvas.api.copy()
    expect(
      await canvas.api.pasteInput({ text: "flowchart LR", files: [] })
    ).toBe(true)
    expect(canvas.api.getNode("from-text")).toBeDefined()
    expect(await canvas.api.pasteInput({ text: "hello", files: [] })).toBe(true)
    expect(canvas.state().nodes).toHaveLength(4)
    stop()
    await canvas.api.pasteInput({ text: "flowchart LR", files: [] })
    expect(seen).toEqual(["flowchart LR", "hello"])
  })

  it("refuses values a kind can't hold, and says which", async () => {
    const canvas = setup({
      kits: [
        defineCanvasKit({
          name: "steps",
          nodes: [
            defineCanvasNode({
              type: "wait",
              label: "Wait",
              fields: [{ type: "number", name: "minutes", label: "Minutes" }],
            }),
          ],
        }),
      ],
    })
    const text = JSON.stringify({
      kind: "fabricator-canvas",
      version: 1,
      nodes: [box("x", 0, 0, { type: "wait", data: { minutes: "soon" } })],
      edges: [],
    })
    expect(await canvas.api.pasteInput({ text, files: [] })).toBe(false)
    expect(canvas.state().notice).toMatchObject({
      message: "Minutes has to be a number.",
    })
    expect(canvas.state().nodes).toHaveLength(2)
  })
})

describe("adding", () => {
  const steps = defineCanvasKit({
    name: "steps",
    nodes: [
      defineCanvasNode({
        type: "step",
        label: "Step",
        size: { width: 100, height: 40 },
        ports: [
          { kind: "target", side: "left", accepts: ["text"] },
          { kind: "source", side: "right", produces: "text" },
        ],
      }),
      defineCanvasNode({
        type: "image",
        label: "Image",
        ports: [{ kind: "target", side: "left", accepts: ["image"] }],
      }),
      defineCanvasNode({ type: "sticky", label: "Sticky" }),
    ],
  })
  const nodes = [
    box("a", 0, 0, { type: "step" }),
    box("b", 300, 0, { type: "step" }),
  ]

  it("offers a line only the kinds that fit it", () => {
    const canvas = setup({ kits: [steps], defaultNodes: nodes })
    const at = { x: 300, y: 100 }
    const from = { nodeId: "a", handleId: null, kind: "source" as const }
    expect(
      canvas.api.getInsertEntries({ from, at }).map(({ id }) => id)
    ).toEqual(["step"])
    expect(
      canvas.api.getInsertEntries({ edgeId: "a-b" }).map(({ id }) => id)
    ).toEqual(["step"])
    expect(canvas.api.canInsert("a-b")).toBe(true)
  })

  it("puts a kind at the end of a line, joined to it", () => {
    const canvas = setup({ kits: [steps], defaultNodes: nodes })
    const [entry] = canvas.api.getInsertEntries({ edgeId: "a-b" })
    const node = entry?.create({ x: 0, y: 0 })
    if (!node) throw new Error("No entry")
    canvas.api.insertNode(node, {
      from: { nodeId: "b", handleId: null, kind: "source" },
      at: { x: 500, y: 200 },
    })
    expect(canvas.api.getNode("new-1") ?? node).toMatchObject({
      type: "step",
    })
    expect(canvas.state().edges[1]).toMatchObject({
      source: "b",
      target: node.id,
    })
    expect(canvas.api.getNode(node.id)?.position).toEqual({ x: 500, y: 180 })
    canvas.api.undo()
    expect(canvas.state().edges).toHaveLength(1)
    expect(canvas.state().nodes).toHaveLength(2)
  })

  it("finds free space in view for what the library adds", () => {
    const canvas = setup({
      kits: [steps],
      defaultNodes: [box("a", 450, 280, { type: "step" })],
      defaultEdges: [],
    })
    canvas.api.registerEngine(createEngine().engine)
    const [entry] = canvas.state().library
    if (!entry) throw new Error("No entry")
    canvas.api.addLibraryItem(entry)
    canvas.api.addLibraryItem(entry)
    const rects = canvas.api
      .getNodes()
      .map(({ id }) => canvas.api.getNodeBounds(id))
    for (const [index, a] of rects.entries())
      for (const b of rects.slice(index + 1)) {
        if (!a || !b) throw new Error("No bounds")
        const isApart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y
        expect(isApart).toBe(true)
      }
  })
})

describe("parts inside a node", () => {
  type ListData = { items: string[] }
  const list = defineCanvasNode<ListData>({
    type: "list",
    label: "List",
    parts: {
      getName: (_data, id) => id,
      remove: (data, id) => ({
        items: data.items.filter((item) => item !== id),
      }),
      duplicate: (data, id, createId) => {
        const copy = `${id}-${createId()}`
        return {
          data: {
            items: data.items.flatMap((item) =>
              item === id ? [item, copy] : [item]
            ),
          },
          id: copy,
        }
      },
      move: (data, id, direction) => {
        const items = data.items.filter((item) => item !== id)
        const at = data.items.indexOf(id) + (direction === "up" ? -1 : 1)
        items.splice(Math.max(0, at), 0, id)
        return { items }
      },
      getNext: ({ items }, id, direction) =>
        id === null
          ? (items[0] ?? null)
          : (items[items.indexOf(id) + (direction === "down" ? 1 : -1)] ??
            null),
      getParent: () => null,
      copy: (_data, id) => id,
      paste: (data, id, copied, createId) => {
        const item = `${String(copied)}-${createId()}`
        return {
          data: {
            items: data.items.flatMap((other) =>
              other === id ? [other, item] : [other]
            ),
          },
          id: item,
        }
      },
    },
  })
  const start = () => {
    const canvas = setup({
      kits: [defineCanvasKit({ name: "lists", nodes: [list as never] })],
      defaultNodes: [
        box("l", 0, 0, { type: "list", data: { items: ["x", "y", "z"] } }),
      ],
      defaultEdges: [],
    })
    canvas.api.select({ nodeIds: ["l"], inner: { nodeId: "l", id: "y" } })
    const items = () => canvas.api.getNode("l")?.data.items
    return { ...canvas, items }
  }

  it("moves, copies and deletes the part, not the node", async () => {
    const { api, items, state } = start()
    api.handleKey(press("ArrowUp", { altKey: true }), { isMac: true })
    expect(items()).toEqual(["y", "x", "z"])
    api.duplicate()
    expect(items()).toEqual(["y", "y-new-1", "x", "z"])
    expect(state().selection.inner?.id).toBe("y-new-1")
    await api.copy()
    await api.paste()
    expect(items()).toEqual(["y", "y-new-1", "y-new-1-new-2", "x", "z"])
    api.handleKey(press("Backspace"), { isMac: true })
    expect(items()).toEqual(["y", "y-new-1", "x", "z"])
    expect(state().nodes).toHaveLength(1)
    expect(state().selection.inner?.id).toBe("x")
  })

  it("walks them with the arrows and lets go one step at a time", () => {
    const { api, state } = start()
    api.handleKey(press("ArrowDown"), { isMac: true })
    expect(state().selection.inner?.id).toBe("z")
    api.handleKey(press("Escape"), { isMac: true })
    expect(state().selection).toEqual({ nodeIds: ["l"], edgeIds: [] })
    api.handleKey(press("Escape"), { isMac: true })
    expect(state().selection.nodeIds).toEqual([])
  })
})

describe("keys", () => {
  const mac = { isMac: true }

  it("moves focus by place, picks with Space and opens with Enter", () => {
    const opened: string[] = []
    const canvas = setup({ onNodeOpen: ({ id }) => opened.push(id) })
    const { engine, focused } = createEngine()
    canvas.api.registerEngine(engine)
    canvas.api.handleKey(press("ArrowRight"), { ...mac, focusedId: "a" })
    expect(focused).toEqual(["b"])
    canvas.api.handleKey(press(" "), { ...mac, focusedId: "b" })
    expect(canvas.state().selection.nodeIds).toEqual(["b"])
    canvas.api.handleKey(press("Enter"), { ...mac, focusedId: "b" })
    expect(opened).toEqual(["b"])
  })

  it("acts on the focused node with nothing selected, except to delete", () => {
    const canvas = setup()
    const at = { ...mac, focusedId: "b" }
    canvas.api.handleKey(press("Backspace"), at)
    expect(canvas.state().nodes).toHaveLength(2)
    canvas.api.handleKey(press("d", { metaKey: true }), at)
    expect(canvas.state().nodes).toHaveLength(3)
    canvas.api.clearSelection()
    canvas.api.handleKey(press("z", { metaKey: true }), at)
    expect(canvas.state().nodes).toHaveLength(2)
    expect(canvas.state().selection.nodeIds).toEqual([])
  })

  it("leaves ⌘V to a platform with a paste event", async () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a"] })
    await canvas.api.copy()
    const key = press("v", { metaKey: true })
    expect(canvas.api.handleKey(key, { ...mac, hasPasteEvent: true })).toBe(
      false
    )
    expect(canvas.api.handleKey(key, mac)).toBe(true)
    await flush()
    expect(canvas.state().nodes).toHaveLength(3)
  })

  it("changes nothing on a canvas that's only viewed", () => {
    const canvas = setup({ mode: "view" })
    canvas.api.select({ nodeIds: ["a"] })
    for (const key of [
      press("Backspace"),
      press("d", { metaKey: true }),
      press("ArrowLeft", { altKey: true }),
    ])
      expect(canvas.api.handleKey(key, mac)).toBe(false)
    expect(canvas.state().nodes).toHaveLength(2)
    expect(canvas.api.handleKey(press("Escape"), mac)).toBe(true)
  })
})

describe("going to a node inside a folded group", () => {
  const nodes = [
    box("outer", 0, 0, { type: "group", collapsed: true }),
    box("inner", 0, 0, {
      type: "group",
      parentId: "outer",
      collapsed: true,
    }),
    box("a", 0, 0, { parentId: "inner" }),
    box("b", 300),
  ]

  it("opens every group around it first", async () => {
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
      run()
      return 0
    })
    const canvas = setup({ defaultNodes: nodes, defaultEdges: [] })
    const { engine, focused } = createEngine()
    canvas.api.registerEngine(engine)
    canvas.api.focusNode("a")
    expect(focused).toEqual(["a"])
    expect(canvas.state().nodes.some((node) => node.collapsed)).toBe(false)
    canvas.api.undo()
    expect(canvas.api.getNode("outer")?.collapsed).toBe(true)
    vi.unstubAllGlobals()
  })

  it("stops at the group where nothing can be changed", () => {
    const canvas = setup({
      defaultNodes: nodes,
      defaultEdges: [],
      mode: "view",
    })
    const { engine, focused } = createEngine()
    canvas.api.registerEngine(engine)
    canvas.api.focusNode("a")
    expect(focused).toEqual(["outer"])
    expect(canvas.api.getNode("outer")?.collapsed).toBe(true)
  })

  it("is passed over by the arrow keys", () => {
    const canvas = setup({ defaultNodes: nodes, defaultEdges: [] })
    const { engine, focused } = createEngine()
    canvas.api.registerEngine(engine)
    canvas.api.handleKey(press("ArrowLeft"), { isMac: true, focusedId: "b" })
    expect(focused).toEqual(["outer"])
  })
})

describe("tools", () => {
  const draw = defineCanvasKit({
    name: "draw",
    nodes: [defineCanvasNode({ type: "shape", label: "Shape", text: "text" })],
    tools: ["rectangle", "ellipse"].map((id, index): CanvasTool => ({
      id,
      label: id,
      gesture: "rect",
      group: "shapes",
      shortcut: index === 0 ? "r" : undefined,
      size: { width: 120, height: 60 },
      commit: ({ rect }, { api }) => {
        api.addNodes([
          {
            id: `${id}-1`,
            type: "shape",
            position: { x: rect.x, y: rect.y },
            width: rect.width,
            height: rect.height,
            data: { text: "" },
          },
        ])
      },
    })),
  })

  it("has none of its own without a kit that brings some", () => {
    expect(setup().state().tools).toEqual([])
    expect(
      setup({ kits: [draw] })
        .state()
        .tools.map(({ id }) => id)
    ).toEqual(["select", "hand", "rectangle", "ellipse"])
  })

  it("places its usual size in free space with Enter, then lets go", () => {
    const canvas = setup({ kits: [draw] })
    canvas.api.registerEngine(createEngine().engine)
    expect(canvas.api.handleKey(press("r"), { isMac: true })).toBe(true)
    expect(canvas.state().tool).toBe("rectangle")
    canvas.api.handleKey(press("Enter"), { isMac: true, focusedId: "a" })
    expect(canvas.api.getNode("rectangle-1")).toMatchObject({
      width: 120,
      height: 60,
    })
    expect(canvas.state().tool).toBe("select")
    expect(canvas.state().selection.nodeIds).toEqual(["rectangle-1"])
  })

  it("gives a group's key the tool used last, and stays when asked", () => {
    const canvas = setup({ kits: [draw] })
    canvas.api.setTool("ellipse")
    canvas.api.setTool("select")
    canvas.api.handleKey(press("r"), { isMac: true })
    expect(canvas.state().tool).toBe("ellipse")
    canvas.api.handleKey(press("r"), { isMac: true })
    expect(canvas.state().isToolKept).toBe(true)
    canvas.api.commitTool({
      rect: { x: 0, y: 0, width: 50, height: 50 },
      isDragged: true,
    })
    expect(canvas.state().tool).toBe("ellipse")
    canvas.api.handleKey(press("Escape"), { isMac: true })
    expect(canvas.state().tool).toBe("select")
  })
})

describe("picking several by touch", () => {
  const draw = defineCanvasKit({
    name: "draw",
    tools: [{ id: "box", label: "Box", gesture: "rect", commit: () => {} }],
  })

  it("puts a tool down, and a tool ends it", () => {
    const canvas = setup({ kits: [draw] })
    canvas.api.setTool("box")
    canvas.api.setSelecting(true)
    expect(canvas.state().tool).toBe("select")
    canvas.api.select({ nodeIds: ["a"] })
    canvas.api.setTool("box")
    expect(canvas.state().isSelecting).toBe(false)
    expect(canvas.state().selection.nodeIds).toEqual([])
  })

  it("ends with nothing selected, by Done or by Escape", () => {
    const canvas = setup()
    canvas.api.setSelecting(true)
    canvas.api.select({ nodeIds: ["a", "b"] })
    canvas.api.setSelecting(false)
    expect(canvas.state().selection.nodeIds).toEqual([])
    canvas.api.setSelecting(true)
    canvas.api.select({ nodeIds: ["a"] })
    canvas.api.handleKey(press("Escape"), { isMac: true })
    expect(canvas.state().isSelecting).toBe(true)
    canvas.api.handleKey(press("Escape"), { isMac: true })
    expect(canvas.state().isSelecting).toBe(false)
  })
})

describe("a tool's gesture", () => {
  const erase = vi.fn()
  const put = vi.fn()
  const eraser = defineCanvasKit({
    name: "erase",
    tools: [
      {
        id: "erase",
        label: "Eraser",
        gesture: "stroke",
        isKept: true,
        update: ({ points }, { api }) => {
          erase(points.length)
          const marks = new Map([["a", "removed" as const]])
          api.setDraft({ nodes: [], edges: [], marks })
        },
        commit: (_, { api }) => {
          api.setDraft(null)
          api.deleteElements({ nodeIds: ["a"] })
        },
        cancel: ({ api }) => {
          put()
          api.setDraft(null)
        },
      },
    ],
  })

  it("shows what it will do as it grows, and puts it back on a cancel", () => {
    const canvas = setup({ kits: [eraser], defaultTool: "erase" })
    const stroke = { points: [{ x: 0, y: 0 }], isPen: false }
    canvas.api.updateTool(stroke)
    expect(erase).toHaveBeenCalledWith(1)
    expect(canvas.state().draft?.marks.get("a")).toBe("removed")
    canvas.api.cancelTool()
    expect(put).toHaveBeenCalledTimes(1)
    expect(canvas.state().draft).toBeNull()
    expect(canvas.api.getNode("a")).toBeDefined()
    expect(canvas.state().tool).toBe("erase")

    canvas.api.updateTool(stroke)
    canvas.api.commitTool(stroke)
    expect(canvas.api.getNode("a")).toBeUndefined()
    canvas.api.undo()
    expect(canvas.api.getNode("a")).toBeDefined()
  })
})

describe("dragging over a container", () => {
  it("names the one a drop would land in, until it lands", () => {
    const canvas = setup({
      defaultNodes: [
        box("frame", 400, 0, { type: "group", width: 300, height: 300 }),
        box("a"),
      ],
      defaultEdges: [],
    })
    drag(canvas, "a", { x: 100, y: 0 }, { x: 110, y: 0 })
    expect(canvas.state().dropTarget).toBeNull()
    const over = { type: "position", position: { x: 450, y: 60 } } as const
    canvas.api.applyNodeChanges([{ id: "a", ...over, dragging: true }])
    expect(canvas.state().dropTarget).toBe("frame")
    canvas.api.applyNodeChanges([{ id: "a", ...over, dragging: false }])
    expect(canvas.state().dropTarget).toBeNull()
    expect(canvas.api.getNode("a")?.parentId).toBe("frame")
    // Moving about inside it says nothing: it's already there.
    canvas.api.applyNodeChanges([
      { id: "a", type: "position", position: { x: 80, y: 80 }, dragging: true },
    ])
    expect(canvas.state().dropTarget).toBeNull()
  })

  it("forgets it when the drag is called off", () => {
    const canvas = setup({
      defaultNodes: [
        box("frame", 400, 0, { type: "group", width: 300, height: 300 }),
        box("a"),
      ],
      defaultEdges: [],
    })
    canvas.api.applyNodeChanges([
      { id: "a", type: "position", position: { x: 450, y: 9 }, dragging: true },
    ])
    expect(canvas.state().dropTarget).toBe("frame")
    canvas.api.handleKey(press("Escape"), { isMac: true })
    expect(canvas.state().dropTarget).toBeNull()
    expect(canvas.api.getNode("a")?.position).toEqual({ x: 0, y: 0 })
  })
})

describe("what an engine offers", () => {
  it("passes on every move of the view, from whichever engine is there", () => {
    const canvas = setup()
    const heard = vi.fn()
    const stop = canvas.api.subscribeToViewport(heard)
    const listeners = new Set<() => void>()
    const { engine } = createEngine({
      subscribeToViewport: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    })
    canvas.api.registerEngine(engine)
    heard.mockClear()
    for (const listener of listeners) listener()
    expect(heard).toHaveBeenCalledTimes(1)
    stop()
    for (const listener of [...listeners]) listener()
    expect(heard).toHaveBeenCalledTimes(1)
    canvas.api.registerEngine(null)
    expect(listeners.size).toBe(0)
  })

  it("says how the app's own lines look, over what the kits say", () => {
    const kit = defineCanvasKit({
      name: "steps",
      edgeDefaults: { type: "smoothstep", animated: true },
    })
    const canvas = setup({ kits: [kit], edgeDefaults: { type: "straight" } })
    expect(canvas.api.getEdgeDefaults()).toMatchObject({
      type: "straight",
      animated: true,
    })
  })

  it("knows whether anything here takes a file", () => {
    const canvas = setup()
    expect(canvas.api.acceptsFiles()).toBe(false)
    const stop = canvas.api.addPasteHandler(() => true)
    expect(canvas.api.acceptsFiles()).toBe(true)
    stop()
    expect(canvas.api.acceptsFiles()).toBe(false)
  })

  it("knows whether anyone has read it yet", () => {
    const handle = createCanvasController({ defaultNodes: [box("a")] })
    expect(handle.isRead()).toBe(false)
    const stop = handle.store.subscribe(() => {})
    expect(handle.isRead()).toBe(true)
    stop()
  })
})

describe("editing text in place", () => {
  it("writes the kind's own field, once, and nothing when left as it was", () => {
    const canvas = setup({
      defaultNodes: [
        {
          id: "n",
          type: "note",
          position: { x: 0, y: 0 },
          data: { text: "Hi" },
        },
      ],
      defaultEdges: [],
    })
    canvas.api.openNode("n")
    expect(canvas.state().editing).toEqual({
      nodeId: "n",
      field: "text",
      value: "Hi",
    })
    canvas.api.stopEditing("Hi")
    expect(canvas.state().canUndo).toBe(false)
    canvas.api.startEditing("n")
    canvas.api.stopEditing("Hello")
    expect(canvas.api.getNode("n")?.data.text).toBe("Hello")
    expect(canvas.state().editing).toBeNull()
  })

  it("isn't offered on a locked node or one it doesn't know", () => {
    const canvas = setup({
      defaultNodes: [
        box("a", 0, 0, { locked: true }),
        box("b", 0, 0, { type: "?" }),
      ],
    })
    canvas.api.startEditing("a")
    canvas.api.startEditing("b")
    expect(canvas.state().editing).toBeNull()
    canvas.api.select({ nodeIds: ["a"] })
    canvas.api.deleteSelection()
    expect(canvas.state().nodes).toHaveLength(2)
  })
})

describe("opening a node", () => {
  const plain = defineCanvasNode({ type: "plain", label: "Plain", data: {} })
  const kits = [defineCanvasKit({ name: "test", nodes: [plain] })]
  const defaultNodes = [
    box("words", 0, 0, { type: "note", data: { text: "Hi" } }),
    box("plain", 0, 0, { type: "plain" }),
  ]

  it("edits words, then asks the app, then the inspector", () => {
    const opened: string[] = []
    const canvas = setup({ kits, defaultNodes, defaultEdges: [] })
    expect(canvas.api.getOpenAction("words")).toBe("text")
    expect(canvas.api.getOpenAction("plain")).toBeNull()
    const stop = canvas.api.registerInspector({
      kind: "panel",
      open: () => opened.push(canvas.state().selection.nodeIds.join()),
    })
    expect(canvas.api.getOpenAction("plain")).toBe("inspector")
    canvas.api.openNode("plain")
    expect(opened).toEqual(["plain"])
    stop()
    expect(canvas.api.openInspector()).toBe(false)
    expect(canvas.state().inspector).toBeNull()
  })

  it("leaves it to an app that opens its own", () => {
    const onNodeOpen = vi.fn()
    const canvas = setup({ kits, defaultNodes, defaultEdges: [], onNodeOpen })
    canvas.api.registerInspector({ kind: "panel", open: () => {} })
    expect(canvas.api.getOpenAction("plain")).toBe("app")
    canvas.api.openNode("plain")
    expect(onNodeOpen).toHaveBeenCalledOnce()
  })

  it("offers Change only while the inspector is a sheet", () => {
    const canvas = setup()
    const open = vi.fn()
    canvas.api.select({ nodeIds: ["a"] })
    canvas.api.runCommand("inspect")
    const stop = canvas.api.registerInspector({ kind: "panel", open })
    canvas.api.runCommand("inspect")
    expect(open).not.toHaveBeenCalled()
    stop()
    canvas.api.registerInspector({ kind: "sheet", open })
    canvas.api.runCommand("inspect")
    expect(open).toHaveBeenCalledOnce()
  })
})

describe("a kit's lines", () => {
  const join = (source: string, target: string) => ({
    source,
    target,
    sourceHandle: null,
    targetHandle: null,
  })
  const kits = [
    defineCanvasKit({
      name: "test",
      nodes: [
        defineCanvasNode({
          type: "table",
          label: "Table",
          data: {},
          edge: "relation",
        }),
        defineCanvasNode({ type: "shape", label: "Shape", data: {} }),
      ],
      edges: [
        {
          type: "relation",
          label: "Relation",
          defaults: { markers: { end: "one" } },
        },
      ],
      edgeDefaults: { type: "smoothstep", line: { dash: "dashed" } },
    }),
  ]
  const defaultNodes = [
    box("t1", 0, 0, { type: "table" }),
    box("t2", 300, 0, { type: "table" }),
    box("s", 600, 0, { type: "shape" }),
  ]

  it("joins two of a kind with the line of that kind", () => {
    const canvas = setup({ kits, defaultNodes, defaultEdges: [] })
    canvas.api.connect(join("t1", "t2"))
    canvas.api.connect(join("t2", "s"))
    const [relation, plain] = canvas.state().edges
    expect(relation).toMatchObject({
      type: "relation",
      markers: { end: "one" },
    })
    expect(relation?.line).toBeUndefined()
    expect(plain).toMatchObject({
      type: "smoothstep",
      line: { dash: "dashed" },
    })
  })

  it("lets the app have the last word", () => {
    const canvas = setup({
      kits,
      defaultNodes,
      defaultEdges: [],
      edgeDefaults: { type: "straight" },
    })
    canvas.api.connect(join("t1", "t2"))
    expect(canvas.state().edges[0]?.type).toBe("straight")
  })
})

describe("the + on a line", () => {
  it("shows while something in the library fits, and follows the library", () => {
    const canvas = setup()
    expect(canvas.api.canInsert("a-b")).toBe(false)
    const middle = defineCanvasNode({
      type: "middle",
      label: "Middle",
      data: {},
      ports: [
        { kind: "target", side: "top" },
        { kind: "source", side: "bottom" },
      ],
    })
    canvas.api.registerKit(defineCanvasKit({ name: "more", nodes: [middle] }))
    expect(canvas.api.canInsert("a-b")).toBe(true)
    expect(canvas.api.canInsert("missing")).toBe(false)
  })

  it("belongs to an app that inserts by itself", () => {
    const onEdgeInsert = vi.fn()
    const canvas = setup({ onEdgeInsert })
    expect(canvas.state().hasOwnInsert).toBe(true)
    expect(canvas.api.canInsert("a-b")).toBe(true)
    canvas.api.openInsert({ edgeId: "a-b" })
    expect(onEdgeInsert).toHaveBeenCalledOnce()
    expect(canvas.state().overlay).toBeNull()
  })
})

describe("options given beside a controller", () => {
  it("names the one that belongs to the controller", () => {
    const canvas = setup()
    expect(() => canvas.setHostOptions({ defaultNodes: [] })).toThrow(
      /`defaultNodes` to useCanvasController/
    )
  })
})

describe("reading one node", () => {
  it("wakes a node's own reader and the ones that mention it", () => {
    const canvas = setup({
      defaultNodes: [box("a"), box("b", 300), box("c", 600)],
    })
    const heard: string[] = []
    for (const id of ["a", "b", "c"]) {
      canvas.api.getNodeMeta(id)
      canvas.api.subscribeToNode(id, () => heard.push(id))
    }
    canvas.api.updateNode("c", { status: "running" })
    expect(heard).toEqual(["c"])
    heard.length = 0
    canvas.api.updateNodeData("a", { title: "First" })
    expect(heard).toEqual(["a", "b"])
    heard.length = 0
    drag(canvas, "b", { x: 10, y: 0 }, { x: 20, y: 0 })
    expect(heard).toEqual([])
  })
})

// The types an app gives its own nodes come back out of the same calls.
type Prompt = CanvasNode<{ prompt: string }, "prompt">
function readsOwnTypes(controller: CanvasController<Prompt>) {
  const text: string | undefined = controller.getNode("a")?.data.prompt
  controller.updateNodeData("a", { prompt: "Hello" })
  // A part takes any canvas's controller.
  const plain: CanvasController = controller
  return [text, plain]
}
describe("types", () => {
  it("fits a part made for any canvas", () => {
    expect(typeof readsOwnTypes).toBe("function")
  })
})

describe("the view and the minimap", () => {
  const map = {
    position: "bottom-end" as const,
    rect: { x: 850, y: 500, width: 140, height: 90 },
    isMap: true,
  }
  const view = (insets: { right: number }) => ({
    x: 0 - insets.right,
    y: 0,
    zoom: 1,
  })

  it("gives the map no room while nothing would lie under it", () => {
    const canvas = setup({ defaultNodes: [box("a", 0, 0)] })
    canvas.api.registerEngine(createEngine().engine)
    canvas.api.registerPanel(() => map)
    expect(canvas.api.getInsets().right).toBe(0)
    expect(canvas.api.getClearView(view)).toEqual({ x: 0, y: 0, zoom: 1 })
  })

  it("fits again beside it when a node would", () => {
    const canvas = setup({ defaultNodes: [box("a", 860, 520)] })
    canvas.api.registerEngine(createEngine().engine)
    canvas.api.registerPanel(() => map)
    expect(canvas.api.getClearView(view)).toEqual({ x: -150, y: 0, zoom: 1 })
  })
})

describe("nodes nothing has drawn yet", () => {
  const plain = (id: string, y: number): CanvasNode => ({
    id,
    position: { x: 0, y },
    data: { title: id },
  })

  it("puts one on their line without covering either", () => {
    const canvas = setup({
      defaultNodes: [plain("a", 0), plain("b", 100)],
      defaultEdges: [line("a", "b")],
    })
    canvas.api.insertNode(plain("new", 0), { edgeId: "a-b" })
    const y = (id: string) => canvas.api.getNode(id)?.position.y ?? 0
    // A card nobody measured counts as 76 high.
    expect(y("new")).toBeGreaterThanOrEqual(y("a") + 76)
    expect(y("b")).toBeGreaterThanOrEqual(y("new") + 76)
    expect(canvas.api.getNode("new")?.position.x).toBe(0)
  })
})
