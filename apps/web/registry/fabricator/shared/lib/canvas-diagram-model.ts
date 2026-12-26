// The diagram kit: shapes, words, notes, frames and lanes, tables, mind map
// topics and system icons, with the tools that draw them, the lines that join
// them and the commands a diagram needs. One set of data for web and React
// Native; each platform brings its icons and the few components the canvas
// can't draw from the data.

import { type ReactNode } from "react"

import {
  type CanvasCommand,
  type CanvasCommandContext,
  defineCanvasCommand,
} from "./canvas-command-model"
import { type CanvasApi } from "./canvas-controller"
import {
  createIconDrawing,
  createTableDrawing,
  drawLane,
  drawText,
  drawTopic,
} from "./canvas-diagram-svg"
import {
  type CanvasInset,
  type CanvasKit,
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  type CanvasNodeParts,
  createKindNode,
  defineCanvasEdge,
  defineCanvasKit,
  defineCanvasNode,
} from "./canvas-kit-model"
import { CANVAS_COLORS, type CanvasLabels } from "./canvas-labels"
import { createTreeLayout } from "./canvas-layout-tree"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeMarker,
  type CanvasNode,
  type CanvasRect,
  type CanvasSize,
  createCanvasId,
  createEdge,
  getNodeRect,
  indexNodes,
} from "./canvas-model"
import { type CanvasShapeOutline } from "./canvas-outline"
import { type CanvasTool, defineCanvasTool } from "./canvas-tool-model"

// MARK: Words

const DIAGRAM_SHAPES = [
  "rectangle",
  "square",
  "pill",
  "diamond",
  "ellipse",
  "parallelogram",
  "hexagon",
  "cylinder",
  "document",
  "trapezoid",
  "triangle",
  "cloud",
  "actor",
  "bracket",
] as const

type DiagramShape = (typeof DIAGRAM_SHAPES)[number]

const DIAGRAM_ICONS = [
  "user",
  "browser",
  "phone",
  "server",
  "function",
  "database",
  "cache",
  "queue",
  "storage",
  "mail",
  "key",
  "cloud",
] as const

type DiagramIcon = (typeof DIAGRAM_ICONS)[number]

const DIAGRAM_LINES = ["solid", "dashed", "dotted"] as const
const DIAGRAM_ENDS = ["none", "end", "both"] as const
const DIAGRAM_TEXT_SIZES = ["sm", "md", "lg", "xl"] as const
const DIAGRAM_KEYS = ["none", "primary", "foreign", "unique"] as const

type DiagramTextSize = (typeof DIAGRAM_TEXT_SIZES)[number]

type DiagramLabels = {
  shapes: string
  shape: Record<DiagramShape, string>
  changeShape: string
  words: string
  text: string
  size: string
  sizes: Record<DiagramTextSize, string>
  note: string
  containers: string
  frame: string
  lane: string
  data: string
  table: string
  newTable: string
  name: string
  row: string
  rows: string
  addRow: string
  type: string
  key: string
  keys: Record<(typeof DIAGRAM_KEYS)[number], string>
  mindMap: string
  topic: string
  addTopic: string
  addSibling: string
  deleteBranch: string
  system: string
  icon: string
  icons: Record<DiagramIcon, string>
  connector: string
  line: string
  lines: Record<(typeof DIAGRAM_LINES)[number], string>
  ends: string
  endings: Record<(typeof DIAGRAM_ENDS)[number], string>
  relation: string
  branch: string
}

const DIAGRAM_LABELS: DiagramLabels = {
  shapes: "Shapes",
  shape: {
    rectangle: "Rectangle",
    square: "Square corners",
    pill: "Start or end",
    diamond: "Decision",
    ellipse: "Ellipse",
    parallelogram: "Input or output",
    hexagon: "Preparation",
    cylinder: "Database",
    document: "Document",
    trapezoid: "Manual step",
    triangle: "Triangle",
    cloud: "Cloud",
    actor: "Person",
    bracket: "Bracket",
  },
  changeShape: "Change shape",
  words: "Notes and text",
  text: "Text",
  size: "Size",
  sizes: { sm: "Small", md: "Medium", lg: "Large", xl: "Title" },
  note: "Note",
  containers: "Areas",
  frame: "Frame",
  lane: "Lane",
  data: "Data",
  table: "Table",
  newTable: "New table",
  name: "Name",
  row: "Field",
  rows: "Fields",
  addRow: "Add a field",
  type: "Type",
  key: "Key",
  keys: {
    none: "None",
    primary: "Primary",
    foreign: "Foreign",
    unique: "Unique",
  },
  mindMap: "Mind map",
  topic: "Topic",
  addTopic: "Add a topic under it",
  addSibling: "Add a topic beside it",
  deleteBranch: "Delete with its branch",
  system: "System",
  icon: "Icon",
  icons: {
    user: "Person",
    browser: "Browser",
    phone: "Phone",
    server: "Server",
    function: "Function",
    database: "Database",
    cache: "Cache",
    queue: "Queue",
    storage: "Storage",
    mail: "Email",
    key: "Sign-in",
    cloud: "Other service",
  },
  connector: "Connector",
  line: "Line",
  lines: { solid: "Solid", dashed: "Dashed", dotted: "Dotted" },
  ends: "Arrows",
  endings: { none: "No arrow", end: "Arrow at the end", both: "Both ends" },
  relation: "Relation",
  branch: "Branch",
}

