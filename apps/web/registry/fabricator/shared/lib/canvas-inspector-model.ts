// What the inspector shows for a selection, and what a change in it does. The
// rows come from the kinds: a node's fields, the ones several nodes share, a
// part's own or a line's. One module for web and React Native, which draw the
// rows with their own controls.

import { type ReactNode } from "react"

import {
  type CanvasApi,
  type CanvasSelection,
  type CanvasState,
} from "./canvas-controller"
import { getEdgeLabels, getEdgeMarkers } from "./canvas-edge-model"
import {
  type CanvasField,
  type CanvasFieldOption,
  type CanvasNodeDefinition,
  getKindFields,
  getNamedFields,
} from "./canvas-kit-model"
import { type CanvasLabels } from "./canvas-labels"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeMarker,
  type CanvasNode,
  getNodeSize,
} from "./canvas-model"
import { mergeControlValues } from "./controls-model"

// MARK: Words

type CanvasInspectorLabels = {
  inspector: string
  empty: string
  emptyView: string
  /** A selection with nothing to set. */
  nothing: string
  size: string
  width: string
  height: string
  line: string
  label: string
  shape: string
  dash: string
  dashes: Record<"solid" | "dashed" | "dotted", string>
  weight: string
  weights: Record<"thin" | "medium" | "thick", string>
  start: string
  end: string
  markers: Record<CanvasEdgeMarker, string>
}

const CANVAS_INSPECTOR_LABELS: CanvasInspectorLabels = {
  inspector: "Details",
  empty: "Pick something on the canvas to change it.",
  emptyView: "Pick something on the canvas to see how it's set up.",
  nothing: "Nothing to set here. Move it, lock it or delete it.",
  size: "Size",
  width: "Width",
  height: "Height",
  line: "Connection",
  label: "Label",
  shape: "Shape",
  dash: "Line",
  dashes: { solid: "Solid", dashed: "Dashed", dotted: "Dotted" },
  weight: "Weight",
  weights: { thin: "Thin", medium: "Normal", thick: "Thick" },
  start: "Start",
  end: "End",
  markers: {
    none: "None",
    arrow: "Arrow",
    triangle: "Solid arrow",
    diamond: "Diamond",
    circle: "Dot",
    bar: "Bar",
    one: "One",
    many: "Many",
    "zero-or-one": "None or one",
    "zero-or-many": "None or many",
  },
}

// MARK: What's shown

/** A row: a kind's own field, or the width and height of the node. */
type CanvasInspectorField =
  | CanvasField
  | {
      type: "vector"
      name: string
      label: string
      axes: readonly { key: string; label: string; name: string }[]
      min: number
    }

type CanvasInspection = {
  /** Changes with what's selected, so a half-typed value never moves over. */
  key: string
  kind: "node" | "nodes" | "part" | "edge" | "edges"
  title: string
  /** The kind, beside a name of its own. */
  description: string
  icon: ReactNode
  issue: string
  fields: readonly CanvasInspectorField[]
  /** By field name. A value several nodes don't share is `MIXED`. */
  values: CanvasData
  /** The first one's, where a scrub of a `MIXED` number starts. */
  first: CanvasData
  nodeIds: readonly string[]
  edgeIds: readonly string[]
  partId: string | null
}

// Rows about the node or the line itself start with this, clear of `data`.
const OWN = "$"
const COLOR = `${OWN}color`
const SIZE = `${OWN}size`
const LABEL = `${OWN}label`
const ROUTE = `${OWN}route`
const DASH = `${OWN}dash`
const WEIGHT = `${OWN}weight`
const START = `${OWN}start`
const END = `${OWN}end`

const LEAST_SIZE = 24

type InspectionOptions = {
  labels: CanvasLabels
  words: CanvasInspectorLabels
  /** Draws the row of colours, which each platform has its own of. */
  renderColor: () => ReactNode
  /** Lines show how they look as well as what they say. */
  hasLineStyles: boolean
}

function getOptionValues(options: readonly CanvasFieldOption[]) {
  return options
    .map((option) => (typeof option === "string" ? option : option.value))
    .join("\n")
}

