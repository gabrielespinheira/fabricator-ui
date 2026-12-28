// The saved form of a canvas: versioned JSON. Reading one checks each element
// by itself, so a problem in one is a note about that one and never loses the
// file, and a kind this canvas doesn't know is kept as it was written.

import { BASE_TYPES } from "./canvas-base-kinds"
import {
  type CanvasKit,
  type CanvasNodeDefinition,
  getDataProblems,
  resolveCanvasKits,
} from "./canvas-kit-model"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasNode,
  type CanvasViewport,
} from "./canvas-model"

const CANVAS_DOCUMENT_VERSION = 1

type CanvasDocument<
  TNode extends CanvasNode = CanvasNode,
  TEdge extends CanvasEdge = CanvasEdge,
> = {
  version: typeof CANVAS_DOCUMENT_VERSION
  nodes: TNode[]
  edges: TEdge[]
  viewport?: CanvasViewport
}

type CanvasDocumentIssue = {
  kind:
    | "broken-node"
    | "broken-edge"
    | "repeated-id"
    | "unknown-kind"
    | "bad-data"
    | "missing-end"
    | "missing-parent"
  element: "node" | "edge"
  /** Its id, when it has one. */
  id: string | null
  /** Its place in the file's list. */
  index: number
  message: string
  /** Whether the element was left out. */
  isDropped: boolean
}

type CanvasDocumentResult =
  | {
      success: true
      document: CanvasDocument
      issues: CanvasDocumentIssue[]
    }
  | { success: false; error: string }

/** What a renderer or a person's session puts on an element, never saved. */
const SESSION_FIELDS = ["selected", "dragging", "resizing", "measured"] as const

function withoutSession<TElement extends object>(element: TElement): TElement {
  if (!SESSION_FIELDS.some((field) => field in element)) return element
  const saved = { ...element }
  for (const field of SESSION_FIELDS) Reflect.deleteProperty(saved, field)
  return saved
}

/** The graph as it's saved. */
function createCanvasDocument<
  TNode extends CanvasNode,
  TEdge extends CanvasEdge,
>(
  nodes: readonly TNode[],
  edges: readonly TEdge[],
  viewport?: CanvasViewport
): CanvasDocument<TNode, TEdge> {
  return {
    version: CANVAS_DOCUMENT_VERSION,
    nodes: nodes.map(withoutSession),
    edges: edges.map(withoutSession),
    ...(viewport ? { viewport } : {}),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isPoint(value: unknown): value is { x: number; y: number } {
  return isRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.y)
}

function isNodeShape(value: unknown): value is CanvasNode {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id !== "" &&
    isPoint(value.position) &&
    isRecord(value.data) &&
    (value.type === undefined || typeof value.type === "string")
  )
}

function isEdgeShape(value: unknown): value is CanvasEdge {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id !== "" &&
    typeof value.source === "string" &&
    typeof value.target === "string"
  )
}

function isViewport(value: unknown): value is CanvasViewport {
  return isPoint(value) && "zoom" in value && Number.isFinite(value.zoom)
}

function readId(value: unknown): string | null {
  return isRecord(value) && typeof value.id === "string" ? value.id : null
}

/** Brings a node's data up to date with its kind; the reason when it can't. */
function migrateData(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData
): { data: CanvasData; error?: string } {
  if (!definition?.migrate) return { data }
  try {
    return { data: definition.migrate(data) }
  } catch (error) {
    return {
      data,
      error:
        error instanceof Error ? error.message : "Its data couldn't be read.",
    }
  }
}

/** Ids of nodes that are inside themselves, by way of their parents. */
function getLoopedIds(nodes: readonly CanvasNode[]): Set<string> {
  const parents = new Map(nodes.map((node) => [node.id, node.parentId]))
  const looped = new Set<string>()
  for (const { id } of nodes) {
    const seen = new Set([id])
    let parentId = parents.get(id)
    while (parentId !== undefined && !seen.has(parentId)) {
      seen.add(parentId)
      parentId = parents.get(parentId)
    }
    if (parentId === id) looped.add(id)
  }
  return looped
}

type CanvasDocumentOptions = {
  kits?: readonly CanvasKit[]
  /** Kinds the app draws with `nodeTypes`, which no kit describes. */
  types?: readonly string[]
}

