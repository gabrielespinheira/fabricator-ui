import { describe, expect, it } from "vitest"

import {
  acceptsNode,
  createKindNode,
  defineCanvasKit,
  defineCanvasNode,
  getDataProblems,
  getEdgeRoute,
  getFittedSize,
  getKindHandles,
  getKindName,
  getKitEntries,
  getNameField,
  getNodeIssue,
  getTextBox,
  isGrowing,
  resolveCanvasKits,
} from "./canvas-kit-model"

const approval = defineCanvasNode({
  type: "approval",
  label: "Ask for approval",
  group: "Steps",
  data: { title: "", assignee: "", tags: ["new"] },
  ports: [
    { kind: "target", side: "left" },
    { id: "yes", kind: "source", side: "right", label: "Approved" },
    { id: "no", kind: "source", side: "right", label: "Declined" },
  ],
  fields: [
    { type: "text", name: "title", label: "Name" },
    {
      type: "group",
      fields: [
        {
          type: "select",
          name: "assignee",
          label: "Assignee",
          options: ["mira", { value: "leo", label: "Leo" }],
        },
      ],
    },
  ],
  validate: ({ assignee }) => (assignee ? true : "Choose who approves it"),
})

const node = (data: Record<string, unknown>) => ({
  id: "n1",
  type: "approval",
  position: { x: 0, y: 0 },
  data,
})

describe("resolveCanvasKits", () => {
  it("lets a later kit replace a kind and keeps the library's order", () => {
    const first = defineCanvasKit({
      name: "steps",
      nodes: [approval, defineCanvasNode({ type: "wait", label: "Wait" })],
      labels: { node: "step" },
      edgeDefaults: { type: "smoothstep" },
    })
    const second = defineCanvasKit({
      name: "app",
      nodes: [defineCanvasNode({ ...approval, label: "Sign off" })],
      labels: { edge: "link" },
    })
    const kit = resolveCanvasKits([first, second])
    expect([...kit.nodes.values()].map(({ label }) => label)).toEqual([
      "Sign off",
      "Wait",
    ])
    expect(kit.labels).toEqual({ node: "step", edge: "link" })
    expect(kit.edgeDefaults).toEqual({ type: "smoothstep" })
  })
})

describe("a node of a kind", () => {
  it("starts with its own copy of the kind's data", () => {
    const one = createKindNode(approval, "one", { x: 10, y: 20 })
    const two = createKindNode(approval, "two", { x: 0, y: 0 })
    expect(one.data).toEqual({ title: "", assignee: "", tags: ["new"] })
    expect(one.data.tags).not.toBe(two.data.tags)
  })

  it("is listed in the library unless the kind says otherwise", () => {
    const kit = resolveCanvasKits([
      defineCanvasKit({
        name: "steps",
        nodes: [
          approval,
          defineCanvasNode({ type: "sticky", label: "Note", isListed: false }),
        ],
      }),
    ])
    const entries = getKitEntries(kit, () => "new")
    expect(entries.map(({ id }) => id)).toEqual(["approval"])
    expect(entries[0]?.create({ x: 4, y: 8 })).toMatchObject({
      id: "new",
      type: "approval",
      position: { x: 4, y: 8 },
    })
  })

  it("lists one kit's kinds and library before the next kit's", () => {
    const entry = (id: string) => ({
      id,
      label: id,
      create: () => node({}),
    })
    const kind = (type: string) => defineCanvasNode({ type, label: type })
    const kit = resolveCanvasKits([
      defineCanvasKit({ name: "base", nodes: [kind("note"), kind("group")] }),
      defineCanvasKit({
        name: "screens",
        nodes: [kind("screen"), kind("note")],
        library: [entry("button"), entry("screen")],
      }),
      defineCanvasKit({ name: "media", nodes: [kind("image")] }),
    ])
    expect(getKitEntries(kit, () => "new").map(({ id }) => id)).toEqual([
      "group",
      "screen",
      "note",
      "button",
      "image",
    ])
  })

  it("is named by its data, else its kind", () => {
    expect(getKindName(node({ title: " Legal " }), approval)).toBe("Legal")
    expect(getKindName(node({}), approval)).toBe("Ask for approval")
    expect(getKindName(node({}), undefined)).toBe("n1")
    expect(getNameField(node({ label: "Old" }), approval)).toBe("label")
  })

  it("says what's wrong once per data", () => {
    let calls = 0
    const counted = defineCanvasNode({
      ...approval,
      validate: (data) => {
        calls += 1
        return data.assignee ? true : "Choose who approves it"
      },
    })
    const subject = node({ assignee: "" })
    expect(getNodeIssue(subject, counted)).toBe("Choose who approves it")
    expect(getNodeIssue({ ...subject, selected: true } as never, counted)).toBe(
      "Choose who approves it"
    )
    expect(calls).toBe(1)
    expect(getNodeIssue(node({ assignee: "leo" }), counted)).toBeUndefined()
    // The app's own reason comes first.
    expect(getNodeIssue({ ...subject, invalid: "Expired" }, counted)).toBe(
      "Expired"
    )
  })
})

