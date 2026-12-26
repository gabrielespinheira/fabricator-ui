// Automatic layout for the Canvas, as a port: a layout engine takes node
// sizes and edges and returns where each node goes, now or in a promise.
// `canvas-layout-dagre.ts` and `canvas-layout-tree.ts` are the engines
// Fabricator ships; any other (ELK, a worker, a server) fits the same type.
// The changes it produces go through history like any edit.

import { type CanvasSide } from "./canvas-geometry"
import {
  type CanvasEdge,
  type CanvasHandleKind,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasNodePatch,
  type CanvasPosition,
  type CanvasSize,
  getNodeSize,
} from "./canvas-model"

type CanvasLayoutDirection = "down" | "right" | "up" | "left"

type CanvasLayoutOptions = {
  direction?: CanvasLayoutDirection
  /** Space between nodes in a rank, in canvas units. */
  nodeGap?: number
  /** Space between ranks, in canvas units. */
  rankGap?: number
}

/** Where lines meet a node, in the order it shows them. */
type CanvasLayoutPort = {
  id: string | null
  kind: CanvasHandleKind
  side: CanvasSide
}

type CanvasLayoutNode = {
  id: string
  width: number
  height: number
  /** Where it is now, for an engine that keeps people's order. */
  x?: number
  y?: number
  /** Its ports, for an engine that keeps lines from crossing. */
  ports?: readonly CanvasLayoutPort[]
}