/**
 * Reads a saved canvas, from JSON text or an object. A file without a
 * version is read as Canvas 1.0's.
 */
function parseCanvasDocument(
  value: unknown,
  { kits = [], types = [] }: CanvasDocumentOptions = {}
): CanvasDocumentResult {
  let source = value
  if (typeof source === "string") {
    try {
      source = JSON.parse(source)
    } catch {
      return { success: false, error: "This file isn't valid JSON." }
    }
  }
  if (!isRecord(source) || !Array.isArray(source.nodes))
    return { success: false, error: "This file doesn't hold a canvas." }
  const { version } = source
  if (version !== undefined && version !== CANVAS_DOCUMENT_VERSION) {
    return {
      success: false,
      error:
        typeof version === "number" && version > CANVAS_DOCUMENT_VERSION
          ? "This canvas was saved by a newer version. Update to open it."
          : "This canvas has a version that can't be read.",
    }
  }

  const registry = resolveCanvasKits(kits)
  const known = new Set([...BASE_TYPES, ...types, ...registry.nodes.keys()])
  const issues: CanvasDocumentIssue[] = []
  const nodes: CanvasNode[] = []
  const nodeIndexes = new Map<string, number>()

  source.nodes.forEach((item: unknown, index: number) => {
    const note = (
      kind: CanvasDocumentIssue["kind"],
      message: string,
      isDropped = false
    ) =>
      issues.push({
        kind,
        element: "node",
        id: readId(item),
        index,
        message,
        isDropped,
      })
    if (!isNodeShape(item)) {
      note("broken-node", "It has no id, place or data.", true)
      return
    }
    if (nodeIndexes.has(item.id)) {
      note("repeated-id", `Another node is already called "${item.id}".`, true)
      return
    }
    nodeIndexes.set(item.id, index)
    const type = item.type ?? "default"
    const definition = registry.nodes.get(type)
    if (!known.has(type))
      note("unknown-kind", `This canvas has no kind of node called "${type}".`)
    const { data, error } = migrateData(definition, item.data)
    if (error) note("bad-data", error)
    for (const { message } of getDataProblems(definition, data))
      note("bad-data", message)
    nodes.push(data === item.data ? item : { ...item, data })
  })

  const looped = getLoopedIds(nodes)
  const placed = nodes.map((node) => {
    if (!node.parentId) return node
    if (nodeIndexes.has(node.parentId) && !looped.has(node.id)) return node
    issues.push({
      kind: "missing-parent",
      element: "node",
      id: node.id,
      index: nodeIndexes.get(node.id) ?? 0,
      message: "What it was inside isn't in the file.",
      isDropped: false,
    })
    const free = { ...node }
    delete free.parentId
    delete free.extent
    return free
  })

  const edges: CanvasEdge[] = []
  const edgeIds = new Set<string>()
  const items: unknown[] = Array.isArray(source.edges) ? source.edges : []
  items.forEach((item, index) => {
    const drop = (kind: CanvasDocumentIssue["kind"], message: string) =>
      issues.push({
        kind,
        element: "edge",
        id: readId(item),
        index,
        message,
        isDropped: true,
      })
    if (!isEdgeShape(item)) {
      drop("broken-edge", "It has no id, or doesn't say what it joins.")
      return
    }
    if (edgeIds.has(item.id)) {
      drop("repeated-id", `Another connection is already called "${item.id}".`)
      return
    }
    if (!nodeIndexes.has(item.source) || !nodeIndexes.has(item.target)) {
      drop("missing-end", "It joins a node that isn't in the file.")
      return
    }
    edgeIds.add(item.id)
    edges.push(item)
  })

  return {
    success: true,
    document: {
      version: CANVAS_DOCUMENT_VERSION,
      nodes: placed,
      edges,
      ...(isViewport(source.viewport) ? { viewport: source.viewport } : {}),
    },
    issues,
  }
}

export {
  CANVAS_DOCUMENT_VERSION,
  createCanvasDocument,
  parseCanvasDocument,
  type CanvasDocument,
  type CanvasDocumentIssue,
  type CanvasDocumentOptions,
  type CanvasDocumentResult,
}
