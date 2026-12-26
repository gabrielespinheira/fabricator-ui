// The Canvas's layout for trees: mind maps and org charts. Each parent sits
// centred on its children, and subtrees pack as close as their outlines
// allow, whatever size each node is. Siblings keep the order they have on
// screen, so dragging one past another reorders them.

import {
  type CanvasLayoutDirection,
  type CanvasLayoutGraph,
  type CanvasLayoutNode,
  type CanvasSyncLayoutEngine,
} from "./canvas-layout"

type TreeLayoutOptions = {
  /**
   * `one` grows every branch the same way. `both` grows a mind map out of its
   * root to either side; a branch stays on the side of the root it's on.
   */
  sides?: "one" | "both"
  /** Starts each generation on one line, as an org chart does; else each branch packs on its own. */
  aligned?: boolean
}

type TreeNode = {
  id: string
  /** Length along the way the tree grows, and across it. */
  along: number
  across: number
  /** Where it is now across the tree, for its place among its siblings. */
  order: number
  /** Where it is now along the tree. */
  at: number
  children: TreeNode[]
  depth: number
}

/** One stretch of a subtree's edge: how far it reaches between two depths. */
type Segment = { from: number; to: number; reach: number }

type Placed = {
  /** Offsets from the subtree's root, along and across, to each node's start. */
  nodes: { node: TreeNode; along: number; across: number }[]
  low: Segment[]
  high: Segment[]
}

/** Least distance to push `second` so it clears `first` by `gap`. */
function getPush(first: Segment[], second: Segment[], gap: number) {
  let push = -Infinity
  let i = 0
  let j = 0
  while (i < first.length && j < second.length) {
    const a = first[i]
    const b = second[j]
    if (!a || !b) break
    if (a.from < b.to && b.from < a.to)
      push = Math.max(push, a.reach - b.reach + gap)
    if (a.to < b.to) i += 1
    else j += 1
  }
  return push === -Infinity ? 0 : push
}

/** The outer edge of two outlines, taking whichever reaches further. */
function mergeOutlines(
  first: Segment[],
  second: Segment[],
  pick: (a: number, b: number) => number
): Segment[] {
  const stops = [
    ...new Set([...first, ...second].flatMap(({ from, to }) => [from, to])),
  ].sort((a, b) => a - b)
  const merged: Segment[] = []
  let i = 0
  let j = 0
  for (let index = 1; index < stops.length; index += 1) {
    const from = stops[index - 1] ?? 0
    const to = stops[index] ?? 0
    while ((first[i]?.to ?? Infinity) <= from) i += 1
    while ((second[j]?.to ?? Infinity) <= from) j += 1
    const a = first[i]
    const b = second[j]
    const isInA = a !== undefined && a.from <= from && a.to >= to
    const isInB = b !== undefined && b.from <= from && b.to >= to
    if (!isInA && !isInB) continue
    const reach =
      isInA && isInB
        ? pick(a.reach, b.reach)
        : isInA
          ? a.reach
          : (b?.reach ?? 0)
    const last = merged[merged.length - 1]
    if (last && last.to === from && last.reach === reach) last.to = to
    else merged.push({ from, to, reach })
  }
  return merged
}

function shift(segments: Segment[], along: number, across: number): Segment[] {
  return segments.map(({ from, to, reach }) => ({
    from: from + along,
    to: to + along,
    reach: reach + across,
  }))
}

function placeSubtree(
  node: TreeNode,
  start: number,
  { nodeGap, rankGap }: { nodeGap: number; rankGap: number },
  /** Where each generation starts, when they line up. */
  ranks: readonly number[] | null
): Placed {
  const childStart = ranks?.[node.depth + 1] ?? start + node.along + rankGap
  const placed: { result: Placed; across: number; node: TreeNode }[] = []
  let low: Segment[] = []
  let high: Segment[] = []
  for (const child of node.children) {
    const result = placeSubtree(child, childStart, { nodeGap, rankGap }, ranks)
    const across = placed.length === 0 ? 0 : getPush(high, result.low, nodeGap)
    const moved = {
      low: shift(result.low, 0, across),
      high: shift(result.high, 0, across),
    }
    low =
      placed.length === 0 ? moved.low : mergeOutlines(low, moved.low, Math.min)
    high =
      placed.length === 0
        ? moved.high
        : mergeOutlines(high, moved.high, Math.max)
    placed.push({ result, across, node: child })
  }
  const first = placed[0]
  const last = placed[placed.length - 1]
  // Its middle is halfway between its first and last child's middles.
  const middle =
    first && last
      ? (first.across +
          first.node.across / 2 +
          last.across +
          last.node.across / 2) /
        2
      : node.across / 2
  const own = middle - node.across / 2
  const nodes: Placed["nodes"] = [{ node, along: start, across: 0 }]
  for (const { result, across } of placed) {
    for (const item of result.nodes)
      nodes.push({ ...item, across: item.across + across - own })
  }
  const end = start + node.along
  // The gap to the children is held too, so a wide neighbour doesn't sit in
  // the lines that cross it.
  const reach = node.children.length > 0 ? Math.max(end, childStart) : end
  return {
    nodes,
    low: mergeOutlines(
      [{ from: start, to: reach, reach: 0 }],
      shift(low, 0, -own),
      Math.min
    ),
    high: mergeOutlines(
      [{ from: start, to: reach, reach: node.across }],
      shift(high, 0, -own),
      Math.max
    ),
  }
}