// MARK: Shapes

/** Two decimals are finer than a screen's pixel at any zoom. */
function n(value: number) {
  return Math.round(value * 100) / 100
}

function getRoundedPath(width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  return `M${n(r)} 0H${n(width - r)}A${n(r)} ${n(r)} 0 0 1 ${n(width)} ${n(r)}V${n(height - r)}A${n(r)} ${n(r)} 0 0 1 ${n(width - r)} ${n(height)}H${n(r)}A${n(r)} ${n(r)} 0 0 1 0 ${n(height - r)}V${n(r)}A${n(r)} ${n(r)} 0 0 1 ${n(r)} 0Z`
}

/** How far a slanted side leans in. */
function getSlant(width: number) {
  return Math.min(26, width * 0.17)
}

type ShapeSpec = {
  outline: (size: CanvasSize) => CanvasShapeOutline
  inset?: CanvasInset
  keywords?: readonly string[]
}

// Each is one path that fills, strokes, takes lines, clips presses and
// exports. The inset keeps words where the shape has room for them.
const SHAPES: Record<DiagramShape, ShapeSpec> = {
  rectangle: {
    outline: ({ width, height }) => ({
      path: getRoundedPath(width, height, 10),
    }),
    keywords: ["process", "step", "box"],
  },
  square: {
    outline: ({ width, height }) => ({
      path: `M0 0H${n(width)}V${n(height)}H0Z`,
    }),
    keywords: ["process", "box"],
  },
  pill: {
    outline: ({ width, height }) => ({
      path: getRoundedPath(width, height, height / 2),
    }),
    inset: { left: 0.06, right: 0.06 },
    keywords: ["terminal", "stadium", "begin"],
  },
  diamond: {
    outline: ({ width, height }) => ({
      path: `M${n(width / 2)} 0L${n(width)} ${n(height / 2)}L${n(width / 2)} ${n(height)}L0 ${n(height / 2)}Z`,
    }),
    inset: { top: 0.22, right: 0.22, bottom: 0.22, left: 0.22 },
    keywords: ["if", "branch", "question", "rhombus"],
  },
  ellipse: {
    outline: ({ width, height }) => ({
      path: `M0 ${n(height / 2)}A${n(width / 2)} ${n(height / 2)} 0 1 1 ${n(width)} ${n(height / 2)}A${n(width / 2)} ${n(height / 2)} 0 1 1 0 ${n(height / 2)}Z`,
    }),
    inset: { top: 0.13, right: 0.13, bottom: 0.13, left: 0.13 },
    keywords: ["circle", "state", "oval"],
  },
  parallelogram: {
    outline: ({ width, height }) => {
      const cut = getSlant(width)
      return {
        path: `M${n(cut)} 0H${n(width)}L${n(width - cut)} ${n(height)}H0Z`,
      }
    },
    inset: { left: 0.12, right: 0.12 },
    keywords: ["io", "data"],
  },
  hexagon: {
    outline: ({ width, height }) => {
      const cut = getSlant(width)
      return {
        path: `M${n(cut)} 0H${n(width - cut)}L${n(width)} ${n(height / 2)}L${n(width - cut)} ${n(height)}H${n(cut)}L0 ${n(height / 2)}Z`,
      }
    },
    inset: { left: 0.1, right: 0.1 },
  },
  cylinder: {
    outline: ({ width, height }) => {
      const lid = Math.min(14, height * 0.17)
      const across = n(width / 2)
      return {
        path: `M0 ${n(lid)}A${across} ${n(lid)} 0 0 1 ${n(width)} ${n(lid)}V${n(height - lid)}A${across} ${n(lid)} 0 0 1 0 ${n(height - lid)}Z`,
        detail: `M0 ${n(lid)}A${across} ${n(lid)} 0 0 0 ${n(width)} ${n(lid)}`,
      }
    },
    inset: { top: 0.28, bottom: 0.08 },
    keywords: ["storage", "table", "sql"],
  },
  document: {
    outline: ({ width, height }) => ({
      path: `M0 0H${n(width)}V${n(height * 0.84)}C${n(width * 0.76)} ${n(height * 0.7)} ${n(width * 0.6)} ${n(height * 0.82)} ${n(width * 0.48)} ${n(height * 0.92)}C${n(width * 0.34)} ${n(height * 1.04)} ${n(width * 0.16)} ${n(height)} 0 ${n(height * 0.9)}Z`,
    }),
    inset: { bottom: 0.2 },
    keywords: ["file", "report", "paper"],
  },
  trapezoid: {
    outline: ({ width, height }) => {
      const cut = getSlant(width)
      return {
        path: `M0 0H${n(width)}L${n(width - cut)} ${n(height)}H${n(cut)}Z`,
      }
    },
    inset: { left: 0.12, right: 0.12 },
    keywords: ["manual"],
  },
  triangle: {
    outline: ({ width, height }) => ({
      path: `M${n(width / 2)} 0L${n(width)} ${n(height)}H0Z`,
    }),
    inset: { top: 0.42, right: 0.22, left: 0.22 },
    keywords: ["merge"],
  },
  cloud: {
    outline: ({ width: w, height: h }) => ({
      path: `M${n(w * 0.24)} ${n(h * 0.97)}C${n(w * 0.02)} ${n(h * 0.98)} ${n(-w * 0.04)} ${n(h * 0.5)} ${n(w * 0.17)} ${n(h * 0.45)}C${n(w * 0.15)} ${n(h * 0.1)} ${n(w * 0.46)} ${n(-h * 0.06)} ${n(w * 0.56)} ${n(h * 0.2)}C${n(w * 0.74)} ${n(h * 0.02)} ${n(w * 0.94)} ${n(h * 0.18)} ${n(w * 0.86)} ${n(h * 0.44)}C${n(w * 1.05)} ${n(h * 0.5)} ${n(w * 1.02)} ${n(h * 0.98)} ${n(w * 0.78)} ${n(h * 0.97)}Z`,
    }),
    inset: { top: 0.26, right: 0.14, bottom: 0.1, left: 0.14 },
    keywords: ["internet", "network"],
  },
  actor: {
    outline: ({ width: w, height: h }) => {
      const r = Math.min(h * 0.14, w * 0.2)
      const top = r * 2 + h * 0.04
      const low = h * 0.62
      const reach = Math.min(w * 0.4, h * 0.36)
      const x = w / 2
      return {
        path: `M${n(x)} 0A${n(r)} ${n(r)} 0 1 1 ${n(x - 0.01)} 0ZM${n(x - reach)} ${n(low)}C${n(x - reach)} ${n(top + (low - top) * 0.3)} ${n(x - reach * 0.6)} ${n(top)} ${n(x)} ${n(top)}C${n(x + reach * 0.6)} ${n(top)} ${n(x + reach)} ${n(top + (low - top) * 0.3)} ${n(x + reach)} ${n(low)}Z`,
        hit: `M0 0H${n(w)}V${n(h)}H0Z`,
      }
    },
    inset: { top: 0.64 },
    keywords: ["user", "customer", "role"],
  },
  bracket: {
    outline: ({ width, height }) => ({
      path: `M12 0H0V${n(height)}H12`,
      hit: `M0 0H${n(width)}V${n(height)}H0Z`,
    }),
    keywords: ["annotation", "comment", "group"],
  },
}

