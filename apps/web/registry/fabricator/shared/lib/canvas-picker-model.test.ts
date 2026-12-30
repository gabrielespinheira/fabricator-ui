import { describe, expect, it, vi } from "vitest"

import { defineCanvasCommand } from "./canvas-command-model"
import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import { defineCanvasKit, defineCanvasNode } from "./canvas-kit-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"
import {
  findEntries,
  getCanvasPicker,
  getFirstEntries,
  getMenuGroups,
  getPickerWords,
  getTargetMenu,
  getToolbarRuns,
  groupEntries,
  scorePickerRow,
} from "./canvas-picker-model"
import { defineCanvasTool, getToolbarItems } from "./canvas-tool-model"

const options = { getIcon: ({ id }: { id: string }) => `icon:${id}` }

function node(id: string, x = 0): CanvasNode {
  return { id, position: { x, y: 0 }, data: { label: id.toUpperCase() } }
}

const plain = { group: "one", variant: "default", isInline: false } as const

const edges: CanvasEdge[] = [{ id: "a-b", source: "a", target: "b" }]

function open(extra: CanvasControllerOptions = {}) {
  const { store } = createCanvasController({
    defaultNodes: [node("b", 300), node("a"), node("c", 600)],
    defaultEdges: edges,
    ...extra,
  })
  return store.get()
}

const steps = defineCanvasKit({
  name: "steps",
  nodes: ["Email", "Wait", "Branch", "Ask"].map((label, index) =>
    defineCanvasNode({
      type: label.toLowerCase(),
      label,
      description: `${label} step`,
      group: index < 2 ? "Actions" : "Logic",
      keywords: label === "Email" ? ["mail", "send"] : [],
      data: {},
    })
  ),
})

describe("search", () => {
  it("lists nodes in reading order, then the commands that can run", () => {
    const { groups } = getCanvasPicker(open(), { kind: "search" }, options)
    expect(groups[0]?.items.map(({ label }) => label)).toEqual(["A", "B", "C"])
    const commands = groups[1]?.items.map(({ id }) => id) ?? []
    expect(commands).toContain("fit")
    // Nothing is selected and nothing was done yet.
    expect(commands).not.toContain("undo")
    expect(groups[1]?.items[0]?.icon).toMatch(/^icon:/)
  })

  it("selects the node that's picked", () => {
    const canvas = open()
    const { groups } = getCanvasPicker(canvas, { kind: "search" }, options)
    groups[0]?.items[1]?.onSelect()
    expect(canvas.api.getNodes().filter(({ selected }) => selected)).toEqual([
      expect.objectContaining({ id: "b" }),
    ])
  })
})

describe("connect", () => {
  it("says why a node can't be joined, and leaves the node itself out", () => {
    const canvas = open()
    const { title, groups } = getCanvasPicker(
      canvas,
      { kind: "connect", nodeId: "a" },
      options
    )
    expect(title).toBe("A: Connect to…")
    const items = groups.flatMap((group) => group.items)
    expect(items.map(({ label }) => label).sort()).toEqual(["B", "C"])
    expect(items.find(({ label }) => label === "B")?.refusal).toBeTruthy()
    expect(items.find(({ label }) => label === "C")?.refusal).toBeUndefined()
    items.find(({ label }) => label === "C")?.onSelect()
    expect(canvas.api.getEdges()).toHaveLength(2)
  })
})

describe("the library", () => {
  it("groups entries under the headings in the order they come up", () => {
    const { library } = open({ kits: [steps] })
    const groups = groupEntries(
      library.filter(({ group }) => group === "Actions" || group === "Logic")
    )
    expect(
      groups.map(({ label, items }) => [label, items.map((item) => item.label)])
    ).toEqual([
      ["Actions", ["Email", "Wait"]],
      ["Logic", ["Branch", "Ask"]],
    ])
  })

  it("finds an entry by any of its words", () => {
    const { library } = open({ kits: [steps] })
    const find = (query: string) =>
      findEntries(library, query).map(({ label }) => label)
    expect(find("mail send")).toEqual(["Email"])
    expect(find("logic bran")).toEqual(["Branch"])
    expect(find("mail wait")).toEqual([])
    expect(findEntries(library, "")).toHaveLength(library.length)
  })

  it("offers one kind on a bare canvas and the first three of a kit's", () => {
    const app = open({ nodeTypes: {}, library: [] })
    expect(getFirstEntries(app)).toEqual([])
    const kit = defineCanvasKit({
      ...steps,
      empty: { title: "Start", kinds: ["ask", "email", "gone"] },
    })
    expect(
      getFirstEntries(open({ kits: [kit] })).map(({ label }) => label)
    ).toEqual(["Ask", "Email"])
  })
})

