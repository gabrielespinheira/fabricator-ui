// Undo and redo for the Canvas. A step stores, for each element it touched,
// the element before and after (null when it didn't exist) and where it sat
// in the list, never a copy of the whole graph. Selection, measuring and the
// drag flag are not edits, so a step that only changes them is dropped.
//
// Undoing gives back the fields a step changed, where they still hold what the
// step left: a run's status, or a move by someone else on the same canvas,
// stays as it is.

import {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
  getAbsolutePosition,
  indexNodes,
} from "./canvas-model"

type CanvasElementDiff<TElement> = {
  id: string
  before: TElement | null
  after: TElement | null
  index: number
}

type CanvasHistoryEntry<
  TNode extends CanvasNode = CanvasNode,
  TEdge extends CanvasEdge = CanvasEdge,
> = {
  nodes: CanvasElementDiff<TNode>[]
  edges: CanvasElementDiff<TEdge>[]
  /** Steps with the same key, close together, merge into one (a key nudge run). */
  key?: string
  time: number
}

type CanvasHistory<
  TNode extends CanvasNode = CanvasNode,
  TEdge extends CanvasEdge = CanvasEdge,
> = {
  past: CanvasHistoryEntry<TNode, TEdge>[]
  future: CanvasHistoryEntry<TNode, TEdge>[]
}

/** Fields that change without the person editing anything. */
const TRANSIENT_FIELDS = new Set([
  "selected",
  "dragging",
  "resizing",
  "measured",
])

/** How long after a step another with the same key still merges into it, in ms. */
const MERGE_WINDOW = 1000

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false
  // A React element links to the component that made it, and on to the whole
  // tree, so it's compared by identity.
  if ("$$typeof" in value) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Whether two field values are equal: plain data by content, anything else by identity. */
function isSameCanvasValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return (
      a.length === b.length &&
      a.every((item, index) => isSameCanvasValue(item, b[index]))
    )
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    if (!isSameCanvasValue(a[key], b[key])) return false
  }
  return true
}

/** The fields an edit changed between two states of an element. */
function getChangedFields(before: object, after: object): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  const changed: string[] = []
  for (const key of keys) {
    if (TRANSIENT_FIELDS.has(key)) continue
    const a: unknown = Reflect.get(before, key)
    const b: unknown = Reflect.get(after, key)
    if (!isSameCanvasValue(a, b)) changed.push(key)
  }
  return changed
}

function isEditDifference(before: object | null, after: object | null) {
  if (before === after) return false
  if (!before || !after) return true
  return getChangedFields(before, after).length > 0
}

function diffElements<TElement extends { id: string }>(
  before: readonly TElement[],
  after: readonly TElement[],
  ids: Iterable<string>
): CanvasElementDiff<TElement>[] {
  const beforeIndex = new Map(
    before.map((element, index) => [element.id, index])
  )
  const afterIndex = new Map(after.map((element, index) => [element.id, index]))
  // Like the index maps, a repeated id keeps its last element.
  const beforeById = new Map(before.map((element) => [element.id, element]))
  const afterById = new Map(after.map((element) => [element.id, element]))
  const diffs: CanvasElementDiff<TElement>[] = []
  for (const id of new Set(ids)) {
    const previous = beforeById.get(id) ?? null
    const next = afterById.get(id) ?? null
    if (!isEditDifference(previous, next)) continue
    diffs.push({
      id,
      before: previous,
      after: next,
      index: afterIndex.get(id) ?? beforeIndex.get(id) ?? 0,
    })
  }
  return diffs
}

/**
 * The step between two states of the graph, looking only at the given ids
 * (the ids the changes named). Null when nothing but transient state moved.
 */
function createHistoryEntry<TNode extends CanvasNode, TEdge extends CanvasEdge>(
  previous: { nodes: readonly TNode[]; edges: readonly TEdge[] },
  next: { nodes: readonly TNode[]; edges: readonly TEdge[] },
  touched: { nodeIds: Iterable<string>; edgeIds: Iterable<string> },
  options: { key?: string; time: number }
): CanvasHistoryEntry<TNode, TEdge> | null {
  const nodes = diffElements(previous.nodes, next.nodes, touched.nodeIds)
  const edges = diffElements(previous.edges, next.edges, touched.edgeIds)
  if (nodes.length === 0 && edges.length === 0) return null
  return { nodes, edges, key: options.key, time: options.time }
}

