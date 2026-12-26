// An agent works on a canvas through two tools: one reads it as text, one
// proposes changes. A proposal lies beside the graph, made with the same calls
// and checked by the same rules as a person's edits, until someone accepts it.
// Nothing here talks to a model: the tools are plain descriptions.

import {
  getDataMisfit,
  getNodeSchema,
  getUnknownNames,
  isRecord,
  mergeData,
} from "./canvas-agent-schema"
import {
  type CanvasApi,
  type CanvasController,
  type CanvasDraft,
} from "./canvas-controller"
import { diffCanvas, isMove } from "./canvas-diff"
import { type CanvasGraph, isSameCanvasValue } from "./canvas-history"
import { getExpectedSize } from "./canvas-insert"
import {
  type CanvasField,
  type CanvasJsonSchema,
  createKindNode,
  getDataProblems,
  getKindFields,
  getNamedFields,
} from "./canvas-kit-model"
import {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
  getNodeSize,
} from "./canvas-model"
import { getFreePosition } from "./canvas-space"
import { createTrackedStore, type ReadableStore } from "./tracked-store"

// MARK: Words

type CanvasAgentLabels = {
  proposal: string
  add: (name: string) => string
  change: (name: string) => string
  connect: (from: string, to: string) => string
  remove: (name: string) => string
  disconnect: (from: string, to: string) => string
  between: (from: string, to: string) => string
  after: (name: string) => string
  before: (name: string) => string
  inside: (name: string) => string
  value: (field: string, value: string) => string
  on: string
  off: string
  nothing: string
  count: (at: number, total: number) => string
  previous: string
  next: string
  accept: string
  reject: string
  acceptAll: (count: number) => string
  rejectAll: string
  accepted: string
  rejected: string
  leftOut: (reason: string) => string
  seeAll: string
  /** Said once an accept or a reject lands. */
  acceptedCount: (count: number) => string
  rejectedCount: (count: number) => string
  /** Why a change can't be made. */
  unknownStep: string
  unknownKind: (type: string) => string
  missing: (name: string) => string
  locked: (name: string) => string
  unknownValue: (name: string) => string
  misfit: (path: string) => string
  same: string
  noPort: (name: string) => string
  notAGroup: (name: string) => string
}

const CANVAS_AGENT_LABELS: CanvasAgentLabels = {
  proposal: "Proposed changes",
  add: (name) => `Add ${name}`,
  change: (name) => `Change ${name}`,
  connect: (from, to) => `Connect ${from} to ${to}`,
  remove: (name) => `Delete ${name}`,
  disconnect: (from, to) => `Disconnect ${from} from ${to}`,
  between: (from, to) => `Between ${from} and ${to}`,
  after: (name) => `After ${name}`,
  before: (name) => `Before ${name}`,
  inside: (name) => `In ${name}`,
  value: (field, value) => `${field}: ${value}`,
  on: "On",
  off: "Off",
  nothing: "Nothing",
  count: (at, total) => `${at} of ${total}`,
  previous: "Previous change",
  next: "Next change",
  accept: "Accept",
  reject: "Reject",
  acceptAll: (count) => (count === 1 ? "Accept" : `Accept all ${count}`),
  rejectAll: "Reject all",
  accepted: "Accepted",
  rejected: "Rejected",
  leftOut: (reason) => `Left out: ${reason}`,
  seeAll: "See every change",
  acceptedCount: (count) =>
    count === 1 ? "Change accepted." : `${count} changes accepted.`,
  rejectedCount: (count) =>
    count === 1 ? "Change rejected." : `${count} changes rejected.`,
  unknownStep: "It isn't a change the canvas knows",
  unknownKind: (type) => `There's no kind called ${type}`,
  missing: (name) => `${name} isn't on the canvas`,
  locked: (name) => `${name} is locked`,
  unknownValue: (name) => `There's nothing called ${name} to set`,
  misfit: (path) => `What it has for ${path} can't go there`,
  same: "It's like that already",
  noPort: (name) => `Nothing on ${name} takes that line`,
  notAGroup: (name) => `${name} doesn't hold other nodes`,
}

// MARK: What a proposal holds

type CanvasProposalKind = "add" | "change" | "connect" | "remove"
type CanvasProposalState = "open" | "accepted" | "rejected" | "refused"

type CanvasProposalChange = {
  id: string
  kind: CanvasProposalKind
  state: CanvasProposalState
  /** What it does, in the canvas's own words and not the agent's. */
  title: string
  description?: string
  /** Why it was left out, by a rule or because the canvas moved on. */
  reason?: string
  nodeChanges: readonly CanvasNodeChange[]
  edgeChanges: readonly CanvasEdgeChange[]
  /** The earlier changes this one builds on. */
  needs: readonly string[]
  /** What it's about first, to show when someone steps to it. */
  subjectId?: string
  /** What was there when it was made, by id, to say when it's gone. */
  names: Readonly<Record<string, string>>
}

type CanvasProposal = {
  changes: readonly CanvasProposalChange[]
  /** The one being looked at, out of those still open. */
  currentId: string | null
}

const NO_PROPOSAL: CanvasProposal = { changes: [], currentId: null }

