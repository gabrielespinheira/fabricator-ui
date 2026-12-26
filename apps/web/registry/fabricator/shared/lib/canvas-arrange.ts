// Lining nodes up and spacing them evenly, for the selection bar and its
// keys. Positions are read on the canvas and written back in each node's own
// parent, so nodes from different groups can be aligned together.

import {
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasRect,
  getNodeRect,
  indexNodes,
} from "./canvas-model"

type CanvasAlignment = "left" | "center" | "right" | "top" | "middle" | "bottom"

type CanvasDistribution = "horizontal" | "vertical"

type PlacedNode<TNode extends CanvasNode> = { node: TNode; rect: CanvasRect }

/** The nodes that can move: outermost of the given ones, not locked. */
function getMovableNodes<TNode extends CanvasNode>(
  nodes: readonly TNode[],
  ids: readonly string[]
): PlacedNode<TNode>[] {
  const nodesById = indexNodes(nodes)
  const picked = new Set(ids)
  const isInsidePicked = (node: CanvasNode) => {
    let parentId = node.parentId
    const seen = new Set<string>()
    while (parentId && !seen.has(parentId)) {
      if (picked.has(parentId)) return true
      seen.add(parentId)
      parentId = nodesById.get(parentId)?.parentId
    }
    return false
  }
  return nodes
    .filter(
      (node) =>
        picked.has(node.id) &&
        node.draggable !== false &&
        !node.locked &&
        !node.hidden &&
        !isInsidePicked(node)
    )
    .map((node) => ({ node, rect: getNodeRect(node, nodesById) }))
}

function getMoveChange<TNode extends CanvasNode>(
  { node, rect }: PlacedNode<TNode>,
  x: number,
  y: number
): CanvasNodeChange<TNode>[] {
  const dx = Math.round(x) - rect.x
  const dy = Math.round(y) - rect.y
  if (dx === 0 && dy === 0) return []
  return [
    {
      id: node.id,
      type: "position",
      position: { x: node.position.x + dx, y: node.position.y + dy },
    },
  ]
}

/** Lines nodes up on an edge or centre of the box around them all. */
function getAlignChanges<TNode extends CanvasNode>(
  nodes: readonly TNode[],
  ids: readonly string[],
  alignment: CanvasAlignment
): CanvasNodeChange<TNode>[] {
  const placed = getMovableNodes(nodes, ids)
  if (placed.length < 2) return []
  const left = Math.min(...placed.map(({ rect }) => rect.x))
  const top = Math.min(...placed.map(({ rect }) => rect.y))
  const right = Math.max(...placed.map(({ rect }) => rect.x + rect.width))
  const bottom = Math.max(...placed.map(({ rect }) => rect.y + rect.height))
  return placed.flatMap((item) => {
    const { rect } = item
    switch (alignment) {
      case "left":
        return getMoveChange(item, left, rect.y)
      case "center":
        return getMoveChange(item, (left + right - rect.width) / 2, rect.y)
      case "right":
        return getMoveChange(item, right - rect.width, rect.y)
      case "top":
        return getMoveChange(item, rect.x, top)
      case "middle":
        return getMoveChange(item, rect.x, (top + bottom - rect.height) / 2)
      case "bottom":
        return getMoveChange(item, rect.x, bottom - rect.height)
    }
  })
}

/** Gives nodes equal gaps; the first and last stay where they are. */
function getDistributeChanges<TNode extends CanvasNode>(
  nodes: readonly TNode[],
  ids: readonly string[],
  distribution: CanvasDistribution
): CanvasNodeChange<TNode>[] {
  const isAcross = distribution === "horizontal"
  const start = (rect: CanvasRect) => (isAcross ? rect.x : rect.y)
  const length = (rect: CanvasRect) => (isAcross ? rect.width : rect.height)
  const placed = getMovableNodes(nodes, ids).sort(
    (a, b) => start(a.rect) - start(b.rect)
  )
  const first = placed[0]
  const last = placed[placed.length - 1]
  if (!first || !last || placed.length < 3) return []
  const taken = placed.reduce((sum, { rect }) => sum + length(rect), 0)
  const room = start(last.rect) + length(last.rect) - start(first.rect)
  const gap = (room - taken) / (placed.length - 1)
  let at = start(first.rect)
  return placed.flatMap((item) => {
    const { rect } = item
    const next = at
    at += length(rect) + gap
    return isAcross
      ? getMoveChange(item, next, rect.y)
      : getMoveChange(item, rect.x, next)
  })
}

export {
  getAlignChanges,
  getDistributeChanges,
  getMovableNodes,
  type CanvasAlignment,
  type CanvasDistribution,
}
