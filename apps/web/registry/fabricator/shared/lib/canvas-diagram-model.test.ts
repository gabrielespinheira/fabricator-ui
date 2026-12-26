import { describe, expect, it } from "vitest"

import { type CanvasKeyPress } from "./canvas-command-model"
import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import {
  addDiagramTopic,
  createDiagramKit,
  DIAGRAM_SHAPES,
  type DiagramKitOptions,
  getBranchIds,
  getDiagramShape,
} from "./canvas-diagram-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"
import { getOutlinePolygon } from "./canvas-outline"

const Nothing = () => null
const kit = (options?: DiagramKitOptions) =>
  createDiagramKit(
    {
      components: {
        text: Nothing,
        lane: Nothing,
        table: Nothing,
        topic: Nothing,
        icon: Nothing,
      },
      icons: {
        shapes: null,
        text: null,
        note: null,
        frame: null,
        lane: null,
        table: null,
        topic: null,
        system: null,
        connector: null,
        addRow: null,
        addTopic: null,
        addSibling: null,
        line: null,
        ends: null,
        relation: null,
        branch: null,
      },
      getShapeIcon: () => null,
      getSystemIcon: () => null,
    },
    options
  )

const node = (
  id: string,
  type: string,
  x: number,
  y: number,
  extra: Partial<CanvasNode> = {}
): CanvasNode => ({
  id,
  type,
  position: { x, y },
  data: { text: id },
  measured: { width: 100, height: 40 },
  ...extra,
})