describe("menus", () => {
  it("adds what an empty spot can hold before its commands", () => {
    const canvas = open({ kits: [steps] })
    const at = { x: 40, y: 60 }
    const { label, groups } = getTargetMenu(
      canvas,
      { kind: "pane", point: at, at },
      options
    )
    expect(label).toBe(canvas.labels.canvas)
    expect(groups[0]?.id).toBe("library")
    const [first] = groups[0]?.items ?? []
    if (first && "onSelect" in first) first.onSelect()
    expect(canvas.api.getNodes()).toHaveLength(4)
  })

  it("has no library in view mode", () => {
    const { groups } = getTargetMenu(
      open({ kits: [steps], mode: "view" }),
      { kind: "pane", point: { x: 0, y: 0 }, at: { x: 0, y: 0 } },
      options
    )
    expect(groups.map(({ id }) => id)).not.toContain("library")
  })

  it("draws toggles as checks, sub-commands as a submenu and formats keys", () => {
    const run = vi.fn()
    const [group] = getMenuGroups(
      [
        {
          id: "grid",
          label: "Grid",
          isToggle: true,
          isActive: true,
          canRun: true,
        },
        {
          id: "copy",
          label: "Copy",
          shortcut: "mod+c",
          isToggle: false,
          isActive: false,
          canRun: false,
        },
      ].map((view) => ({ ...plain, ...view })),
      { ...options, run, format: (shortcut) => shortcut.toUpperCase() }
    )
    expect(group?.items[0]).toMatchObject({ type: "check", isChecked: true })
    expect(group?.items[1]).toMatchObject({
      shortcut: "MOD+C",
      isDisabled: true,
      icon: "icon:copy",
    })
  })
})

describe("a list's rows", () => {
  it("scores by the words of a row and never by its id", () => {
    const words = getPickerWords({
      id: "node-7",
      label: "Tell Finance",
      detail: "Email",
      keywords: ["send"],
      onSelect: () => {},
    })
    expect(scorePickerRow("node-7", "tell", words)).toBe(1)
    expect(scorePickerRow("node-7", "finance email", words)).toBe(0.8)
    expect(scorePickerRow("node-7", "nance", words)).toBe(0.5)
    expect(scorePickerRow("node-7", "node-7", words)).toBe(0)
    expect(scorePickerRow("node-7", "", words)).toBe(1)
  })
})

describe("a phone's tools", () => {
  it("have the pens too: one finger draws and two move the canvas", () => {
    const pens = defineCanvasKit({
      name: "pens",
      tools: (["stroke", "rect"] as const).map((gesture) =>
        defineCanvasTool({
          id: gesture,
          label: gesture,
          icon: null,
          gesture,
          commit: () => {},
        })
      ),
    })
    const { groups } = getCanvasPicker(
      open({ kits: [pens] }),
      { kind: "tools" },
      options
    )
    const ids = groups.flatMap(({ items }) => items.map(({ id }) => id))
    expect(ids).toEqual(expect.arrayContaining(["stroke", "rect"]))
  })
})

describe("a toolbar", () => {
  it("joins what's alike and drops a line with nothing beside it", () => {
    const canvas = open({
      commands: (defaults) => [
        ...defaults,
        defineCanvasCommand({
          id: "publish",
          label: "Publish",
          run: () => {},
        }),
      ],
      kits: [
        defineCanvasKit({
          name: "draw",
          tools: [
            {
              id: "box",
              label: "Box",
              gesture: "rect",
              commit: () => {},
            },
          ],
        }),
      ],
    })
    const items = getToolbarItems(canvas, [
      "|",
      "select",
      "box",
      "|",
      "missing",
      "|",
      "publish",
      "|",
    ])
    const views = [
      {
        id: "publish",
        label: "Publish",
        isToggle: false,
        isActive: false,
        canRun: true,
      },
    ]
    const runs = getToolbarRuns(
      items,
      views.map((view) => ({ ...plain, ...view }))
    )
    expect(runs.map(({ kind }) => kind)).toEqual([
      "tools",
      "separator",
      "commands",
    ])
  })
})