/** What it draws a mark on. What only makes room for it isn't. */
function getMarkedIds({ nodeChanges, edgeChanges }: CanvasProposalChange) {
  return [
    ...nodeChanges.filter((change) => !isMove(change)),
    ...edgeChanges,
  ].map(({ id }) => id)
}

const isOpen = ({ state }: CanvasProposalChange) => state === "open"

// MARK: The steps an agent writes

type End = { node: string; port?: string }

function readText(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined
}

/** `"approval"` or `{ node: "approval", port: "yes" }`. */
function readEnd(value: unknown): End | undefined {
  if (typeof value === "string") return value ? { node: value } : undefined
  if (!isRecord(value)) return undefined
  const node = readText(value.node)
  return node ? { node, port: readText(value.port) } : undefined
}

/** Something about a step the canvas can't do, in words for the person. */
class StepError extends Error {}

type Step = Record<string, unknown>

type StepResult = {
  kind: CanvasProposalKind
  title: string
  description?: string
  subjectId?: string
}

type StepContext = {
  /** The canvas it's tried on. */
  api: CanvasApi
  labels: CanvasAgentLabels
  /** The ids an agent gave what it added, and the canvas's own for them. */
  aliases: Map<string, string>
  /** Free space where the person is looking. */
  near: CanvasApi["getFreePosition"]
}

function getGraph(api: CanvasApi): CanvasGraph {
  return { nodes: api.getNodes(), edges: api.getEdges() }
}

function findNode({ api, labels, aliases }: StepContext, id: string) {
  const node = api.getNode(aliases.get(id) ?? id)
  if (!node) throw new StepError(labels.missing(id))
  return node
}

function getEditable(context: StepContext, id: string) {
  const node = findNode(context, id)
  const { api, labels } = context
  if (!api.canEdit(node.id))
    throw new StepError(labels.locked(api.getNodeName(node.id)))
  return node
}

/** The port an agent named, by its id or by the words beside it. */
function getPortId(
  { api, labels }: StepContext,
  nodeId: string,
  kind: "source" | "target",
  port: string | undefined
): string | null | undefined {
  if (port === undefined) return undefined
  const handles = api
    .getHandles(nodeId)
    .filter((handle) => handle.kind === kind)
  const found =
    handles.find(({ id }) => id === port) ??
    handles.find(({ label }) => label?.toLowerCase() === port.toLowerCase())
  if (!found) throw new StepError(labels.noPort(api.getNodeName(nodeId)))
  return found.id
}

/** Says what a call on the canvas refused, if it did. */
function checkNotice(api: CanvasApi) {
  const { notice } = api.getCommandContext().state
  if (!notice) return
  api.dismissNotice()
  throw new StepError(notice.message ?? "")
}

function connectEnds(
  context: StepContext,
  from: { id: string; port?: string | null },
  to: { id: string; port?: string | null }
) {
  const { api, labels } = context
  const { issue: words } = api.getCommandContext().state.labels
  const getOwn = (id: string, kind: "source" | "target") =>
    api.getHandles(id).filter((handle) => handle.kind === kind)
  const sources = getOwn(from.id, "source")
  const targets = getOwn(to.id, "target")
  let refusal: string | null = null
  // Without a port named, the first two that fit.
  for (const source of sources) {
    if (from.port !== undefined && source.id !== from.port) continue
    for (const target of targets) {
      if (to.port !== undefined && target.id !== to.port) continue
      const ends = {
        source: from.id,
        sourceHandle: source.id,
        target: to.id,
        targetHandle: target.id,
      }
      const answer = api.validate(ends)
      if (answer.isValid) {
        api.connect(ends)
        const edge = api
          .getEdges()
          .findLast(({ source: a, target: b }) => a === from.id && b === to.id)
        checkNotice(api)
        return edge
      }
      refusal ??= answer.message ?? words[answer.issue]
    }
  }
  throw new StepError(refusal ?? labels.noPort(api.getNodeName(from.id)))
}

function readData(
  { api, labels }: StepContext,
  type: string,
  data: unknown,
  before: CanvasData
): CanvasData {
  if (data === undefined) return before
  const definition = api.getKind(type)
  if (!isRecord(data) || !definition) throw new StepError(labels.unknownStep)
  const [unknown] = getUnknownNames(definition, data)
  if (unknown !== undefined) throw new StepError(labels.unknownValue(unknown))
  const next = mergeData(before, data)
  const named = new Set(Object.keys(data))
  const problem = getDataProblems(definition, next).find(({ name }) =>
    named.has(name)
  )
  if (problem) throw new StepError(problem.message)
  const misfit = getDataMisfit(definition, data)
  if (misfit !== null) throw new StepError(labels.misfit(misfit))
  return next
}

/** In a group, clear of what's in it already. */
function putInto(
  { api, labels }: StepContext,
  parent: CanvasNode,
  node: CanvasNode
): CanvasNode {
  const box = api.getNodeBounds(parent.id)
  if (!box || !api.isContainer(parent.id))
    throw new StepError(labels.notAGroup(api.getNodeName(parent.id)))
  const taken = api.getNodes().flatMap(({ id, parentId }) => {
    const rect = parentId === parent.id && api.getNodeBounds(id)
    return rect ? [{ ...rect, x: rect.x - box.x, y: rect.y - box.y }] : []
  })
  const position = getFreePosition(
    getNodeSize(node),
    { x: box.width / 2, y: box.height / 2 },
    taken
  )
  return { ...node, parentId: parent.id, position }
}