function mergeDiffs<TElement>(
  first: CanvasElementDiff<TElement>[],
  second: CanvasElementDiff<TElement>[]
) {
  const byId = new Map(first.map((diff) => [diff.id, diff]))
  for (const diff of second) {
    const earlier = byId.get(diff.id)
    byId.set(diff.id, earlier ? { ...diff, before: earlier.before } : diff)
  }
  return [...byId.values()]
}

function pushHistory<TNode extends CanvasNode, TEdge extends CanvasEdge>(
  history: CanvasHistory<TNode, TEdge>,
  entry: CanvasHistoryEntry<TNode, TEdge>,
  limit = 100
): CanvasHistory<TNode, TEdge> {
  const last = history.past[history.past.length - 1]
  if (
    last &&
    entry.key !== undefined &&
    last.key === entry.key &&
    entry.time - last.time <= MERGE_WINDOW
  ) {
    const merged = {
      nodes: mergeDiffs(last.nodes, entry.nodes),
      edges: mergeDiffs(last.edges, entry.edges),
      key: entry.key,
      time: entry.time,
    }
    return { past: [...history.past.slice(0, -1), merged], future: [] }
  }
  const past = [...history.past, entry]
  return { past: past.slice(Math.max(0, past.length - limit)), future: [] }
}

function getRestoreChanges<TElement extends { id: string }>(
  diffs: CanvasElementDiff<TElement>[],
  direction: "undo" | "redo"
) {
  const changes: (
    | { id: string; type: "remove" }
    | { id: string; type: "add"; item: TElement; index: number }
    | { id: string; type: "replace"; item: TElement }
  )[] = []
  // Adds go in list order so each index is valid when it's applied.
  const ordered = [...diffs].sort((a, b) => a.index - b.index)
  for (const diff of ordered) {
    const target = direction === "undo" ? diff.before : diff.after
    const current = direction === "undo" ? diff.after : diff.before
    if (target === null) changes.push({ id: diff.id, type: "remove" })
    else if (current === null)
      changes.push({
        id: diff.id,
        type: "add",
        item: target,
        index: diff.index,
      })
    else changes.push({ id: diff.id, type: "replace", item: target })
  }
  return changes
}

type CanvasGraph<
  TNode extends CanvasNode = CanvasNode,
  TEdge extends CanvasEdge = CanvasEdge,
> = { nodes: readonly TNode[]; edges: readonly TEdge[] }

/**
 * The value a field goes back to, or null when it no longer holds what the
 * step left. `data` goes back key by key, for the same reason.
 */
function getRestoredField(
  key: string,
  from: unknown,
  to: unknown,
  current: unknown
): { value: unknown } | null {
  if (
    key !== "data" ||
    !isPlainObject(from) ||
    !isPlainObject(to) ||
    !isPlainObject(current)
  ) {
    return isSameCanvasValue(current, from) ? { value: to } : null
  }
  const next = { ...current }
  let isRestored = false
  for (const name of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (isSameCanvasValue(from[name], to[name])) continue
    if (!isSameCanvasValue(current[name], from[name])) continue
    isRestored = true
    if (name in to) next[name] = to[name]
    else delete next[name]
  }
  return isRestored ? { value: next } : null
}

type CanvasRestoreChange<TElement> =
  | { id: string; type: "remove" }
  | { id: string; type: "add"; item: TElement; index: number }
  | { id: string; type: "replace"; item: TElement }

/** A step's changes against the graph as it is now. */
function getMergedChanges<TElement extends { id: string }>(
  diffs: CanvasElementDiff<TElement>[],
  elements: readonly TElement[],
  direction: "undo" | "redo"
): CanvasRestoreChange<TElement>[] {
  const byId = new Map(elements.map((element) => [element.id, element]))
  const changes: CanvasRestoreChange<TElement>[] = []
  for (const diff of [...diffs].sort((a, b) => a.index - b.index)) {
    const to = direction === "undo" ? diff.before : diff.after
    const from = direction === "undo" ? diff.after : diff.before
    const current = byId.get(diff.id)
    if (to === null) {
      if (current) changes.push({ id: diff.id, type: "remove" })
      continue
    }
    if (from === null) {
      if (!current) {
        changes.push({
          id: diff.id,
          type: "add",
          item: to,
          index: diff.index,
        })
      }
      continue
    }
    if (!current) continue
    const item = { ...current }
    let isRestored = false
    for (const key of getChangedFields(from, to)) {
      const restored = getRestoredField(
        key,
        Reflect.get(from, key),
        Reflect.get(to, key),
        Reflect.get(current, key)
      )
      if (!restored) continue
      isRestored = true
      Reflect.set(item, key, restored.value)
    }
    if (isRestored) changes.push({ id: diff.id, type: "replace", item })
  }
  return changes
}