/** Whether a field can be set on several nodes at once, as the same thing. */
function isSameField(a: CanvasField, b: CanvasField) {
  if (a.type !== b.type) return false
  if (!("options" in a) || !("options" in b)) return true
  return getOptionValues(a.options) === getOptionValues(b.options)
}

// Each node says its own words, and a list of one isn't a list of another.
const NOT_SHARED = new Set(["list", "object", "custom", "image", "file"])

function getSharedFields(
  nodes: readonly CanvasNode[],
  getKind: (node: CanvasNode) => CanvasNodeDefinition | undefined
): CanvasField[] {
  const [first, ...rest] = nodes.map((node) => {
    const definition = getKind(node)
    return getNamedFields(getKindFields(definition, node.data)).filter(
      ({ type, name }) =>
        name !== definition?.text &&
        !NOT_SHARED.has(type) &&
        !name.includes(".")
    )
  })
  return (first ?? []).filter((field) =>
    rest.every((fields) =>
      fields.some(
        (other) => other.name === field.name && isSameField(other, field)
      )
    )
  )
}

function getColorField({
  labels,
  renderColor,
}: InspectionOptions): CanvasField {
  return {
    type: "custom",
    name: COLOR,
    label: labels.color,
    render: renderColor,
  }
}

function getSizeField(
  { words }: InspectionOptions,
  definitions: readonly (CanvasNodeDefinition | undefined)[]
): CanvasInspectorField {
  const least = definitions.map((definition) => {
    const limits = definition?.resize
    return typeof limits === "object"
      ? Math.min(limits.minWidth ?? LEAST_SIZE, limits.minHeight ?? LEAST_SIZE)
      : LEAST_SIZE
  })
  return {
    type: "vector",
    name: SIZE,
    label: words.size,
    axes: [
      { key: "width", label: "W", name: words.width },
      { key: "height", label: "H", name: words.height },
    ],
    min: Math.max(...least),
  }
}

function getSizeValues(node: CanvasNode): CanvasData {
  const { width, height } = getNodeSize(node)
  return { width: Math.round(width), height: Math.round(height) }
}

function getNodeValues(node: CanvasNode): CanvasData {
  return {
    ...node.data,
    [COLOR]: node.color ?? "none",
    [SIZE]: getSizeValues(node),
  }
}

function inspectNodes(
  api: CanvasApi,
  nodes: readonly CanvasNode[],
  options: InspectionOptions
): CanvasInspection | null {
  const [node] = nodes
  if (!node) return null
  const definitions = nodes.map(({ type }) => api.getKind(type))
  const [definition] = definitions
  const isOne = nodes.length === 1
  const own: readonly CanvasField[] = isOne
    ? getKindFields(definition, node.data)
    : getSharedFields(nodes, ({ type }) => api.getKind(type))
  const name = isOne ? api.getNodeName(node.id) : ""
  const label = definition?.label ?? ""
  const isSized = definitions.every((kind) => kind?.resize)
  const isColored = definitions.every((kind) => kind?.isColorable)
  return {
    key: `nodes:${nodes.map(({ id }) => id).join("+")}`,
    kind: isOne ? "node" : "nodes",
    title: isOne ? name || label : options.labels.selected(nodes.length),
    description: name === label ? "" : label,
    icon: isOne ? definition?.icon : null,
    issue: isOne ? (node.invalid ?? api.getNodeMeta(node.id)?.issue ?? "") : "",
    fields: [
      ...own,
      ...(isColored ? [getColorField(options)] : []),
      ...(isSized ? [getSizeField(options, definitions)] : []),
    ],
    values: {
      ...mergeControlValues(nodes.map(getNodeValues)),
      // Two as wide as each other still show their width.
      [SIZE]: mergeControlValues(nodes.map(getSizeValues)),
    },
    first: getNodeValues(node),
    nodeIds: nodes.map(({ id }) => id),
    edgeIds: [],
    partId: null,
  }
}

