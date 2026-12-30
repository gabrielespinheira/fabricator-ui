import { describe, expect, test, vi } from "vitest"

import { createCanvasController } from "./canvas-controller"
import { drawText } from "./canvas-diagram-svg"
import {
  type CanvasExportPlatform,
  type CanvasPictureFile,
  createExportKit,
  createSvgFormat,
  getPictureSize,
  getUpload,
  importCanvas,
  JSON_CANVAS,
  JSON_FORMAT,
  MERMAID,
  writeCanvas,
} from "./canvas-export-model"
import { defineCanvasKit } from "./canvas-kit-model"
import { type CanvasNode } from "./canvas-model"
import { sketchLook } from "./canvas-sketch-look"
import { HAND_FONT } from "./canvas-svg"

const shape = (type: string) => ({
  type,
  label: type,
  text: "text" as const,
  anchors: "outline" as const,
  isColorable: true,
  outline: ({ width, height }: { width: number; height: number }) => ({
    path: `M0 0H${width}V${height}H0Z`,
  }),
})

const SHAPES = defineCanvasKit({
  name: "shapes",
  nodes: [
    shape("rectangle"),
    { ...shape("note"), outline: undefined },
    { ...shape("text"), outline: undefined },
    {
      type: "group",
      label: "Frame",
      text: "label",
      container: true,
      anchors: "outline",
    },
  ],
})

const nothing = () => null
const NO_NODES: CanvasNode[] = []

const PLATFORM: CanvasExportPlatform = {
  createComponents: () => ({ image: nothing, link: nothing }),
  icons: { export: null, import: null, image: null, link: null },
  formats: [JSON_FORMAT, JSON_CANVAS, MERMAID, createSvgFormat(() => ({}))],
  exportCanvas: (source, options) =>
    writeCanvas(source, PLATFORM.formats, options),
  save: () => undefined,
  readFile: async (file) =>
    file as Awaited<ReturnType<CanvasExportPlatform["readFile"]>>,
  pickFiles: async () => [],
}

const PNG = `data:image/png;base64,${"A".repeat(40)}`
const HUGE = `data:image/png;base64,${"A".repeat(7_000_000)}`
const KITS = [SHAPES, createExportKit(PLATFORM)]

function read(value: unknown, kits = KITS) {
  const text = typeof value === "string" ? value : JSON.stringify(value)
  const result = importCanvas(text, { kits })
  if (!result.success) throw new Error(result.error)
  return result
}

const write = async (
  graph: Parameters<typeof writeCanvas>[0],
  format: string,
  options = {}
) => writeCanvas(graph, PLATFORM.formats, { format, kits: KITS, ...options })

// MARK: JSON Canvas

const FILE = {
  nodes: [
    {
      id: "area",
      type: "group",
      label: "Research",
      x: -40,
      y: -60,
      width: 700,
      height: 400,
      color: "4",
    },
    {
      id: "idea",
      type: "text",
      text: "# Ship it\nBy June",
      x: 0,
      y: 0,
      width: 250,
      height: 120,
      color: "1",
    },
    {
      id: "site",
      type: "link",
      url: "https://jsoncanvas.org/",
      x: 320,
      y: 0,
      width: 300,
      height: 200,
    },
    {
      id: "file",
      type: "file",
      file: "notes/plan.md",
      subpath: "#Goals",
      x: 900,
      y: 20,
      width: 300,
      height: 160,
      color: "#ff8800",
    },
  ],
  edges: [
    {
      id: "one",
      fromNode: "idea",
      fromSide: "right",
      toNode: "site",
      toSide: "left",
      label: "see",
      color: "5",
    },
    {
      id: "two",
      fromNode: "area",
      fromSide: "right",
      fromEnd: "arrow",
      toNode: "file",
      toSide: "left",
      toEnd: "none",
    },
  ],
}

