// The graph as the native Canvas has laid it out: each node with its box on
// the canvas, the handles its views were measured at and the shape it has. The
// lines drawn in React, the list the UI thread hit-tests and the presses
// answered in JavaScript all read this, so they agree on where things are.

import {
  type CanvasNodeOutline,
  getEdgeAnchor,
  getNodeOutline,
} from "@/registry/fabricator/shared/lib/canvas-anchors"
import { type CanvasEdgeAnchor } from "@/registry/fabricator/shared/lib/canvas-edge-model"
import {
  type CanvasKitRegistry,
  type CanvasNodeDefinition,
  getKindPorts,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  type CanvasEdge,
  type CanvasHandleKind,
  type CanvasNode,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  getAbsolutePosition,
  getNodeSize,
  getPaintOrder,
  indexNodes,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  getOutlineAnchor,
  getOutlinePolygon,
} from "@/registry/fabricator/shared/lib/canvas-outline"
import { isOverlapping } from "@/registry/fabricator/shared/lib/canvas-viewport"
import {
  type CanvasResizeRule,
  type CanvasTouchHandle,
  type CanvasTouchNode,
  getLineDistance,
} from "@/registry/native/lib/canvas-touch-model"

type CanvasPlacedNode = {
  node: CanvasNode
  definition: CanvasNodeDefinition | undefined
  box: CanvasRect
  outline: CanvasNodeOutline | null
  /** Those its views were measured at, then a shape's four sides. */
  handles: readonly CanvasTouchHandle[]
  /** The first of them as they were measured, to tell whether any moved. */
  measured: readonly CanvasTouchHandle[]
  /** A group its nodes show in, which lines run through. */
  isOpen: boolean
}

type CanvasPlacedGraph = ReadonlyMap<string, CanvasPlacedNode>

const NO_HANDLES: readonly CanvasTouchHandle[] = []
const SIDES = ["top", "right", "bottom", "left"] as const

/** The dots on a shape's sides, for a line that should keep to one. */
function getSideHandles(
  outline: CanvasNodeOutline | null,
  { width, height }: CanvasSize
): CanvasTouchHandle[] {
  const box = { x: 0, y: 0, width, height }
  return SIDES.map((side) => {
    const { x, y } = getOutlineAnchor(outline?.polygon, box, side)
    return { id: side, kind: "source", side, x, y, isSide: true }
  })
}

/**
 * Places every node that shows. `sizes` are what the views measured, for a
 * node whose size the graph doesn't hold: a proposal's, or a graph whose owner
 * keeps none.
 */
function placeNodes(
  nodes: readonly CanvasNode[],
  kit: Pick<CanvasKitRegistry, "nodes">,
  sizes: ReadonlyMap<string, CanvasSize>,
  handles: ReadonlyMap<string, readonly CanvasTouchHandle[]>,
  before: CanvasPlacedGraph = new Map()
): Map<string, CanvasPlacedNode> {
  const nodesById = indexNodes(nodes)
  const placed = new Map<string, CanvasPlacedNode>()
  for (const node of nodes) {
    if (node.hidden) continue
    const definition = kit.nodes.get(node.type ?? "default")
    const own = getNodeSize(node)
    const seen = sizes.get(node.id)
    const box = {
      ...getAbsolutePosition(node, nodesById),
      width: own.width || (seen?.width ?? 0),
      height: own.height || (seen?.height ?? 0),
    }
    const measured = handles.get(node.id) ?? NO_HANDLES
    const last = before.get(node.id)
    if (
      last?.node === node &&
      last.definition === definition &&
      last.box.x === box.x &&
      last.box.y === box.y &&
      last.box.width === box.width &&
      last.box.height === box.height &&
      last.measured === measured
    ) {
      placed.set(node.id, last)
      continue
    }
    const outline = getNodeOutline(definition, node.data, box)
    placed.set(node.id, {
      node,
      definition,
      box,
      outline,
      measured,
      handles: [
        ...markTwoSided(measured, definition, node),
        ...(isOutlined(definition) ? getSideHandles(outline, box) : []),
      ],
      isOpen: Boolean(definition?.container) && !node.collapsed,
    })
  }
  return placed
}

/** Says which handles a line may leave from the other side of the box. */
function markTwoSided(
  handles: readonly CanvasTouchHandle[],
  definition: CanvasNodeDefinition | undefined,
  { data }: CanvasNode
) {
  const ports = getKindPorts(definition, data).filter((port) => port.isTwoSided)
  if (ports.length === 0) return handles
  return handles.map((handle) =>
    ports.some(({ id, kind }) => id === handle.id && kind === handle.kind)
      ? { ...handle, isTwoSided: true }
      : handle
  )
}

function isOutlined(definition: CanvasNodeDefinition | undefined) {
  return definition?.anchors === "outline"
}

/** The handle a line's end names, else the first of its kind. */
function getPlacedHandle(
  { box, handles }: CanvasPlacedNode,
  kind: CanvasHandleKind,
  handleId: string | null | undefined
) {
  const own = handles.filter((handle) => handle.kind === kind && !handle.isSide)
  const found = handleId ? own.find(({ id }) => id === handleId) : own[0]
  return found && { x: box.x + found.x, y: box.y + found.y, side: found.side }
}

function getPlacedAnchor(
  placed: CanvasPlacedNode,
  kind: CanvasHandleKind,
  handleId: string | null | undefined
): CanvasEdgeAnchor {
  return getEdgeAnchor(
    placed.definition,
    placed.node.data,
    placed.box,
    handleId,
    getPlacedHandle(placed, kind, handleId) ?? null
  )
}

/**
 * The nodes in the order they're drawn: open groups first, under the lines,
 * and everything else over them.
 */
