// What a change means to a kit's rules. A rule reads a change before it
// lands, whoever made it, and lets it through or says why it can't be.

import { type CanvasGraph, getChangedFields } from "./canvas-history"
import { type CanvasRule, type CanvasRuleChange } from "./canvas-kit-model"
import { type CanvasEdge, type CanvasNode, indexNodes } from "./canvas-model"

const PLACE_FIELDS = new Set(["position", "parentId", "width", "height"])
const END_FIELDS = new Set(["source", "target", "sourceHandle", "targetHandle"])

type Touched = { nodeIds: Iterable<string>; edgeIds: Iterable<string> }

/** The difference between two graphs, sorted by what someone did. */
function getRuleChanges(
  before: CanvasGraph,
  after: CanvasGraph,
  touched: Touched
): CanvasRuleChange[] {
  const nodesBefore = indexNodes(before.nodes)
  const nodesAfter = indexNodes(after.nodes)
  const edgesBefore = new Map(before.edges.map((edge) => [edge.id, edge]))
  const edgesAfter = new Map(after.edges.map((edge) => [edge.id, edge]))
  const found: Record<
    CanvasRuleChange["kind"],
    { nodes: CanvasNode[]; edges: CanvasEdge[] }
  > = {
    delete: { nodes: [], edges: [] },
    add: { nodes: [], edges: [] },
    connect: { nodes: [], edges: [] },
    move: { nodes: [], edges: [] },
    edit: { nodes: [], edges: [] },
  }
  for (const id of new Set(touched.nodeIds)) {
    const old = nodesBefore.get(id)
    const next = nodesAfter.get(id)
    if (!next) {
      if (old) found.delete.nodes.push(old)
      continue
    }
    if (!old) {
      found.add.nodes.push(next)
      continue
    }
    const fields = getChangedFields(old, next)
    if (fields.some((field) => PLACE_FIELDS.has(field)))
      found.move.nodes.push(next)
    if (fields.some((field) => !PLACE_FIELDS.has(field)))
      found.edit.nodes.push(next)
  }
  for (const id of new Set(touched.edgeIds)) {
    const old = edgesBefore.get(id)
    const next = edgesAfter.get(id)
    if (!next) {
      if (old) found.delete.edges.push(old)
      continue
    }
    if (!old) {
      // Lines that come with new nodes are part of adding them.
      const kind = found.add.nodes.length > 0 ? "add" : "connect"
      found[kind].edges.push(next)
      continue
    }
    const fields = getChangedFields(old, next)
    if (fields.some((field) => END_FIELDS.has(field)))
      found.connect.edges.push(next)
    else if (fields.length > 0) found.edit.edges.push(next)
  }
  return (["delete", "add", "connect", "move", "edit"] as const).flatMap(
    (kind) => {
      const { nodes, edges } = found[kind]
      return nodes.length + edges.length > 0
        ? [{ kind, nodes, edges, graph: after, before }]
        : []
    }
  )
}

/** The first reason any rule gives; null when every one lets it through. */
function getRefusal(
  rules: readonly CanvasRule[],
  before: CanvasGraph,
  after: CanvasGraph,
  touched: Touched
): string | null {
  if (rules.length === 0) return null
  for (const change of getRuleChanges(before, after, touched)) {
    for (const rule of rules) {
      const answer = rule(change)
      if (answer !== true) return answer
    }
  }
  return null
}

export { getRefusal, getRuleChanges }
