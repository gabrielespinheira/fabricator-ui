// What sits inside what: putting a node into the group it's dropped on and
// taking it out again, groups drawn as one step, and the order parents and
// children are drawn in. Both platforms draw what this returns.

import {
  type CanvasEdge,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasRect,
  getAbsolutePosition,
  getDescendantIds,
  getNodeRect,
  getPaintOrder,
  indexNodes,
} from "./canvas-model"

/** Whether a container takes a node; null when the kind holds nothing. */
type CanvasContainerRule = (
  container: CanvasNode,
  node: CanvasNode
) => boolean | null

/** The built-in rule: a group takes anything. */
const groupsHoldAnything: CanvasContainerRule = (container) =>
  container.type === "group" ? true : null

function getDepth(
  node: CanvasNode,
  nodesById: ReadonlyMap<string, CanvasNode>
) {
  let depth = 0
  let parentId = node.parentId
  const seen = new Set<string>()
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId)
    depth += 1
    parentId = nodesById.get(parentId)?.parentId
  }
  return depth
}

/**
 * The container a rect falls in: the innermost whose box holds the rect's
 * centre, and the topmost of two side by side.
 */
function getContainerAt(
  rect: CanvasRect,
  node: CanvasNode,
  nodes: readonly CanvasNode[],
  accepts: CanvasContainerRule = groupsHoldAnything
): CanvasNode | null {
  const nodesById = indexNodes(nodes)
  const own = getDescendantIds(nodes, [node.id])
  own.add(node.id)
  const x = rect.x + rect.width / 2
  const y = rect.y + rect.height / 2
  let found: CanvasNode | null = null
  let foundDepth = -1
  for (const container of getPaintOrder(nodes)) {
    if (
      own.has(container.id) ||
      container.hidden ||
      container.collapsed ||
      container.locked ||
      accepts(container, node) !== true
    )
      continue
    const area = getNodeRect(container, nodesById)
    if (
      x < area.x ||
      x > area.x + area.width ||
      y < area.y ||
      y > area.y + area.height
    )
      continue
    const depth = getDepth(container, nodesById)
    if (depth >= foundDepth) {
      found = container
      foundDepth = depth
    }
  }
  return found
}

/**
 * After a drop: each moved node goes into the container under it and out of
 * the one it left, keeping its place on screen. A node stays with a parent
 * whose kind isn't a container, such as a tool drawn beside its agent, and
 * with one it's fixed inside (`extent: "parent"`).
 */
function getReparentChanges<TNode extends CanvasNode>(
  nodes: readonly TNode[],
  movedIds: Iterable<string>,
  accepts: CanvasContainerRule = groupsHoldAnything
): CanvasNodeChange<TNode>[] {
  const nodesById = indexNodes(nodes)
  const moved = new Set(movedIds)
  const changes: CanvasNodeChange<TNode>[] = []
  for (const node of nodes) {
    if (!moved.has(node.id) || node.extent === "parent") continue
    const parent = node.parentId ? nodesById.get(node.parentId) : undefined
    // It moved along inside its parent.
    if (parent && moved.has(parent.id)) continue
    if (parent && accepts(parent, node) === null) continue
    const rect = getNodeRect(node, nodesById)
    const container = getContainerAt(rect, node, nodes, accepts)
    if ((container?.id ?? undefined) === node.parentId) continue
    const origin = container
      ? getAbsolutePosition(container, nodesById)
      : { x: 0, y: 0 }
    changes.push({
      id: node.id,
      type: "update",
      item: {
        parentId: container?.id,
        position: { x: rect.x - origin.x, y: rect.y - origin.y },
      },
    })
  }
  return changes
}

/**
 * The nodes with every parent before its children, which is how both engines
 * draw a child over its group. The same array when they already are.
 */
function sortParentsFirst<TNode extends CanvasNode>(nodes: TNode[]): TNode[] {
  const seen = new Set<string>()
  const ids = new Set(nodes.map((node) => node.id))
  const isSorted = nodes.every((node) => {
    seen.add(node.id)
    return !node.parentId || seen.has(node.parentId) || !ids.has(node.parentId)
  })
  if (isSorted) return nodes
  const nodesById = indexNodes(nodes)
  const placed = new Set<string>()
  const sorted: TNode[] = []
  const place = (node: TNode, above: Set<string>) => {
    if (placed.has(node.id) || above.has(node.id)) return
    const parent = node.parentId ? nodesById.get(node.parentId) : undefined
    if (parent) place(parent, above.add(node.id))
    if (placed.has(node.id)) return
    placed.add(node.id)
    sorted.push(node)
  }
  for (const node of nodes) place(node, new Set())
  return sorted
}

type CanvasVisibleGraph<TNode extends CanvasNode, TEdge extends CanvasEdge> = {
  nodes: TNode[]
  edges: TEdge[]
}

/** The collapsed groups a node is inside, from the nearest out. */
function getCollapsedAncestors(
  node: CanvasNode,
  nodesById: ReadonlyMap<string, CanvasNode>
): string[] {
  const found: string[] = []
  let parentId = node.parentId
  const seen = new Set<string>()
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId)
    const parent = nodesById.get(parentId)
    if (!parent) break
    if (parent.collapsed) found.push(parent.id)
    parentId = parent.parentId
  }
  return found
}