/** The size a shape takes from a tool, until its words need more. */
const SHAPE_SIZE: CanvasSize = { width: 144, height: 60 }

/** A shape's outline at a size, for its icon and for drawing it elsewhere. */
function getDiagramShape(shape: DiagramShape, size: CanvasSize) {
  return SHAPES[shape].outline(size)
}

function isDiagramShape(type: string | undefined): type is DiagramShape {
  return DIAGRAM_SHAPES.some((shape) => shape === type)
}

/** The icon a system's part shows; a server for one the kit doesn't know. */
function getSystemIconName(value: unknown): DiagramIcon {
  return DIAGRAM_ICONS.find((icon) => icon === value) ?? "server"
}

// MARK: Tables

type DiagramTableRow = {
  id: string
  name: string
  type?: string
  key?: (typeof DIAGRAM_KEYS)[number]
}

type DiagramTableData = CanvasData & {
  title: string
  rows: DiagramTableRow[]
}

function getRows(data: CanvasData): DiagramTableRow[] {
  return Array.isArray(data.rows)
    ? data.rows.filter(
        (row): row is DiagramTableRow =>
          typeof row === "object" && row !== null && typeof row.id === "string"
      )
    : []
}

function insertAfter<TItem extends { id: string }>(
  items: readonly TItem[],
  id: string,
  item: TItem
) {
  const index = items.findIndex((other) => other.id === id)
  return index < 0
    ? [...items, item]
    : [...items.slice(0, index + 1), item, ...items.slice(index + 1)]
}

