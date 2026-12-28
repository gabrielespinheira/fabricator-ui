// Whether a connection may be made, and why not. Both platforms ask this
// while a connection is dragged, before it lands, and when keyboard connect
// lists its targets, so the answer is the same however a person connects.
// Reasons are codes: the component turns them into the project's words.

import { type CanvasSide } from "./canvas-geometry"
import {
  type CanvasConnection,
  type CanvasEdge,
  type CanvasHandleKind,
  type CanvasHandleSpec,
  type CanvasNode,
  getNodeRect,
  hasConnection,
  indexNodes,
} from "./canvas-model"

type CanvasConnectionIssue =
  | "self-loop"
  | "duplicate"
  | "cycle"
  | "type-mismatch"
  | "handle-full"
  | "not-connectable"
  | "rule"

type CanvasConnectionResult =
  | { isValid: true }
  | { isValid: false; issue: CanvasConnectionIssue; message?: string }

/** A project's own rule: true to allow, a message to refuse. */
type CanvasConnectionRule = (
  connection: CanvasConnection,
  graph: { nodes: readonly CanvasNode[]; edges: readonly CanvasEdge[] }
) => true | string

type CanvasValidationOptions = {
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
  /** The handles the nodes drew, keyed by `getHandleKey`. */
  handles?: ReadonlyMap<string, CanvasHandleSpec>
  allowSelfLoops?: boolean
  allowCycles?: boolean
  rule?: CanvasConnectionRule
  /** The edge an end is being moved of: it doesn't count against its own move. */
  movingEdgeId?: string
}

function getHandleKey(
  nodeId: string,
  kind: CanvasHandleKind,
  handleId: string | null | undefined
) {
  return `${nodeId}:${kind}:${handleId ?? ""}`
}

/** Whether a handle's id is a side of a shape, which a line can be pinned to. */
function isSideId(id: string | null | undefined): id is CanvasSide {
  return id === "top" || id === "right" || id === "bottom" || id === "left"
}

/** A handle by its id. A line pinned to a side of a shape is the shape's own. */
function findHandle(
  handles: ReadonlyMap<string, CanvasHandleSpec> | undefined,
  nodeId: string,
  kind: CanvasHandleKind,
  id: string | null | undefined
) {
  const found = handles?.get(getHandleKey(nodeId, kind, id))
  return (
    found ??
    (isSideId(id) ? handles?.get(getHandleKey(nodeId, kind, null)) : undefined)
  )
}

/** Whether `to` can be reached from `from` by following edges forwards. */
function isReachable(
  edges: readonly CanvasEdge[],
  from: string,
  to: string
): boolean {
  const outgoing = new Map<string, string[]>()
  for (const edge of edges) {
    const list = outgoing.get(edge.source)
    if (list) list.push(edge.target)
    else outgoing.set(edge.source, [edge.target])
  }
  const seen = new Set<string>([from])
  const queue = [from]
  while (queue.length > 0) {
    const id = queue.pop()
    if (id === undefined) break
    if (id === to) return true
    for (const next of outgoing.get(id) ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      queue.push(next)
    }
  }
  return false
}

function countHandleConnections(
  edges: readonly CanvasEdge[],
  handle: CanvasHandleSpec
) {
  let count = 0
  for (const edge of edges) {
    if (handle.kind === "source") {
      if (
        edge.source === handle.nodeId &&
        (edge.sourceHandle ?? null) === handle.id
      )
        count++
    } else if (
      edge.target === handle.nodeId &&
      (edge.targetHandle ?? null) === handle.id
    ) {
      count++
    }
  }
  return count
}

function isTypeCompatible(
  source?: CanvasHandleSpec,
  target?: CanvasHandleSpec
) {
  if (!source?.produces || !target?.accepts) return true
  return (
    target.accepts.includes("*") || target.accepts.includes(source.produces)
  )
}

