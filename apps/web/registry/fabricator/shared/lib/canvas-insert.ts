// Putting a new node into what's there: on a connection, with room made for
// it, or at the end of one being drawn. Everything comes back as changes, so
// it lands as one undo step.

import { type CanvasNodeDefinition } from "./canvas-kit-model"
import {
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasHandleKind,
  type CanvasHandleSpec,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasSize,
  getAbsolutePosition,
  getFreeEdgeId,
  getNodeRect,
  getNodeSize,
  indexNodes,
} from "./canvas-model"

/** Room kept on each side of a node put between two others. */
const INSERT_GAP = 48

/** Where a new node goes: on a connection, or at the end of one being drawn. */
type CanvasInsertPlace =
  | { edgeId: string }
  | {
      from: {
        nodeId: string
        handleId: string | null
        kind: CanvasHandleKind
      }
      at: CanvasPosition
    }

type CanvasGraphChanges = {
  nodeChanges: CanvasNodeChange[]
  edgeChanges: CanvasEdgeChange[]
}

/** The nodes that follow one along the connections, itself included. */
function getFollowing(
  edges: readonly CanvasEdge[],
  from: string,
  except: string
): Set<string> {
  const next = new Map<string, string[]>()
  for (const { source, target } of edges) {
    const list = next.get(source)
    if (list) list.push(target)
    else next.set(source, [target])
  }
  const found = new Set([from])
  const queue = [from]
  while (queue.length > 0) {
    const id = queue.pop()
    if (id === undefined) break
    for (const target of next.get(id) ?? []) {
      if (target === except || found.has(target)) continue
      found.add(target)
      queue.push(target)
    }
  }
  return found
}

/** The first handle of a kind that fits what's on the other side. */
function getFittingHandle(
  handles: readonly CanvasHandleSpec[],
  kind: CanvasHandleKind,
  other?: CanvasHandleSpec
): CanvasHandleSpec | undefined {
  const own = handles.filter((handle) => handle.kind === kind)
  return own.find((handle) => {
    const produces = kind === "source" ? handle.produces : other?.produces
    const accepts = kind === "source" ? other?.accepts : handle.accepts
    return (
      !produces ||
      !accepts ||
      accepts.includes("*") ||
      accepts.includes(produces)
    )
  })
}

function getHandleFields(
  key: "sourceHandle" | "targetHandle",
  id: string | null | undefined
) {
  return id ? { [key]: id } : {}
}

/**
 * A node put on a connection. It sits between the two ends, in the row of
 * the one after it, and what follows moves on when there isn't room.
 */