function inspectPart(
  api: CanvasApi,
  { nodeId, id }: { nodeId: string; id: string }
): CanvasInspection | null {
  const node = api.getNode(nodeId)
  const parts = api.getKind(node?.type)?.parts
  const values = node && parts?.getValues?.(node.data, id)
  if (!node || !parts || !values) return null
  return {
    key: `part:${nodeId}:${id}`,
    kind: "part",
    title: parts.getName(node.data, id),
    description: api.getNodeName(nodeId),
    icon: api.getKind(node.type)?.icon,
    issue: "",
    fields: parts.getFields?.(node.data, id) ?? [],
    values,
    first: values,
    nodeIds: [nodeId],
    edgeIds: [],
    partId: id,
  }
}

function getEdgeValues(edge: CanvasEdge): CanvasData {
  const markers = getEdgeMarkers(edge)
  return {
    ...edge.data,
    [LABEL]: getEdgeLabels(edge).middle,
    [ROUTE]: edge.type ?? "bezier",
    [DASH]: edge.line?.dash ?? "solid",
    [WEIGHT]: edge.line?.width ?? "medium",
    [COLOR]: edge.line?.color ?? "none",
    [START]: markers.start,
    [END]: markers.end,
  }
}

function toOptions<TValue extends string>(words: Record<TValue, string>) {
  return Object.entries<string>(words).map(([value, label]) => ({
    value,
    label,
  }))
}

function inspectEdges(
  { kit, labels }: Pick<CanvasState, "kit" | "labels">,
  edges: readonly CanvasEdge[],
  options: InspectionOptions
): CanvasInspection | null {
  const [edge] = edges
  if (!edge) return null
  const { words, hasLineStyles } = options
  const isOne = edges.length === 1
  const definition = edge.type ? kit.edges.get(edge.type) : undefined
  const isPlain = edges.every(({ type }) => !type || !kit.edges.has(type))
  const isSameKind = edges.every(({ type }) => type === edge.type)
  const ends = toOptions(words.markers)
  const looks: CanvasField[] = [
    ...(isPlain
      ? [
          {
            type: "select" as const,
            name: ROUTE,
            label: words.shape,
            options: [
              ...toOptions(labels.edgeShapes),
              { value: "orthogonal", label: labels.edgeRouted },
            ],
          },
        ]
      : []),
    {
      type: "segmented",
      name: DASH,
      label: words.dash,
      options: toOptions(words.dashes),
    },
    {
      type: "segmented",
      name: WEIGHT,
      label: words.weight,
      options: toOptions(words.weights),
    },
    getColorField(options),
    { type: "select", name: START, label: words.start, options: ends },
    { type: "select", name: END, label: words.end, options: ends },
  ]
  const values = edges.map(getEdgeValues)
  return {
    key: `edges:${edges.map(({ id }) => id).join("+")}`,
    kind: isOne ? "edge" : "edges",
    title: isOne
      ? (definition?.label ?? words.line)
      : labels.selected(edges.length),
    description: "",
    icon: definition?.icon ?? null,
    issue: "",
    fields: [
      ...(isOne
        ? [{ type: "text" as const, name: LABEL, label: words.label }]
        : []),
      ...(isSameKind ? (definition?.fields ?? []) : []),
      ...(hasLineStyles ? looks : []),
    ],
    values: mergeControlValues(values),
    first: values[0] ?? {},
    nodeIds: [],
    edgeIds: edges.map(({ id }) => id),
    partId: null,
  }
}

/** What the inspector shows; null with nothing selected. */
function getInspection(
  state: Pick<CanvasState, "kit" | "labels" | "selection"> & { api: CanvasApi },
  options: InspectionOptions
): CanvasInspection | null {
  const { api } = state
  const { nodeIds, edgeIds, inner }: CanvasSelection = state.selection
  const part = inner && inspectPart(api, inner)
  if (part) return part
  if (nodeIds.length > 0)
    return inspectNodes(
      api,
      nodeIds.flatMap((id) => api.getNode(id) ?? []),
      options
    )
  return inspectEdges(
    state,
    edgeIds.flatMap((id) => api.getEdge(id) ?? []),
    options
  )
}