/** In the part of the canvas in view, clear of what's there. */
function putFree({ api, near }: StepContext, node: CanvasNode): CanvasNode {
  const size = getNodeSize(node)
  const { x, y } = near(size)
  return {
    ...node,
    position: api.getFreePosition(size, {
      x: x + size.width / 2,
      y: y + size.height / 2,
    }),
  }
}

function addStep(context: StepContext, step: Step): StepResult {
  const { api, labels, aliases } = context
  const made = isRecord(step.node) ? step.node : step
  const type = readText(made.type) ?? ""
  const definition = api.getKind(type)
  if (!definition) throw new StepError(labels.unknownKind(type || "nothing"))
  const id = api.createId()
  const fresh = createKindNode(definition, id, { x: 0, y: 0 })
  const color = readText(made.color)
  const plain: CanvasNode = {
    ...fresh,
    ...(color && definition.isColorable ? { color } : {}),
    data: readData(context, type, made.data, fresh.data),
  }
  // Nothing measures it here, and the next step may go beside it.
  const node: CanvasNode = {
    ...plain,
    measured: getExpectedSize(plain, api.getNodes(), definition),
  }

  const after = readEnd(step.after)
  const before = readEnd(step.before)
  const inside = readText(step.inside)
  const from = after && findNode(context, after.node)
  const to = before && findNode(context, before.node)
  const parent = inside ? findNode(context, inside) : undefined
  const fromPort = from && getPortId(context, from.id, "source", after?.port)
  const toPort = to && getPortId(context, to.id, "target", before?.port)
  // Between two that are joined, it goes on the line.
  const line =
    from &&
    to &&
    api
      .getEdges()
      .find(
        (edge) =>
          edge.source === from.id &&
          edge.target === to.id &&
          (fromPort === undefined || (edge.sourceHandle ?? null) === fromPort)
      )
  const other = from ?? to
  const place = line
    ? { edgeId: line.id }
    : other &&
      api.getPlaceBeside(
        node,
        from
          ? { nodeId: from.id, kind: "source", handleId: fromPort }
          : { nodeId: other.id, kind: "target", handleId: toPort }
      )
  if (place) {
    if (!api.insertNode(node, place)) checkNotice(api)
    if (from && to && !line)
      connectEnds(context, { id }, { id: to.id, port: toPort })
  } else if (other) {
    throw new StepError(labels.noPort(api.getNodeName(other.id)))
  } else {
    api.addNodes(
      [parent ? putInto(context, parent, node) : putFree(context, node)],
      {
        select: false,
      }
    )
  }
  checkNotice(api)
  if (!api.getNode(id)) throw new StepError(labels.unknownStep)

  const alias = readText(step.id)
  if (alias) aliases.set(alias, id)
  return {
    kind: "add",
    title: labels.add(api.getNodeName(id)),
    description:
      from && to
        ? labels.between(api.getNodeName(from.id), api.getNodeName(to.id))
        : from
          ? labels.after(api.getNodeName(from.id))
          : to
            ? labels.before(api.getNodeName(to.id))
            : parent
              ? labels.inside(api.getNodeName(parent.id))
              : undefined,
    subjectId: id,
  }
}

/** A value as its field shows it: the words of an option, not its id. */
function getValueWords(
  field: CanvasField,
  value: unknown,
  labels: CanvasAgentLabels
): string | null {
  if (value === undefined || value === null || value === "")
    return labels.nothing
  if (typeof value === "boolean") return value ? labels.on : labels.off
  if ("options" in field) {
    const option = field.options.find(
      (item) => (typeof item === "string" ? item : item.value) === value
    )
    if (option) return typeof option === "string" ? option : option.label
  }
  if (typeof value === "number")
    return "unit" in field && field.unit ? `${value} ${field.unit}` : `${value}`
  return typeof value === "string" ? value : null
}

function readAt(data: unknown, path: string): unknown {
  let value = data
  for (const key of path.split("."))
    value = isRecord(value) ? value[key] : undefined
  return value
}

/** The fields that changed, each with its new value when that fits in words. */
function describeData(
  { api, labels }: StepContext,
  before: CanvasNode,
  after: CanvasNode
): string {
  const definition = api.getKind(after.type)
  return getNamedFields(getKindFields(definition, after.data))
    .flatMap((field) => {
      const value = readAt(after.data, field.name)
      if (isSameCanvasValue(readAt(before.data, field.name), value)) return []
      const name = field.label ?? field.name
      const words = getValueWords(field, value, labels)
      return [words === null ? name : labels.value(name, words)]
    })
    .join(", ")
}

