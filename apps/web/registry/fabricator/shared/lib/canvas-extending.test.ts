import { describe, expect, it, vi } from "vitest"

import { createCanvasAgentTools } from "./canvas-agent-model"
import {
  type CanvasCommand,
  defineCanvasCommand,
  getShortcuts,
  getSurfaceCommands,
} from "./canvas-command-model"
import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import {
  CANVAS_INSPECTOR_LABELS,
  getInspection,
} from "./canvas-inspector-model"
import { defineCanvasKit, defineCanvasNode } from "./canvas-kit-model"
import { type CanvasNode } from "./canvas-model"
import { getCanvasPicker, getTargetMenu } from "./canvas-picker-model"

const icons = { getIcon: () => null }
const mac = { isMac: true }

const press = (
  key: string,
  modifiers: Partial<Record<string, boolean>> = {}
) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...modifiers,
})

/** The one definition an app writes for a kind of its own. */
const approval = defineCanvasNode({
  type: "approval",
  label: "Approval",
  description: "Waits for someone to say yes",
  data: { title: "Approval", approver: "" },
  ports: [
    { kind: "target", side: "left" },
    { kind: "source", side: "right" },
  ],
  fields: [
    { type: "text", name: "title", label: "Name" },
    {
      type: "select",
      name: "approver",
      label: "Approver",
      options: ["Maya Chen", "Jonas Weber"],
    },
  ],
  validate: ({ approver }) => (approver ? true : "Choose an approver."),
})

const kits = [defineCanvasKit({ name: "approvals", nodes: [approval] })]

function open(options: CanvasControllerOptions = {}) {
  let count = 0
  const canvas = createCanvasController({
    kits,
    createId: () => `new-${(count += 1)}`,
    ...options,
  })
  return { ...canvas, read: () => canvas.store.get() }
}

const pending: CanvasNode = {
  id: "budget",
  type: "approval",
  position: { x: 0, y: 0 },
  data: { title: "Budget", approver: "" },
}

describe("a kind an app defines once", () => {
  it("is in the library, the menu of an empty spot and what fits a line", () => {
    const { api, read } = open({ defaultNodes: [pending] })
    expect(read().library).toEqual([
      expect.objectContaining({ id: "approval", label: "Approval" }),
    ])
    const { groups } = getTargetMenu(
      read(),
      { kind: "pane", point: { x: 40, y: 40 }, at: { x: 40, y: 40 } },
      icons
    )
    expect(groups[0]?.items.map(({ label }) => label)).toEqual(["Approval"])
    const from = {
      nodeId: "budget",
      handleId: null,
      kind: "source" as const,
    }
    expect(
      api.getInsertEntries({ from, at: { x: 300, y: 0 } }).map(({ id }) => id)
    ).toEqual(["approval"])
  })

  it("has a name in search and rows in the inspector", () => {
    const { api, read } = open({ defaultNodes: [pending] })
    const [nodes] = getCanvasPicker(read(), { kind: "search" }, icons).groups
    expect(nodes?.items[0]).toMatchObject({
      label: "Budget",
      detail: "Approval",
    })
    api.select({ nodeIds: ["budget"] })
    const inspection = getInspection(read(), {
      labels: read().labels,
      words: CANVAS_INSPECTOR_LABELS,
      renderColor: () => null,
      hasLineStyles: false,
    })
    expect(
      inspection?.fields.flatMap((field) =>
        "name" in field ? [field.name] : []
      )
    ).toEqual(["title", "approver"])
    expect(inspection?.values).toMatchObject({ title: "Budget" })
  })

  it("reports its issue until it's settled", () => {
    const { api } = open({ defaultNodes: [pending] })
    expect(api.getIssues()).toEqual([
      expect.objectContaining({
        nodeId: "budget",
        message: "Choose an approver.",
      }),
    ])
    api.updateNodeData("budget", { approver: "Maya Chen" })
    expect(api.getIssues()).toEqual([])
  })

  it("refuses a paste whose values its fields don't take", async () => {
    const { api, read } = open()
    await api.pasteInput({
      text: JSON.stringify({
        kind: "fabricator-canvas",
        version: 1,
        nodes: [{ ...pending, data: { title: 12, approver: "Nobody" } }],
        edges: [],
      }),
      files: [],
    })
    expect(api.getNodes()).toEqual([])
    expect(read().notice).not.toBeNull()
  })

  it("is in the schema an agent sees, with its choices", () => {
    const { api, store } = open()
    const { propose_changes } = createCanvasAgentTools({ api, store })
    const schema = JSON.stringify(propose_changes.inputSchema)
    expect(schema).toContain("approval")
    expect(schema).toContain("Maya Chen")
  })
})