const isSideways = (direction: CanvasLayoutDirection) =>
  direction === "right" || direction === "left"

/**
 * The graph as trees. A node with two parents belongs to the first, a loop is
 * cut where it closes, and a node in no tree is a tree of its own.
 */
function getTrees(
  graph: CanvasLayoutGraph,
  direction: CanvasLayoutDirection
): TreeNode[] {
  const sideways = isSideways(direction)
  const toTreeNode = (node: CanvasLayoutNode): TreeNode => ({
    id: node.id,
    along: sideways ? node.width : node.height,
    across: sideways ? node.height : node.width,
    order: sideways
      ? (node.y ?? 0) + node.height / 2
      : (node.x ?? 0) + node.width / 2,
    at: sideways
      ? (node.x ?? 0) + node.width / 2
      : (node.y ?? 0) + node.height / 2,
    children: [],
    depth: 0,
  })
  const byId = new Map(graph.nodes.map((node) => [node.id, toTreeNode(node)]))
  const parentOf = new Map<string, string>()
  const isUnder = (id: string, ancestor: string) => {
    let current: string | undefined = id
    while (current !== undefined) {
      if (current === ancestor) return true
      current = parentOf.get(current)
    }
    return false
  }
  for (const { source, target } of graph.edges) {
    const parent = byId.get(source)
    const child = byId.get(target)
    if (!parent || !child || parentOf.has(target)) continue
    if (isUnder(source, target)) continue
    parentOf.set(target, source)
    parent.children.push(child)
  }
  const roots = [...byId.values()].filter((node) => !parentOf.has(node.id))
  const settle = (node: TreeNode, depth: number) => {
    node.depth = depth
    node.children.sort((a, b) => a.order - b.order)
    for (const child of node.children) settle(child, depth + 1)
  }
  for (const root of roots) settle(root, 0)
  return roots.sort((a, b) => a.order - b.order)
}

function getRanks(roots: readonly TreeNode[], rankGap: number) {
  const lengths: number[] = []
  const visit = (node: TreeNode) => {
    lengths[node.depth] = Math.max(lengths[node.depth] ?? 0, node.along)
    node.children.forEach(visit)
  }
  roots.forEach(visit)
  const ranks: number[] = [0]
  lengths.forEach((length, depth) => {
    ranks[depth + 1] = (ranks[depth] ?? 0) + length + rankGap
  })
  return ranks
}

/** A layout for trees; see `TreeLayoutOptions`. */
function createTreeLayout({
  sides = "one",
  aligned = sides === "one",
}: TreeLayoutOptions = {}): CanvasSyncLayoutEngine {
  return (graph, { direction, nodeGap, rankGap }) => {
    const sideways = isSideways(direction)
    const sizes = new Map(graph.nodes.map((node) => [node.id, node]))
    const positions = new Map<string, { x: number; y: number }>()
    const roots = getTrees(graph, direction)
    let across = 0
    for (const root of roots) {
      const ranks = aligned ? getRanks([root], rankGap) : null
      const isBack = (child: TreeNode) => sides === "both" && child.at < root.at
      const halves = [
        { children: root.children.filter((child) => !isBack(child)), sign: 1 },
        { children: root.children.filter(isBack), sign: -1 },
      ].filter(({ children, sign }) => sign === 1 || children.length > 0)
      const parts = halves.map(({ children, sign }) => ({
        sign,
        placed: placeSubtree(
          { ...root, children },
          0,
          { nodeGap, rankGap },
          ranks
        ),
      }))
      // Both halves hang off one root, so the tree starts where the half that
      // reaches furthest does.
      const reach = parts.flatMap(({ placed }) =>
        placed.low.map((s) => s.reach)
      )
      const end = parts.flatMap(({ placed }) => placed.high.map((s) => s.reach))
      const low = Math.min(0, ...reach)
      for (const { placed, sign } of parts) {
        for (const item of placed.nodes) {
          const size = sizes.get(item.node.id)
          if (!size) continue
          const isFlipped =
            (direction === "left" || direction === "up") !== (sign === -1)
          const along = isFlipped
            ? root.along - item.along - item.node.along
            : item.along
          const at = across - low + item.across
          positions.set(item.node.id, {
            x: Math.round(sideways ? along : at),
            y: Math.round(sideways ? at : along),
          })
        }
      }
      across += Math.max(0, ...end) - low + nodeGap
    }
    // The first tree keeps its root where it is, so arranging after each new
    // branch doesn't move the page under the person.
    const anchor = roots[0]
    const before = anchor ? sizes.get(anchor.id) : undefined
    const after = anchor ? positions.get(anchor.id) : undefined
    if (before?.x !== undefined && before.y !== undefined && after) {
      const dx = Math.round(before.x) - after.x
      const dy = Math.round(before.y) - after.y
      for (const [id, { x, y }] of positions)
        positions.set(id, { x: x + dx, y: y + dy })
    }
    return positions
  }
}

/** Arranges a tree or several: parents centred on their children, generations in line. */
const layoutTree = createTreeLayout()

export { createTreeLayout, layoutTree, type TreeLayoutOptions }