describe("JSON Canvas", () => {
  test("a file read and written again is the same file", async () => {
    const { nodes, edges, notes, format } = read(FILE)
    expect(format).toBe("json-canvas")
    expect(notes).toEqual([
      {
        id: "file",
        message: '"plan.md" stays where it was saved. Its name is kept.',
      },
    ])
    const { content } = await write({ nodes, edges }, "json-canvas")
    expect(JSON.parse(content)).toEqual(FILE)
  })

  test("what's inside a group moves with it", () => {
    const { nodes } = read(FILE)
    expect(nodes.find(({ id }) => id === "idea")).toMatchObject({
      parentId: "area",
      position: { x: 40, y: 60 },
      color: "red",
    })
    expect(nodes.find(({ id }) => id === "file")?.parentId).toBeUndefined()
  })

  test("without a kit, text is a plain node and lines to a group are listed", () => {
    const { nodes, edges, notes } = read(FILE, [])
    expect(nodes.find(({ id }) => id === "idea")).toMatchObject({
      data: { title: "# Ship it", description: "By June" },
    })
    expect(edges.map(({ id, sourceHandle }) => [id, sourceHandle])).toEqual([
      ["one", null],
    ])
    expect(notes.some(({ message }) => message.includes("group"))).toBe(true)
  })

  test("a richer kind goes in as its words, and the file says so", async () => {
    const nodes: CanvasNode[] = [
      {
        id: "a",
        type: "rectangle",
        position: { x: 0.4, y: 0 },
        width: 100,
        height: 60,
        color: "blue",
        data: { text: "Pack" },
      },
    ]
    const { content, notes } = await write({ nodes, edges: [] }, "json-canvas")
    expect(JSON.parse(content).nodes).toEqual([
      {
        id: "a",
        type: "text",
        text: "Pack",
        x: 0,
        y: 0,
        width: 100,
        height: 60,
        color: expect.stringMatching(/^#[0-9a-f]{6}$/),
      },
    ])
    expect(notes).toHaveLength(1)
  })
})

// MARK: Safety

describe("a stranger's file", () => {
  test("keeps what's safe and lists the rest", () => {
    const { nodes, notes } = read({
      version: 1,
      nodes: [
        {
          id: "link",
          type: "link",
          position: { x: 0, y: 0 },
          data: { url: "javascript:alert(1)", title: "Free" },
        },
        {
          id: "http",
          type: "image",
          position: { x: 0, y: 0 },
          data: { src: "http://example.com/track.png" },
        },
        {
          id: "huge",
          type: "image",
          position: { x: 0, y: 0 },
          data: { src: HUGE },
        },
        {
          id: "fine",
          type: "image",
          position: { x: 0, y: 0 },
          data: { src: PNG, deep: [{ href: " JavaScript:alert(2)" }] },
        },
        {
          id: "colour",
          type: "rectangle",
          position: { x: 0, y: 0 },
          color: "url(https://example.com)",
          data: { text: "<script>alert(3)</script>" },
        },
      ],
      edges: [
        {
          id: "edge",
          source: "link",
          target: "fine",
          line: { color: "expression(1)", width: "thick" },
        },
      ],
    })
    expect(nodes.map(({ data, color }) => [data, color])).toEqual([
      [{ url: "", title: "Free" }, undefined],
      [{ src: "" }, undefined],
      [{ src: "" }, undefined],
      [{ src: PNG, deep: [{ href: "" }] }, undefined],
      [{ text: "<script>alert(3)</script>" }, undefined],
    ])
    expect(
      [...new Set(notes.map(({ id }) => id))].sort((a, b) =>
        (a ?? "").localeCompare(b ?? "")
      )
    ).toEqual(["colour", "edge", "fine", "http", "huge", "link"])
  })

  test("words can't leave the drawing they're in", async () => {
    const { content } = await write(
      {
        nodes: [
          {
            id: "a",
            type: "rectangle",
            position: { x: 0, y: 0 },
            width: 400,
            height: 60,
            data: { text: '</text><script>alert(1)</script>"&\u0000' },
          },
          {
            id: "b",
            type: "image",
            position: { x: 0, y: 100 },
            data: { src: 'javascript:alert("x")', alt: "x" },
          },
        ],
        edges: [
          { id: "e", source: "a", target: "b", label: "<image href='x'/>" },
        ],
      },
      "svg",
      { title: "</title><script>" }
    )
    expect(content).not.toMatch(/<script|javascript:|<image/)
    expect(content).not.toContain("\u0000")
    expect(content).toContain("&lt;script&gt;alert(1)&lt;/script&gt;")
  })
})

// MARK: Pictures

describe("SVG", () => {
  const nodes: CanvasNode[] = [
    {
      id: "frame",
      type: "group",
      position: { x: 0, y: 0 },
      width: 400,
      height: 200,
      data: { label: "Area" },
    },
    {
      id: "a",
      type: "rectangle",
      parentId: "frame",
      position: { x: 20, y: 40 },
      width: 120,
      height: 60,
      color: "blue",
      data: { text: "One long line of words that wraps" },
    },
    {
      id: "b",
      type: "custom",
      position: { x: 500, y: 40 },
      data: { title: "Card", description: "What it does" },
    },
  ]
  const edges = [
    { id: "e", source: "a", target: "b", type: "straight", label: "goes to" },
  ]

  test("draws areas, lines, then nodes, then words on the lines", async () => {
    const { content, fileName, mimeType } = await write(
      { nodes, edges },
      "svg",
      { title: "Order Fulfilment — v2" }
    )
    expect(fileName).toBe("order-fulfilment-v2.svg")
    expect(mimeType).toBe("image/svg+xml")
    const at = (text: string) => content.indexOf(text)
    expect(at("Area")).toBeLessThan(at('stroke-linecap="round"'))
    expect(at('stroke-linecap="round"')).toBeLessThan(at("One long"))
    expect(at("Card")).toBeLessThan(at("goes to"))
    expect(content.match(/<tspan/g)?.length).toBeGreaterThan(5)
    // A child sits on its parent.
    expect(content).toContain("translate(20 40)")
    expect(content).toContain('viewBox="-32 -32 804')
  })

  test("a folded group is one card, and only what's asked for is drawn", async () => {
    const folded = nodes.map((node) =>
      node.id === "frame" ? { ...node, collapsed: true } : node
    )
    const whole = await write({ nodes: folded, edges }, "svg")
    expect(whole.content).not.toContain("One long")
    expect(whole.content).toContain("Area")
    const part = await write({ nodes, edges }, "svg", { nodeIds: ["b"] })
    expect(part.content).toContain("Card")
    expect(part.content).not.toContain("goes to")
  })
})

test("a look's lines and handwriting are in the file, as on the canvas", async () => {
  const node: CanvasNode = {
    id: "a",
    type: "rectangle",
    position: { x: 0, y: 0 },
    width: 120,
    height: 60,
    data: { text: "Phone", fill: "hatch" },
  }
  const { line, hatch } = sketchLook.drawShape(
    shape("rectangle").outline({ width: 120, height: 60 }),
    node
  )
  const plain = await write({ nodes: [node], edges: [] }, "svg")
  const byHand = await write({ nodes: [node], edges: [] }, "svg", {
    kits: [...KITS, defineCanvasKit({ name: "look", look: sketchLook })],
  })
  expect(hatch).not.toBe("")
  expect(byHand.content).toContain(line)
  expect(byHand.content).toContain(hatch)
  expect(byHand.content).toContain(HAND_FONT)
  expect(plain.content).not.toContain(HAND_FONT)
})

test("words on one line on the canvas stay on one, and a box's words break", async () => {
  const words = "Wonderful Monday mornings"
  const kits = [
    defineCanvasKit({
      name: "words",
      nodes: [{ ...SHAPES.nodes![2]!, toSvg: drawText }],
    }),
  ]
  const draw = async (height: number) => {
    const node: CanvasNode = {
      id: "a",
      type: "text",
      position: { x: 0, y: 0 },
      // Less than the words are guessed to need.
      width: 150,
      height,
      data: { text: words },
    }
    const { content } = await write({ nodes: [node], edges: [] }, "svg", {
      kits,
    })
    return content.match(/<tspan/g)?.length
  }
  expect(await draw(30)).toBe(1)
  expect(await draw(52)).toBe(2)
})

test("our own file comes back the same", async () => {
  const nodes: CanvasNode[] = [
    {
      id: "a",
      type: "rectangle",
      position: { x: 3, y: 4 },
      width: 100,
      height: 50,
      color: "teal",
      locked: true,
      data: { text: "A", extra: [1, { deep: true }] },
      selected: true,
    },
    { id: "b", type: "from-another-app", position: { x: 9, y: 9 }, data: {} },
  ]
  const edges = [
    {
      id: "e",
      source: "a",
      target: "b",
      waypoints: [{ x: 1, y: 2 }],
      labels: { start: "1", end: "n" },
      line: { dash: "dotted" as const, color: "red" },
    },
  ]
  const { content } = await write({ nodes, edges }, "json")
  const back = read(content)
  const { selected: _selected, ...saved } = nodes[0]!
  expect(back.nodes).toEqual([saved, nodes[1]])
  expect(back.edges).toEqual(edges)
  expect(back.notes).toHaveLength(1)
})

// MARK: Pasting

describe("pasting", () => {
  const picture = (change: Partial<CanvasPictureFile> = {}) => ({
    picture: {
      file: "file",
      name: "cat.png",
      width: 1000,
      height: 500,
      preview: "blob:1",
      getInline: async () => PNG,
      ...change,
    },
  })

  function open(options?: Parameters<typeof createExportKit>[1]) {
    const notify = vi.fn()
    const { store, api } = createCanvasController({
      kits: [SHAPES, createExportKit(PLATFORM, options)],
      defaultNodes: NO_NODES,
    })
    store.subscribe(() => {
      const { notice } = store.get()
      if (notice) notify(notice.message)
    })
    const paste = (text: string, files: unknown[] = []) =>
      api.pasteInput({ text, files, at: { x: 100, y: 50 } })
    return { api, store, paste, notify }
  }

  test("a diagram, a link, a picture's address and plain words each land", async () => {
    const { api, paste } = open()
    await paste("flowchart LR\nA[One] --> B[Two]")
    expect(api.getNodes()).toHaveLength(2)
    expect(api.getEdges()).toHaveLength(1)
    expect(api.getNodes()[0]?.position.x).toBe(100)
    await paste("https://fabricator.sharphaw.com/docs")
    expect(api.getNodes().at(-1)).toMatchObject({
      type: "link",
      position: { x: 100, y: 50 },
    })
    await paste("https://example.com/a.png?w=2")
    expect(api.getNodes().at(-1)?.type).toBe("image")
    await paste("Call Ana\nabout June")
    expect(api.getNodes().at(-1)).toMatchObject({
      type: "text",
      data: { text: "Call Ana\nabout June" },
    })
    api.undo()
    api.undo()
    api.undo()
    api.undo()
    expect(api.getNodes()).toHaveLength(0)
  })

  test("says what a pasted diagram left out", async () => {
    const { api, paste, notify } = open()
    await paste("flowchart LR\nA --> B\n???")
    expect(api.getNodes()).toHaveLength(2)
    expect(notify).toHaveBeenCalledWith(
      "Line 3: This line couldn't be read: ???"
    )
  })

  test("a picture stays in the document when it's small enough", async () => {
    const { api, paste, notify } = open()
    await paste("", [picture()])
    expect(api.getNodes()[0]).toMatchObject({
      type: "image",
      data: { src: PNG, alt: "cat.png" },
      width: 360,
      height: 180,
    })
    await paste("", [picture({ getInline: async () => HUGE })])
    expect(api.getNodes()).toHaveLength(1)
    expect(notify).toHaveBeenCalledWith("This picture is over 1 MB.")
  })

  test("a picture goes through the upload and survives undo and redo", async () => {
    let finish: (value: unknown) => void = () => undefined
    const onUpload = vi.fn(
      (_file, { onProgress }: { onProgress: (progress: number) => void }) => {
        onProgress(40)
        return new Promise<unknown>((resolve) => {
          finish = resolve
        })
      }
    )
    const { api, paste } = open({ onUpload })
    await paste("", [picture()])
    const [node] = api.getNodes()
    expect(node?.data.src).toBe("")
    finish({ url: "https://cdn.example.com/cat.png" })
    await vi.waitFor(() =>
      expect(api.getNodes()[0]?.data.src).toBe(
        "https://cdn.example.com/cat.png"
      )
    )
    api.undo()
    expect(api.getNodes()).toHaveLength(0)
  })

  test("offers a command for each format that fits", () => {
    const { store } = open({ formats: ["svg", "json"] })
    const { commands, api } = store.get()
    const command = commands.find(({ id }) => id === "export")
    const items =
      typeof command?.items === "function"
        ? command.items(api.getCommandContext())
        : []
    expect(items.map(({ id }) => id)).toEqual(["export-json", "export-svg"])
  })
})

describe("a picture someone adds", () => {
  test("keeps its shape, at a size that reads and can be taken hold of", () => {
    expect(getPictureSize({ width: 3600, height: 1800 })).toEqual({
      width: 360,
      height: 180,
    })
    expect(getPictureSize({ width: 200, height: 100 })).toEqual({
      width: 200,
      height: 100,
    })
    expect(getPictureSize({ width: 12, height: 12 })).toEqual({
      width: 48,
      height: 48,
    })
    expect(getPictureSize({ width: 0, height: 0 }).width).toBeGreaterThan(0)
  })

  test("goes to the app's upload only as a file its platform has", async () => {
    const seen: unknown[] = []
    const isName = (file: unknown): file is string => typeof file === "string"
    const upload = getUpload<string>((file) => {
      seen.push(file)
      return Promise.resolve({ url: "https://acme.com/a.png" })
    }, isName)
    const helpers = {
      signal: new AbortController().signal,
      onProgress: () => undefined,
    }
    await upload?.("a.png", helpers)
    await upload?.({ name: "b.png" }, helpers)
    expect(seen).toEqual(["a.png"])
    expect(getUpload(undefined, isName)).toBeUndefined()
  })
})
