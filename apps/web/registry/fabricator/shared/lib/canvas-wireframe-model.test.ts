import { describe, expect, it } from "vitest"

import {
  createCanvasAgentTools,
  getCanvasProposals,
} from "./canvas-agent-model"
import { createCanvasController } from "./canvas-controller"
import { type CanvasFormatSource } from "./canvas-format"
import { type CanvasKit, defineCanvasKit } from "./canvas-kit-model"
import {
  type CanvasMarkup,
  COMPONENT_FILES,
  el,
  getComponentFile,
  getFreeName,
  getSlug,
  isMarkup,
  printHtml,
  printJsx,
} from "./canvas-markup-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"
import { type CanvasElementDefinition } from "./canvas-wireframe-elements"
import {
  createWireframeKit,
  getLinkPort,
  getScreenLinks,
  getScreenSize,
  isGreyscale,
  setScreenLink,
  type WireframeKitOptions,
  type WireframeKitPlatform,
} from "./canvas-wireframe-model"
import { type CanvasElement, readElements } from "./canvas-wireframe-tree"

const Nothing = () => null
const PLATFORM = {
  diagram: defineCanvasKit({
    name: "diagram",
    nodes: [
      { type: "note", label: "Note", text: "text" },
      { type: "text", label: "Text", text: "text" },
      { type: "group", label: "Frame", container: true },
    ],
  }),
  elements: { icons: {}, glyphs: { "arrow-left": "←" } },
  icons: {
    screen: null,
    phone: null,
    tablet: null,
    browser: null,
    link: null,
    greyscale: null,
    jsx: null,
    html: null,
  },
  createScreen: () => Nothing,
  createLinkField: () => null,
} as unknown as WireframeKitPlatform
const getKit = (options?: WireframeKitOptions) =>
  createWireframeKit(PLATFORM, options)

const screen = (
  id: string,
  x: number,
  content: CanvasElement[],
  extra = {}
): CanvasNode => ({
  id,
  type: "screen",
  position: { x, y: 0 },
  data: { title: id, path: `/${id}`, device: "iphone", content, ...extra },
})
const CART = screen("cart", 0, [
  { id: "bar", type: "top-bar", data: { title: "Cart" } },
  { id: "words", type: "text", data: { text: "Two things" } },
  {
    id: "box",
    type: "card",
    children: [{ id: "pay", type: "button", data: { text: "Pay" } }],
  },
])
const DONE = screen("done", 600, [
  { id: "back", type: "button", data: { text: "Back" } },
])

let count = 0
function setup(
  nodes: CanvasNode[] = [CART, DONE],
  edges: CanvasEdge[] = [],
  kits: CanvasKit[] = [getKit()]
) {
  count = 0
  const handle = createCanvasController({
    defaultNodes: nodes,
    defaultEdges: edges,
    kits,
    createId: () => `n${(count += 1)}`,
  })
  const { api } = handle
  const content = (id: string) => readElements(api.getNode(id)?.data.content)
  return {
    ...handle,
    content,
    ids: (id: string) => content(id).map((e) => e.id),
  }
}

describe("a screen", () => {
  it("is as large as its device", () => {
    expect(getScreenSize("iphone").width).toBe(418)
    expect(getScreenSize("chrome")).toEqual({ width: 1280, height: 832 })
  })

  it("has a way out for each thing that opens something", () => {
    const { api } = setup()
    const kind = api.getKind("screen")
    const ports = typeof kind?.ports === "function" ? kind.ports(CART.data) : []
    expect(ports.map(({ id }) => id)).toEqual(
      expect.arrayContaining(["pay", getLinkPort("bar", "back")])
    )
    expect(ports.map(({ id }) => id)).not.toContain("words")
  })

  it("lists its devices and elements, and none of the diagram's shapes", () => {
    const entries = setup().store.get().library
    expect(entries[0]?.label).toBe("iPhone")
    expect(entries.map(({ id }) => id)).toEqual(
      expect.arrayContaining(["note", "text", "group"])
    )
    expect(new Set(entries.map(({ id }) => id)).size).toBe(entries.length)
  })
})