function createRowParts(
  labels: DiagramLabels
): CanvasNodeParts<DiagramTableData> {
  const setRows = (data: DiagramTableData, rows: DiagramTableRow[]) => ({
    ...data,
    rows,
  })
  const isRow = (value: unknown): value is DiagramTableRow =>
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof value.name === "string"
  return {
    getName: (data, id) =>
      getRows(data).find((row) => row.id === id)?.name || labels.row,
    getFields: () => [
      { type: "text", name: "name", label: labels.name },
      { type: "text", name: "type", label: labels.type },
      {
        type: "select",
        name: "key",
        label: labels.key,
        options: DIAGRAM_KEYS.map((value) => ({
          value,
          label: labels.keys[value],
        })),
      },
    ],
    getValues: (data, id) => {
      const row = getRows(data).find((item) => item.id === id)
      return row ? { key: "none", ...row } : null
    },
    setValues: (data, id, values) =>
      setRows(
        data,
        getRows(data).map((row) =>
          row.id === id ? { ...row, ...values } : row
        )
      ),
    remove: (data, id) =>
      setRows(
        data,
        getRows(data).filter((row) => row.id !== id)
      ),
    duplicate: (data, id, createId) => {
      const row = getRows(data).find((item) => item.id === id)
      const copy = { name: "", ...row, id: createId() }
      return {
        data: setRows(data, insertAfter(getRows(data), id, copy)),
        id: copy.id,
      }
    },
    move: (data, id, direction) => {
      const rows = [...getRows(data)]
      const from = rows.findIndex((row) => row.id === id)
      const to = from + (direction === "up" ? -1 : 1)
      const [row] = rows.splice(from, 1)
      if (from < 0 || !row || to < 0 || to > rows.length) return data
      rows.splice(to, 0, row)
      return setRows(data, rows)
    },
    getNext: (data, id, direction) => {
      if (direction === "left" || direction === "right") return null
      const rows = getRows(data)
      const index = rows.findIndex((row) => row.id === id)
      return rows[index + (direction === "up" ? -1 : 1)]?.id ?? null
    },
    copy: (data, id) => getRows(data).find((row) => row.id === id),
    paste: (data, id, copied, createId) => {
      if (!isRow(copied)) return null
      const row = { ...copied, id: createId() }
      return {
        data: setRows(data, insertAfter(getRows(data), id, row)),
        id: row.id,
      }
    },
  }
}

// MARK: Mind maps

function getChildIds(edges: readonly CanvasEdge[], id: string) {
  return edges.filter(({ source }) => source === id).map(({ target }) => target)
}

/** A topic and everything that hangs off it. */
function getBranchIds(edges: readonly CanvasEdge[], id: string): string[] {
  const found = new Set([id])
  for (const item of found)
    for (const child of getChildIds(edges, item)) found.add(child)
  return [...found]
}

const BRANCH_COLORS = CANVAS_COLORS.filter((color) => color !== "none")

/**
 * A new topic under `parentId`, after `afterId` when it has a neighbour. Its
 * branch keeps its colour, and each branch off the middle takes the next one.
 * The kit's layout puts it in place; where it starts only says the order.
 */
function addDiagramTopic(
  api: CanvasApi,
  parentId: string,
  afterId?: string
): string | null {
  const nodes = api.getNodes()
  const edges = api.getEdges()
  const byId = indexNodes(nodes)
  const parent = byId.get(parentId)
  const definition = api.getKind("topic")
  if (!parent || !definition) return null
  const box = getNodeRect(parent, byId)
  const incoming = edges.find(({ target }) => target === parentId)
  const origin = incoming ? byId.get(incoming.source) : undefined
  const siblings = getChildIds(edges, parentId).flatMap((id) => {
    const node = byId.get(id)
    return node ? [{ node, rect: getNodeRect(node, byId) }] : []
  })
  const middle = box.x + box.width / 2
  const isRight = ({ rect }: { rect: CanvasRect }) =>
    rect.x + rect.width / 2 >= middle
  const right = siblings.filter(isRight)
  const left = siblings.filter((item) => !isRight(item))
  const after = siblings.find(({ node }) => node.id === afterId)
  const isOnRight = after
    ? isRight(after)
    : origin
      ? middle >= getNodeRect(origin, byId).x
      : right.length <= left.length
  const beside = isOnRight ? right : left
  const last = after ?? beside[beside.length - 1]
  const color =
    parent.color ??
    (incoming
      ? undefined
      : BRANCH_COLORS[siblings.length % BRANCH_COLORS.length])
  const node: CanvasNode = {
    ...createKindNode(definition, api.createId(), {
      x: isOnRight ? box.x + box.width + 72 : box.x - 72 - 120,
      y: last ? last.rect.y + last.rect.height / 2 + 1 : box.y,
    }),
    ...(color ? { color } : {}),
  }
  const edge = createEdge(
    edges,
    {
      source: parentId,
      sourceHandle: null,
      target: node.id,
      targetHandle: null,
    },
    {
      ...api.getEdgeDefaults({ source: parentId }),
      ...(color ? { line: { color } } : {}),
    }
  )
  if (!edge) return null
  api.commit(
    [{ id: node.id, type: "add", item: node }],
    [{ id: edge.id, type: "add", item: edge }]
  )
  api.select({ nodeIds: [node.id] })
  api.startEditing(node.id)
  return node.id
}