function changeStep(context: StepContext, step: Step): StepResult {
  const { api, labels, aliases } = context
  const id = readText(step.id) ?? ""
  const edge = api.getEdge(aliases.get(id) ?? id)
  if (edge) {
    const label = typeof step.label === "string" ? step.label : edge.label
    if (label === (edge.label ?? "")) throw new StepError(labels.same)
    api.updateEdge(edge.id, { label })
    checkNotice(api)
    return {
      kind: "change",
      title: labels.change(
        labels.between(
          api.getNodeName(edge.source),
          api.getNodeName(edge.target)
        )
      ),
      description: label || labels.nothing,
      subjectId: edge.source,
    }
  }
  const node = getEditable(context, id)
  // Named as it was: that's the one people see.
  const title = labels.change(api.getNodeName(node.id))
  const data = readData(context, node.type ?? "default", step.data, node.data)
  const color = readText(step.color)
  const isColored =
    color !== undefined &&
    color !== node.color &&
    api.getKind(node.type)?.isColorable === true
  if (isSameCanvasValue(data, node.data) && !isColored)
    throw new StepError(labels.same)
  api.transact(() => {
    if (data !== node.data) api.updateNodeData(node.id, data)
    if (isColored) api.updateNode(node.id, { color })
  })
  checkNotice(api)
  const next = api.getNode(node.id) ?? node
  return {
    kind: "change",
    title,
    description:
      describeData(context, node, next) || (isColored ? color : undefined),
    subjectId: node.id,
  }
}

function connectStep(context: StepContext, step: Step): StepResult {
  const { api, labels } = context
  const from = readEnd(step.from)
  const to = readEnd(step.to)
  if (!from || !to) throw new StepError(labels.unknownStep)
  const source = findNode(context, from.node)
  const target = findNode(context, to.node)
  const names = [api.getNodeName(source.id), api.getNodeName(target.id)]
  const title = labels.connect(names[0] ?? "", names[1] ?? "")
  try {
    const edge = connectEnds(
      context,
      {
        id: source.id,
        port: getPortId(context, source.id, "source", from.port),
      },
      { id: target.id, port: getPortId(context, target.id, "target", to.port) }
    )
    const label = readText(step.label)
    if (edge && label) api.updateEdge(edge.id, { label })
    const port = api
      .getHandles(source.id)
      .find(({ id, kind }) => kind === "source" && id === edge?.sourceHandle)
    return {
      kind: "connect",
      title,
      description: label ?? port?.label,
      subjectId: source.id,
    }
  } catch (error) {
    throw withTitle(error, "connect", title)
  }
}

function removeStep(context: StepContext, step: Step): StepResult {
  const { api, labels, aliases } = context
  const id = readText(step.id) ?? ""
  const edge = api.getEdge(aliases.get(id) ?? id)
  if (edge) {
    const title = labels.disconnect(
      api.getNodeName(edge.source),
      api.getNodeName(edge.target)
    )
    api.deleteElements({ edgeIds: [edge.id] })
    checkNotice(api)
    return { kind: "remove", title, subjectId: edge.source }
  }
  const node = getEditable(context, id)
  const title = labels.remove(api.getNodeName(node.id))
  api.deleteElements({ nodeIds: [node.id] })
  checkNotice(api)
  return { kind: "remove", title, subjectId: node.id }
}

const STEPS = {
  add: addStep,
  change: changeStep,
  connect: connectStep,
  remove: removeStep,
}

/** What a step that failed was called, for the list of what was left out. */
class TitledError extends StepError {
  kind: CanvasProposalKind
  title: string
  constructor(message: string, kind: CanvasProposalKind, title: string) {
    super(message)
    this.kind = kind
    this.title = title
  }
}

function withTitle(error: unknown, kind: CanvasProposalKind, title: string) {
  return error instanceof StepError
    ? new TitledError(error.message, kind, title)
    : error
}

/** What a step was after, for one that failed before the canvas could say. */
function getStepTitle(
  { api, labels, aliases }: StepContext,
  action: CanvasProposalKind,
  step: Step
) {
  const getName = (value: unknown) => {
    const id = readEnd(value)?.node ?? ""
    const known = aliases.get(id) ?? id
    return api.getNode(known) ? api.getNodeName(known) : id
  }
  if (action === "connect")
    return labels.connect(getName(step.from), getName(step.to))
  if (action === "add") {
    const type = readText(isRecord(step.node) ? step.node.type : step.type)
    return labels.add(api.getKind(type)?.label ?? type ?? "")
  }
  return action === "change"
    ? labels.change(getName(step.id))
    : labels.remove(getName(step.id))
}

function getTouchedNames(
  api: CanvasApi,
  {
    nodeChanges,
    edgeChanges,
  }: Pick<CanvasProposalChange, "nodeChanges" | "edgeChanges">
) {
  const ids = new Set(nodeChanges.map(({ id }) => id))
  for (const change of edgeChanges)
    if (change.type === "add") {
      ids.add(change.item.source)
      ids.add(change.item.target)
    }
  return Object.fromEntries([...ids].map((id) => [id, api.getNodeName(id)]))
}

/** The ids a change leans on: what it changes, joins or puts things into. */
function getUsedIds({ nodeChanges, edgeChanges }: CanvasProposalChange) {
  return new Set([
    ...nodeChanges.flatMap((change) =>
      change.type === "add"
        ? change.item.parentId
          ? [change.item.parentId]
          : []
        : [change.id]
    ),
    ...edgeChanges.flatMap((change) =>
      change.type === "add"
        ? [change.item.source, change.item.target]
        : [change.id]
    ),
  ])
}