describe("an element on a screen", () => {
  it("goes after the picked one, or into it when it holds others", () => {
    const { api, content, ids } = setup()
    const badge = { type: "badge" }
    expect(api.addPart("cart", badge, { afterId: "words" })).toBe(true)
    expect(content("cart").map(({ type }) => type)).toEqual([
      "top-bar",
      "text",
      "badge",
      "card",
    ])
    api.addPart("cart", badge, { afterId: "box" })
    expect(
      content("cart")
        .at(-1)
        ?.children?.map(({ type }) => type)
    ).toEqual(["button", "badge"])
    api.undo()
    api.undo()
    expect(ids("cart")).toEqual(["bar", "words", "box"])
  })

  it("moves among those beside it, and stops at the ends", () => {
    const { api, ids } = setup()
    api.select({ nodeIds: ["cart"], inner: { nodeId: "cart", id: "words" } })
    expect(api.canShiftPart("down")).toBe(true)
    expect(api.shiftPart("down")).toBe(true)
    expect(ids("cart")).toEqual(["bar", "box", "words"])
    expect(api.canShiftPart("down")).toBe(false)
    expect(api.shiftPart("down")).toBe(false)
  })

  it("takes its line to another screen, unless that would be a loop", () => {
    const line = (id: string, target: string): CanvasEdge => ({
      id,
      source: "cart",
      sourceHandle: "pay",
      target,
    })
    const other = screen("other", 1200, [])
    const move = (target: string) => {
      const { api, store, ids } = setup(
        [CART, DONE, other],
        [line("l", target)]
      )
      const isMoved = api.movePart(
        { nodeId: "cart", id: "pay" },
        { nodeId: "done", parentId: null, index: 0 }
      )
      return { isMoved, ids: ids("done"), edges: store.get().edges, api, store }
    }
    const kept = move("other")
    expect(kept.isMoved).toBe(true)
    expect(kept.ids).toEqual(["pay", "back"])
    expect(kept.edges).toMatchObject([
      { source: "done", sourceHandle: "pay", target: "other" },
    ])
    const dropped = move("done")
    expect(dropped.edges).toEqual([])
    dropped.api.undo()
    expect(dropped.store.get().edges).toMatchObject([{ source: "cart" }])
  })

  it("shows only the commands that act on it", () => {
    const { api, store } = setup()
    const getIds = () =>
      store
        .get()
        .commands.filter((command) => {
          const { selection } = store.get()
          return selection.inner
            ? command.parts !== false
            : command.parts !== "only"
        })
        .map(({ id }) => id)
    api.select({ nodeIds: ["cart"] })
    expect(getIds()).toContain("rename")
    expect(getIds()).not.toContain("part-up")
    api.select({ nodeIds: ["cart"], inner: { nodeId: "cart", id: "words" } })
    expect(getIds()).toContain("part-up")
    expect(getIds()).not.toContain("rename")
  })
})

describe("what a button opens", () => {
  it("is one line, changed or taken away", () => {
    const { api, store } = setup()
    setScreenLink(api, "cart", "pay", "done")
    expect(store.get().edges).toMatchObject([
      { source: "cart", sourceHandle: "pay", target: "done" },
    ])
    setScreenLink(api, "cart", "pay", null)
    expect(store.get().edges).toEqual([])
  })

  it("tells a button's line from one that leaves the whole screen", () => {
    const edge = (id: string, sourceHandle: string | null) => ({
      id,
      source: "cart",
      sourceHandle,
      target: "done",
    })
    const getLinks = getScreenLinks(
      [
        edge("a", "pay"),
        edge("b", "right"),
        { ...edge("c", "x"), target: "gone" },
      ],
      new Set(["cart", "done", "copy"])
    )
    const { ports, whole } = getLinks("cart")
    expect([...ports]).toEqual([["pay", "done"]])
    expect(whole).toBe("done")
    // A copy of the screen holds a button of the same id, and no line.
    expect(getLinks("copy").ports.has("pay")).toBe(false)
  })
})

describe("greyscale", () => {
  it("is a setting of the screens, off again the second time", () => {
    const { api, store } = setup()
    const isOn = () => isGreyscale(store.get().toolSettings)
    expect(isOn()).toBe(false)
    api.runCommand("greyscale")
    expect(isOn()).toBe(true)
    api.runCommand("greyscale")
    expect(isOn()).toBe(false)
  })
})