// MARK: Tools

/** Puts a drawn node on the canvas and starts its text. */
function placeNode(api: CanvasApi, node: CanvasNode, isWritten = true) {
  if (api.addNodes([node]) && isWritten) api.startEditing(node.id)
}

/** The nodes a drawn frame went right around, which it takes in. */
function getNodesInside(api: CanvasApi, rect: CanvasRect): string[] {
  const nodes = api.getNodes()
  const byId = indexNodes(nodes)
  return nodes
    .filter((node) => {
      if (node.parentId || node.hidden) return false
      const box = getNodeRect(node, byId)
      return (
        box.x >= rect.x &&
        box.y >= rect.y &&
        box.x + box.width <= rect.x + rect.width &&
        box.y + box.height <= rect.y + rect.height
      )
    })
    .map(({ id }) => id)
}

const LEAST_FRAME: CanvasSize = { width: 160, height: 96 }

// MARK: The kit

type DiagramPart = "text" | "lane" | "table" | "topic" | "icon"

type DiagramKitPlatform = {
  /** What the canvas can't draw from the data alone. */
  components: Record<DiagramPart, CanvasNodeComponent>
  getShapeIcon: (shape: DiagramShape) => ReactNode
  /** Pictures for tools, commands, kinds and the icons people place. */
  icons: Record<
    | "shapes"
    | "text"
    | "note"
    | "frame"
    | "lane"
    | "table"
    | "topic"
    | "system"
    | "connector"
    | "addRow"
    | "addTopic"
    | "addSibling"
    | "line"
    | "ends"
    | "relation"
    | "branch",
    ReactNode
  >
  getSystemIcon: (icon: DiagramIcon) => ReactNode
}

type DiagramKitOptions = {
  /** The kit's words, for another language or an app's own terms. */
  labels?: Partial<DiagramLabels>
  /** The kinds and tools to leave out. */
  exclude?: readonly string[]
}

const getMindMapLayout = createTreeLayout({ sides: "both" })

function getEnding(edge: CanvasEdge): (typeof DIAGRAM_ENDS)[number] {
  const isArrow = (marker: CanvasEdgeMarker | undefined) =>
    marker !== undefined && marker !== "none"
  if (isArrow(edge.markers?.start)) return "both"
  return isArrow(edge.markers?.end ?? edge.marker) ? "end" : "none"
}