type CanvasLayoutEdge = {
  source: string
  target: string
  id?: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

type CanvasLayoutGraph = {
  /** The top-level nodes; a connection inside a group counts as the group's. */
  nodes: CanvasLayoutNode[]
  edges: CanvasLayoutEdge[]
  /** What sits inside other nodes, for an engine that arranges nesting. */
  children?: (CanvasLayoutNode & { parentId: string })[]
  /** Every connection as it is, for an engine that arranges nesting. */
  childEdges?: CanvasLayoutEdge[]
}

type CanvasLayoutResult = {
  /** Each node's top start corner, a child's inside its parent. */
  positions: ReadonlyMap<string, CanvasPosition>
  /** New sizes for containers the engine grew round their children. */
  sizes?: ReadonlyMap<string, CanvasSize>
  /** The bends of each edge, by id. */
  routes?: ReadonlyMap<string, CanvasPosition[]>
}

/** What an engine returns: positions alone, or positions with sizes and routes. */
type CanvasLayoutAnswer =
  ReadonlyMap<string, CanvasPosition> | CanvasLayoutResult

type CanvasLayoutEngineOptions = Required<CanvasLayoutOptions> & {
  /** Aborts when the person cancels, or a newer layout starts. */
  signal?: AbortSignal
}

/** Returns each node's top start corner, or a promise of it. */
type CanvasLayoutEngine = (
  graph: CanvasLayoutGraph,
  options: CanvasLayoutEngineOptions
) => CanvasLayoutAnswer | Promise<CanvasLayoutAnswer>

/** An engine that answers at once, as dagre and the tree do. */
type CanvasSyncLayoutEngine = (
  graph: CanvasLayoutGraph,
  options: CanvasLayoutEngineOptions
) => Map<string, CanvasPosition>

/** A node measured as nothing gets this size, so it still takes room. */
const FALLBACK_SIZE = { width: 160, height: 48 }

/** Each edge between top-level nodes, once, with grouped ends lifted. */
function getTopLevelEdges(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  ids: ReadonlySet<string>
) {
  const parents = new Map(nodes.map((node) => [node.id, node.parentId]))
  const getTopLevel = (id: string) => {
    const seen = new Set<string>()
    let current: string | undefined = id
    while (current !== undefined && !ids.has(current) && !seen.has(current)) {
      seen.add(current)
      current = parents.get(current)
    }
    return current !== undefined && ids.has(current) ? current : undefined
  }
  const lifted = new Map<string, CanvasLayoutEdge>()
  for (const edge of edges) {
    const source = getTopLevel(edge.source)
    const target = getTopLevel(edge.target)
    if (!source || !target || source === target) continue
    const key = `${source}>${target}`
    if (!lifted.has(key)) lifted.set(key, { source, target })
  }
  return [...lifted.values()]
}

const DEFAULT_LAYOUT: Required<CanvasLayoutOptions> = {
  direction: "down",
  nodeGap: 48,
  rankGap: 72,
}

type GetLayoutPorts = (node: CanvasNode) => readonly CanvasLayoutPort[]

function toLayoutNode(
  node: CanvasNode,
  getPorts?: GetLayoutPorts
): CanvasLayoutNode {
  const size = getNodeSize(node)
  const ports = getPorts?.(node) ?? []
  return {
    id: node.id,
    width: size.width || FALLBACK_SIZE.width,
    height: size.height || FALLBACK_SIZE.height,
    x: node.position.x,
    y: node.position.y,
    ...(ports.length > 0
      ? { ports: ports.map(({ id, kind, side }) => ({ id, kind, side })) }
      : {}),
  }
}

/**
 * The graph as an engine takes it. Hidden and locked nodes are left out:
 * a locked one stays where it is, and so does a hidden one.
 */
function getLayoutGraph(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  getPorts?: GetLayoutPorts
): CanvasLayoutGraph {
  const placed = nodes.filter(
    (node) => !node.parentId && !node.hidden && !node.locked
  )
  const ids = new Set(placed.map((node) => node.id))
  const children: NonNullable<CanvasLayoutGraph["children"]> = []
  for (const node of nodes) {
    if (node.hidden || !node.parentId) continue
    children.push({
      ...toLayoutNode(node, getPorts),
      parentId: node.parentId,
    })
  }
  const visible = new Set([...ids, ...children.map(({ id }) => id)])
  return {
    nodes: placed.map((node) => toLayoutNode(node, getPorts)),
    edges: getTopLevelEdges(nodes, edges, ids),
    children,
    childEdges: edges
      .filter((edge) => visible.has(edge.source) && visible.has(edge.target))
      .map(({ id, source, target, sourceHandle, targetHandle }) => ({
        id,
        source,
        target,
        sourceHandle,
        targetHandle,
      })),
  }
}

function toLayoutResult(answer: CanvasLayoutAnswer): CanvasLayoutResult {
  return "positions" in answer ? answer : { positions: answer }
}

/** The node changes that carry out an engine's answer. */
function getLayoutResultChanges<TNode extends CanvasNode>(
  nodes: readonly TNode[],
  answer: CanvasLayoutAnswer
): CanvasNodeChange<TNode>[] {
  const { positions, sizes } = toLayoutResult(answer)
  const changes: CanvasNodeChange<TNode>[] = []
  for (const node of nodes) {
    if (node.locked) continue
    const position = positions.get(node.id)
    const size = sizes?.get(node.id)
    const isMoved =
      position !== undefined &&
      (position.x !== node.position.x || position.y !== node.position.y)
    if (size && (size.width !== node.width || size.height !== node.height)) {
      const item: CanvasNodePatch = {
        width: size.width,
        height: size.height,
        ...(isMoved ? { position } : {}),
      }
      changes.push({ id: node.id, type: "update", item })
    } else if (isMoved) {
      changes.push({ id: node.id, type: "position", position })
    }
  }
  return changes
}

class CanvasLayoutPromiseError extends TypeError {
  constructor() {
    super(
      "This layout engine answers later. Run it with the canvas's `layout()`, which waits for it."
    )
    this.name = "CanvasLayoutPromiseError"
  }
}

function isPromise(
  value: CanvasLayoutAnswer | Promise<CanvasLayoutAnswer>
): value is Promise<CanvasLayoutAnswer> {
  return "then" in value && typeof value.then === "function"
}

/**
 * Lays out the top-level nodes (children stay put inside their group, unless
 * the engine arranges nesting) and returns the changes, from an engine that
 * answers at once.
 */
function getLayoutChanges<TNode extends CanvasNode>(
  nodes: readonly TNode[],
  edges: readonly CanvasEdge[],
  engine: CanvasLayoutEngine,
  options: CanvasLayoutOptions = {}
): CanvasNodeChange<TNode>[] {
  const answer = engine(getLayoutGraph(nodes, edges), {
    ...DEFAULT_LAYOUT,
    ...options,
  })
  if (isPromise(answer)) throw new CanvasLayoutPromiseError()
  return getLayoutResultChanges(nodes, answer)
}

export {
  CanvasLayoutPromiseError,
  DEFAULT_LAYOUT,
  getLayoutChanges,
  getLayoutGraph,
  getLayoutResultChanges,
  isPromise as isLayoutPromise,
  toLayoutResult,
  type CanvasLayoutAnswer,
  type CanvasLayoutDirection,
  type CanvasLayoutEdge,
  type CanvasLayoutEngine,
  type CanvasLayoutEngineOptions,
  type CanvasLayoutGraph,
  type CanvasLayoutNode,
  type CanvasLayoutOptions,
  type CanvasLayoutPort,
  type CanvasLayoutResult,
  type CanvasSyncLayoutEngine,
}
