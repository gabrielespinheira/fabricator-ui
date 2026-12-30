// The whiteboard kit: a pen, a highlighter, an eraser and loose arrows, beside
// the diagram kit's notes, words, shapes and frames and the export kit's
// pictures and links. One set of data for web and React Native; each platform
// brings its icons and the components that draw ink.

import { type ReactNode } from "react"

import { getNodeOutline } from "./canvas-anchors"
import { type CanvasCommand, defineCanvasCommand } from "./canvas-command-model"
import { type CanvasApi } from "./canvas-controller"
import { connectLine, placeNode } from "./canvas-diagram-model"
import { type CanvasSvgContext } from "./canvas-format"
import {
  type CanvasField,
  type CanvasKit,
  type CanvasKitRegistry,
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  createKindNode,
  defineCanvasKit,
  defineCanvasNode,
} from "./canvas-kit-model"
import { type CanvasColorName, type CanvasLabels } from "./canvas-labels"
import { type CanvasLook, getLookLine } from "./canvas-look"
import {
  type CanvasData,
  type CanvasNode,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  getNodeRect,
  indexNodes,
} from "./canvas-model"
import { getOutlineCrossing } from "./canvas-outline"
import {
  readSketchFill,
  SKETCH_FILLS,
  type SketchFill,
  sketchLook,
} from "./canvas-sketch-look"
import {
  getStrokeBounds,
  getStrokeDistance,
  getStrokeDrawing,
} from "./canvas-stroke"
import {
  type CanvasLineEnd,
  type CanvasStrokePoint,
  type CanvasTool,
  defineCanvasTool,
} from "./canvas-tool-model"

// MARK: Words

type WhiteboardLabels = {
  drawing: string
  pen: string
  ink: string
  marker: string
  highlight: string
  eraser: string
  arrow: string
  color: string
  thickness: string
  thicknesses: Record<PenWidth, string>
  line: string
  lines: Record<ArrowDash, string>
  ends: string
  endings: Record<ArrowEnds, string>
  fill: string
  fills: Record<SketchFill, string>
  emptyTitle: string
  emptyDescription: string
}

const PEN_WIDTHS = ["thin", "medium", "thick"] as const
const ARROW_DASHES = ["solid", "dashed", "dotted"] as const
const ARROW_ENDS = ["none", "end", "both"] as const

type PenWidth = (typeof PEN_WIDTHS)[number]
type ArrowDash = (typeof ARROW_DASHES)[number]
type ArrowEnds = (typeof ARROW_ENDS)[number]

const WHITEBOARD_LABELS: WhiteboardLabels = {
  drawing: "Drawing",
  pen: "Pen",
  ink: "Drawing",
  marker: "Highlighter",
  highlight: "Highlight",
  eraser: "Eraser",
  arrow: "Arrow",
  color: "Color",
  thickness: "Thickness",
  thicknesses: { thin: "Thin", medium: "Medium", thick: "Thick" },
  line: "Line",
  lines: { solid: "Solid", dashed: "Dashed", dotted: "Dotted" },
  ends: "Ends",
  endings: { none: "None", end: "Arrow", both: "Both" },
  fill: "Fill",
  fills: { none: "None", hatch: "Hatched", cross: "Crossed", solid: "Solid" },
  emptyTitle: "Start with anything",
  emptyDescription:
    "Take the pen and sketch, drop a note, or paste a picture or a link.",
}

// MARK: Ink

/** How wide each tool draws, in canvas units. */
const INK_WIDTHS: Record<"pen" | "marker", Record<PenWidth, number>> = {
  pen: { thin: 2, medium: 4, thick: 8 },
  marker: { thin: 12, medium: 20, thick: 32 },
}

/** How much of what's under it a highlight lets through. */
const MARKER_OPACITY = 0.6

type InkData = CanvasData & {
  /** Each point as `[x, y]`, with a pen's pressure as a third number. */
  points: number[][]
  /** The box they were drawn in; a node made larger scales them. */
  box: [number, number]
  width: number
  isMarker?: boolean
}

const round = (value: number) => Math.round(value * 10) / 10

function readNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

/** What a node's data holds, whoever wrote it. */
function readInk(data: CanvasData) {
  const points: CanvasStrokePoint[] = Array.isArray(data.points)
    ? data.points.flatMap((point: unknown) => {
        if (!Array.isArray(point)) return []
        const [x, y, pressure] = point as unknown[]
        if (typeof x !== "number" || typeof y !== "number") return []
        return [{ x, y, ...(typeof pressure === "number" ? { pressure } : {}) }]
      })
    : []
  const width = Math.min(200, Math.max(0.5, readNumber(data.width, 4)))
  const box = Array.isArray(data.box) ? (data.box as unknown[]) : []
  const bounds = getStrokeBounds(points, width)
  return {
    points,
    width,
    isMarker: data.isMarker === true,
    box: {
      width: Math.max(1, readNumber(box[0], bounds.width)),
      height: Math.max(1, readNumber(box[1], bounds.height)),
    },
  }
}

/** A stroke that has just ended, as a node of its own. */
function createInkNode(
  id: string,
  points: readonly CanvasStrokePoint[],
  {
    width,
    color,
    isMarker,
  }: {
    width: number
    color?: string
    isMarker?: boolean
  }
): CanvasNode<InkData> | null {
  if (points.length === 0) return null
  const bounds = getStrokeBounds(points, width)
  const x = Math.floor(bounds.x)
  const y = Math.floor(bounds.y)
  const box: [number, number] = [
    Math.ceil(bounds.x + bounds.width) - x,
    Math.ceil(bounds.y + bounds.height) - y,
  ]
  return {
    id,
    type: "ink",
    position: { x, y },
    width: box[0],
    height: box[1],
    ...(color && color !== "none" ? { color } : {}),
    data: {
      points: points.map(({ x: px, y: py, pressure }) => [
        round(px - x),
        round(py - y),
        ...(pressure === undefined ? [] : [Math.round(pressure * 100) / 100]),
      ]),
      box,
      width,
      ...(isMarker ? { isMarker } : {}),
    },
  }
}

// MARK: Loose arrows

type ArrowData = CanvasData & {
  /** Its ends as shares of its box, so one made larger keeps its way. */
  from: [number, number]
  to: [number, number]
  ends?: ArrowEnds
  line?: { width?: PenWidth; dash?: ArrowDash }
}

/** An arrow is drawn with a pen's weight, not a connector's. */
const ARROW_WIDTHS: Record<PenWidth, number> = {
  thin: 1.5,
  medium: 2.5,
  thick: 4,
}

/** Room round a level or an upright arrow, for its head and for a finger. */
const ARROW_ROOM = 16

function createArrowNode(
  id: string,
  from: CanvasPosition,
  to: CanvasPosition,
  {
    color,
    width = "medium",
    dash = "solid",
  }: { color?: string; width?: PenWidth; dash?: ArrowDash } = {}
): CanvasNode<ArrowData> {
  // An axis it hardly moves along still gets a box to hold its head.
  const getSpan = (a: number, b: number) => {
    const length = Math.abs(b - a)
    const size = Math.max(ARROW_ROOM, Math.ceil(length))
    const start = Math.round(Math.min(a, b) - (size - length) / 2)
    return {
      start,
      size,
      getShare: (value: number) =>
        Math.round(((value - start) / size) * 1000) / 1000,
    }
  }
  const across = getSpan(from.x, to.x)
  const down = getSpan(from.y, to.y)
  return {
    id,
    type: "arrow",
    position: { x: across.start, y: down.start },
    width: across.size,
    height: down.size,
    ...(color && color !== "none" ? { color } : {}),
    data: {
      from: [across.getShare(from.x), down.getShare(from.y)],
      to: [across.getShare(to.x), down.getShare(to.y)],
      ends: "end",
      line: { width, dash },
    },
  }
}

