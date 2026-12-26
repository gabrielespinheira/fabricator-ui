import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

// The board the page opens with: a workshop about a launch. Load yours with
// `parseCanvasDocument` from the canvas, and save what `canvas.toJSON()`
// returns.

export const BOARD_NAME = "Launch workshop"

/** A ring drawn by hand round a box: once and a bit, never quite closed. */
function drawRing(width: number, height: number) {
  return Array.from({ length: 27 }, (_, step) => {
    const angle = -2.5 + (step / 26) * 6.9
    return [
      Math.round(width / 2 + Math.cos(angle) * (width / 2 - 14 + step * 0.35)),
      Math.round(
        height / 2 + Math.sin(angle) * (height / 2 - 12 + step * 0.25)
      ),
    ]
  })
}

/** A picture of a page: enough of one to talk about. */
const SKETCH = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 400" fill="none" stroke="#78716c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect width="580" height="400" fill="#fafaf9" stroke="none"/><path d="M36 42h64M392 42h40M456 42h40M520 42h24"/><path d="M36 122h232M36 158h188" stroke="#292524" stroke-width="9"/><path d="M36 202h210M36 222h176"/><rect x="36" y="252" width="118" height="40" rx="20" fill="#292524" stroke="none"/><rect x="318" y="100" width="226" height="200" rx="14"/><path d="M318 250l64-58 52 44 40-32 70 58"/><circle cx="382" cy="148" r="17"/><path d="M36 352h140M220 352h140M404 352h140"/></svg>`
)}`

export const BOARD_NODES: CanvasNode[] = [
  {
    id: "title",
    type: "text",
    position: { x: 0, y: -72 },
    data: { text: "What do we show on launch day?", size: "lg" },
  },
  {
    id: "phone",
    type: "note",
    position: { x: 0, y: 0 },
    width: 184,
    height: 152,
    color: "yellow",
    data: { text: "Everyone asks how it works on a phone" },
  },
  {
    id: "workflow",
    type: "note",
    position: { x: 204, y: 12 },
    width: 184,
    height: 152,
    color: "yellow",
    data: { text: "Show one real workflow, not three demos" },
  },
  {
    id: "pricing",
    type: "note",
    position: { x: 0, y: 196 },
    width: 184,
    height: 152,
    color: "pink",
    data: { text: "Pricing page needs the team plan first" },
  },
  {
    id: "sketch",
    type: "image",
    position: { x: 512, y: -28 },
    width: 300,
    height: 207,
    data: { src: SKETCH, alt: "Homepage sketch" },
  },
  {
    id: "points-at",
    type: "arrow",
    position: { x: 400, y: 64 },
    width: 96,
    height: 24,
    data: {
      from: [0, 0.8],
      to: [1, 0.3],
      ends: "end",
      line: { width: "medium", dash: "solid" },
    },
  },
  {
    id: "date",
    type: "rectangle",
    position: { x: 262, y: 246 },
    width: 168,
    height: 60,
    data: { text: "Launch: 14 May" },
  },
  {
    id: "ring",
    type: "ink",
    position: { x: 232, y: 218 },
    width: 228,
    height: 116,
    color: "pink",
    data: { points: drawRing(228, 116), box: [228, 116], width: 4 },
  },
  {
    id: "film",
    type: "note",
    position: { x: 592, y: 236 },
    width: 200,
    height: 152,
    color: "teal",
    data: {
      text: "Record the film on Tuesday. Maya has the room until 14:00",
    },
  },
  {
    id: "highlight",
    type: "ink",
    position: { x: 214, y: 22 },
    width: 148,
    height: 24,
    color: "orange",
    data: {
      points: [
        [12, 13],
        [54, 11],
        [98, 13],
        [136, 12],
      ],
      box: [148, 24],
      width: 20,
      isMarker: true,
    },
  },
]

export const BOARD_EDGES: CanvasEdge[] = [
  {
    id: "date-film",
    source: "date",
    target: "film",
    type: "bezier",
    markers: { end: "arrow" },
  },
]