function validateCanvasConnection(
  connection: CanvasConnection,
  {
    nodes,
    edges: allEdges,
    handles,
    allowSelfLoops = false,
    allowCycles = true,
    rule,
    movingEdgeId,
  }: CanvasValidationOptions
): CanvasConnectionResult {
  const edges =
    movingEdgeId === undefined
      ? allEdges
      : allEdges.filter((edge) => edge.id !== movingEdgeId)
  if (!allowSelfLoops && connection.source === connection.target) {
    return { isValid: false, issue: "self-loop" }
  }
  const nodesById = indexNodes(nodes)
  const source = nodesById.get(connection.source)
  const target = nodesById.get(connection.target)
  if (
    !source ||
    !target ||
    source.connectable === false ||
    target.connectable === false
  ) {
    return { isValid: false, issue: "not-connectable" }
  }
  if (hasConnection(edges, connection)) {
    return { isValid: false, issue: "duplicate" }
  }
  const sourceHandle = findHandle(
    handles,
    connection.source,
    "source",
    connection.sourceHandle
  )
  const targetHandle = findHandle(
    handles,
    connection.target,
    "target",
    connection.targetHandle
  )
  if (!isTypeCompatible(sourceHandle, targetHandle)) {
    return { isValid: false, issue: "type-mismatch" }
  }
  for (const handle of [sourceHandle, targetHandle]) {
    if (handle?.max === undefined) continue
    if (countHandleConnections(edges, handle) >= handle.max) {
      return { isValid: false, issue: "handle-full" }
    }
  }
  if (
    !allowCycles &&
    connection.source !== connection.target &&
    isReachable(edges, connection.target, connection.source)
  ) {
    return { isValid: false, issue: "cycle" }
  }
  if (rule) {
    const answer = rule(connection, { nodes, edges })
    if (answer !== true)
      return { isValid: false, issue: "rule", message: answer }
  }
  return { isValid: true }
}

type CanvasConnectionOption = {
  handle: CanvasHandleSpec
  result: CanvasConnectionResult
}

/**
 * Every handle on the other side of a connection from one handle, with
 * whether it would take it and why not: what fits first, nearest first.
 */
function getConnectionOptions(
  from: CanvasHandleSpec,
  options: CanvasValidationOptions & {
    handles: ReadonlyMap<string, CanvasHandleSpec>
  }
): CanvasConnectionOption[] {
  const nodesById = indexNodes(options.nodes)
  const fromNode = nodesById.get(from.nodeId)
  if (!fromNode) return []
  const origin = getNodeRect(fromNode, nodesById)
  const found: (CanvasConnectionOption & { distance: number })[] = []
  for (const handle of options.handles.values()) {
    if (handle.kind === from.kind) continue
    const node = nodesById.get(handle.nodeId)
    if (!node || node.hidden) continue
    const [source, target] =
      from.kind === "source" ? [from, handle] : [handle, from]
    const rect = getNodeRect(node, nodesById)
    found.push({
      handle,
      result: validateCanvasConnection(
        {
          source: source.nodeId,
          sourceHandle: source.id,
          target: target.nodeId,
          targetHandle: target.id,
        },
        options
      ),
      distance: Math.hypot(rect.x - origin.x, rect.y - origin.y),
    })
  }
  return found
    .sort(
      (a, b) =>
        Number(b.result.isValid) - Number(a.result.isValid) ||
        a.distance - b.distance
    )
    .map(({ handle, result }) => ({ handle, result }))
}

/**
 * Every target handle a source handle could connect to, nearest first. This
 * is the list keyboard and menu connect step through.
 */
function getConnectableTargets(
  source: CanvasHandleSpec,
  options: CanvasValidationOptions & {
    handles: ReadonlyMap<string, CanvasHandleSpec>
  }
): CanvasHandleSpec[] {
  return getConnectionOptions(source, options)
    .filter(({ result }) => result.isValid)
    .map(({ handle }) => handle)
}

export {
  findHandle,
  getConnectableTargets,
  getConnectionOptions,
  getHandleKey,
  isReachable,
  isSideId,
  validateCanvasConnection,
  type CanvasConnectionIssue,
  type CanvasConnectionOption,
  type CanvasConnectionResult,
  type CanvasConnectionRule,
  type CanvasValidationOptions,
}