describe("commands agree everywhere", () => {
  const nodes: CanvasNode[] = ["a", "b", "c"].map((id, index) => ({
    id,
    position: { x: index * 200, y: 0 },
    data: { title: id },
    width: 100,
    height: 40,
    selected: index < 2,
  }))

  const publish = defineCanvasCommand({
    id: "publish",
    label: "Publish",
    group: "app",
    shortcut: "mod+shift+p",
    surfaces: ["node-menu", "pane-menu", "selection-bar", "toolbar", "search"],
    run: () => {},
  })

  /** Every command, those in menus too. */
  function flatten(commands: readonly CanvasCommand[]): CanvasCommand[] {
    return commands.flatMap((command) => [
      command,
      ...(Array.isArray(command.items) ? flatten(command.items) : []),
    ])
  }

  it("lists each one with a key once in search, with that key", () => {
    const { read } = open({
      defaultNodes: nodes,
      commands: (defaults) => [...defaults, publish],
    })
    const canvas = read()
    const rows =
      getCanvasPicker(canvas, { kind: "search" }, icons).groups[1]?.items ?? []
    const shown = new Map(rows.map(({ id, shortcut }) => [id, shortcut]))
    expect(shown.size).toBe(rows.length)
    const context = canvas.api.getCommandContext()
    for (const command of flatten(canvas.commands)) {
      const [shortcut] = getShortcuts(command)
      if (!shortcut || !command.surfaces?.includes("search")) continue
      if (command.isShown?.(context) === false) continue
      if (command.canRun?.(context) === false) continue
      expect([command.id, shown.get(command.id)]).toEqual([
        command.id,
        shortcut,
      ])
    }
    expect(shown.get("publish")).toBe("mod+shift+p")
  })

  it("takes one that's removed out of every place at once", () => {
    const run = vi.fn()
    const added = { ...publish, run }
    const surfaces = [
      "node-menu",
      "pane-menu",
      "selection-bar",
      "toolbar",
      "search",
    ] as const
    const isIn = (canvas: ReturnType<typeof open>) =>
      surfaces.map((surface) =>
        getSurfaceCommands(
          canvas.read().commands,
          surface,
          canvas.api.getCommandContext()
        ).some(({ id }) => id === "publish")
      )
    const key = press("P", { metaKey: true, shiftKey: true })

    const withIt = open({
      defaultNodes: nodes,
      commands: (defaults) => [...defaults, added],
    })
    expect(isIn(withIt)).toEqual(surfaces.map(() => true))
    expect(withIt.api.handleKey(key, mac)).toBe(true)
    expect(run).toHaveBeenCalledTimes(1)

    const without = open({
      defaultNodes: nodes,
      commands: (defaults) =>
        [...defaults, added].filter(({ id }) => id !== "publish"),
    })
    expect(isIn(without)).toEqual(surfaces.map(() => false))
    expect(without.api.handleKey(key, mac)).toBe(false)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it("throws for two on one key", () => {
    expect(() =>
      open({
        commands: (defaults) => [
          ...defaults,
          publish,
          { ...publish, id: "print", label: "Print" },
        ],
      }).read()
    ).toThrow(/publish|print/)
  })
})