/**
 * What else has to change so the graph holds together after a step: an edge
 * goes with an end that went, and a node whose parent went keeps its place.
 */
function getRepairChanges<TNode extends CanvasNode, TEdge extends CanvasEdge>(
  before: CanvasGraph<TNode, TEdge>,
  after: CanvasGraph<TNode, TEdge>
): {
  nodeChanges: CanvasNodeChange<TNode>[]
  edgeChanges: CanvasEdgeChange<TEdge>[]
} {
  const ids = new Set(after.nodes.map((node) => node.id))
  const beforeById = indexNodes(before.nodes)
  const nodeChanges: CanvasNodeChange<TNode>[] = []
  for (const node of after.nodes) {
    if (!node.parentId || ids.has(node.parentId)) continue
    nodeChanges.push({
      id: node.id,
      type: "update",
      item: {
        parentId: undefined,
        extent: undefined,
        position: getAbsolutePosition(node, beforeById),
      },
    })
  }
  const edgeChanges: CanvasEdgeChange<TEdge>[] = after.edges
    .filter((edge) => !ids.has(edge.source) || !ids.has(edge.target))
    .map((edge) => ({ id: edge.id, type: "remove" }))
  return { nodeChanges, edgeChanges }
}

/**
 * The changes that take the graph back across a step, or forward again. With
 * the graph as it is now, only what still holds the step's own values goes
 * back; nothing left to give back is an empty list.
 */
function getHistoryChanges<TNode extends CanvasNode, TEdge extends CanvasEdge>(
  entry: CanvasHistoryEntry<TNode, TEdge>,
  direction: "undo" | "redo",
  current?: CanvasGraph<TNode, TEdge>
): {
  nodeChanges: CanvasNodeChange<TNode>[]
  edgeChanges: CanvasEdgeChange<TEdge>[]
} {
  if (!current) {
    return {
      nodeChanges: getRestoreChanges(entry.nodes, direction),
      edgeChanges: getRestoreChanges(entry.edges, direction),
    }
  }
  const nodeChanges: CanvasNodeChange<TNode>[] = getMergedChanges(
    entry.nodes,
    current.nodes,
    direction
  )
  const edgeChanges: CanvasEdgeChange<TEdge>[] = getMergedChanges(
    entry.edges,
    current.edges,
    direction
  )
  if (nodeChanges.length === 0 && edgeChanges.length === 0)
    return { nodeChanges, edgeChanges }
  const repair = getRepairChanges(current, {
    nodes: applyCanvasNodeChanges([...current.nodes], nodeChanges),
    edges: applyCanvasEdgeChanges([...current.edges], edgeChanges),
  })
  return {
    nodeChanges: [...nodeChanges, ...repair.nodeChanges],
    edgeChanges: [...edgeChanges, ...repair.edgeChanges],
  }
}

function undoHistory<TNode extends CanvasNode, TEdge extends CanvasEdge>(
  history: CanvasHistory<TNode, TEdge>
) {
  const entry = history.past[history.past.length - 1]
  if (!entry) return null
  return {
    entry,
    history: {
      past: history.past.slice(0, -1),
      future: [entry, ...history.future],
    },
  }
}

function redoHistory<TNode extends CanvasNode, TEdge extends CanvasEdge>(
  history: CanvasHistory<TNode, TEdge>
) {
  const [entry, ...future] = history.future
  if (!entry) return null
  return { entry, history: { past: [...history.past, entry], future } }
}

const EMPTY_HISTORY: CanvasHistory<never, never> = { past: [], future: [] }

export {
  createHistoryEntry,
  EMPTY_HISTORY,
  getChangedFields,
  getHistoryChanges,
  getRepairChanges,
  isEditDifference,
  isSameCanvasValue,
  TRANSIENT_FIELDS,
  pushHistory,
  redoHistory,
  undoHistory,
  type CanvasElementDiff,
  type CanvasGraph,
  type CanvasHistory,
  type CanvasHistoryEntry,
}
