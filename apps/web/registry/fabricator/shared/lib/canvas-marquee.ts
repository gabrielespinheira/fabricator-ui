// Picking several nodes with a box drawn over them. A node counts as soon as
// the box touches it, and one that holds others only when all of it is
// inside, so a box drawn within a frame picks what the frame holds. Locked
// nodes are left out: a click still picks one, to unlock it.

import {
  type CanvasEdge,
  type CanvasNode,
  type CanvasRect,
  getNodeRect,
  indexNodes,
} from "./canvas-model"
import { isOverlapping } from "./canvas-viewport"

/** A node as a box sees it. Worked out once, since nothing moves meanwhile. */
type CanvasMarqueeTarget = {
  id: string
  rect: CanvasRect
  isContainer: boolean
  parentId?: string
}

function getMarqueeTargets(
  nodes: readonly CanvasNode[],
  isContainer: (node: CanvasNode) => boolean
): CanvasMarqueeTarget[] {
  const nodesById = indexNodes(nodes)
  // A closed group shows none of what it holds.
  const isPutAway = (node: CanvasNode) => {
    const seen = new Set<string>()
    let { parentId } = node
    while (parentId && !seen.has(parentId)) {
      const parent = nodesById.get(parentId)
      if (parent?.collapsed || parent?.hidden) return true
      seen.add(parentId)
      parentId = parent?.parentId
    }
    return false
  }
  return nodes
    .filter(
      (node) =>
        !node.hidden &&
        !node.locked &&
        node.selectable !== false &&
        !isPutAway(node)
    )
    .map((node) => ({
      id: node.id,
      rect: getNodeRect(node, nodesById),
      isContainer: isContainer(node) && !node.collapsed,
      parentId: node.parentId,
    }))
}

function isInside(inner: CanvasRect, outer: CanvasRect) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/** The ids of the nodes a box picks. What a picked container holds goes with it. */
function getMarqueeHits(
  targets: readonly CanvasMarqueeTarget[],
  box: CanvasRect
): string[] {
  const parents = new Map(targets.map(({ id, parentId }) => [id, parentId]))
  const hits = new Set(
    targets
      .filter(({ rect, isContainer }) =>
        isContainer ? isInside(rect, box) : isOverlapping(rect, box)
      )
      .map(({ id }) => id)
  )
  const isCarried = (id: string) => {
    const seen = new Set<string>()
    let parentId = parents.get(id)
    while (parentId && !seen.has(parentId)) {
      if (hits.has(parentId)) return true
      seen.add(parentId)
      parentId = parents.get(parentId)
    }
    return false
  }
  return [...hits].filter((id) => !isCarried(id))
}

/** The lines that run between picked nodes, which are picked with them. */
function getEdgesBetween(
  edges: readonly CanvasEdge[],
  nodeIds: readonly string[]
): string[] {
  const ids = new Set(nodeIds)
  return edges
    .filter(({ source, target }) => ids.has(source) && ids.has(target))
    .map(({ id }) => id)
}

export {
  getEdgesBetween,
  getMarqueeHits,
  getMarqueeTargets,
  type CanvasMarqueeTarget,
}