function createDiagramCommands(
  labels: DiagramLabels,
  { icons, getShapeIcon }: DiagramKitPlatform
): CanvasCommand[] {
  const updateEdges = (
    { api, edges }: CanvasCommandContext,
    change: (edge: CanvasEdge) => Partial<CanvasEdge>
  ) =>
    api.applyEdgeChanges(
      edges.map((edge) => ({
        id: edge.id,
        type: "update",
        item: change(edge),
      }))
    )
  // A relation's ends say how many, and a branch has none.
  const isPlain = ({ nodes, edges }: CanvasCommandContext) =>
    nodes.length === 0 &&
    edges.length > 0 &&
    edges.every(({ type }) => type !== "relation" && type !== "branch")
  const getOnly = ({ nodes }: CanvasCommandContext) =>
    nodes.length === 1 ? nodes[0] : undefined

  return [
    defineCanvasCommand({
      id: "change-shape",
      label: labels.changeShape,
      icon: icons.shapes,
      group: "arrange",
      kinds: DIAGRAM_SHAPES,
      surfaces: ["node-menu", "selection-bar"],
      items: DIAGRAM_SHAPES.map((shape) => ({
        id: `change-shape-${shape}`,
        label: labels.shape[shape],
        icon: getShapeIcon(shape),
        isActive: ({ nodes }) => nodes.every(({ type }) => type === shape),
        run: ({ api, nodes }) =>
          api.applyNodeChanges(
            nodes.map(({ id }) => ({
              id,
              type: "update",
              item: { type: shape },
            }))
          ),
      })),
    }),
    defineCanvasCommand({
      id: "line-style",
      label: labels.line,
      icon: icons.line,
      group: "edge",
      surfaces: ["edge-menu", "selection-bar"],
      isShown: ({ nodes, edges }) => nodes.length === 0 && edges.length > 0,
      items: DIAGRAM_LINES.map((dash) => ({
        id: `line-${dash}`,
        label: labels.lines[dash],
        isActive: ({ edges }) =>
          edges.every(({ line }) => (line?.dash ?? "solid") === dash),
        run: (context) =>
          updateEdges(context, ({ line }) => ({ line: { ...line, dash } })),
      })),
    }),
    defineCanvasCommand({
      id: "line-ends",
      label: labels.ends,
      icon: icons.ends,
      group: "edge",
      surfaces: ["edge-menu", "selection-bar"],
      isShown: isPlain,
      items: DIAGRAM_ENDS.map((ends) => ({
        id: `ends-${ends}`,
        label: labels.endings[ends],
        isActive: ({ edges }) =>
          edges.every((edge) => getEnding(edge) === ends),
        run: (context) =>
          updateEdges(context, () => ({
            marker: undefined,
            markers: {
              start: ends === "both" ? "arrow" : "none",
              end: ends === "none" ? "none" : "arrow",
            },
          })),
      })),
    }),
    defineCanvasCommand({
      id: "add-row",
      label: labels.addRow,
      icon: icons.addRow,
      group: "node",
      kinds: ["table"],
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: (context) => getOnly(context) !== undefined,
      run: (context) => {
        const { api, state } = context
        const node = getOnly(context)
        if (!node) return
        const id = api.createId()
        const row: DiagramTableRow = { id, name: "", type: "text" }
        const { inner } = state.selection
        const rows = getRows(node.data)
        api.updateNodeData(node.id, {
          rows:
            inner?.nodeId === node.id
              ? insertAfter(rows, inner.id, row)
              : [...rows, row],
        })
        api.select({ nodeIds: [node.id], inner: { nodeId: node.id, id } })
      },
    }),
    defineCanvasCommand({
      id: "add-topic",
      label: labels.addTopic,
      icon: icons.addTopic,
      shortcut: "tab",
      group: "node",
      kinds: ["topic"],
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: (context) => getOnly(context) !== undefined,
      run: (context) => {
        const node = getOnly(context)
        if (node) addDiagramTopic(context.api, node.id)
      },
    }),
    defineCanvasCommand({
      id: "add-topic-beside",
      label: labels.addSibling,
      icon: icons.addSibling,
      shortcut: "enter",
      group: "node",
      kinds: ["topic"],
      surfaces: ["node-menu", "search"],
      isShown: (context) => getOnly(context) !== undefined,
      run: (context) => {
        const node = getOnly(context)
        if (!node) return
        const edge = context.api
          .getEdges()
          .find(({ target }) => target === node.id)
        // The middle has nothing beside it.
        if (edge) addDiagramTopic(context.api, edge.source, node.id)
        else addDiagramTopic(context.api, node.id)
      },
    }),
    defineCanvasCommand({
      id: "delete-branch",
      label: labels.deleteBranch,
      shortcut: ["backspace", "delete"],
      group: "danger",
      kinds: ["topic"],
      surfaces: ["node-menu"],
      variant: "destructive",
      isShown: ({ api, nodes }) =>
        nodes.some(({ id }) => getChildIds(api.getEdges(), id).length > 0),
      run: ({ api, nodes }) =>
        api.deleteElements({
          nodeIds: nodes.flatMap(({ id }) => getBranchIds(api.getEdges(), id)),
        }),
    }),
  ]
}