/** On the edge of what it was drawn from, not in the middle of it. */
function getArrowStart(
  { from, to }: { from: CanvasLineEnd; to: CanvasLineEnd },
  api: CanvasApi,
  kit: CanvasKitRegistry
): CanvasPosition {
  const node = from.nodeId ? api.getNode(from.nodeId) : undefined
  const box = node && api.getNodeBounds(node.id)
  if (!node || !box) return from.point
  const outline = getNodeOutline(
    kit.nodes.get(node.type ?? "default"),
    node.data,
    box
  )
  return getOutlineCrossing(outline?.polygon, box, to.point, {
    x: from.point.x - box.x,
    y: from.point.y - box.y,
  })
}

type ArrowDrawing = {
  path: string
  heads: string
  width: number
  dashes?: string
}

function readPair(value: unknown, fallback: [number, number]) {
  const [x, y] = Array.isArray(value) ? (value as unknown[]) : fallback
  return { x: readNumber(x, fallback[0]), y: readNumber(y, fallback[1]) }
}

/** An arrow's two ends in a box of a size. */
function getArrowEnds(data: CanvasData, { width, height }: CanvasSize) {
  const from = readPair(data.from, [0, 0.5])
  const to = readPair(data.to, [1, 0.5])
  return {
    from: { x: from.x * width, y: from.y * height },
    to: { x: to.x * width, y: to.y * height },
  }
}

/** The line and the heads of an arrow at a size. */
function getArrowDrawing(data: CanvasData, size: CanvasSize): ArrowDrawing {
  const { from, to } = getArrowEnds(data, size)
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const line =
    typeof data.line === "object" && data.line !== null
      ? (data.line as Record<string, unknown>)
      : {}
  const width = ARROW_WIDTHS[readPenWidth(line.width)]
  const ends = ARROW_ENDS.find((value) => value === data.ends) ?? "end"
  const reach = Math.min(length / 2, 6 + width * 2.5)
  // Back along the line from its tip, and out to each side.
  const getHead = (tip: CanvasPosition, back: 1 | -1) => {
    const dx = (back * (to.x - from.x)) / length
    const dy = (back * (to.y - from.y)) / length
    const at = (side: 1 | -1) =>
      `${round(tip.x + reach * (dx - side * 0.6 * dy))} ${round(tip.y + reach * (dy + side * 0.6 * dx))}`
    return `M${at(1)}L${round(tip.x)} ${round(tip.y)}L${at(-1)}`
  }
  return {
    path: `M${round(from.x)} ${round(from.y)}L${round(to.x)} ${round(to.y)}`,
    heads: `${ends === "both" ? getHead(from, 1) : ""}${ends === "none" ? "" : getHead(to, -1)}`,
    width,
    dashes:
      line.dash === "dashed"
        ? `${width * 4} ${width * 3}`
        : line.dash === "dotted"
          ? `0.1 ${width * 2.6}`
          : undefined,
  }
}

/** The same arrow in the canvas's look; its place and its ends stay. */
function drawArrowBy(
  look: CanvasLook | undefined,
  drawing: ArrowDrawing,
  id: string
): ArrowDrawing {
  const { path, heads, dashes } = drawing
  return {
    ...drawing,
    path: getLookLine(look, path, id, dashes !== undefined),
    heads: getLookLine(look, heads, `${id}-heads`),
  }
}

// MARK: Erasing

/** How far from a line the eraser still catches it, in canvas units. */
const ERASER_REACH = 8

function getPlacedPoint(
  point: CanvasPosition,
  rect: CanvasRect,
  box: CanvasSize
) {
  return {
    x: ((point.x - rect.x) / Math.max(1, rect.width)) * box.width,
    y: ((point.y - rect.y) / Math.max(1, rect.height)) * box.height,
  }
}

