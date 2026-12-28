import { describe, expect, it } from "vitest"

import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import {
  applyInspection,
  CANVAS_INSPECTOR_LABELS,
  type CanvasInspection,
  getInspection,
  getInspectionSources,
} from "./canvas-inspector-model"
import { defineCanvasKit, defineCanvasNode } from "./canvas-kit-model"
import { type CanvasNode } from "./canvas-model"
import { MIXED } from "./controls-model"

type Row = { id: string; name: string }

const step = defineCanvasNode({
  type: "step",
  label: "Step",
  data: { title: "", level: "low" },
  text: "title",
  isColorable: true,
  resize: { minWidth: 80, minHeight: 40 },
  fields: [
    { type: "text", name: "title", label: "Title" },
    {
      type: "select",
      name: "level",
      label: "Level",
      options: ["low", "high"],
    },
  ],
})
const gate = defineCanvasNode({
  type: "gate",
  label: "Gate",
  data: { name: "", level: "low" },
  isColorable: true,
  fields: [
    { type: "text", name: "name", label: "Name" },
    {
      type: "select",
      name: "level",
      label: "Level",
      options: ["low", "high"],
    },
  ],
})
const list = defineCanvasNode({
  type: "list",
  label: "List",
  data: { rows: [] as Row[] },
  parts: {
    getName: (data, id) => data.rows.find((row) => row.id === id)?.name ?? "",
    getFields: () => [{ type: "text", name: "name", label: "Name" }],
    getValues: (data, id) => data.rows.find((row) => row.id === id) ?? null,
    setValues: (data, id, values) => ({
      ...data,
      rows: data.rows.map((row) =>
        row.id === id ? { ...row, ...values } : row
      ),
    }),
  },
})
const kit = defineCanvasKit({ name: "test", nodes: [step, gate, list] })

const node = (
  id: string,
  type: string,
  data: Record<string, unknown>,
  extra: Partial<CanvasNode> = {}
): CanvasNode => ({
  id,
  type,
  position: { x: 0, y: 0 },
  data,
  measured: { width: 120, height: 48.4 },
  ...extra,
})

function setup(options: CanvasControllerOptions = {}) {
  const { api, store } = createCanvasController({
    kits: [kit],
    defaultNodes: [
      node("a", "step", { title: "Ask Mira", level: "low" }, { color: "blue" }),
      node("b", "step", { title: "Wait", level: "high" }),
      node("c", "gate", { name: "Over 500", level: "low" }),
      node("d", "list", { rows: [{ id: "r1", name: "Total" }] }),
    ],
    defaultEdges: [{ id: "a-b", source: "a", target: "b" }],
    ...options,
  })
  const look = (hasLineStyles = true) =>
    getInspection(store.get(), {
      labels: store.get().labels,
      words: CANVAS_INSPECTOR_LABELS,
      renderColor: () => null,
      hasLineStyles,
    })
  /** A change to one row, as the controls report it. */
  const change = (name: string, value: unknown, edit = 0) => {
    const inspection = look()
    if (!inspection) throw new Error("Nothing is selected")
    const [field = name] = name.split(".")
    applyInspection(
      api,
      inspection,
      { name, values: { ...inspection.values, [field]: value } },
      edit
    )
  }
  return { api, look, change, state: () => store.get() }
}

const names = (inspection: CanvasInspection | null) =>
  inspection?.fields.map((field) => ("name" in field ? field.name : field.type))