function setup(options: CanvasControllerOptions = {}) {
  let nextId = 0
  const { api, store } = createCanvasController({
    kits: [kit()],
    createId: () => `new-${(nextId += 1)}`,
    ...options,
  })
  return { api, state: () => store.get() }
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
const mac = { isMac: true }

describe("shapes", () => {
  it("draws every shape inside its box at any size", () => {
    for (const shape of DIAGRAM_SHAPES)
      for (const size of [
        { width: 48, height: 32 },
        { width: 144, height: 60 },
        { width: 60, height: 480 },
        { width: 1200, height: 90 },
      ]) {
        const { path, hit, detail } = getDiagramShape(shape, size)
        expect(`${path}${detail ?? ""}`).not.toContain("NaN")
        const polygon = getOutlinePolygon(hit ?? path)
        expect(polygon.length).toBeGreaterThan(0)
        for (const { x, y } of polygon.flat()) {
          // A curve may bow out a little past its box, never more.
          const slack = Math.max(size.width, size.height) * 0.05
          expect(x).toBeGreaterThanOrEqual(-slack)
          expect(y).toBeGreaterThanOrEqual(-slack)
          expect(x).toBeLessThanOrEqual(size.width + slack)
          expect(y).toBeLessThanOrEqual(size.height + slack)
        }
      }
  })

  it("draws one at a press or a drag, and starts its words", () => {
    const { api, state } = setup()
    api.setTool("diamond")
    api.commitTool({
      rect: { x: 10.4, y: 20, width: 144, height: 60 },
      isDragged: false,
    })
    expect(state().nodes[0]).toMatchObject({
      type: "diamond",
      position: { x: 10, y: 20 },
    })
    // Nobody has sized it, so its words may.
    expect(state().nodes[0]?.width).toBeUndefined()
    expect(state().editing?.nodeId).toBe("new-1")
    expect(state().tool).toBe("select")
    api.stopEditing("Ready?")
    api.setTool("rectangle")
    api.commitTool({
      rect: { x: 0, y: 0, width: 300, height: 200 },
      isDragged: true,
    })
    expect(state().nodes[1]).toMatchObject({ width: 300, height: 200 })
    api.undo()
    expect(state().nodes).toHaveLength(1)
  })

  it("changes one into another, keeping its words and its lines", () => {
    const { api, state } = setup({
      defaultNodes: [node("a", "rectangle", 0, 0), node("b", "pill", 300, 0)],
      defaultEdges: [{ id: "1", source: "a", target: "b" }],
    })
    api.select({ nodeIds: ["a", "b"] })
    expect(api.runCommand("change-shape-cylinder")).toBe(true)
    expect(state().nodes.map(({ type }) => type)).toEqual([
      "cylinder",
      "cylinder",
    ])
    expect(state().nodes[0]?.data).toEqual({ text: "a" })
    expect(state().edges).toHaveLength(1)
    api.undo()
    expect(state().nodes.map(({ type }) => type)).toEqual(["rectangle", "pill"])
  })
})

describe("words", () => {
  it("leaves nothing behind when no words were written", () => {
    const { api, state } = setup()
    api.setTool("text")
    api.commitTool({
      point: { x: 0, y: 0 },
      rect: { x: 0, y: 0, width: 120, height: 32 },
    })
    expect(state().editing?.nodeId).toBe("new-1")
    api.stopEditing("")
    expect(state().nodes).toEqual([])
    expect(state().canUndo).toBe(false)
  })

  it("keeps an empty shape, which is still a shape", () => {
    const { api, state } = setup()
    api.addNodes([node("a", "rectangle", 0, 0)])
    api.startEditing("a")
    api.stopEditing("")
    expect(state().nodes).toHaveLength(1)
  })
})

describe("frames", () => {
  it("takes in what it was drawn around, in one step", () => {
    const { api, state } = setup({
      defaultNodes: [
        node("in", "rectangle", 50, 50),
        node("half", "rectangle", 280, 50),
        node("out", "rectangle", 500, 50),
      ],
    })
    api.setTool("frame")
    api.commitTool({
      rect: { x: 0, y: 0, width: 320, height: 240 },
      isDragged: true,
    })
    const getParent = (id: string) => api.getNode(id)?.parentId
    expect(getParent("in")).toBe("new-1")
    expect(getParent("half")).toBeUndefined()
    expect(getParent("out")).toBeUndefined()
    expect(api.getNodeBounds("in")).toMatchObject({ x: 50, y: 50 })
    api.stopEditing("Checkout")
    api.undo()
    api.undo()
    expect(state().nodes.map(({ id }) => id)).toEqual(["in", "half", "out"])
    expect(getParent("in")).toBeUndefined()
  })
})

describe("tables", () => {
  const rows = [
    { id: "id", name: "id", type: "uuid", key: "primary" },
    { id: "email", name: "email", type: "text" },
  ]
  const tables = (extra: CanvasControllerOptions = {}) =>
    setup({
      defaultNodes: [
        node("user", "table", 0, 0, { data: { title: "user", rows } }),
        node("order", "table", 400, 0, {
          data: {
            title: "order",
            rows: [{ id: "user", name: "user_id", type: "uuid" }],
          },
        }),
      ],
      ...extra,
    })
  const getNames = (value: unknown) =>
    (value as { rows: { name: string }[] }).rows.map(({ name }) => name)

  it("adds a field after the one selected, and selects it", () => {
    const { api, state } = tables()
    api.select({ nodeIds: ["user"], inner: { nodeId: "user", id: "id" } })
    api.runCommand("add-row")
    expect(getNames(api.getNode("user")?.data)).toEqual(["id", "", "email"])
    expect(state().selection.inner).toEqual({ nodeId: "user", id: "new-1" })
  })

  it("walks, moves and deletes fields from the keyboard", () => {
    const { api, state } = tables()
    api.select({ nodeIds: ["user"] })
    api.handleKey(press("Enter"), { ...mac, focusedId: "user" })
    expect(state().selection.inner?.id).toBe("id")
    api.handleKey(press("ArrowDown", { altKey: true }), mac)
    expect(getNames(api.getNode("user")?.data)).toEqual(["email", "id"])
    // Past the end it stays where it is.
    api.handleKey(press("ArrowDown", { altKey: true }), mac)
    expect(getNames(api.getNode("user")?.data)).toEqual(["email", "id"])
    api.handleKey(press("Backspace"), mac)
    expect(getNames(api.getNode("user")?.data)).toEqual(["email"])
    expect(state().nodes).toHaveLength(2)
  })

  it("joins two tables with a relation, and a table to a note with an arrow", () => {
    const { api, state } = tables()
    api.addNodes([node("note", "note", 0, 300)])
    api.connect({
      source: "order",
      sourceHandle: "user",
      target: "user",
      targetHandle: "id",
    })
    api.connect({
      source: "user",
      sourceHandle: "id",
      target: "note",
      targetHandle: null,
    })
    expect(state().edges[0]).toMatchObject({
      type: "relation",
      markers: { start: "many", end: "one" },
    })
    expect(state().edges[1]).toMatchObject({
      type: "orthogonal",
      markers: { end: "arrow" },
    })
  })

  it("draws whatever an app loads, rows or not", () => {
    const { api } = tables({
      defaultNodes: [
        node("x", "table", 0, 0, { data: { title: "x", rows: "none" } }),
      ],
    })
    expect(() => api.getHandles("x")).not.toThrow()
    api.select({ nodeIds: ["x"] })
    api.runCommand("add-row")
    expect(getNames(api.getNode("x")?.data)).toEqual([""])
  })
})

describe("mind maps", () => {
  const map = () =>
    setup({ defaultNodes: [node("root", "topic", 0, 0)], defaultEdges: [] })
  const middle = (
    api: ReturnType<typeof map>["api"],
    id: string,
    axis: "x" | "y"
  ) => {
    const box = api.getNodeBounds(id)
    if (!box) throw new Error(`No ${id}`)
    return axis === "x" ? box.x + box.width / 2 : box.y + box.height / 2
  }

  it("shares branches between both sides, each with a colour", () => {
    const { api, state } = map()
    const ids = [1, 2, 3, 4].map(() => addDiagramTopic(api, "root") ?? "")
    const sides = ids.map((id) =>
      middle(api, id, "x") > middle(api, "root", "x") ? "right" : "left"
    )
    expect(sides).toEqual(["right", "left", "right", "left"])
    const colors = ids.map((id) => api.getNode(id)?.color)
    expect(new Set(colors).size).toBe(4)
    expect(state().edges.every(({ type }) => type === "branch")).toBe(true)
    expect(state().edges.map(({ line }) => line?.color)).toEqual(colors)
  })

  it("adds under it with Tab and beside it with Enter, in order", () => {
    const { api, state } = map()
    api.select({ nodeIds: ["root"] })
    api.handleKey(press("Tab"), { ...mac, focusedId: "root" })
    const first = state().selection.nodeIds[0] ?? ""
    expect(state().editing?.nodeId).toBe(first)
    api.stopEditing("First")
    api.handleKey(press("Tab"), { ...mac, focusedId: first })
    const child = state().selection.nodeIds[0] ?? ""
    api.stopEditing("Child")
    api.handleKey(press("Enter"), { ...mac, focusedId: child })
    const second = state().selection.nodeIds[0] ?? ""
    api.stopEditing("Second child")
    expect(
      state()
        .edges.filter(({ source }) => source === first)
        .map(({ target }) => target)
    ).toEqual([child, second])
    expect(middle(api, second, "y")).toBeGreaterThan(middle(api, child, "y"))
    // The whole branch keeps its first topic's colour.
    expect(api.getNode(second)?.color).toBe(api.getNode(first)?.color)
  })

  it("adds between two topics after the one it was asked from", () => {
    const { api } = map()
    const parent = addDiagramTopic(api, "root") ?? ""
    const a = addDiagramTopic(api, parent) ?? ""
    const b = addDiagramTopic(api, parent) ?? ""
    const between = addDiagramTopic(api, parent, a) ?? ""
    const order = [a, between, b].map((id) => middle(api, id, "y"))
    expect(order).toEqual([...order].sort((one, two) => one - two))
  })

  it("deletes a topic with its branch in one step", () => {
    const { api, state } = map()
    const parent = addDiagramTopic(api, "root") ?? ""
    addDiagramTopic(api, parent)
    addDiagramTopic(api, parent)
    api.stopEditing()
    api.select({ nodeIds: [parent] })
    api.handleKey(press("Backspace"), { ...mac, focusedId: parent })
    expect(state().nodes.map(({ id }) => id)).toEqual(["root"])
    api.undo()
    expect(state().nodes).toHaveLength(4)
    expect(state().edges).toHaveLength(3)
  })

  it("follows a branch once, also when it loops", () => {
    const edge = (source: string, target: string): CanvasEdge => ({
      id: `${source}${target}`,
      source,
      target,
    })
    expect(
      getBranchIds([edge("a", "b"), edge("b", "c"), edge("c", "a")], "a")
    ).toEqual(["a", "b", "c"])
  })

  it("doesn't count what a measured size moves as a step", () => {
    const { api, state } = setup({
      defaultNodes: [
        node("root", "topic", 0, 0, { measured: undefined }),
        node("a", "topic", 900, 400, { measured: undefined }),
      ],
      defaultEdges: [{ id: "1", source: "root", target: "a", type: "branch" }],
    })
    api.applyNodeChanges(
      ["root", "a"].map((id) => ({
        id,
        type: "dimensions",
        dimensions: { width: 100, height: 40 },
      }))
    )
    expect(api.getNode("a")?.position).toEqual({ x: 156, y: 0 })
    expect(state().canUndo).toBe(false)
    expect(state().glide).toBe(0)
  })
})

describe("lines", () => {
  it("restyles plain ones and leaves a relation's ends alone", () => {
    const { api, state } = setup({
      defaultNodes: [node("a", "rectangle", 0, 0), node("b", "pill", 300, 0)],
      defaultEdges: [
        { id: "plain", source: "a", target: "b" },
        { id: "relation", source: "b", target: "a", type: "relation" },
      ],
    })
    api.select({ edgeIds: ["plain"] })
    api.runCommand("line-dashed")
    api.runCommand("ends-both")
    expect(state().edges[0]).toMatchObject({
      line: { dash: "dashed" },
      markers: { start: "arrow", end: "arrow" },
    })
    api.select({ edgeIds: ["relation"] })
    expect(api.runCommand("ends-both")).toBe(false)
  })

  it("draws a connector between two shapes, and nothing into the open", () => {
    const { api, state } = setup({
      defaultNodes: [node("a", "rectangle", 0, 0), node("b", "text", 300, 0)],
    })
    api.setTool("line")
    api.commitTool({
      from: { point: { x: 100, y: 20 }, nodeId: "a" },
      to: { point: { x: 220, y: 20 } },
    })
    expect(state().edges).toEqual([])
    api.setTool("line")
    api.commitTool({
      from: { point: { x: 100, y: 20 }, nodeId: "a" },
      to: { point: { x: 300, y: 20 }, nodeId: "b" },
    })
    expect(state().edges[0]).toMatchObject({ source: "a", target: "b" })
  })
})

describe("options", () => {
  it("leaves out what it's told to, and takes other words", () => {
    const { api, state } = setup({
      kits: [
        kit({
          labels: { note: "Zettel" },
          exclude: ["lane", "frame", "relation"],
        }),
      ],
    })
    expect(api.getKind("lane")).toBeUndefined()
    expect(api.getKind("note")?.label).toBe("Zettel")
    expect(state().tools.some(({ id }) => id === "frame")).toBe(false)
    expect(state().kit.edges.has("relation")).toBe(false)
  })
})