/** The drawings a stroke of the eraser went over: ink and loose arrows. */
function getErased(
  nodes: readonly CanvasNode[],
  stroke: readonly CanvasPosition[],
  reach = ERASER_REACH
): string[] {
  const byId = indexNodes(nodes)
  return nodes
    .filter((node) => {
      if (node.type !== "ink" && node.type !== "arrow") return false
      if (node.hidden || node.locked) return false
      const rect = getNodeRect(node, byId)
      const near = stroke.filter(
        ({ x, y }) =>
          x >= rect.x - reach &&
          x <= rect.x + rect.width + reach &&
          y >= rect.y - reach &&
          y <= rect.y + rect.height + reach
      )
      if (near.length === 0) return false
      if (node.type === "ink") {
        const { points, width, box } = readInk(node.data)
        return near.some(
          (point) =>
            getStrokeDistance(points, getPlacedPoint(point, rect, box)) <=
            reach + width / 2
        )
      }
      const { from, to } = getArrowEnds(node.data, rect)
      const ends = [from, to].map(({ x, y }) => ({
        x: rect.x + x,
        y: rect.y + y,
      }))
      return near.some((point) => getStrokeDistance(ends, point) <= reach)
    })
    .map(({ id }) => id)
}

/** The points between two of a stroke, so a quick one misses nothing. */
function fillStroke(points: readonly CanvasPosition[], step = ERASER_REACH) {
  const filled: CanvasPosition[] = []
  for (const [index, point] of points.entries()) {
    const before = points[index - 1]
    if (before) {
      const length = Math.hypot(point.x - before.x, point.y - before.y)
      const count = Math.min(200, Math.floor(length / step))
      for (let at = 1; at < count; at++)
        filled.push({
          x: before.x + ((point.x - before.x) * at) / count,
          y: before.y + ((point.y - before.y) * at) / count,
        })
    }
    filled.push(point)
  }
  return filled
}

// MARK: Pictures of it

function drawInk(
  data: CanvasData,
  { size, scheme, getColor }: CanvasSvgContext,
  { color }: CanvasNode
) {
  const { points, width, box, isMarker } = readInk(data)
  const { path, isFilled } = getStrokeDrawing(points, width)
  if (!path) return ""
  const ink = getColor(color, isMarker ? "marker" : color ? "line" : "text")
  const look = isFilled
    ? `fill="${ink}"`
    : `fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`
  const scale = `${round((size.width / box.width) * 100) / 100} ${round((size.height / box.height) * 100) / 100}`
  return `<path d="${path}" transform="scale(${scale})" ${look}${isMarker ? ` opacity="${MARKER_OPACITY}" style="mix-blend-mode:${scheme === "dark" ? "screen" : "multiply"}"` : ""}/>`
}

function drawArrow(
  data: CanvasData,
  { size, getColor, look: canvasLook }: CanvasSvgContext,
  { id, color }: CanvasNode
) {
  const { path, heads, width, dashes } = drawArrowBy(
    canvasLook,
    getArrowDrawing(data, size),
    id
  )
  const look = `fill="none" stroke="${getColor(color, color ? "line" : "text")}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`
  return `<path d="${path}" ${look}${dashes ? ` stroke-dasharray="${dashes}"` : ""}/><path d="${heads}" ${look}/>`
}

// MARK: The kit

type WhiteboardKitPlatform = {
  /** The diagram kit's shared kinds and tools, as the platform draws them. */
  diagram: CanvasKit
  /** The export kit: pictures, links, paste and files. */
  media: CanvasKit
  components: { ink: CanvasNodeComponent; arrow: CanvasNodeComponent }
  icons: Record<"pen" | "marker" | "eraser" | "arrow", ReactNode> & {
    fill?: ReactNode
  }
  /** The colours and widths a pen offers while it's in use. */
  getPenOptions: (tool: "pen" | "marker") => ReactNode
  /** The same for what a sketch draws with: colours, and what's named. */
  getSketchOptions?: (
    tool: string,
    offers: { hasWidths?: boolean; hasFills?: boolean }
  ) => ReactNode
}

type WhiteboardKitOptions = {
  /** The kit's words, for another language or an app's own terms. */
  labels?: Partial<WhiteboardLabels>
  /** The kinds and tools to leave out. */
  exclude?: readonly string[]
  /**
   * `sketch` draws every shape, line and arrow as if by hand, each the same
   * way every time, fills shapes with hatching and writes in a handwritten
   * font. Shapes and arrows then offer their colour while they're drawn.
   */
  look?: "sketch"
}

