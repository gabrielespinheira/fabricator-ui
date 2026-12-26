// What's different between two states of a canvas: as changes that turn one
// into the other, and as a draft that draws the difference over either. An
// agent's proposal and two saved versions are both read this way.

import { type CanvasDraft, type CanvasDraftMark } from "./canvas-controller"
import { type CanvasGraph, getChangedFields } from "./canvas-history"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
} from "./canvas-model"

type CanvasDiff = CanvasDraft & {
  nodeChanges: CanvasNodeChange[]
  edgeChanges: CanvasEdgeChange[]
}

/** Where a node is and how large: a move alone isn't worth pointing out. */
const PLACE = new Set(["position", "parentId", "extent", "width", "height"])

/** An element as it's saved, without what someone looking at it does to it. */
function toPlain<TElement extends object>(element: TElement): TElement {
  return {
    ...element,
    selected: undefined,
    dragging: undefined,
    resizing: undefined,
    measured: undefined,
  }
}

function pick(element: object, fields: readonly string[]) {
  return Object.fromEntries(
    fields.map((field): [string, unknown] => [
      field,
      Reflect.get(element, field),
    ])
  )
}

/** The values of `data` that differ; one that's gone is `undefined`. */
function getDataPatch(
  before: CanvasData | undefined,
  after: CanvasData | undefined
): CanvasData {
  return pick(after ?? {}, getChangedFields(before ?? {}, after ?? {}))
}

type Patch =
  | { id: string; type: "update"; item: Record<string, unknown> }
  | { id: string; type: "data"; data: CanvasData }

function diffList<TElement extends { id: string; data?: CanvasData }>(
  before: readonly TElement[],
  after: readonly TElement[],
  ids: ReadonlySet<string> | undefined,
  marks: Map<string, CanvasDraftMark>
) {
  const known = new Map(before.map((element) => [element.id, element]))
  const next = new Map(after.map((element) => [element.id, element]))
  const drawn: TElement[] = []
  const added: TElement[] = []
  const removed: string[] = []
  const patches: Patch[] = []
  for (const element of after) {
    const { id } = element
    if (ids && !ids.has(id)) continue
    const old = known.get(id)
    if (!old) {
      added.push(toPlain(element))
      drawn.push(element)
      marks.set(id, "added")
      continue
    }
    if (old === element) continue
    const fields = getChangedFields(old, element)
    if (fields.length === 0) continue
    const rest = fields.filter((field) => field !== "data")
    if (rest.length > 0)
      patches.push({ id, type: "update", item: pick(element, rest) })
    if (rest.length < fields.length)
      patches.push({
        id,
        type: "data",
        data: getDataPatch(old.data, element.data),
      })
    drawn.push(element)
    if (fields.some((field) => !PLACE.has(field))) marks.set(id, "changed")
  }
  for (const element of before) {
    if (next.has(element.id) || (ids && !ids.has(element.id))) continue
    removed.push(element.id)
    drawn.push(element)
    marks.set(element.id, "removed")
  }
  return { drawn, added, removed, patches }
}

/**
 * The difference between two graphs. Give the ids that can differ when you
 * know them, and only those are read.
 */
function diffCanvas(
  before: CanvasGraph,
  after: CanvasGraph,
  only?: { nodeIds: ReadonlySet<string>; edgeIds: ReadonlySet<string> }
): CanvasDiff {
  const marks = new Map<string, CanvasDraftMark>()
  const nodes = diffList<CanvasNode>(
    before.nodes,
    after.nodes,
    only?.nodeIds,
    marks
  )
  const edges = diffList<CanvasEdge>(
    before.edges,
    after.edges,
    only?.edgeIds,
    marks
  )
  return {
    nodes: nodes.drawn,
    edges: edges.drawn,
    marks,
    // Lines go before what they join does, and come after it.
    nodeChanges: [
      ...nodes.added.map((item): CanvasNodeChange => ({
        id: item.id,
        type: "add",
        item,
      })),
      ...nodes.patches,
      ...nodes.removed.map((id): CanvasNodeChange => ({ id, type: "remove" })),
    ],
    edgeChanges: [
      ...edges.removed.map((id): CanvasEdgeChange => ({ id, type: "remove" })),
      ...edges.patches,
      ...edges.added.map((item): CanvasEdgeChange => ({
        id: item.id,
        type: "add",
        item,
      })),
    ],
  }
}

/** Whether all a change does is put a node somewhere else. */
function isMove(change: CanvasNodeChange): boolean {
  return (
    change.type === "update" &&
    Object.keys(change.item).every((field) => PLACE.has(field))
  )
}

export { diffCanvas, isMove, type CanvasDiff }