/** Tries one step on a canvas nobody sees, and keeps what it changed. */
function makeChange(
  context: StepContext,
  step: unknown,
  id: string
): CanvasProposalChange {
  const { api, labels } = context
  const own = isRecord(step) ? step : {}
  const action = (["add", "change", "connect", "remove"] as const).find(
    (name) => name === own.action
  )
  const before = getGraph(api)
  const base = { id, needs: [], nodeChanges: [], edgeChanges: [], names: {} }
  if (!action)
    return {
      ...base,
      kind: "change",
      state: "refused",
      title: labels.change(readText(own.action) ?? ""),
      reason: labels.unknownStep,
    }
  try {
    const result = STEPS[action](context, own)
    const { nodeChanges, edgeChanges } = diffCanvas(before, getGraph(api))
    return {
      ...base,
      ...result,
      state: "open",
      nodeChanges,
      edgeChanges,
      names: getTouchedNames(api, { nodeChanges, edgeChanges }),
    }
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    // What it did before it failed goes too.
    if (api.getNodes() !== before.nodes || api.getEdges() !== before.edges)
      api.load({ nodes: [...before.nodes], edges: [...before.edges] })
    return {
      ...base,
      kind: error instanceof TitledError ? error.kind : action,
      state: "refused",
      title:
        error instanceof TitledError
          ? error.title
          : getStepTitle(context, action, own),
      reason: error.message,
    }
  }
}

// MARK: Landing a change

/** Makes a change on a canvas, or says why it no longer fits there. */
function applyChange(
  api: CanvasApi,
  change: CanvasProposalChange,
  labels: CanvasAgentLabels
): string | null {
  const { nodeChanges, edgeChanges, names } = change
  const { issue: words } = api.getCommandContext().state.labels
  const getMissing = (id: string) => labels.missing(names[id] ?? id)
  const added = new Set(
    nodeChanges.flatMap(({ id, type }) => (type === "add" ? [id] : []))
  )
  for (const { id, type } of nodeChanges) {
    if (type === "add" || type === "remove") continue
    if (!api.getNode(id)) return getMissing(id)
  }
  for (const { id, type } of nodeChanges)
    if (type !== "add" && api.getNode(id)?.locked === true)
      return labels.locked(api.getNodeName(id))
  const nodes = nodeChanges.filter(
    ({ id, type }) => type !== "remove" || api.getNode(id)
  )
  const edges = edgeChanges.filter(
    ({ id, type }) => type === "add" || api.getEdge(id)
  )
  const removed = new Set(
    edges.flatMap(({ id, type }) => (type === "remove" ? [id] : []))
  )
  for (const line of edges) {
    if (line.type !== "add") continue
    const { source, target, sourceHandle, targetHandle } = line.item
    for (const id of [source, target])
      if (!added.has(id) && !api.getNode(id)) return getMissing(id)
    // One that comes with its node was checked with it, and the rules see
    // both; one between two that are there can clash with a newer line.
    if (added.has(source) || added.has(target) || removed.size > 0) continue
    const answer = api.validate({
      source,
      target,
      sourceHandle: sourceHandle ?? null,
      targetHandle: targetHandle ?? null,
    })
    if (!answer.isValid) return answer.message ?? words[answer.issue]
  }
  if (nodes.length + edges.length === 0) return null
  const answer = api.check(nodes, edges)
  if (answer !== true) return answer
  if (change.kind === "remove")
    api.deleteElements({
      nodeIds: nodes.map(({ id }) => id),
      edgeIds: edges.map(({ id }) => id),
    })
  else api.commit(nodes, edges, { glide: true })
  return null
}

// MARK: Proposals

type CanvasProposals = {
  store: ReadableStore<CanvasProposal>
  /** Checks each step and holds what passes; returns them with what didn't. */
  propose(steps: readonly unknown[]): readonly CanvasProposalChange[]
  /** Makes a change and the ones it needs, as one undo step. */
  accept(id?: string): void
  acceptAll(): void
  /** Turns a change down, with the ones that need it. */
  reject(id?: string): void
  rejectAll(): void
  /** Goes to a change and brings it into view. */
  show(id: string): void
  step(by: 1 | -1): void
  /** Forgets the proposal, whatever became of it. */
  clear(): void
  setLabels(labels: Partial<CanvasAgentLabels> | undefined): void
}

type ProposalCanvas = Pick<CanvasController, "api" | "store">

