// The layout an automation tidies up with: dagre's ranks, with branches kept
// in the order a step lists them, what a step uses (an agent's model, its
// tools) set beside it instead of in the flow, and a note kept by the step
// it's about.

import {
  type CanvasLayoutEdge,
  type CanvasLayoutGraph,
  type CanvasLayoutNode,
  type CanvasSyncLayoutEngine,
} from "./canvas-layout"
import { layoutWithDagre } from "./canvas-layout-dagre"
import { type CanvasPosition } from "./canvas-model"

/** Between a step and the row of what it uses, as a share of the rank gap. */
const BESIDE = 0.75
/** Between two things a step uses, as a share of the node gap. */
const CLOSE = 0.5

type Placed = CanvasPosition & { width: number; height: number }

/** From one box to another, along the straight line between their edges. */
function getDistance(a: Placed, b: Placed) {
  return Math.hypot(
    Math.max(0, b.x - a.x - a.width, a.x - b.x - b.width),
    Math.max(0, b.y - a.y - a.height, a.y - b.y - b.height)
  )
}

/** What no line reaches, with the step it's nearest to. */
function getLoose(graph: CanvasLayoutGraph) {
  const joined = new Set(
    graph.edges.flatMap(({ source, target }) => [source, target])
  )
  const toPlaced = ({ x = 0, y = 0, width, height }: CanvasLayoutNode) => ({
    x,
    y,
    width,
    height,
  })
  const steps = graph.nodes.filter(({ id }) => joined.has(id))
  return graph.nodes.flatMap((node) => {
    if (joined.has(node.id)) return []
    const box = toPlaced(node)
    let by: { id: string; dx: number; dy: number } | null = null
    let nearest = Infinity
    for (const step of steps) {
      const other = toPlaced(step)
      const distance = getDistance(box, other)
      if (distance >= nearest) continue
      nearest = distance
      by = { id: step.id, dx: box.x - other.x, dy: box.y - other.y }
    }
    return by ? [{ node, by }] : []
  })
}

const layoutFlow: CanvasSyncLayoutEngine = (graph, options) => {
  const { direction, nodeGap, rankGap } = options
  const isAcross = direction === "right" || direction === "left"
  const byId = new Map(graph.nodes.map((node) => [node.id, node]))
  // Lines as they are, handles and all; one inside a group has none here.
  const lines = new Map<string, CanvasLayoutEdge>()
  for (const edge of graph.childEdges ?? [])
    lines.set(`${edge.source}>${edge.target}`, edge)

  /** Whether a line comes into the side of a step, not into the flow. */
  const isBeside = ({ source, target }: CanvasLayoutEdge) => {
    const handle = lines.get(`${source}>${target}`)?.targetHandle ?? null
    const port = byId
      .get(target)
      ?.ports?.find(({ id, kind }) => kind === "target" && id === handle)
    if (!port) return false
    const isOnSide = port.side === "left" || port.side === "right"
    return isOnSide !== isAcross
  }
  const isInFlow = new Set(
    graph.edges.flatMap((edge) =>
      isBeside(edge) ? [] : [edge.source, edge.target]
    )
  )
  const used = new Map<string, string>()
  for (const edge of graph.edges)
    if (isBeside(edge) && !isInFlow.has(edge.source) && !used.has(edge.source))
      used.set(edge.source, edge.target)

  // Along the flow, and across it, so one reading serves both ways.
  const getAlong = (node: CanvasLayoutNode) =>
    isAcross ? node.width : node.height
  const getBreadth = (node: CanvasLayoutNode) =>
    isAcross ? node.height : node.width

  const beside = new Map<string, CanvasLayoutNode[]>()
  for (const [id, by] of used) {
    const node = byId.get(id)
    if (node) beside.set(by, [...(beside.get(by) ?? []), node])
  }
  const gap = rankGap * BESIDE
  const between = nodeGap * CLOSE
  const getRow = (id: string) => {
    const row = beside.get(id) ?? []
    return {
      row,
      length:
        row.reduce((sum, node) => sum + getAlong(node), 0) +
        between * Math.max(0, row.length - 1),
      depth: Math.max(0, ...row.map(getBreadth)),
    }
  }

  const loose = getLoose(graph)
  const isLoose = new Set(loose.map(({ node }) => node.id))

  // A step takes the room of what it uses on both sides, so the flow still
  // runs through its middle.
  const nodes = graph.nodes
    .filter(({ id }) => !used.has(id) && !isLoose.has(id))
    .map((node) => {
      const { row, length, depth } = getRow(node.id)
      if (row.length === 0) return node
      const along = Math.max(getAlong(node), length)
      const breadth = getBreadth(node) + 2 * (gap + depth)
      return isAcross
        ? { ...node, width: along, height: breadth }
        : { ...node, width: breadth, height: along }
    })
  const boxes = new Map(nodes.map((node) => [node.id, node]))
  const placed = layoutWithDagre(
    {
      nodes,
      edges: graph.edges.filter(
        ({ source, target }) => !used.has(source) && !used.has(target)
      ),
      childEdges: graph.childEdges,
    },
    options
  )

  const positions = new Map<string, CanvasPosition>()
  for (const [id, corner] of placed) {
    const node = byId.get(id)
    const box = boxes.get(id)
    if (!node || !box) continue
    const x = corner.x + (box.width - node.width) / 2
    const y = corner.y + (box.height - node.height) / 2
    positions.set(id, { x: Math.round(x), y: Math.round(y) })
    const { row, length } = getRow(id)
    let at = (isAcross ? x : y) + (getAlong(node) - length) / 2
    for (const item of row) {
      const side = (isAcross ? y : x) + getBreadth(node) + gap
      positions.set(item.id, {
        x: Math.round(isAcross ? at : side),
        y: Math.round(isAcross ? side : at),
      })
      at += getAlong(item) + between
    }
  }

  // As far from its step as it was, and out of the way of what's there now.
  const taken = [...positions].flatMap(([id, corner]): Placed[] => {
    const node = byId.get(id)
    return node ? [{ ...corner, width: node.width, height: node.height }] : []
  })
  for (const { node, by } of loose) {
    const step = positions.get(by.id)
    if (!step) continue
    const box: Placed = {
      x: Math.round(step.x + by.dx),
      y: Math.round(step.y + by.dy),
      width: node.width,
      height: node.height,
    }
    let blocker = taken.find((other) => getDistance(box, other) < between)
    while (blocker) {
      if (isAcross) box.y = blocker.y + blocker.height + between
      else box.x = blocker.x + blocker.width + between
      blocker = taken.find((other) => getDistance(box, other) < between)
    }
    taken.push(box)
    positions.set(node.id, { x: box.x, y: box.y })
  }
  return positions
}

export { layoutFlow }