describe("what the inspector shows", () => {
  it("is nothing without a selection", () => {
    expect(setup().look()).toBeNull()
  })

  it("is a node's fields, its colour and its size", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a"] })
    const shown = canvas.look()
    expect(shown).toMatchObject({
      kind: "node",
      title: "Ask Mira",
      description: "Step",
      values: { title: "Ask Mira", $color: "blue" },
    })
    expect(names(shown)).toEqual(["title", "level", "$color", "$size"])
    expect(shown?.values.$size).toEqual({ width: 120, height: 48 })
    canvas.api.select({ nodeIds: ["c"] })
    expect(names(canvas.look())).toEqual(["name", "level", "$color"])
  })

  it("is what several share, and says where they differ", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a", "b"] })
    // Each keeps its own words, so the title isn't offered.
    expect(names(canvas.look())).toEqual(["level", "$color", "$size"])
    expect(canvas.look()?.values.level).toBe(MIXED)
    canvas.api.select({ nodeIds: ["a", "c"] })
    expect(names(canvas.look())).toEqual(["level", "$color"])
    expect(canvas.look()?.values.level).toBe("low")
    canvas.api.select({ nodeIds: ["a", "d"] })
    expect(names(canvas.look())).toEqual([])
  })

  it("compares widths and heights on their own, and knows the first's", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a", "b"] })
    canvas.api.updateNode("b", { measured: { width: 200, height: 48 } })
    expect(canvas.look()?.values.$size).toEqual({ width: MIXED, height: 48 })
    expect(canvas.look()?.first.$size).toEqual({ width: 120, height: 48 })
  })

  it("is a part's own rows, under the name of its node", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["d"], inner: { nodeId: "d", id: "r1" } })
    expect(canvas.look()).toMatchObject({
      kind: "part",
      title: "Total",
      description: "List",
      partId: "r1",
    })
  })

  it("shows how a line looks only where lines are drawn by hand", () => {
    const canvas = setup()
    canvas.api.select({ edgeIds: ["a-b"] })
    expect(names(canvas.look(false))).toEqual(["$label"])
    expect(names(canvas.look())).toContain("$dash")
  })

  it("reads a node's issue out", () => {
    const canvas = setup({
      defaultNodes: [node("a", "step", { title: "" }, { invalid: "Name it." })],
      defaultEdges: [],
    })
    canvas.api.select({ nodeIds: ["a"] })
    expect(canvas.look()?.issue).toBe("Name it.")
  })
})

describe("a change in the inspector", () => {
  it("undoes one finished edit at a time", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a"] })
    canvas.change("title", "A", 0)
    canvas.change("title", "As", 0)
    canvas.change("title", "Ask", 0)
    canvas.change("title", "Ask Leo", 1)
    canvas.api.undo()
    expect(canvas.api.getNode("a")?.data.title).toBe("Ask")
    canvas.api.undo()
    expect(canvas.api.getNode("a")?.data.title).toBe("Ask Mira")
    expect(canvas.state().canUndo).toBe(false)
  })

  it("goes to every node selected, as one step", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a", "b"] })
    canvas.change("$color", "green")
    expect(
      canvas
        .state()
        .nodes.slice(0, 2)
        .map(({ color }) => color)
    ).toEqual(["green", "green"])
    canvas.api.undo()
    expect(canvas.api.getNode("a")?.color).toBe("blue")
    expect(canvas.api.getNode("b")?.color).toBeUndefined()
  })

  it("sets a size, takes a colour away and writes into a part", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a"] })
    canvas.change("$size.width", { width: 240, height: 48 })
    canvas.change("$color", "none")
    // Its height is still its words'.
    expect(canvas.api.getNode("a")?.width).toBe(240)
    expect(canvas.api.getNode("a")?.height).toBeUndefined()
    expect(canvas.api.getNode("a")?.color).toBeUndefined()
    canvas.api.select({ nodeIds: ["d"], inner: { nodeId: "d", id: "r1" } })
    canvas.change("name", "Sum")
    expect(canvas.api.getNode("d")?.data.rows).toEqual([
      { id: "r1", name: "Sum" },
    ])
  })

  it("draws a line another way and keeps the rest of its look", () => {
    const canvas = setup()
    canvas.api.select({ edgeIds: ["a-b"] })
    canvas.change("$dash", "dashed")
    canvas.change("$color", "red")
    canvas.change("$start", "circle")
    canvas.change("$label", "Yes")
    expect(canvas.api.getEdge("a-b")).toMatchObject({
      line: { dash: "dashed", color: "red" },
      markers: { start: "circle" },
      label: "Yes",
    })
  })
})

describe("when the inspector looks again", () => {
  const isSame = (a: unknown[], b: unknown[]) =>
    a.length === b.length && a.every((value, index) => value === b[index])

  it("doesn't for a drag, and does for a new value", () => {
    const canvas = setup()
    canvas.api.select({ nodeIds: ["a"] })
    const before = getInspectionSources(canvas.state())
    canvas.api.applyNodeChanges([
      { id: "a", type: "position", position: { x: 9, y: 9 }, dragging: true },
    ])
    expect(isSame(before, getInspectionSources(canvas.state()))).toBe(true)
    canvas.change("level", "high")
    expect(isSame(before, getInspectionSources(canvas.state()))).toBe(false)
  })
})