function createProposals({
  api,
  store: canvas,
}: ProposalCanvas): CanvasProposals {
  const store = createTrackedStore<CanvasProposal>(NO_PROPOSAL)
  const aliases = new Map<string, string>()
  let labels = CANVAS_AGENT_LABELS
  let draft: CanvasDraft | null = null
  let drawnFrom: Pick<CanvasGraph, "nodes" | "edges"> | null = null
  let stopWatching: (() => void) | null = null
  let count = 0

  const getOpen = () => store.get().changes.filter(isOpen)

  /** Draws what's open over the graph as it is now. */
  function draw() {
    const { currentId } = store.get()
    const open = getOpen()
    const { nodes, edges } = canvas.get()
    drawnFrom = { nodes, edges }
    if (open.length === 0) {
      if (draft && canvas.get().draft === draft) api.setDraft(null)
      draft = null
      stopWatching?.()
      stopWatching = null
      return
    }
    const next = { nodes: api.getNodes(), edges: api.getEdges() }
    const after = open.reduce(applyToGraph, next)
    const current = open.find(({ id }) => id === currentId)
    draft = {
      ...diffCanvas(next, after, {
        nodeIds: new Set(
          open.flatMap(({ nodeChanges }) => nodeChanges.map(({ id }) => id))
        ),
        edgeIds: new Set(
          open.flatMap(({ edgeChanges }) => edgeChanges.map(({ id }) => id))
        ),
      }),
      currentIds: new Set(current ? getMarkedIds(current) : []),
      onPick: (elementId) => {
        const picked = getOpen().filter((change) =>
          getMarkedIds(change).includes(elementId)
        )
        // Pressed again, one that several changes touch goes on to the next.
        const at = picked.findIndex(({ id }) => id === store.get().currentId)
        const next = picked[(at + 1) % picked.length]
        if (next) show(next.id)
      },
    }
    api.setDraft(draft)
    stopWatching ??= canvas.subscribe(() => {
      const state = canvas.get()
      const isMoved =
        state.nodes !== drawnFrom?.nodes || state.edges !== drawnFrom.edges
      // A tool that draws its own, such as an eraser, has the floor until
      // it's done.
      if (state.draft === null || (state.draft === draft && isMoved)) draw()
    })
  }

  function set(changes: readonly CanvasProposalChange[], currentId?: string) {
    const open = changes.filter(isOpen)
    const wanted = currentId ?? store.get().currentId
    store.set({
      changes,
      currentId:
        open.find(({ id }) => id === wanted)?.id ?? open[0]?.id ?? null,
    })
    draw()
  }

  function show(id: string) {
    const open = getOpen()
    const change = open.find((item) => item.id === id)
    if (!change) return
    set(store.get().changes, id)
    api.announce(
      [
        change.title,
        change.description,
        labels.count(open.indexOf(change) + 1, open.length),
      ]
        .filter(Boolean)
        .join(". ")
    )
    const { subjectId } = change
    if (subjectId) api.revealNode(subjectId)
  }

  /** Those and the open ones that go with them, in the order they were made. */
  function getWith(
    ids: readonly string[],
    isTied: (
      change: CanvasProposalChange,
      chosen: ReadonlySet<string>,
      all: ReadonlyMap<string, CanvasProposalChange>
    ) => boolean
  ) {
    const open = getOpen()
    const all = new Map(open.map((change) => [change.id, change]))
    const chosen = new Set(ids)
    let size = 0
    while (size !== chosen.size) {
      size = chosen.size
      for (const change of open)
        if (isTied(change, chosen, all)) chosen.add(change.id)
    }
    return open.filter(({ id }) => chosen.has(id))
  }

  /** The one after what was just settled, or the first that's left. */
  function getNextId(settled: readonly CanvasProposalChange[]) {
    const { changes } = store.get()
    const last = settled.at(-1)
    const from = last ? changes.indexOf(last) : 0
    const isLeft = (change: CanvasProposalChange) =>
      isOpen(change) && !settled.includes(change)
    return (changes.slice(from).find(isLeft) ?? changes.find(isLeft))?.id
  }

  function settle(
    settled: readonly CanvasProposalChange[],
    getState: (
      change: CanvasProposalChange
    ) => Pick<CanvasProposalChange, "state" | "reason">
  ) {
    const next = getNextId(settled)
    const { changes } = store.get()
    set(
      changes.map((change) =>
        settled.includes(change) ? { ...change, ...getState(change) } : change
      ),
      next
    )
    if (next) show(next)
  }

  function accept(ids: readonly string[]) {
    if (!canvas.get().isEditable) return
    const chosen = getWith(ids, ({ id }, chosenIds, all) =>
      [...chosenIds].some((other) => all.get(other)?.needs.includes(id))
    )
    if (chosen.length === 0) return
    // Tried on a copy first, so one that no longer fits changes nothing.
    const trial = api.fork()
    const reasons = new Map<string, string>()
    const fitting = chosen.filter((change) => {
      const reason = applyChange(trial, change, labels)
      if (reason !== null) reasons.set(change.id, reason)
      return reason === null
    })
    api.transact(() => {
      for (const change of fitting) applyChange(api, change, labels)
    })
    settle(chosen, ({ id }) => {
      const reason = reasons.get(id)
      return reason === undefined
        ? { state: "accepted" }
        : { state: "refused", reason }
    })
    if (fitting.length > 0) api.announce(labels.acceptedCount(fitting.length))
  }

  function reject(ids: readonly string[]) {
    const chosen = getWith(ids, ({ needs }, chosenIds) =>
      needs.some((id) => chosenIds.has(id))
    )
    if (chosen.length === 0) return
    settle(chosen, () => ({ state: "rejected" }))
    api.announce(labels.rejectedCount(chosen.length))
  }

  const withCurrent = (id = store.get().currentId) => (id === null ? [] : [id])

  return {
    store,
    propose: (steps) => {
      const isGoingOn = getOpen().length > 0
      const held = isGoingOn ? store.get().changes : []
      if (!isGoingOn) aliases.clear()
      const trial = api.fork()
      for (const change of held)
        if (isOpen(change)) applyChange(trial, change, labels)
      const context: StepContext = {
        api: trial,
        labels,
        aliases,
        near: (size) => api.getFreePosition(size),
      }
      const made = steps.map((step) => {
        count += 1
        return makeChange(context, step, `change-${count}`)
      })
      const changes = [...held]
      for (const change of made) {
        const used = getUsedIds(change)
        changes.push({
          ...change,
          needs: changes
            .filter(
              (earlier) =>
                isOpen(earlier) &&
                [...earlier.nodeChanges, ...earlier.edgeChanges].some(
                  ({ id, type }) => type === "add" && used.has(id)
                )
            )
            .map(({ id }) => id),
        })
      }
      const added = changes.slice(held.length)
      set(changes)
      const first = added.find(isOpen)
      if (first && !isGoingOn) show(first.id)
      return added
    },
    accept: (id) => accept(withCurrent(id)),
    acceptAll: () => accept(getOpen().map(({ id }) => id)),
    reject: (id) => reject(withCurrent(id)),
    rejectAll: () => reject(getOpen().map(({ id }) => id)),
    show,
    step: (by) => {
      const open = getOpen()
      const at = open.findIndex(({ id }) => id === store.get().currentId)
      const next = open[(at + by + open.length) % open.length]
      if (next) show(next.id)
    },
    clear: () => {
      aliases.clear()
      store.set(NO_PROPOSAL)
      draw()
    },
    setLabels: (own) => {
      labels = { ...CANVAS_AGENT_LABELS, ...own }
    },
  }
}

