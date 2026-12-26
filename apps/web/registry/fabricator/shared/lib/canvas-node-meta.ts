// What the canvas knows about each node besides its own data: its name and
// its connections in words, what's wrong with it, and which of its ports have
// a line. Kept per node, so a change to one reaches that node and the ones
// whose words mention it, and nothing else draws again.

import {
  type CanvasKitRegistry,
  getKindName,
  getNodeIssue,
} from "./canvas-kit-model"
import { type CanvasLabels } from "./canvas-labels"
import {
  type CanvasEdge,
  type CanvasNode,
  getConnectedPorts,
} from "./canvas-model"

type CanvasNodeMeta = {
  name: string
  /** Its connections, state and problem, for screen readers. */
  description: string
  issue?: string
  isPending: boolean
  /** Ports with a line, by `getPortKey`. */
  connectedPorts: ReadonlySet<string>
}

type CanvasNodeMetaSource = {
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
  pending: ReadonlySet<string>
  labels: CanvasLabels
  kit: CanvasKitRegistry
}

const NO_PORTS: ReadonlySet<string> = new Set()
const NO_IDS: readonly string[] = []

function isSameSet(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a === b) return true
  if (a.size !== b.size) return false
  for (const item of a) if (!b.has(item)) return false
  return true
}

type Neighbours = { incoming: string[]; outgoing: string[] }

function getNeighbours(edges: readonly CanvasEdge[]): Map<string, Neighbours> {
  const found = new Map<string, Neighbours>()
  const of = (id: string) => {
    const known = found.get(id)
    if (known) return known
    const fresh: Neighbours = { incoming: [], outgoing: [] }
    found.set(id, fresh)
    return fresh
  }
  for (const { source, target } of edges) {
    of(source).outgoing.push(target)
    of(target).incoming.push(source)
  }
  return found
}

type CanvasNodeMetaIndex = {
  get(id: string): CanvasNodeMeta | undefined
  /** Reads the graph again and returns the nodes that read differently now. */
  update(source: CanvasNodeMetaSource): ReadonlySet<string>
}

function createNodeMetaIndex(): CanvasNodeMetaIndex {
  let last: CanvasNodeMetaSource | null = null
  let neighbours = new Map<string, Neighbours>()
  let ports: Map<string, Set<string>> = new Map()
  const names = new Map<string, string>()
  const entries = new Map<string, CanvasNodeMeta>()

  const getName = (node: CanvasNode, { kit }: CanvasNodeMetaSource) =>
    getKindName(node, kit.nodes.get(node.type ?? "default"))

  const describe = (
    node: CanvasNode,
    { labels, kit, pending }: CanvasNodeMetaSource
  ): CanvasNodeMeta => {
    const around = neighbours.get(node.id)
    const read = (ids: readonly string[] = NO_IDS) =>
      ids.flatMap((id) => names.get(id) ?? [])
    const issue = getNodeIssue(node, kit.nodes.get(node.type ?? "default"))
    return {
      name: names.get(node.id) ?? node.id,
      description: [
        labels.connections({
          incoming: read(around?.incoming),
          outgoing: read(around?.outgoing),
        }),
        node.status && node.status !== "idle"
          ? labels.status[node.status]
          : null,
        issue,
      ]
        .filter(Boolean)
        .join(" "),
      issue,
      isPending: pending.has(node.id),
      connectedPorts: ports.get(node.id) ?? NO_PORTS,
    }
  }

  return {
    get: (id) => entries.get(id),
    update: (source) => {
      const before = last
      last = source
      const isSameWords =
        before?.labels === source.labels && before.kit === source.kit
      const isSameEdges = before?.edges === source.edges
      if (
        before &&
        isSameWords &&
        isSameEdges &&
        before.nodes === source.nodes &&
        before.pending === source.pending
      )
        return NO_PORTS
      if (!isSameEdges) {
        neighbours = getNeighbours(source.edges)
        ports = getConnectedPorts(source.edges)
      }

      const stale = new Set<string>()
      const isEverything = !before || !isSameWords || !isSameEdges
      const seen = new Set<string>()
      source.nodes.forEach((node, index) => {
        seen.add(node.id)
        if (!isEverything && node === before.nodes[index]) return
        const name = getName(node, source)
        const isRenamed = names.get(node.id) !== name
        stale.add(node.id)
        if (!isRenamed) return
        names.set(node.id, name)
        const around = neighbours.get(node.id)
        for (const id of around?.incoming ?? NO_IDS) stale.add(id)
        for (const id of around?.outgoing ?? NO_IDS) stale.add(id)
      })
      for (const id of [...names.keys()]) {
        if (seen.has(id)) continue
        names.delete(id)
        entries.delete(id)
      }
      if (before && before.pending !== source.pending) {
        for (const id of before.pending) stale.add(id)
        for (const id of source.pending) stale.add(id)
      }

      const changed = new Set<string>()
      for (const node of source.nodes) {
        if (!stale.has(node.id)) continue
        const next = describe(node, source)
        const current = entries.get(node.id)
        if (
          current &&
          current.name === next.name &&
          current.description === next.description &&
          current.issue === next.issue &&
          current.isPending === next.isPending &&
          isSameSet(current.connectedPorts, next.connectedPorts)
        )
          continue
        entries.set(node.id, next)
        changed.add(node.id)
      }
      return changed
    },
  }
}

export {
  createNodeMetaIndex,
  type CanvasNodeMeta,
  type CanvasNodeMetaIndex,
  type CanvasNodeMetaSource,
}