function getLayers(graph: CanvasPlacedGraph, area: CanvasRect | null) {
  const under: CanvasPlacedNode[] = []
  const over: CanvasPlacedNode[] = []
  const nodes = [...graph.values()].map(({ node }) => node)
  for (const { id } of getPaintOrder(nodes)) {
    const placed = graph.get(id)
    if (!placed) continue
    const { box, isOpen } = placed
    // One without a size yet is drawn, so it can be measured.
    if (area && box.width > 0 && !isOverlapping(area, box)) continue
    ;(isOpen ? under : over).push(placed)
  }
  return { under, over }
}

type TouchOptions = {
  isEditable: boolean
  /** Where a node is drawn; one not drawn yet starts from its box. */
  getPlace: (id: string, start: CanvasPosition) => CanvasTouchNode["place"]
  getStroke: (id: string) => CanvasTouchNode["stroke"]
  getResize: (id: string) => CanvasResizeRule | null
  getPartHost: (id: string) => { held: CanvasRect | null } | null
}

/** Whether a node can be dragged here. */
function isMovable({ node }: CanvasPlacedNode, isEditable: boolean) {
  return isEditable && node.draggable !== false && !node.locked
}

function toTouchNode(
  placed: CanvasPlacedNode,
  { isEditable, getPlace, getStroke, getResize, getPartHost }: TouchOptions
): CanvasTouchNode {
  const { node, box, outline, handles, isOpen, definition } = placed
  return {
    id: node.id,
    parentId: node.parentId ?? null,
    place: getPlace(node.id, { x: box.x, y: box.y }),
    width: box.width,
    height: box.height,
    polygon: outline?.polygon ?? null,
    center: outline?.outline.center,
    stroke: getStroke(node.id),
    isOpen,
    isMovable: isMovable(placed, isEditable),
    isSelected: node.selected === true,
    isConnectable: isEditable && node.connectable !== false,
    isOutlined: isOutlined(definition),
    isHeld: node.extent === "parent",
    resize: isEditable && !node.locked ? getResize(node.id) : null,
    held:
      isEditable && !node.locked ? (getPartHost(node.id)?.held ?? null) : null,
    hasParts: getPartHost(node.id) !== null,
    handles,
  }
}

function isSameTouchNode(a: CanvasTouchNode, b: CanvasTouchNode) {
  return (Object.keys(a) as (keyof CanvasTouchNode)[]).every(
    (key) => a[key] === b[key]
  )
}

/**
 * The list a press is looked up in, the topmost first. A node that didn't
 * change keeps its entry, so only the others cross to the UI thread again.
 */
function getTouchNodes(
  { under, over }: ReturnType<typeof getLayers>,
  before: ReadonlyMap<string, CanvasTouchNode>,
  options: TouchOptions
): CanvasTouchNode[] {
  // Within a layer what's selected is drawn over the rest.
  const raise = (layer: readonly CanvasPlacedNode[]) => [
    ...layer.filter(({ node }) => !node.selected),
    ...layer.filter(({ node }) => node.selected),
  ]
  return [...raise(under), ...raise(over)].reverse().map((placed) => {
    const next = toTouchNode(placed, options)
    const last = before.get(next.id)
    return last && isSameTouchNode(last, next) ? last : next
  })
}

/** Lines that move when these nodes do. */
function getJoinedEdgeIds(
  edges: readonly CanvasEdge[],
  nodeIds: ReadonlySet<string>
): Set<string> {
  return new Set(
    edges.flatMap(({ id, source, target }) =>
      nodeIds.has(source) || nodeIds.has(target) ? [id] : []
    )
  )
}

const flattened = new Map<string, CanvasPosition[]>()
/** Enough for a big graph's lines, without keeping every one it ever had. */
const MOST_FLATTENED = 2000

/** A line's path as points close enough together to measure to. */
function getLinePoints(path: string): CanvasPosition[] {
  const known = flattened.get(path)
  if (known) return known
  if (flattened.size > MOST_FLATTENED) flattened.clear()
  const points = getOutlinePolygon(path).flat()
  flattened.set(path, points)
  return points
}

/** The line nearest a point, within reach, or null. */
function findLineAt(
  lines: Iterable<readonly [string, { path: string }]>,
  point: CanvasPosition,
  reach: number
): string | null {
  let nearest: string | null = null
  let least = reach
  for (const [id, { path }] of lines) {
    const distance = getLineDistance(point, getLinePoints(path))
    if (distance > least) continue
    least = distance
    nearest = id
  }
  return nearest
}

/** Kept clear around what a map shows, in its own pixels. */
const MAP_MARGIN = 8

/**
 * Where a map puts the canvas: all of the content and what's in view, in its
 * middle. A place on the canvas times the scale, plus the offset, is on the map.
 */
function getMapFit(
  content: CanvasRect,
  view: CanvasRect,
  map: { width: number; height: number }
) {
  "worklet"
  const left = Math.min(content.x, view.x)
  const top = Math.min(content.y, view.y)
  const right = Math.max(content.x + content.width, view.x + view.width)
  const bottom = Math.max(content.y + content.height, view.y + view.height)
  const scale = Math.min(
    (map.width - 2 * MAP_MARGIN) / Math.max(1, right - left),
    (map.height - 2 * MAP_MARGIN) / Math.max(1, bottom - top)
  )
  return {
    scale,
    x: (map.width - (left + right) * scale) / 2,
    y: (map.height - (top + bottom) * scale) / 2,
  }
}

export {
  getMapFit,
  findLineAt,
  getJoinedEdgeIds,
  getLayers,
  getLinePoints,
  getPlacedAnchor,
  getPlacedHandle,
  getTouchNodes,
  isMovable,
  placeNodes,
  type CanvasPlacedGraph,
  type CanvasPlacedNode,
}