describe("screens as code", () => {
  const LINKED: CanvasEdge = {
    id: "l",
    source: "cart",
    sourceHandle: "pay",
    target: "done",
  }
  async function write(id: string, nodes = [CART, DONE], kit = getKit()) {
    const { api, store } = setup(nodes, [LINKED], [kit])
    const format = kit.formats?.find((entry) => entry.id === id)
    const source = {
      nodes: api.getNodes(),
      edges: api.getEdges(),
      kit: store.get().kit,
      title: "Shop",
      getName: ({ id: nodeId }: CanvasNode) => nodeId,
    } as unknown as CanvasFormatSource
    const result = await format?.write?.(source)
    return { code: String(result?.content), notes: result?.notes ?? [] }
  }

  it("makes a component a screen, with links for lines", async () => {
    const { code, notes } = await write("jsx")
    expect(code).toContain("export function CartScreen()")
    expect(code).toContain("export function DoneScreen()")
    expect(code).toContain('href="/done"')
    expect(code).toContain('from "@fab-js/react/card"')
    expect(notes).toEqual([])
  })

  it("makes a page you click through", async () => {
    const { code } = await write("html")
    expect(code).toContain("<title>Shop</title>")
    expect(code).toContain('href="#done"')
    expect(code).toContain("fab-button")
  })

  it("escapes what people typed", async () => {
    const nodes = [
      screen("cart", 0, [
        {
          id: "x",
          type: "text",
          data: { text: `<img src=x onerror="alert(1)"> {process.env}` },
        },
      ]),
    ]
    expect((await write("html", nodes)).code).not.toContain("<img src=x")
    expect((await write("jsx", nodes)).code).toContain(
      '{"<img src=x onerror=\\"alert(1)\\"> {process.env}"}'
    )
  })

  it("imports an app's own component from where it says", async () => {
    const own: CanvasElementDefinition = {
      type: "seats",
      label: "Seats",
      group: "Yours",
      data: { rows: 3 },
      component: Nothing,
      code: ["SeatMap", "@/components/seat-map"],
    }
    const { code } = await write(
      "jsx",
      [screen("cart", 0, [{ id: "s", type: "seats" }])],
      getKit({ elements: [own] })
    )
    expect(code).toContain('import { SeatMap } from "@/components/seat-map"')
    expect(code).toContain("<SeatMap rows={3} />")
  })

  it("says what it leaves out", async () => {
    const note = { id: "n", type: "note", position: { x: 0, y: 0 }, data: {} }
    expect((await write("jsx", [CART, DONE, note])).notes).toHaveLength(1)
  })
})

describe("markup", () => {
  it("knows which file a component is in", () => {
    expect(getComponentFile("ItemTitle")).toBe("item")
    expect(getComponentFile("Button")).toBe("button")
    expect(COMPONENT_FILES).toContain("alert")
  })

  it("gives each its own name", () => {
    const taken = new Set<string>()
    expect(getFreeName("cart", taken, "-")).toBe("cart")
    expect(getFreeName("cart", taken, "-")).toBe("cart-2")
    expect(getSlug("Préférences & more")).toBe("preferences-more")
  })

  it("prints both forms from the same tree", () => {
    const page = {
      name: "Home",
      id: "home",
      markup: el("div", { className: "flex" }, el("Badge", {}, "New")),
    }
    expect(isMarkup(page.markup)).toBe(true)
    expect(isMarkup("New" satisfies CanvasMarkup)).toBe(false)
    expect(printJsx([page])).toContain("<Badge>New</Badge>")
    expect(printHtml([page], "Home")).toContain("<fab-badge>New</fab-badge>")
  })
})

describe("an agent drawing a screen", () => {
  const setup = () => {
    const canvas = createCanvasController({
      kits: [createWireframeKit(PLATFORM)],
    })
    const tools = createCanvasAgentTools(canvas.store.get())
    const propose = (content: unknown) =>
      tools.propose_changes.execute({
        changes: [
          {
            action: "add",
            node: { type: "screen", data: { title: "Cart", content } },
          },
        ],
      })
    return { ...canvas, tools, propose }
  }

  it("is told what can go on it", () => {
    const { tools } = setup()
    const text = JSON.stringify(tools.propose_changes.inputSchema)
    expect(text).toContain('"content":{"type":"array"')
    expect(text).toContain('{"const":"button"}')
  })

  it("puts elements on it", () => {
    const { api, store, propose } = setup()
    const said = propose([
      { id: "top", type: "top-bar", data: { title: "Cart" } },
      {
        id: "card",
        type: "card",
        children: [{ id: "pay", type: "button", data: { text: "Pay" } }],
      },
    ])
    expect(said).toContain("Add Cart")
    getCanvasProposals({ api, store }).acceptAll()
    const [screen] = api.getNodes()
    expect(readElements(screen?.data.content).map(({ id }) => id)).toEqual([
      "top",
      "card",
    ])
    expect(api.getHandles(screen?.id ?? "").map(({ id }) => id)).toContain(
      "pay"
    )
  })

  it("is told where one doesn't fit", () => {
    const { propose } = setup()
    expect(propose([{ id: "a", type: "rocket" }])).toContain(
      "What it has for content.0.type can't go there"
    )
    expect(propose([{ type: "button" }])).toContain("content.0.id")
    expect(
      propose([
        { id: "c", type: "card", children: [{ id: "d", type: "rocket" }] },
      ])
    ).toContain("content.0.children.0.type")
  })
})