function applyToGraph(
  graph: CanvasGraph,
  { nodeChanges, edgeChanges }: CanvasProposalChange
): CanvasGraph {
  return {
    nodes: applyCanvasNodeChanges([...graph.nodes], [...nodeChanges]),
    edges: applyCanvasEdgeChanges([...graph.edges], [...edgeChanges]),
  }
}

const proposals = new WeakMap<CanvasApi, CanvasProposals>()

/** The proposals of a canvas: the same ones wherever they're asked for. */
function getCanvasProposals(canvas: ProposalCanvas): CanvasProposals {
  const known = proposals.get(canvas.api)
  if (known) return known
  const own = createProposals(canvas)
  proposals.set(canvas.api, own)
  return own
}

// MARK: The canvas as text

/** Past this, a value is cut short unless the node was asked for. */
const MOST_TEXT = 240
/** With more nodes than this, each is a line without what it holds. */
const MOST_DETAILED = 120

function isEmptyValue(value: unknown) {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  )
}

function writeData(data: CanvasData, isWhole: boolean) {
  const known = Object.entries(data).filter(([, value]) => !isEmptyValue(value))
  if (known.length === 0) return ""
  return ` ${JSON.stringify(
    Object.fromEntries(known),
    (_key, value: unknown) =>
      typeof value === "string" && !isWhole && value.length > MOST_TEXT
        ? `${value.slice(0, MOST_TEXT)}…`
        : value
  )}`
}

/** What's on a canvas, in as few words as an agent needs to change it. */
function describeCanvas(
  { api, store }: ProposalCanvas,
  { nodeIds }: { nodeIds?: readonly string[] } = {}
): string {
  const { nodes, edges, selection } = store.get()
  const asked = nodeIds && new Set(nodeIds)
  const shown = nodes.filter(({ id }) => !asked || asked.has(id))
  const isDetailed = Boolean(asked) || shown.length <= MOST_DETAILED
  const count = (total: number, word: string) =>
    `${total} ${word}${total === 1 ? "" : "s"}`
  const lines = [
    `${count(nodes.length, "node")}, ${count(edges.length, "line")}.${
      selection.nodeIds.length > 0
        ? ` Selected: ${selection.nodeIds.join(", ")}.`
        : ""
    }${isDetailed ? "" : " Ask for nodes by id to read what they hold."}`,
    "",
    "Nodes: id [kind] name, what it holds",
    ...shown.map((node) => {
      const ports = api
        .getHandles(node.id)
        .flatMap(({ id, kind, label }) =>
          id === null
            ? []
            : [
                `${kind === "source" ? "out" : "in"}:${id}${label ? ` (${label})` : ""}`,
              ]
        )
      const issue = api.getNodeMeta(node.id)?.issue
      return [
        `- ${node.id} [${node.type ?? "default"}] ${api.getNodeName(node.id)}`,
        node.parentId ? `, in ${node.parentId}` : "",
        node.locked ? ", locked" : "",
        ports.length > 0 ? `, ports ${ports.join(" ")}` : "",
        issue ? `, problem: ${issue}` : "",
        isDetailed ? writeData(node.data, Boolean(asked)) : "",
      ].join("")
    }),
    "",
    "Lines: id, from -> to",
    ...edges
      .filter(
        ({ source, target }) => !asked || asked.has(source) || asked.has(target)
      )
      .map((edge) => writeLine(edge)),
  ]
  return lines.join("\n")
}

function writeLine({
  id,
  source,
  sourceHandle,
  target,
  targetHandle,
  label,
}: CanvasEdge) {
  const getEnd = (nodeId: string, port: string | null | undefined) =>
    port ? `${nodeId}:${port}` : nodeId
  return `- ${id}, ${getEnd(source, sourceHandle)} -> ${getEnd(target, targetHandle)}${label ? ` "${label}"` : ""}`
}