/** The outermost collapsed group a node is inside, or null. */
function getCollapsedAncestor(
  node: CanvasNode,
  nodesById: ReadonlyMap<string, CanvasNode>
): string | null {
  const found = getCollapsedAncestors(node, nodesById)
  return found[found.length - 1] ?? null
}

/**
 * The graph as it's drawn. What a collapsed group holds is hidden, the group
 * takes the size of its own content, and a line to something inside joins the
 * group instead; two that become the same line are drawn once.
 *
 * Returns a function that keeps the identity of everything it doesn't change,
 * and of what it changed the same way last time, so memoized nodes stay still.
 */
function createVisibleGraph<
  TNode extends CanvasNode,
  TEdge extends CanvasEdge,
>(): (nodes: TNode[], edges: TEdge[]) => CanvasVisibleGraph<TNode, TEdge> {
  const hiddenNodes = new WeakMap<TNode, TNode>()
  const collapsedNodes = new WeakMap<TNode, TNode>()
  const drawnEdges = new WeakMap<TEdge, { key: string; edge: TEdge }>()
  const once = (
    cache: WeakMap<TNode, TNode>,
    node: TNode,
    change: Partial<CanvasNode>
  ) => {
    const cached = cache.get(node)
    if (cached) return cached
    const next = { ...node, ...change }
    cache.set(node, next)
    return next
  }
  const redraw = (edge: TEdge, key: string, change: Partial<CanvasEdge>) => {
    const cached = drawnEdges.get(edge)
    if (cached?.key === key) return cached.edge
    const next = { ...edge, ...change }
    drawnEdges.set(edge, { key, edge: next })
    return next
  }

  return (nodes, edges) => {
    const sorted = sortParentsFirst(nodes)
    if (!sorted.some((node) => node.collapsed)) return { nodes: sorted, edges }
    const nodesById = indexNodes(sorted)
    const insideOf = new Map<string, string>()
    for (const node of sorted) {
      const group = getCollapsedAncestor(node, nodesById)
      if (group) insideOf.set(node.id, group)
    }
    const drawnNodes = sorted.map((node) => {
      if (insideOf.has(node.id))
        return node.hidden ? node : once(hiddenNodes, node, { hidden: true })
      if (!node.collapsed) return node
      return once(collapsedNodes, node, {
        width: undefined,
        height: undefined,
      })
    })
    const lifted = new Set<string>()
    const drawn = edges.map((edge) => {
      const source = insideOf.get(edge.source)
      const target = insideOf.get(edge.target)
      if (!source && !target) return edge
      const from = source ?? edge.source
      const to = target ?? edge.target
      const key = `${from}|${source ? "" : (edge.sourceHandle ?? "")}|${to}|${target ? "" : (edge.targetHandle ?? "")}`
      const isRepeated = from === to || lifted.has(key)
      lifted.add(key)
      return redraw(edge, `${key}|${isRepeated}`, {
        ...(source ? { source, sourceHandle: null } : {}),
        ...(target ? { target, targetHandle: null } : {}),
        ...(isRepeated ? { hidden: true } : {}),
        // Bends drawn for the open group mean nothing beside the closed one.
        waypoints: undefined,
      })
    })
    return { nodes: drawnNodes, edges: drawn }
  }
}

/** What a draft's nodes can't do: they aren't in the graph yet. */
const DRAWN_ONLY = {
  draggable: false,
  selectable: false,
  connectable: false,
  selected: false,
} as const

type CanvasDraftElements = {
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
}

/**
 * The graph with a draft drawn over it: what it adds comes last, what it
 * changes takes the place of the original, and what it takes away stays until
 * someone accepts.
 */
function getDraftGraph(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  draft: CanvasDraftElements | null
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  if (!draft) return { nodes, edges }
  const nextNodes = new Map(draft.nodes.map((node) => [node.id, node]))
  const nextEdges = new Map(draft.edges.map((edge) => [edge.id, edge]))
  const drawnNodes = nodes.map((node) => {
    const next = nextNodes.get(node.id)
    if (!next) return node
    nextNodes.delete(node.id)
    return { ...next, measured: next.measured ?? node.measured, ...DRAWN_ONLY }
  })
  const drawnEdges = edges.map((edge) => {
    const next = nextEdges.get(edge.id)
    if (!next) return edge
    nextEdges.delete(edge.id)
    return { ...next, selectable: false, selected: false }
  })
  for (const node of nextNodes.values())
    drawnNodes.push({ ...node, ...DRAWN_ONLY })
  for (const edge of nextEdges.values())
    drawnEdges.push({ ...edge, selectable: false, selected: false })
  return { nodes: drawnNodes, edges: drawnEdges }
}

export {
  createVisibleGraph,
  getCollapsedAncestor,
  getCollapsedAncestors,
  getContainerAt,
  getDraftGraph,
  getReparentChanges,
  groupsHoldAnything,
  sortParentsFirst,
  type CanvasContainerRule,
  type CanvasVisibleGraph,
}