const CANVAS_WORDS: Partial<CanvasLabels> = {
  node: "item",
  addNode: "Add to the board…",
  library: "Add to the board",
  libraryPlaceholder: "Search shapes and more…",
  search: "Find on the board",
  searchPlaceholder: "Find something or a command…",
  insertNode: "Add something here",
  nodes: "Items",
}

/** What a pen offers beside the toolbar; the inspector has the whole palette. */
const PEN_COLORS = [
  "none",
  "blue",
  "green",
  "yellow",
  "orange",
  "red",
  "purple",
] as const satisfies readonly CanvasColorName[]

function readPenWidth(value: unknown): PenWidth {
  return PEN_WIDTHS.find((width) => width === value) ?? "medium"
}

function readDash(value: unknown): ArrowDash {
  return ARROW_DASHES.find((dash) => dash === value) ?? "solid"
}

/** What a quick bar offers of the fills; the inspector and the menu have all. */
const QUICK_FILLS = [
  "none",
  "hatch",
  "solid",
] as const satisfies readonly SketchFill[]

function readColor({ color }: CanvasData) {
  return typeof color === "string" && color !== "none" ? color : undefined
}

/** The diagram kit's shapes, with a fill and a pen's line to choose. */
function createSketchShapes(
  { nodes }: CanvasKit,
  labels: WhiteboardLabels,
  lineFields: readonly CanvasField[]
): CanvasNodeDefinition[] {
  return nodes.map((node) =>
    node.outline && node.fields && typeof node.fields !== "function"
      ? {
          ...node,
          fields: [
            ...node.fields,
            {
              type: "segmented",
              name: "fill",
              label: labels.fill,
              options: SKETCH_FILLS.map((value) => ({
                value,
                label: labels.fills[value],
              })),
            },
            ...lineFields,
          ],
        }
      : node
  )
}

/**
 * A shape's tool on a sketch: it draws in the colour, fill and line its
 * settings say, and doesn't start its text, since the next shape may be right
 * beside it.
 */
function createSketchTool(
  tool: CanvasTool,
  definition: CanvasNodeDefinition,
  options: ReactNode
): CanvasTool {
  if (tool.gesture !== "rect") return tool
  const { preview } = tool
  return defineCanvasTool({
    ...tool,
    gesture: "rect",
    settings: { color: "none", fill: "none", width: "medium", dash: "solid" },
    options,
    preview: (settings) => ({
      ...(typeof preview === "function" ? preview(settings) : preview),
      color: readColor(settings),
    }),
    commit: ({ rect, isDragged }, { api, settings }) => {
      const color = readColor(settings)
      const node = createKindNode(definition, api.createId(), {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
      })
      placeNode(
        api,
        {
          ...node,
          ...(color ? { color } : {}),
          // One that wasn't dragged is as big as its words need.
          ...(isDragged
            ? {
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              }
            : {}),
          data: {
            ...node.data,
            fill: readSketchFill(settings.fill),
            line: {
              width: readPenWidth(settings.width),
              dash: readDash(settings.dash),
            },
          },
        },
        false
      )
    },
  })
}

/** Joins two shapes with a line that looks as the arrow tool is set to. */
function connectSketch(
  ends: { from: CanvasLineEnd; to: CanvasLineEnd },
  { api, settings }: { api: CanvasApi; settings: CanvasData }
) {
  api.transact(() => {
    const known = new Set(api.getEdges().map(({ id }) => id))
    connectLine(ends, { api })
    const edge = api.getEdges().find(({ id }) => !known.has(id))
    if (!edge) return
    api.updateEdge(edge.id, {
      line: {
        color: readColor(settings),
        width: readPenWidth(settings.width),
        dash: readDash(settings.dash),
      },
    })
  })
}

function createFillCommand(
  labels: WhiteboardLabels,
  icon: ReactNode,
  kinds: readonly string[]
): CanvasCommand {
  return defineCanvasCommand({
    id: "sketch-fill",
    label: labels.fill,
    icon,
    group: "arrange",
    kinds,
    surfaces: ["node-menu", "selection-bar"],
    items: SKETCH_FILLS.map((fill) => ({
      id: `sketch-fill-${fill}`,
      label: labels.fills[fill],
      isActive: ({ nodes }) =>
        nodes.every(({ data }) => readSketchFill(data.fill) === fill),
      run: ({ api, nodes }) =>
        api.applyNodeChanges(
          nodes.map(({ id, data }) => ({
            id,
            type: "update",
            item: { data: { ...data, fill } },
          }))
        ),
    })),
  })
}