function createDiagramKit(
  platform: DiagramKitPlatform,
  { labels: own, exclude = [] }: DiagramKitOptions = {}
): CanvasKit {
  const labels: DiagramLabels = { ...DIAGRAM_LABELS, ...own }
  const { components, icons, getShapeIcon, getSystemIcon } = platform
  const isKept = (item: { type?: string; id?: string }) =>
    !exclude.includes(item.type ?? "") && !exclude.includes(item.id ?? "")

  const shapes = DIAGRAM_SHAPES.map((shape): CanvasNodeDefinition => ({
    type: shape,
    label: labels.shape[shape],
    icon: getShapeIcon(shape),
    group: labels.shapes,
    keywords: SHAPES[shape].keywords,
    data: { text: "" },
    text: "text",
    anchors: "outline",
    outline: SHAPES[shape].outline,
    inset: SHAPES[shape].inset,
    isColorable: true,
    resize: { minWidth: 48, minHeight: 32 },
    fields: [{ type: "textarea", name: "text", label: labels.text }],
  }))

  const nodes: CanvasNodeDefinition[] = [
    ...shapes,
    defineCanvasNode<CanvasData>({
      type: "text",
      label: labels.text,
      icon: icons.text,
      group: labels.words,
      data: { text: "", size: "md" },
      text: "text",
      anchors: "outline",
      isRemovedEmpty: true,
      isColorable: true,
      resize: { minWidth: 48, minHeight: 24 },
      component: components.text,
      toSvg: drawText,
      fields: [
        { type: "textarea", name: "text", label: labels.text },
        {
          type: "segmented",
          name: "size",
          label: labels.size,
          options: DIAGRAM_TEXT_SIZES.map((value) => ({
            value,
            label: labels.sizes[value],
          })),
        },
      ],
    }),
    {
      type: "note",
      label: labels.note,
      icon: icons.note,
      group: labels.words,
      data: { text: "" },
      size: { width: 176, height: 152 },
      text: "text",
      anchors: "outline",
      isColorable: true,
      resize: { minWidth: 120, minHeight: 64 },
      fields: [{ type: "textarea", name: "text", label: labels.text }],
    },
    {
      type: "group",
      label: labels.frame,
      icon: icons.frame,
      group: labels.containers,
      data: { label: labels.frame },
      size: { width: 320, height: 240 },
      text: "label",
      container: true,
      isCollapsible: true,
      isColorable: true,
      resize: { minWidth: 160, minHeight: 96 },
      fields: [{ type: "text", name: "label", label: labels.name }],
    },
    {
      type: "lane",
      label: labels.lane,
      icon: icons.lane,
      group: labels.containers,
      keywords: ["swimlane", "role"],
      data: { label: labels.lane },
      size: { width: 720, height: 160 },
      text: "label",
      container: true,
      isColorable: true,
      resize: { minWidth: 240, minHeight: 96 },
      component: components.lane,
      toSvg: drawLane,
      fields: [{ type: "text", name: "label", label: labels.name }],
    },
    // The rows are typed where they're read, so data an app loads can be
    // anything and still draw.
    defineCanvasNode<DiagramTableData>({
      type: "table",
      label: labels.table,
      icon: icons.table,
      group: labels.data,
      keywords: ["entity", "schema", "class", "erd"],
      data: () => ({
        title: labels.newTable,
        rows: [{ id: "id", name: "id", type: "uuid", key: "primary" }],
      }),
      edge: "relation",
      isColorable: true,
      component: components.table,
      toSvg: createTableDrawing(
        getRows,
        { primary: getSystemIcon("key"), foreign: icons.relation },
        labels.row
      ),
      ports: (data) =>
        getRows(data).flatMap(({ id, name }) => [
          {
            id,
            kind: "source",
            side: "right",
            label: name,
            isTwoSided: true,
          },
          { id, kind: "target", side: "left", label: name, isTwoSided: true },
        ]),
      parts: createRowParts(labels),
      fields: [
        { type: "text", name: "title", label: labels.name },
        {
          type: "list",
          name: "rows",
          label: labels.rows,
          itemName: labels.row,
          getItemLabel: (item, index) =>
            getRows({ rows: [item] })[0]?.name || `${labels.row} ${index + 1}`,
          createItem: () => ({ id: createCanvasId(), name: "", type: "text" }),
          fields: [
            { type: "text", name: "name", label: labels.name },
            { type: "text", name: "type", label: labels.type },
          ],
        },
      ],
    }),
    {
      type: "topic",
      label: labels.topic,
      icon: icons.topic,
      group: labels.mindMap,
      keywords: ["idea", "brainstorm"],
      data: { text: "" },
      text: "text",
      anchors: "outline",
      outline: ({ width, height }) => ({
        path: getRoundedPath(width, height, 12),
      }),
      edge: "branch",
      isColorable: true,
      component: components.topic,
      toSvg: drawTopic,
      fields: [{ type: "textarea", name: "text", label: labels.text }],
    },
    {
      type: "icon",
      label: labels.icon,
      icon: icons.system,
      group: labels.system,
      keywords: ["architecture", "infrastructure", ...DIAGRAM_ICONS],
      data: { label: labels.icons.server, icon: "server" },
      anchors: "outline",
      // Lines meet the tile at its middle, and leave downward from under the
      // name.
      outline: ({ width, height }) => {
        const start = (width - ICON_TILE) / 2
        return {
          path: `M${n(start)} 0H${n(start + ICON_TILE)}V${n(height)}H${n(start)}Z`,
          center: { x: width / 2, y: ICON_TILE / 2 },
        }
      },
      isColorable: true,
      component: components.icon,
      getIcon: (data) => getSystemIcon(getSystemIconName(data.icon)),
      toSvg: createIconDrawing(ICON_TILE),
      fields: [
        { type: "text", name: "label", label: labels.name },
        {
          type: "select",
          name: "icon",
          label: labels.icon,
          options: DIAGRAM_ICONS.map((value) => ({
            value,
            label: labels.icons[value],
            icon: getSystemIcon(value),
          })),
        },
      ],
    },
  ]

  const byType = new Map(nodes.map((node) => [node.type, node]))
  const create = (
    api: CanvasApi,
    type: string,
    rect: CanvasRect,
    isDragged = false
  ) => {
    const definition = byType.get(type)
    if (!definition) return null
    const node = createKindNode(definition, api.createId(), {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
    })
    return isDragged
      ? {
          ...node,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        }
      : node
  }

  const tools: CanvasTool[] = [
    ...DIAGRAM_SHAPES.map((shape) =>
      defineCanvasTool({
        id: shape,
        label: labels.shape[shape],
        icon: getShapeIcon(shape),
        group: labels.shapes,
        shortcut: shape === "rectangle" ? "r" : undefined,
        gesture: "rect",
        size: SHAPE_SIZE,
        preview: { outline: SHAPES[shape].outline },
        commit: ({ rect, isDragged }, { api }) => {
          const node = create(api, shape, rect, isDragged)
          if (node) placeNode(api, node)
        },
      })
    ),
    defineCanvasTool({
      id: "text",
      label: labels.text,
      icon: icons.text,
      shortcut: "t",
      gesture: "place",
      size: { width: 120, height: 32 },
      commit: ({ point }, { api }) => {
        // Words start at the point, on its line.
        const node = create(api, "text", {
          x: point.x,
          y: point.y - 16,
          width: 0,
          height: 0,
        })
        if (node) placeNode(api, node)
      },
    }),
    defineCanvasTool({
      id: "note",
      label: labels.note,
      icon: icons.note,
      shortcut: "n",
      gesture: "place",
      size: { width: 176, height: 152 },
      commit: ({ rect }, { api }) => {
        const node = create(api, "note", rect)
        if (node) placeNode(api, node)
      },
    }),
    defineCanvasTool({
      id: "line",
      label: labels.connector,
      icon: icons.connector,
      shortcut: "l",
      gesture: "line",
      commit: connectLine,
    }),
    defineCanvasTool({
      id: "frame",
      label: labels.frame,
      icon: icons.frame,
      shortcut: "f",
      gesture: "rect",
      size: { width: 320, height: 240 },
      commit: ({ rect, isDragged }, { api }) => {
        const frame = create(
          api,
          "group",
          {
            ...rect,
            width: Math.max(LEAST_FRAME.width, rect.width),
            height: Math.max(LEAST_FRAME.height, rect.height),
          },
          isDragged
        )
        if (!frame) return
        const inside = isDragged ? getNodesInside(api, rect) : []
        placeNode(api, frame)
        // A move by nothing settles them into what's now under them.
        api.moveNodes(inside, { x: 0, y: 0 })
      },
    }),
  ]

  return defineCanvasKit({
    name: "diagram",
    nodes: nodes.filter(isKept),
    edges: [
      defineCanvasEdge({
        type: "relation",
        label: labels.relation,
        icon: icons.relation,
        route: "orthogonal",
        defaults: { markers: { start: "many", end: "one" } },
      }),
      defineCanvasEdge({
        type: "branch",
        label: labels.branch,
        icon: icons.branch,
        route: "bezier",
        defaults: { markers: { start: "none", end: "none" } },
      }),
    ].filter(isKept),
    tools: tools.filter(isKept),
    commands: createDiagramCommands(labels, platform).filter(isKept),
    layouts: [
      {
        id: "mind-map",
        label: labels.mindMap,
        engine: getMindMapLayout,
        options: { direction: "right", nodeGap: 12, rankGap: 56 },
        isAutomatic: true,
        includes: ({ type }) => type === "topic",
      },
    ],
    empty: { kinds: ["rectangle", "table", "topic"] },
    labels: CANVAS_WORDS,
    edgeDefaults: { type: "orthogonal", markers: { end: "arrow" } },
  })
}

