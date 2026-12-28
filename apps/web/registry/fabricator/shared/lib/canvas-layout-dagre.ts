// The Canvas's layout adapter for dagre (@dagrejs/dagre, MIT): layered
// layouts for flows, trees and org charts. The only file that imports dagre.

import dagre, { type EdgeConfig, type GraphLabel } from "@dagrejs/dagre"

import {
  type CanvasLayoutDirection,
  type CanvasLayoutEdge,
  type CanvasLayoutGraph,
  type CanvasSyncLayoutEngine,
} from "./canvas-layout"
import { type CanvasHandleKind } from "./canvas-model"

const RANK_DIRECTIONS = {
  down: "TB",
  right: "LR",
  up: "BT",
  left: "RL",
} as const satisfies Record<CanvasLayoutDirection, string>

/**
 * How far along its node a line's port sits, from -0.5 to 0.5; 0 for one that
 * names no port. dagre joins every line to a node's middle, so on its own it
 * puts what follows a step's Yes and No in either order.
 */
function getPortShares(graph: CanvasLayoutGraph) {
  const shares: Record<CanvasHandleKind, Map<string, number>> = {
    source: new Map(),
    target: new Map(),
  }
  const byId = new Map(graph.nodes.map((node) => [node.id, node]))
  const add = (kind: CanvasHandleKind, edge: CanvasLayoutEdge) => {
    const handle =
      (kind === "source" ? edge.sourceHandle : edge.targetHandle) ?? null
    const own = byId
      .get(kind === "source" ? edge.source : edge.target)
      ?.ports?.filter((port) => port.kind === kind)
    const place = own?.findIndex(({ id }) => id === handle) ?? -1
    if (!own || own.length < 2 || place < 0) return
    shares[kind].set(
      `${edge.source}>${edge.target}`,
      (place + 1) / (own.length + 1) - 0.5
    )
  }
  for (const edge of graph.childEdges ?? []) {
    add("source", edge)
    add("target", edge)
  }
  return shares
}

type DagreNode = {
  rank?: number
  order?: number
  /** Set on the points a long line runs through: the line itself. */
  edgeObj?: { v: string; w: string }
}
type DagreGraph = {
  nodes(): string[]
  node(id: string): DagreNode
  edges(): { v: string; w: string }[]
}

/**
 * dagre's own way to order its layers, which it hands to `customOrder`. Named
 * here because dagre's types don't resolve for every compiler.
 */
type DagreOrder = (graph: never, options: Record<string, never>) => void

type RankedLine = {
  from: string
  to: string
  rank: number
  /** Where on its ends it sits, as `getPortShares` has it. */
  out: number
  into: number
}

/** Hermes has no `Map.groupBy`. */
function groupBy<Item, Key>(
  items: readonly Item[],
  getKey: (item: Item) => Key
) {
  const groups = new Map<Key, Item[]>()
  for (const item of items) {
    const key = getKey(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return groups
}

function countCrossings(
  lines: readonly RankedLine[],
  places: ReadonlyMap<string, number>
) {
  let count = 0
  const ranks = groupBy(lines, ({ rank }) => rank)
  for (const between of ranks.values()) {
    const ends = between.map(({ from, to, out, into }) => ({
      start: (places.get(from) ?? 0) + out,
      end: (places.get(to) ?? 0) + into,
    }))
    ends.forEach((a, index) => {
      for (const b of ends.slice(index + 1))
        if ((a.start - b.start) * (a.end - b.end) < 0) count += 1
    })
  }
  return count
}

/**
 * One more pass down the ranks after dagre's own, this time minding which
 * port each line leaves from. It's kept when it crosses no more lines.
 */
function orderByPorts(
  graph: DagreGraph,
  shares: ReturnType<typeof getPortShares>
) {
  const getLine = (v: string, w: string) => {
    const { v: source = v, w: target = w } =
      graph.node(w).edgeObj ?? graph.node(v).edgeObj ?? {}
    return `${source}>${target}`
  }
  const lines = graph.edges().map(({ v, w }): RankedLine => {
    const line = getLine(v, w)
    return {
      from: v,
      to: w,
      rank: graph.node(w).rank ?? 0,
      out: graph.node(v).edgeObj ? 0 : (shares.source.get(line) ?? 0),
      into: graph.node(w).edgeObj ? 0 : (shares.target.get(line) ?? 0),
    }
  })
  const before = new Map(
    graph.nodes().map((id) => [id, graph.node(id).order ?? 0])
  )
  const after = new Map(before)
  const incoming = groupBy(lines, ({ to }) => to)
  const ranks = groupBy(graph.nodes(), (id) => graph.node(id).rank ?? 0)
  for (const rank of [...ranks.keys()].sort((a, b) => a - b)) {
    const ids = (ranks.get(rank) ?? []).toSorted(
      (a, b) => (before.get(a) ?? 0) - (before.get(b) ?? 0)
    )
    const getMiddle = (id: string) => {
      const into = incoming.get(id) ?? []
      const sum = into.reduce(
        (total, { from, out }) => total + (after.get(from) ?? 0) + out,
        0
      )
      return sum / into.length
    }
    // Where a rank begins, nothing says otherwise: it keeps its place.
    const led = ids
      .filter((id) => incoming.has(id))
      .map((id) => ({ id, at: getMiddle(id) }))
      .toSorted((a, b) => a.at - b.at)
    let next = 0
    ids.forEach((id, place) => {
      const own = incoming.has(id) ? led[next++]?.id : id
      if (own !== undefined) after.set(own, place)
    })
  }
  if (countCrossings(lines, after) > countCrossings(lines, before)) return
  for (const [id, order] of after) graph.node(id).order = order
}

const layoutWithDagre: CanvasSyncLayoutEngine = (graph, options) => {
  const layout = new dagre.graphlib.Graph<
    GraphLabel,
    { width: number; height: number; x?: number; y?: number },
    EdgeConfig
  >()
  layout.setGraph({
    rankdir: RANK_DIRECTIONS[options.direction],
    nodesep: options.nodeGap,
    ranksep: options.rankGap,
  })
  layout.setDefaultEdgeLabel(() => ({}))
  for (const node of graph.nodes) {
    layout.setNode(node.id, { width: node.width, height: node.height })
  }
  for (const edge of graph.edges) layout.setEdge(edge.source, edge.target)
  const shares = getPortShares(graph)
  const hasPorts = shares.source.size + shares.target.size > 0
  dagre.layout(
    layout,
    hasPorts
      ? {
          customOrder: (ranked: DagreGraph, order: DagreOrder) => {
            // The graph it was called with, which only dagre can read whole.
            order(ranked as never, {})
            orderByPorts(ranked, shares)
          },
        }
      : undefined
  )

  // dagre places centres; the Canvas places top start corners. Rounded, so
  // nodes rest on whole pixels.
  const positions = new Map<string, { x: number; y: number }>()
  for (const node of graph.nodes) {
    const placed = layout.node(node.id)
    if (placed.x === undefined || placed.y === undefined) continue
    positions.set(node.id, {
      x: Math.round(placed.x - node.width / 2),
      y: Math.round(placed.y - node.height / 2),
    })
  }
  return positions
}

export { layoutWithDagre }