function createWhiteboardKit(
  {
    diagram,
    media,
    components,
    icons,
    getPenOptions,
    getSketchOptions,
  }: WhiteboardKitPlatform,
  { labels: own, exclude = [], look }: WhiteboardKitOptions = {}
): CanvasKit {
  const labels: WhiteboardLabels = { ...WHITEBOARD_LABELS, ...own }
  const isSketch = look === "sketch"
  const isKept = (item: { type?: string; id?: string }) =>
    !exclude.includes(item.type ?? "") && !exclude.includes(item.id ?? "")

  const createPen = (id: "pen" | "marker") =>
    defineCanvasTool({
      id,
      label: labels[id],
      icon: icons[id],
      shortcut: id === "pen" ? "p" : "m",
      gesture: "stroke",
      isKept: true,
      settings: { color: id === "pen" ? "none" : "yellow", width: "medium" },
      options: getPenOptions(id),
      preview: ({ color, width }) => ({
        ...(typeof color === "string" && color !== "none" ? { color } : {}),
        width: INK_WIDTHS[id][readPenWidth(width)],
        ...(id === "marker" ? { opacity: MARKER_OPACITY, isMarker: true } : {}),
      }),
      commit: ({ points }, { api, settings }) => {
        const node = createInkNode(api.createId(), points, {
          width: INK_WIDTHS[id][readPenWidth(settings.width)],
          color:
            typeof settings.color === "string" ? settings.color : undefined,
          isMarker: id === "marker",
        })
        // It isn't selected: the next stroke may start right on top of it.
        if (node) api.addNodes([node], { select: false })
      },
    })

  const erase = (api: CanvasApi, points: readonly CanvasPosition[]) =>
    getErased(
      api.getNodes(),
      fillStroke(points),
      ERASER_REACH / api.getViewport().zoom
    )

  const eraser = defineCanvasTool({
    id: "eraser",
    label: labels.eraser,
    icon: icons.eraser,
    shortcut: "e",
    gesture: "stroke",
    isKept: true,
    preview: { width: ERASER_REACH * 2, opacity: 0.12 },
    // What it has gone over fades, and leaves when it's lifted.
    update: ({ points }, { api }) =>
      api.setDraft({
        nodes: [],
        edges: [],
        marks: new Map(erase(api, points).map((id) => [id, "removed"])),
      }),
    commit: ({ points }, { api }) => {
      api.setDraft(null)
      const nodeIds = erase(api, points)
      if (nodeIds.length > 0) api.deleteElements({ nodeIds })
    },
    cancel: ({ api }) => api.setDraft(null),
  })

  const arrow = defineCanvasTool({
    id: "arrow",
    label: labels.arrow,
    icon: icons.arrow,
    shortcut: "l",
    gesture: "line",
    isLoose: true,
    ...(isSketch
      ? {
          settings: { color: "none", width: "medium", dash: "solid" },
          options: getSketchOptions?.("arrow", { hasWidths: true }),
        }
      : {}),
    preview: (settings) => ({
      color: readColor(settings),
      width: ARROW_WIDTHS[readPenWidth(settings.width)],
    }),
    commit: ({ from, to }, context) => {
      const { api, state, settings } = context
      // From one thing to another it's a line that follows them both.
      if (from.nodeId && to.nodeId) {
        if (!isSketch) connectLine({ from, to }, context)
        else connectSketch({ from, to }, context)
      } else
        placeNode(
          api,
          createArrowNode(
            api.createId(),
            getArrowStart({ from, to }, api, state.kit),
            to.point,
            {
              color: readColor(settings),
              width: readPenWidth(settings.width),
              dash: readDash(settings.dash),
            }
          ),
          false
        )
    },
  })

  const width = {
    type: "segmented",
    name: "line.width",
    label: labels.thickness,
    options: PEN_WIDTHS.map((value) => ({
      value,
      label: labels.thicknesses[value],
    })),
  } as const
  const dash = {
    type: "segmented",
    name: "line.dash",
    label: labels.line,
    options: ARROW_DASHES.map((value) => ({
      value,
      label: labels.lines[value],
    })),
  } as const

  const kinds = isSketch
    ? createSketchShapes(diagram, labels, [width, dash])
    : diagram.nodes
  const shapeKinds = kinds.filter(({ outline }) => outline !== undefined)
  const getTool = (id: string) =>
    diagram.tools
      .filter((tool) => tool.id === id || tool.group === id)
      .map((tool) => {
        const shape = shapeKinds.find(({ type }) => type === tool.id)
        return isSketch && shape
          ? createSketchTool(
              tool,
              shape,
              getSketchOptions?.(tool.id, { hasFills: true })
            )
          : tool
      })
  const shapeGroup = diagram.tools.find(
    ({ gesture, group }) => Boolean(group) && gesture === "rect"
  )?.group
  const tools: CanvasTool[] = [
    createPen("pen"),
    createPen("marker"),
    eraser,
    ...getTool("note"),
    ...(shapeGroup ? getTool(shapeGroup) : []),
    ...getTool("text"),
    arrow,
    ...getTool("frame"),
  ]

  return defineCanvasKit({
    name: "whiteboard",
    nodes: [
      ...kinds,
      ...media.nodes,
      defineCanvasNode<CanvasData>({
        type: "ink",
        label: labels.ink,
        icon: icons.pen,
        group: labels.drawing,
        isListed: false,
        isColorable: true,
        anchors: "none",
        resize: { minWidth: 8, minHeight: 8, keepAspectRatio: true },
        component: components.ink,
        isHighlight: (data) => data.isMarker === true,
        getName: (data) => (data.isMarker ? labels.highlight : labels.ink),
        toSvg: drawInk,
      }),
      defineCanvasNode<CanvasData>({
        type: "arrow",
        label: labels.arrow,
        icon: icons.arrow,
        group: labels.drawing,
        isListed: false,
        isColorable: true,
        anchors: "none",
        resize: { minWidth: ARROW_ROOM, minHeight: ARROW_ROOM },
        component: components.arrow,
        toSvg: drawArrow,
        fields: [
          width,
          dash,
          {
            type: "segmented",
            name: "ends",
            label: labels.ends,
            options: ARROW_ENDS.map((value) => ({
              value,
              label: labels.endings[value],
            })),
          },
        ],
      }),
    ].filter(isKept),
    edges: diagram.edges,
    tools: tools.filter(isKept),
    commands: [
      ...diagram.commands,
      ...(isSketch
        ? [
            createFillCommand(
              labels,
              icons.fill,
              shapeKinds.map(({ type }) => type)
            ),
          ]
        : []),
      ...media.commands,
    ].filter(isKept),
    layouts: diagram.layouts,
    formats: media.formats,
    onPaste: media.onPaste,
    empty: {
      title: labels.emptyTitle,
      description: labels.emptyDescription,
      kinds: ["note", "text", "rectangle"].filter(
        (type) => !exclude.includes(type)
      ),
    },
    labels: CANVAS_WORDS,
    edgeDefaults: { type: "bezier", markers: { end: "arrow" } },
    look: isSketch ? sketchLook : undefined,
  })
}

export {
  ARROW_DASHES,
  createArrowNode,
  createInkNode,
  createWhiteboardKit,
  drawArrowBy,
  getArrowDrawing,
  getArrowEnds,
  getErased,
  INK_WIDTHS,
  MARKER_OPACITY,
  PEN_COLORS,
  PEN_WIDTHS,
  QUICK_FILLS,
  readDash,
  readInk,
  readPenWidth,
  WHITEBOARD_LABELS,
  type ArrowDash,
  type ArrowData,
  type InkData,
  type PenWidth,
  type WhiteboardKitOptions,
  type WhiteboardKitPlatform,
  type WhiteboardLabels,
}