/**
 * Everything an inspection reads, flat, so a shallow comparison knows whether
 * to look again: dragging a node changes none of it.
 */
function getInspectionSources({
  api,
  selection,
}: Pick<CanvasState, "selection"> & { api: CanvasApi }): unknown[] {
  const { nodeIds, edgeIds, inner } = selection
  return [
    inner?.id,
    ...nodeIds.flatMap((id) => {
      const node = api.getNode(id)
      if (!node) return []
      const { width, height } = getNodeSize(node)
      return [
        id,
        node.type,
        node.data,
        node.color,
        node.invalid ?? api.getNodeMeta(id)?.issue,
        node.locked,
        Math.round(width),
        Math.round(height),
      ]
    }),
    ...edgeIds.map((id) => api.getEdge(id)),
  ]
}

// MARK: Changes

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function getNodeChange(
  name: string,
  value: unknown,
  before: unknown
): Partial<CanvasNode> | null {
  if (name === COLOR)
    return {
      color: typeof value === "string" && value !== "none" ? value : undefined,
    }
  if (name !== SIZE || !isRecord(value)) return null
  const { width, height } = value
  const last = isRecord(before) ? before : {}
  // Only the side someone changed: a card as tall as its words stays that way
  // when it's made wider.
  return {
    ...(typeof width === "number" && width !== last.width ? { width } : {}),
    ...(typeof height === "number" && height !== last.height ? { height } : {}),
  }
}

function getEdgeChange(
  edge: CanvasEdge,
  name: string,
  value: unknown
): Partial<CanvasEdge> {
  const text = typeof value === "string" ? value : ""
  const markers = getEdgeMarkers(edge)
  switch (name) {
    case LABEL:
      return edge.labels?.middle === undefined
        ? { label: text || undefined }
        : { labels: { ...edge.labels, middle: text } }
    case ROUTE:
      return { type: text, waypoints: undefined }
    case DASH:
      return { line: { ...edge.line, dash: text as "solid" } }
    case WEIGHT:
      return { line: { ...edge.line, width: text as "medium" } }
    case COLOR:
      return {
        line: { ...edge.line, color: text === "none" ? undefined : text },
      }
    case START:
      return {
        marker: undefined,
        markers: { ...markers, start: text as CanvasEdgeMarker },
      }
    case END:
      return {
        marker: undefined,
        markers: { ...markers, end: text as CanvasEdgeMarker },
      }
    default:
      return { data: { ...edge.data, [name]: value } }
  }
}

/**
 * Writes one row's new value to everything selected, as one step. `edit` tells
 * a scrub or a run of typing from the next one, so each undoes by itself.
 */
function applyInspection(
  api: CanvasApi,
  { key, nodeIds, edgeIds, partId, values: before }: CanvasInspection,
  { name, values }: { name: string; values: CanvasData },
  edit: number
) {
  // A row inside a list or an object names a path. Its field is what's kept.
  const [field = name] = name.split(".")
  const value = values[field]
  const step = { key: `${key}:${field}:${edit}` }
  api.transact(() => {
    for (const id of nodeIds) {
      const node = api.getNode(id)
      if (!node) continue
      const parts = partId === null ? undefined : api.getKind(node.type)?.parts
      if (partId !== null && parts?.setValues)
        api.updateNodeData(
          id,
          parts.setValues(node.data, partId, { [field]: value })
        )
      else if (field.startsWith(OWN)) {
        const change = getNodeChange(field, value, before[field])
        if (change) api.updateNode(id, change)
      } else api.updateNodeData(id, { [field]: value })
    }
    for (const id of edgeIds) {
      const edge = api.getEdge(id)
      if (edge) api.updateEdge(id, getEdgeChange(edge, field, value))
    }
  }, step)
}

export {
  applyInspection,
  CANVAS_INSPECTOR_LABELS,
  getInspection,
  getInspectionSources,
  type CanvasInspection,
  type CanvasInspectorField,
  type CanvasInspectorLabels,
}
