import { type Sketch } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import { type Visitor } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-room"
import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

// The sketches it opens with: one worked on by three people, a floor plan, one
// nobody has started, one with a very long name, and one that doesn't open the
// first time.

export const ME = { id: "ada", name: "Ada Lovelace", color: "purple" }

export const FIRST_ID = "photo-upload"
export const FAILING_ID = "old-roadmap"

type Point = readonly [x: number, y: number]

/** A stroke of the pen, as the points it went through on the sketch. */
function createStroke(
  id: string,
  points: readonly Point[],
  { color, width = 4 }: { color?: string; width?: number } = {}
): CanvasNode {
  const x = Math.min(...points.map(([at]) => at)) - width
  const y = Math.min(...points.map(([, at]) => at)) - width
  const right = Math.max(...points.map(([at]) => at)) + width
  const bottom = Math.max(...points.map(([, at]) => at)) + width
  const box = [right - x, bottom - y]
  return {
    id,
    type: "ink",
    position: { x, y },
    width: box[0],
    height: box[1],
    ...(color ? { color } : {}),
    data: { points: points.map(([a, b]) => [a - x, b - y]), box, width },
  }
}

/** Once round and a bit, as a ring drawn by hand is. */
function getRing(x: number, y: number, width: number, height: number): Point[] {
  return Array.from({ length: 27 }, (_, step): Point => {
    const angle = -2.4 + (step / 26) * 6.9
    return [
      Math.round(x + width / 2 + Math.cos(angle) * (width / 2 + step * 0.3)),
      Math.round(y + height / 2 + Math.sin(angle) * (height / 2 + step * 0.2)),
    ]
  })
}

const line = { type: "bezier", markers: { end: "arrow" } } as const

// MARK: How a photo gets online

const PHOTO_NODES: CanvasNode[] = [
  {
    id: "title",
    type: "text",
    position: { x: 0, y: -118 },
    width: 400,
    data: { text: "How a photo gets online", size: "xl" },
  },
  createStroke(
    "underline",
    [
      [6, -66],
      [84, -71],
      [170, -67],
      [262, -72],
      [348, -68],
      [240, -60],
      [150, -58],
    ],
    { color: "purple", width: 3 }
  ),
  {
    id: "phone",
    type: "rectangle",
    position: { x: 0, y: 8 },
    width: 148,
    height: 88,
    color: "blue",
    data: { text: "Phone", fill: "hatch" },
  },
  {
    id: "queue",
    type: "ellipse",
    position: { x: 292, y: 4 },
    width: 152,
    height: 96,
    data: { text: "Queue" },
  },
  {
    id: "resize",
    type: "diamond",
    position: { x: 560, y: -18 },
    width: 184,
    height: 140,
    color: "orange",
    data: { text: "Resize", fill: "solid" },
  },
  {
    id: "store",
    type: "cylinder",
    position: { x: 586, y: 220 },
    width: 132,
    height: 108,
    color: "green",
    data: { text: "Storage", fill: "cross" },
  },
  {
    id: "web",
    type: "cloud",
    position: { x: 836, y: 206 },
    width: 188,
    height: 132,
    color: "purple",
    data: { text: "Everyone", fill: "hatch" },
  },
  {
    id: "sizes",
    type: "note",
    position: { x: 836, y: -40 },
    width: 184,
    height: 124,
    color: "teal",
    data: { text: "Three sizes: list, screen and the original" },
  },
  createStroke("ring", getRing(272, -14, 192, 132), { color: "red" }),
  {
    id: "monday",
    type: "text",
    position: { x: 256, y: 196 },
    color: "red",
    data: { text: "Full every Monday morning" },
  },
  {
    id: "monday-arrow",
    type: "arrow",
    position: { x: 348, y: 134 },
    width: 24,
    height: 54,
    color: "red",
    data: {
      from: [0.3, 1],
      to: [0.7, 0],
      line: { width: "medium", dash: "solid" },
    },
  },
  {
    id: "offline",
    type: "note",
    position: { x: -8, y: 196 },
    width: 190,
    height: 132,
    color: "yellow",
    data: { text: "What if the phone goes offline halfway?" },
  },
  // The photo, arrived: a frame, two hills and the sun.
  createStroke(
    "photo-frame",
    [
      [1090, 226],
      [1128, 224],
      [1180, 226],
      [1181, 264],
      [1179, 308],
      [1132, 310],
      [1089, 308],
      [1091, 262],
      [1090, 224],
    ],
    { width: 3 }
  ),
  createStroke(
    "photo-hills",
    [
      [1092, 302],
      [1106, 278],
      [1118, 266],
      [1128, 280],
      [1136, 288],
      [1146, 274],
      [1156, 262],
      [1168, 280],
      [1178, 298],
    ],
    { color: "green", width: 3 }
  ),
  createStroke("photo-sun", getRing(1104, 236, 14, 14), {
    color: "orange",
    width: 3,
  }),
  {
    id: "photo-arrow",
    type: "arrow",
    position: { x: 1030, y: 256 },
    width: 48,
    height: 20,
    data: {
      from: [0, 0.6],
      to: [1, 0.4],
      line: { width: "medium", dash: "solid" },
    },
  },
]

const PHOTO_EDGES: CanvasEdge[] = [
  {
    ...line,
    id: "phone-queue",
    source: "phone",
    target: "queue",
    label: "upload",
  },
  { ...line, id: "queue-resize", source: "queue", target: "resize" },
  { ...line, id: "resize-store", source: "resize", target: "store" },
  {
    ...line,
    id: "store-web",
    source: "store",
    target: "web",
    line: { dash: "dashed" },
  },
]