// MARK: The tools

type CanvasAgentTool = {
  name: string
  description: string
  /** JSON Schema of its input. */
  inputSchema: CanvasJsonSchema
  /** Runs it and returns what to tell the agent. */
  execute: (input: unknown) => string
}

type CanvasAgentTools = Record<
  "read_canvas" | "propose_changes",
  CanvasAgentTool
>

const END_SCHEMA: CanvasJsonSchema = {
  type: "object",
  properties: {
    node: { type: "string", description: "The id of a node" },
    port: {
      type: "string",
      description: "One of its ports. Leave it out for the first that fits.",
    },
  },
  required: ["node"],
}

function getProposeSchema(canvas: ProposalCanvas): CanvasJsonSchema {
  return {
    type: "object",
    properties: {
      changes: {
        type: "array",
        description: "In the order they build on each other.",
        items: {
          anyOf: [
            {
              type: "object",
              description:
                "Adds a node. With both `after` and `before` it goes between them, on their line if there is one.",
              properties: {
                action: { const: "add" },
                id: {
                  type: "string",
                  description:
                    "A name of yours for it, to use in later changes",
                },
                node: getNodeSchema(canvas.store.get().kit),
                after: END_SCHEMA,
                before: END_SCHEMA,
                inside: { type: "string", description: "The id of a group" },
              },
              required: ["action", "node"],
            },
            {
              type: "object",
              description:
                "Changes what a node holds, or the words on a line. Give only what's different.",
              properties: {
                action: { const: "change" },
                id: { type: "string" },
                data: { type: "object" },
                color: { type: "string" },
                label: { type: "string", description: "For a line" },
              },
              required: ["action", "id"],
            },
            {
              type: "object",
              description: "Draws a line from one node to another.",
              properties: {
                action: { const: "connect" },
                from: END_SCHEMA,
                to: END_SCHEMA,
                label: { type: "string" },
              },
              required: ["action", "from", "to"],
            },
            {
              type: "object",
              description: "Deletes a node with its lines, or one line.",
              properties: {
                action: { const: "remove" },
                id: { type: "string" },
              },
              required: ["action", "id"],
            },
          ],
        },
      },
    },
    required: ["changes"],
  }
}

/** What became of a proposal's steps, for the agent to carry on from. */
function describeResult(
  changes: readonly CanvasProposalChange[],
  steps: readonly unknown[]
) {
  const open = changes.filter(isOpen)
  const refused = changes.filter(({ state }) => state === "refused")
  const added = changes.flatMap((change, index) => {
    const step = steps[index]
    const alias = isRecord(step) ? readText(step.id) : undefined
    return isOpen(change) && change.kind === "add" && alias
      ? [`${alias} is ${change.subjectId}`]
      : []
  })
  return [
    open.length > 0
      ? `Waiting for the person to accept: ${open.map(({ title }) => title).join("; ")}. Nothing on the canvas has changed yet.`
      : "Nothing was proposed.",
    ...(added.length > 0 ? [`Ids: ${added.join("; ")}.`] : []),
    ...(refused.length > 0
      ? [
          "Left out:",
          ...refused.map(({ title, reason }) => `- ${title}: ${reason}`),
        ]
      : []),
  ].join("\n")
}

/**
 * The tools an agent works on a canvas with. Hand their names, descriptions and
 * schemas to any model, and run the one it calls where the canvas is.
 */
function createCanvasAgentTools(canvas: ProposalCanvas): CanvasAgentTools {
  const own = { api: canvas.api, store: canvas.store }
  return {
    read_canvas: {
      name: "read_canvas",
      description:
        "Reads the canvas as text: its nodes with their kinds, ports and what they hold, and the lines between them.",
      inputSchema: {
        type: "object",
        properties: {
          nodes: {
            type: "array",
            items: { type: "string" },
            description: "Only these, by id, with everything they hold",
          },
        },
      },
      execute: (input) => {
        const ids = isRecord(input) ? input.nodes : undefined
        return describeCanvas(own, {
          nodeIds: Array.isArray(ids)
            ? ids.filter((id) => typeof id === "string")
            : undefined,
        })
      },
    },
    propose_changes: {
      name: "propose_changes",
      description:
        "Proposes changes to the canvas. They're drawn over it, and a person accepts or rejects each one, so nothing changes until they do. A step that breaks a rule is left out, with the reason.",
      get inputSchema() {
        return getProposeSchema(own)
      },
      execute: (input) => {
        const { isEditable, viewReason } = own.store.get()
        if (!isEditable) return viewReason ?? "This canvas can only be viewed."
        const steps = isRecord(input) ? input.changes : undefined
        if (!Array.isArray(steps) || steps.length === 0)
          return "Give at least one change."
        const list: readonly unknown[] = steps
        return describeResult(getCanvasProposals(own).propose(list), list)
      },
    },
  }
}

export {
  CANVAS_AGENT_LABELS,
  createCanvasAgentTools,
  describeCanvas,
  getCanvasProposals,
  type CanvasAgentLabels,
  type CanvasAgentTool,
  type CanvasAgentTools,
  type CanvasProposal,
  type CanvasProposalChange,
  type CanvasProposalKind,
  type CanvasProposals,
  type CanvasProposalState,
}
