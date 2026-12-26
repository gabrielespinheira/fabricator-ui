// Nodes that travel to their new places: after an arrange, an undo or an
// align, so people see where each one went. The graph already holds the new
// places; this works out what to draw on the way.

import { type CanvasNode, type CanvasPosition } from "./canvas-model"

/** Past this many, everything moving at once tells nobody anything. */
const MOST_GLIDING = 300

/**
 * Where each node that has moved starts from, or null when nothing should
 * travel. One that went into another group jumps, since its place is now
 * counted from there.
 */
function getGlideStart(
  before: readonly CanvasNode[],
  after: readonly CanvasNode[]
): Map<string, CanvasPosition> | null {
  const old = new Map(before.map((node) => [node.id, node]))
  const from = new Map<string, CanvasPosition>()
  for (const node of after) {
    const was = old.get(node.id)
    if (!was || was.hidden || node.hidden) continue
    if (was.parentId !== node.parentId) continue
    if (
      was.position.x === node.position.x &&
      was.position.y === node.position.y
    )
      continue
    from.set(node.id, was.position)
  }
  return from.size > 0 && from.size <= MOST_GLIDING ? from : null
}

/** The nodes part of the way there; the ones standing still keep their identity. */
function getGlidingNodes<TNode extends CanvasNode>(
  nodes: TNode[],
  from: ReadonlyMap<string, CanvasPosition>,
  progress: number
): TNode[] {
  return nodes.map((node) => {
    const start = from.get(node.id)
    if (!start) return node
    const { x, y } = node.position
    return {
      ...node,
      position: {
        x: start.x + (x - start.x) * progress,
        y: start.y + (y - start.y) * progress,
      },
    }
  })
}

/** Leaves quickly and arrives slowly. */
function easeGlide(share: number) {
  "worklet"
  return 1 - (1 - Math.min(1, Math.max(0, share))) ** 3
}

export { easeGlide, getGlideStart, getGlidingNodes, MOST_GLIDING }