describe("getKindHandles", () => {
  it("gives a node's ports before it's drawn", () => {
    expect(
      getKindHandles(node({}), approval).map(({ kind, id }) => [kind, id])
    ).toEqual([
      ["target", null],
      ["source", "yes"],
      ["source", "no"],
    ])
  })

  it("gives a shape an end for a line that finds its own place", () => {
    const shape = defineCanvasNode({
      type: "shape",
      label: "Shape",
      anchors: "outline",
      ports: [{ id: "top", kind: "source", side: "top" }],
    })
    expect(
      getKindHandles(node({}), shape).map(({ kind, id }) => [kind, id])
    ).toEqual([
      ["source", null],
      ["target", null],
      ["source", "top"],
    ])
  })
})

describe("getDataProblems", () => {
  it("finds values a field can't hold, inside groups too", () => {
    expect(getDataProblems(approval, { title: 4, assignee: "zoe" })).toEqual([
      { name: "title", message: "Name has to be text." },
      {
        name: "assignee",
        message: 'Assignee doesn\'t have "zoe" as a choice.',
      },
    ])
  })

  it("lets through what isn't filled in, and fields it doesn't know", () => {
    expect(getDataProblems(approval, { assignee: "", extra: 1 })).toEqual([])
    expect(getDataProblems(undefined, { title: 4 })).toEqual([])
  })
})

describe("acceptsNode", () => {
  it("tells a container that takes a kind from what isn't one", () => {
    expect(acceptsNode(undefined, node({}))).toBeNull()
    expect(acceptsNode(true, node({}))).toBe(true)
    expect(acceptsNode({ accepts: ["wait"] }, node({}))).toBe(false)
    expect(
      acceptsNode({ accepts: ({ type }) => type === "approval" }, node({}))
    ).toBe(true)
  })
})

describe("a shape's words", () => {
  const diamond = { top: 0.25, right: 0.25, bottom: 0.25, left: 0.25 }

  it("makes a shape as big as its words need inside it", () => {
    const size = getFittedSize({ width: 100, height: 20 }, diamond)
    expect(size).toEqual({ width: 200, height: 40 })
    expect(getTextBox(size, diamond)).toEqual({
      x: 50,
      y: 10,
      width: 100,
      height: 20,
    })
    expect(getFittedSize({ width: 100, height: 20 })).toEqual({
      width: 100,
      height: 20,
    })
  })

  it("grows what is written in, not a frame round other nodes", () => {
    expect(isGrowing(undefined)).toBe(false)
    expect(isGrowing({ ...approval, text: "title" })).toBe(true)
    expect(isGrowing({ ...approval, text: "title", container: true })).toBe(
      false
    )
  })
})

describe("getEdgeRoute", () => {
  it("is the kind's own way of running, or the type itself", () => {
    const kit = resolveCanvasKits([
      defineCanvasKit({
        name: "test",
        edges: [{ type: "relation", label: "Relation", route: "orthogonal" }],
      }),
    ])
    expect(getEdgeRoute(kit, "relation")).toBe("orthogonal")
    expect(getEdgeRoute(kit, "step")).toBe("step")
    expect(getEdgeRoute(kit, undefined)).toBeUndefined()
  })
})