const CANVAS_WORDS: Partial<CanvasLabels> = {
  node: "shape",
  addNode: "Add shape…",
  library: "Add a shape",
  libraryPlaceholder: "Search shapes…",
  search: "Find a shape",
  searchPlaceholder: "Find a shape or a command…",
  insertNode: "Add a shape here",
  nodes: "Shapes",
}

/** How big a system icon's tile is, in canvas units. */
const ICON_TILE = 56

/** What a connector does with a line from one node to another. */
function connectLine(
  {
    from,
    to,
  }: {
    from: { nodeId?: string; handleId?: string | null }
    to: { nodeId?: string; handleId?: string | null }
  },
  { api }: { api: CanvasApi }
) {
  if (!from.nodeId || !to.nodeId) return
  api.connect({
    source: from.nodeId,
    sourceHandle: from.handleId ?? null,
    target: to.nodeId,
    targetHandle: to.handleId ?? null,
  })
}

export {
  addDiagramTopic,
  connectLine,
  createDiagramKit,
  DIAGRAM_ICONS,
  DIAGRAM_LABELS,
  DIAGRAM_SHAPES,
  getBranchIds,
  getDiagramShape,
  getNodesInside,
  getRows,
  getSystemIconName,
  ICON_TILE,
  isDiagramShape,
  placeNode,
  type DiagramIcon,
  type DiagramKitOptions,
  type DiagramKitPlatform,
  type DiagramLabels,
  type DiagramPart,
  type DiagramShape,
  type DiagramTableData,
  type DiagramTableRow,
  type DiagramTextSize,
}