function getSplitChanges(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  edgeId: string,
  node: CanvasNode,
  size: CanvasSize,
  handles: { input?: string | null; output?: string | null } = {},
  gap = INSERT_GAP
): CanvasGraphChanges | null {
  const edge = edges.find(({ id }) => id === edgeId)
  const nodesById = indexNodes(nodes)
  const before = edge ? nodesById.get(edge.source) : undefined
  const after = edge ? nodesById.get(edge.target) : undefined
  if (!edge || !before || !after) return null
  const from = getNodeRect(before, nodesById)
  const to = getNodeRect(after, nodesById)
  const gapX = Math.max(to.x - from.x - from.width, from.x - to.x - to.width)
  const gapY = Math.max(to.y - from.y - from.height, from.y - to.y - to.height)
  const isAcross = gapX >= gapY
  const axis = isAcross ? "x" : "y"
  const length = isAcross ? "width" : "height"
  // A line that runs back doesn't push anything: its node goes in the middle.
  const isForward = to[axis] >= from[axis]
  const room = to[axis] - (from[axis] + from[length])
  const needed = size[length] + gap * 2
  const shift = isForward ? Math.max(0, Math.ceil(needed - room)) : 0

  const nodeChanges: CanvasNodeChange[] = []
  if (shift > 0) {
    const following = getFollowing(edges, after.id, before.id)
    for (const id of following) {
      const item = nodesById.get(id)
      if (!item || item.locked) continue
      // What sits inside something that moves goes along with it.
      if (item.parentId && following.has(item.parentId)) continue
      if (getNodeRect(item, nodesById)[axis] < to[axis] - 1) continue
      nodeChanges.push({
        id,
        type: "position",
        position: { ...item.position, [axis]: item.position[axis] + shift },
      })
    }
  }

  const start = from[axis] + from[length]
  const end = to[axis] + shift
  const along = isForward
    ? start + (end - start - size[length]) / 2
    : (from[axis] + from[length] / 2 + to[axis] + to[length] / 2) / 2 -
      size[length] / 2
  const across = isAcross
    ? to.y + to.height / 2 - size.height / 2
    : to.x + to.width / 2 - size.width / 2
  const place = isAcross ? { x: along, y: across } : { x: across, y: along }
  // Inside the group both ends share.
  const parent =
    before.parentId && before.parentId === after.parentId
      ? nodesById.get(before.parentId)
      : undefined
  const origin = parent
    ? getAbsolutePosition(parent, nodesById)
    : { x: 0, y: 0 }
  nodeChanges.push({
    id: node.id,
    type: "add",
    item: {
      ...node,
      position: {
        x: Math.round(place.x - origin.x),
        y: Math.round(place.y - origin.y),
      },
      ...(parent ? { parentId: parent.id } : {}),
    },
  })

  const rest = edges.filter(({ id }) => id !== edgeId)
  const first: CanvasEdge = {
    ...edge,
    selected: false,
    target: node.id,
    targetHandle: undefined,
    waypoints: undefined,
    // The words at the far end stay with the far end.
    ...(edge.labels ? { labels: { ...edge.labels, end: undefined } } : {}),
    ...getHandleFields("targetHandle", handles.input),
  }
  const second: CanvasEdge = {
    ...edge,
    selected: false,
    source: node.id,
    sourceHandle: undefined,
    label: undefined,
    waypoints: undefined,
    state: undefined,
    ...(edge.labels ? { labels: { end: edge.labels.end } } : {}),
    ...getHandleFields("sourceHandle", handles.output),
  }
  first.id = getFreeEdgeId(rest, toConnection(first))
  second.id = getFreeEdgeId([...rest, first], toConnection(second))
  return {
    nodeChanges,
    edgeChanges: [
      { id: edge.id, type: "remove" },
      { id: first.id, type: "add", item: first },
      { id: second.id, type: "add", item: second },
    ],
  }
}

function toConnection(edge: CanvasEdge) {
  return {
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
  }
}

/** Where a node goes so the handle a line ends at lands on `at`. */
function getPlaceForLine(
  at: CanvasPosition,
  size: CanvasSize,
  side: CanvasHandleSpec["side"]
): CanvasPosition {
  if (side === "left") return { x: at.x, y: at.y - size.height / 2 }
  if (side === "right")
    return { x: at.x - size.width, y: at.y - size.height / 2 }
  if (side === "top") return { x: at.x - size.width / 2, y: at.y }
  return { x: at.x - size.width / 2, y: at.y - size.height }
}

/** What a node of a kind measures: like the last one drawn, or a usual card. */
function getExpectedSize(
  node: CanvasNode,
  nodes: readonly CanvasNode[],
  definition?: CanvasNodeDefinition
): CanvasSize {
  const own = { ...getNodeSize(node) }
  if (own.width > 0 && own.height > 0) return own
  if (typeof definition?.size === "function") return definition.size(node.data)
  const isDrawn = (other: CanvasNode) => getNodeSize(other).height > 0
  // With none of its kind around, one that also fits what it holds is closer
  // than a guess.
  const like =
    nodes.findLast((other) => other.type === node.type && isDrawn(other)) ??
    nodes.findLast((other) => other.width === undefined && isDrawn(other))
  const known = like ? getNodeSize(like) : { width: 200, height: 76 }
  return {
    width: own.width || known.width,
    height: own.height || known.height,
  }
}

export {
  getExpectedSize,
  getFittingHandle,
  getPlaceForLine,
  getSplitChanges,
  INSERT_GAP,
  type CanvasGraphChanges,
  type CanvasInsertPlace,
}