// MARK: The kitchen

const KITCHEN_NODES: CanvasNode[] = [
  {
    id: "walls",
    type: "rectangle",
    position: { x: 0, y: 0 },
    width: 600,
    height: 400,
    zIndex: -1,
    data: { text: "", line: { width: "thick" } },
  },
  {
    id: "counter",
    type: "rectangle",
    position: { x: 16, y: 16 },
    width: 420,
    height: 72,
    color: "blue",
    data: { text: "Counter", fill: "hatch" },
  },
  {
    id: "fridge",
    type: "rectangle",
    position: { x: 494, y: 16 },
    width: 90,
    height: 90,
    color: "teal",
    data: { text: "Fridge", fill: "solid" },
  },
  {
    id: "island",
    type: "rectangle",
    position: { x: 150, y: 172 },
    width: 230,
    height: 92,
    color: "orange",
    data: { text: "Island, with the sink", fill: "cross" },
  },
  {
    id: "table",
    type: "ellipse",
    position: { x: 446, y: 236 },
    width: 124,
    height: 124,
    color: "green",
    data: { text: "Table", fill: "hatch" },
  },
  createStroke(
    "door",
    [
      [70, 400],
      [70, 372],
      [78, 350],
      [92, 334],
      [112, 324],
      [136, 322],
    ],
    { width: 3 }
  ),
  {
    id: "across",
    type: "arrow",
    position: { x: 0, y: -38 },
    width: 600,
    height: 16,
    data: { from: [0, 0.5], to: [1, 0.5], ends: "both", line: {} },
  },
  {
    id: "across-size",
    type: "text",
    position: { x: 270, y: -74 },
    data: { text: "5.6 m" },
  },
  {
    id: "plumber",
    type: "note",
    position: { x: 648, y: 32 },
    width: 184,
    height: 132,
    color: "yellow",
    data: { text: "Ask the plumber if the drain reaches the island" },
  },
  {
    id: "plumber-arrow",
    type: "arrow",
    position: { x: 392, y: 118 },
    width: 244,
    height: 90,
    color: "red",
    data: { from: [1, 0], to: [0, 1], line: { dash: "dashed" } },
  },
]

// MARK: From paying to the parcel

const ORDER_NODES: CanvasNode[] = [
  {
    id: "pays",
    type: "pill",
    position: { x: 0, y: 0 },
    width: 148,
    height: 64,
    color: "green",
    data: { text: "They pay", fill: "solid" },
  },
  {
    id: "packs",
    type: "rectangle",
    position: { x: 236, y: -8 },
    width: 260,
    height: 80,
    data: {
      text: "The warehouse packs it, if everything they ordered is in one place",
    },
  },
  {
    id: "arrives",
    type: "hexagon",
    position: { x: 584, y: -12 },
    width: 168,
    height: 88,
    color: "purple",
    data: { text: "It arrives", fill: "hatch" },
  },
]

const ORDER_EDGES: CanvasEdge[] = [
  { ...line, id: "pays-packs", source: "pays", target: "packs" },
  {
    ...line,
    id: "packs-arrives",
    source: "packs",
    target: "arrives",
    line: { dash: "dotted", width: "medium" },
  },
]

// MARK: The roadmap

const ROADMAP = [
  { when: "Spring", what: "Sign in with a passkey", color: "green" },
  { when: "Summer", what: "Works offline", color: "blue" },
  { when: "Autumn", what: "An app for the watch?", color: "purple" },
]

const ROADMAP_NODES: CanvasNode[] = ROADMAP.flatMap(
  ({ when, what, color }, index) => [
    {
      id: `when-${index}`,
      type: "text",
      position: { x: index * 250, y: 0 },
      data: { text: when },
    },
    {
      id: `what-${index}`,
      type: "rectangle",
      position: { x: index * 250, y: 40 },
      width: 210,
      height: 96,
      color,
      data: { text: what, fill: "hatch" },
    },
  ]
)

/** The sketches, made anew: the page changes what it's given. */
export function createSampleSketches(): Sketch[] {
  return [
    {
      id: FIRST_ID,
      name: "How a photo gets online",
      nodes: PHOTO_NODES,
      edges: PHOTO_EDGES,
    },
    { id: "kitchen", name: "Kitchen plan", nodes: KITCHEN_NODES, edges: [] },
    {
      id: "order",
      name: "What happens between someone paying and the parcel at their door, with every team that touches it",
      nodes: ORDER_NODES,
      edges: ORDER_EDGES,
    },
    { id: FAILING_ID, name: "Old roadmap", nodes: ROADMAP_NODES, edges: [] },
    { id: "blank", name: "Untitled sketch", nodes: [], edges: [] },
  ]
}

/** Who else is on which sketch. */
export const VISITORS: Record<string, readonly Visitor[]> = {
  [FIRST_ID]: [
    {
      person: { id: "maya", name: "Maya Chen", color: "orange" },
      stops: [
        { at: { x: 470, y: 176 } },
        { at: { x: 690, y: 92 }, nodeIds: ["resize"] },
        { at: { x: 758, y: 132 }, nodeIds: ["resize"] },
      ],
    },
    {
      person: { id: "daniel", name: "Daniel Okafor", color: "teal" },
      stops: [
        { at: { x: 900, y: 392 } },
        { at: { x: 168, y: 318 } },
        { at: { x: 214, y: 352 } },
      ],
    },
  ],
}
