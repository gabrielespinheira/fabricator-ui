import { describe, expect, it } from "vitest"

import { createAutomationKit } from "./canvas-automation-model"
import { createDiagramKit, DIAGRAM_SHAPES } from "./canvas-diagram-model"
import { createSvgFormat, writeCanvas } from "./canvas-export-model"
import { type CanvasKit, defineCanvasKit } from "./canvas-kit-model"
import { type CanvasNode } from "./canvas-model"
import {
  createWireframeKit,
  type WireframeKitPlatform,
} from "./canvas-wireframe-model"

// Every kind the kits bring draws itself for an exported picture. What it
// draws is looked at in the browser; here it has to be a file anyone's app can
// open, with every word in it and none of them run.

const Nothing = () => null
const NO_ICONS = new Proxy({}, { get: () => null })

const DIAGRAM = createDiagramKit({
  components: {
    text: Nothing,
    lane: Nothing,
    table: Nothing,
    topic: Nothing,
    icon: Nothing,
  },
  icons: NO_ICONS,
  getShapeIcon: () => null,
  getSystemIcon: () => null,
} as unknown as Parameters<typeof createDiagramKit>[0])
const AUTOMATION = createAutomationKit({
  components: { step: Nothing, resource: Nothing },
  icons: NO_ICONS,
} as unknown as Parameters<typeof createAutomationKit>[0])
const WIREFRAME = createWireframeKit({
  diagram: defineCanvasKit({ name: "diagram", nodes: [] }),
  elements: { icons: {}, glyphs: { "arrow-left": "←" } },
  icons: NO_ICONS,
  createScreen: () => Nothing,
  createLinkField: () => null,
} as unknown as WireframeKitPlatform)

const RUDE = `<script>alert("1")</script> & co`

/** Whether every tag that opens also closes, in order. */
function isBalanced(svg: string) {
  const open: string[] = []
  for (const [, closing, name, , self] of svg.matchAll(
    /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g
  )) {
    if (self) continue
    if (!closing) open.push(name ?? "")
    else if (open.pop() !== name) return false
  }
  return open.length === 0
}

async function draw(kit: CanvasKit, node: Omit<CanvasNode, "id" | "position">) {
  const format = createSvgFormat(() => ({}))
  const { content, notes } = await writeCanvas(
    {
      nodes: [{ id: "one", position: { x: 0, y: 0 }, ...node }],
      edges: [],
    },
    [format],
    { format: "svg", kits: [kit] }
  )
  if (typeof content !== "string") throw new Error("An SVG is text")
  return { svg: content, notes }
}

const CASES: [
  name: string,
  kit: CanvasKit,
  node: Omit<CanvasNode, "id" | "position">,
  words: string[],
][] = [
  ...DIAGRAM_SHAPES.map((shape): (typeof CASES)[number] => [
    `a ${shape}`,
    DIAGRAM,
    { type: shape, data: { text: `Ship ${RUDE}` } },
    ["Ship"],
  ]),
  [
    "a table",
    DIAGRAM,
    {
      type: "table",
      data: {
        title: `orders ${RUDE}`,
        rows: [
          { id: "1", name: "id", type: "uuid", key: "primary" },
          { id: "2", name: RUDE, type: "text" },
        ],
      },
    },
    ["orders", "uuid"],
  ],
  [
    "a topic",
    DIAGRAM,
    { type: "topic", data: { text: `Plan ${RUDE}` } },
    ["Plan"],
  ],
  [
    "a swimlane",
    DIAGRAM,
    { type: "lane", width: 600, height: 200, data: { label: `Sales ${RUDE}` } },
    ["Sales"],
  ],
  [
    "a step",
    AUTOMATION,
    {
      type: "branch",
      status: "success",
      data: {
        title: `Over $50? ${RUDE}`,
        branches: [
          { id: "yes", label: "Yes" },
          { id: "no", label: "No" },
        ],
      },
    },
    ["Over", "Yes", "No"],
  ],
  [
    "a screen",
    WIREFRAME,
    {
      type: "screen",
      data: {
        title: "Cart",
        path: "/cart",
        device: "iphone",
        content: [
          { id: "a", type: "heading", data: { text: `Basket ${RUDE}` } },
          {
            id: "b",
            type: "card",
            data: { title: "Tote" },
            children: [{ id: "c", type: "button", data: { text: "Pay" } }],
          },
        ],
      },
    },
    ["Basket", "Tote", "Pay"],
  ],
]

describe("a kind in an exported picture", () => {
  it.each(CASES)("draws %s", async (_name, kit, node, words) => {
    const { svg, notes } = await draw(kit, node)
    expect(notes).toEqual([])
    expect(svg.startsWith("<svg ")).toBe(true)
    expect(isBalanced(svg)).toBe(true)
    expect(svg).not.toMatch(/<script|undefined|NaN|Infinity/)
    const text = svg.replaceAll(/<[^>]+>/g, " ")
    for (const word of words) expect(text).toContain(word)
  })

  it("draws nothing that isn't a number from data that makes no sense", async () => {
    for (const [, kit, node] of CASES) {
      const { svg } = await draw(kit, {
        type: node.type,
        data: { text: null, rows: "x", branches: {}, content: 1 },
      })
      expect(svg).not.toMatch(/undefined|NaN|Infinity|\[object/)
    }
  })
})
