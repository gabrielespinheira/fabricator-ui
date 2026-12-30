// Kits: what a canvas can hold. One definition of a kind of node gives its
// look, its place in the library, its rows in the inspector, its checks, the
// name search and screen readers use, how it exports and what an agent sees.
// A kit gathers kinds with their tools, commands and rules, and a canvas
// takes a list of kits, a later one winning.
//
// Everything here is data and plain functions, shared by web and native. A
// `component` is the platform's own.

import { type ComponentType, type ReactNode } from "react"

import { type CanvasCommand } from "./canvas-command-model"
import { type CanvasPasteHandler } from "./canvas-controller"
import { type CanvasEdgeDrawing } from "./canvas-edge-model"
import { type CanvasFormat, type CanvasSvgContext } from "./canvas-format"
import { type CanvasSide } from "./canvas-geometry"
import { type CanvasGraph } from "./canvas-history"
import { type CanvasLabels } from "./canvas-labels"
import {
  type CanvasLayoutEngine,
  type CanvasLayoutOptions,
} from "./canvas-layout"
import { type CanvasLook } from "./canvas-look"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeType,
  type CanvasHandleKind,
  type CanvasHandleSpec,
  type CanvasNode,
  type CanvasNodeStatus,
  type CanvasPosition,
  type CanvasSize,
} from "./canvas-model"
import { type CanvasShapeOutline } from "./canvas-outline"
import { type CanvasTool } from "./canvas-tool-model"

/** What a node component receives. `data` is the node's own. */
type CanvasNodeProps<TData extends CanvasData = CanvasData> = {
  id: string
  type: string
  data: TData
  selected: boolean
  dragging: boolean
  isConnectable: boolean
  status?: CanvasNodeStatus
  /** Why something is wrong with it, from the node or its kind's `validate`. */
  invalid?: string
  width?: number
  height?: number
}

/**
 * A node component. Typed as a method so a component written for its own
 * data (`CanvasNodeProps<PromptData>`) fits a list of kinds, the way React's
 * event handler types do.
 */
type CanvasNodeComponent<TData extends CanvasData = CanvasData> = {
  render(props: CanvasNodeProps<TData>): ReactNode
}["render"]

/** A connection point a kind declares, so a line can be made before it draws. */
type CanvasPort = {
  /** Unique among the node's ports of the same kind. */
  id?: string
  kind: CanvasHandleKind
  side: CanvasSide
  accepts?: readonly string[]
  produces?: string
  max?: number
  label?: string
  /**
   * A line may use the opposite side of the node too, whichever is nearer to
   * where it goes, as a table's rows need.
   */
  isTwoSided?: boolean
}

type CanvasFieldName<TData extends CanvasData> =
  (keyof TData & string) | `${keyof TData & string}.${string}`

type CanvasFieldOption =
  | string
  | { value: string; label: string; icon?: ReactNode; disabled?: boolean }

type CanvasFieldBase<TData extends CanvasData> = {
  name: CanvasFieldName<TData>
  label?: string
  description?: string
}

/** One member per type, so TypeScript can match each to its control's props. */
type CanvasFieldOf<
  TData extends CanvasData,
  TType extends string,
  TProps = unknown,
> = TType extends string
  ? CanvasFieldBase<TData> & { type: TType } & TProps
  : never

/**
 * A row of the inspector: a value in `data` and the control that edits it.
 * The names are the ones `ControlsFields` takes, so a list goes straight in.
 */
type CanvasField<TData extends CanvasData = CanvasData> =
  | CanvasFieldOf<
      TData,
      "text" | "textarea",
      { placeholder?: string; maxLength?: number }
    >
  | CanvasFieldOf<
      TData,
      "number" | "slider" | "angle",
      { min?: number; max?: number; step?: number; unit?: string }
    >
  | CanvasFieldOf<
      TData,
      "select" | "segmented" | "combobox",
      { options: readonly CanvasFieldOption[]; placeholder?: string }
    >
  | CanvasFieldOf<TData, "switch" | "checkbox" | "boolean">
  | CanvasFieldOf<TData, "color", { clearable?: boolean }>
  | CanvasFieldOf<TData, "image" | "file">
  | CanvasFieldOf<
      TData,
      "list",
      {
        fields: readonly CanvasField[]
        itemName?: string
        /** What one item is called in the list; its place in it when unset. */
        getItemLabel?: (item: unknown, index: number) => string
        createItem?: () => unknown
      }
    >
  | CanvasFieldOf<TData, "object", { fields: readonly CanvasField[] }>
  | CanvasFieldOf<TData, "custom", { render: () => ReactNode }>
  | { type: "group"; title?: string; fields: readonly CanvasField<TData>[] }
  | { type: "separator" }

/** Things inside a node a person selects one by one: a screen's elements, a table's rows. */
type CanvasNodeParts<TData extends CanvasData = CanvasData> = {
  getName(data: TData, id: string): string
  getFields?(data: TData, id: string): readonly CanvasField[]
  /** The part's own values, for the inspector. */
  getValues?(data: TData, id: string): CanvasData | null
  setValues?(data: TData, id: string, values: CanvasData): TData
  remove?(data: TData, id: string): TData
  /** The data with a copy after the part, and the copy's id. */
  duplicate?(
    data: TData,
    id: string,
    createId: () => string
  ): { data: TData; id: string }
  /** Moves the part among its neighbours: ⌥↑ and ⌥↓. */
  move?(data: TData, id: string, direction: "up" | "down"): TData
  /** The part an arrow key goes to; null at the end. No id asks for the first. */
  getNext?(
    data: TData,
    id: string | null,
    direction: "up" | "down" | "left" | "right"
  ): string | null
  /** The part this one sits in; null for the node itself. */
  getParent?(data: TData, id: string): string | null
  copy?(data: TData, id: string): unknown
  /** The data with a copied part put after `id`, or null when it can't go in. */
  paste?(
    data: TData,
    id: string,
    copied: unknown,
    createId: () => string
  ): { data: TData; id: string } | null
  /** The data with a new part, or null when it can't go there. */
  insert?(
    data: TData,
    value: unknown,
    place: CanvasPartPlace,
    createId: () => string
  ): { data: TData; id: string } | null
  /** Moves the part, with what's in it, to a place in the same node. */
  place?(
    data: TData,
    id: string,
    place: { parentId: string | null; index: number }
  ): TData
}

/**
 * Where a part goes: among another's own, or the node's when that's null; or
 * after the one that's selected, or at the end with none.
 */
type CanvasPartPlace =
  { parentId: string | null; index: number } | { afterId: string | null }

type CanvasInset = Partial<Record<CanvasSide, number>>

type CanvasContainer = {
  /** Kinds it takes, or a question about one; anything when unset. */
  accepts?: readonly string[] | ((node: CanvasNode) => boolean)
}

/** The part of JSON Schema every model provider reads. */
type CanvasJsonSchema = {
  type?: string
  description?: string
  enum?: readonly unknown[]
  const?: unknown
  minimum?: number
  maximum?: number
  maxLength?: number
  items?: CanvasJsonSchema
  properties?: Readonly<Record<string, CanvasJsonSchema>>
  required?: readonly string[]
  additionalProperties?: boolean
  anyOf?: readonly CanvasJsonSchema[]
}

/** Writes the schema of data from its fields and what a new one holds. */
type CanvasDescribeData = (kind: {
  data?: CanvasData
  fields?: readonly CanvasField[]
}) => CanvasJsonSchema

type CanvasResizeLimits = {
  minWidth?: number
  minHeight?: number
  keepAspectRatio?: boolean
}

type CanvasNodeDefinition<TData extends CanvasData = CanvasData> = {
  type: string
  label: string
  description?: string
  icon?: ReactNode
  /** Its icon when that depends on what it holds. */
  getIcon?(data: TData): ReactNode
  /** The heading it's listed under in the library. */
  group?: string
  keywords?: readonly string[]
  /** What a new one holds. */
  data?: TData | (() => TData)
  /**
   * The size a new one takes; measured from its content when unset. As a
   * function, the size its data asks for: a kind with an `outline` is always
   * drawn that big, and one with a `component` draws itself, so there it's
   * only what to expect before one is on the screen.
   */
  size?: Partial<CanvasSize> | { from(data: TData): CanvasSize }["from"]
  color?: CanvasNode["color"]
  /** People can pick its colour. */
  isColorable?: boolean
  ports?:
    readonly CanvasPort[] | { from(data: TData): readonly CanvasPort[] }["from"]
  fields?:
    | readonly CanvasField<TData>[]
    | { from(data: TData): readonly CanvasField<TData>[] }["from"]
  /**
   * What `data` holds besides its fields, as JSON Schema by name, for an agent
   * that writes one: a screen's elements, for example.
   */
  schema?:
    | Readonly<Record<string, CanvasJsonSchema>>
    | {
        from(
          describe: CanvasDescribeData
        ): Readonly<Record<string, CanvasJsonSchema>>
      }["from"]
  /** True, or what's wrong with it, for its footer and the issues list. */
  validate?(data: TData): true | string
  /** Draws it; a card with its icon, name and ports when unset. */
  component?: CanvasNodeComponent<TData>
  /**
   * Where lines attach: its ports (`handles`), anywhere on its edge
   * (`outline`), where they slide as things move, or nowhere (`none`), for
   * something drawn over the others that only its own marks can press.
   */
  anchors?: "handles" | "outline" | "none"
  /**
   * Whether it lies over the others like a highlighter: words under it keep
   * their contrast instead of fading.
   */
  isHighlight?(data: TData): boolean
  /** Its edge, used to draw, clip, press, attach and export. */
  outline?(size: CanvasSize, data: TData): CanvasShapeOutline
  /**
   * The share of its box, 0 to 1, each side of the outline keeps clear of
   * words. A diamond needs a quarter all round.
   */
  inset?: CanvasInset
  /**
   * The field a double click edits in place. The node grows with it: a height
   * someone gives it is the least it takes.
   */
  text?: keyof TData & string
  /** Gone once its text is left empty, as words on their own should be. */
  isRemovedEmpty?: boolean
  /** The type of a line that joins it to another of its kind. */
  edge?: string
  /** Holds other nodes, which move with it. */
  container?: boolean | CanvasContainer
  /** A container that can be drawn as one step. */
  isCollapsible?: boolean
  resize?: boolean | CanvasResizeLimits
  parts?: CanvasNodeParts<TData>
  /**
   * Added from the library while one node is selected, it goes after that one,
   * joined to its first free way out.
   */
  follows?: boolean
  /** Its name in search, the outline and for screen readers. */
  getName?(data: TData): string
  /** The line under its name; the data's own `description` when unset. */
  getDescription?(data: TData): string
  /** Its drawing in an SVG or a PNG, in its own box. */
  toSvg?(data: TData, context: CanvasSvgContext, node: CanvasNode): string
  /** Brings data saved by an older version up to date; it runs on every load. */
  migrate?(data: CanvasData): TData
  /** False for a kind only a tool or another node makes. */
  isListed?: boolean
}

type CanvasEdgeProps = {
  edge: CanvasEdge
  drawing: CanvasEdgeDrawing
  isSelected: boolean
}

type CanvasEdgeDefinition<TData extends CanvasData = CanvasData> = {
  type: string
  label: string
  icon?: ReactNode
  /** How it runs between its ends; a curve when unset. */
  route?: CanvasEdgeType
  /** What a new one starts with, such as its line and markers. */
  defaults?: Partial<Omit<CanvasEdge<TData>, "id" | "source" | "target">>
  fields?: readonly CanvasField<TData>[]
  /** Draws it, in SVG, from the drawing the canvas worked out. */
  component?: { render(props: CanvasEdgeProps): ReactNode }["render"]
}

/** A change before it lands. `graph` is the canvas with the change in it. */
type CanvasRuleChange = {
  kind: "connect" | "add" | "move" | "edit" | "delete"
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
  graph: CanvasGraph
  before: CanvasGraph
}

/** True to let a change through, or the reason it can't be. */
type CanvasRule = (change: CanvasRuleChange) => true | string

type CanvasKitLayout = {
  id: string
  label: string
  engine: CanvasLayoutEngine
  options?: CanvasLayoutOptions
  /** Runs after every change to what's connected, as a mind map needs. */
  isAutomatic?: boolean
  /** The nodes it arranges; all of them when unset. */
  includes?: (node: CanvasNode) => boolean
}

type CanvasKitEmpty = {
  title?: string
  description?: string
  icon?: ReactNode
  /** Kinds offered as first actions, by type; the first three when unset. */
  kinds?: readonly string[]
}

type CanvasKit = {
  name: string
  nodes: readonly CanvasNodeDefinition[]
  edges: readonly CanvasEdgeDefinition[]
  tools: readonly CanvasTool[]
  commands: readonly CanvasCommand[]
  rules: readonly CanvasRule[]
  layouts: readonly CanvasKitLayout[]
  /** More for the library than its kinds: parts, or a kind made another way. */
  library?: readonly CanvasLibraryEntry[]
  /** Files it writes and reads; one it reads can be pasted too. */
  formats?: readonly CanvasFormat[]
  /** Takes what someone pastes or drops, such as an image. */
  onPaste?: CanvasPasteHandler
  /**
   * Kept on the canvas while the kit is in use, inside its context: a layer, a
   * panel or a listener of the kit's own.
   */
  component?: ComponentType
  /** What an empty canvas says and offers. */
  empty?: CanvasKitEmpty
  /** The kit's own words, such as "step" for a node. */
  labels?: Partial<CanvasLabels>
  /** The type a new line starts with. */
  edgeDefaults?: Partial<CanvasEdge>
  /** Another way to draw the whole canvas's shapes and lines, such as by hand. */
  look?: CanvasLook
}

/** A kind of node people can add from the library. */
type CanvasLibraryEntry = {
  id: string
  label: string
  description?: string
  icon?: ReactNode
  /** The group it's listed under. */
  group?: string
  keywords?: readonly string[]
  /** Colours its icon, as a node's `color` does. */
  color?: CanvasNode["color"]
  /** The node to add, at a point on the canvas. */
  create: (position: CanvasPosition, createId?: () => string) => CanvasNode
  /**
   * A part rather than a node: it goes into a node of this kind, the one under
   * the pointer or the selected one. `create` makes a node around it when
   * there's none.
   */
  part?: { type: string; value: unknown }
}

type CanvasKitRegistry = {
  kits: readonly CanvasKit[]
  nodes: ReadonlyMap<string, CanvasNodeDefinition>
  edges: ReadonlyMap<string, CanvasEdgeDefinition>
  tools: readonly CanvasTool[]
  commands: readonly CanvasCommand[]
  rules: readonly CanvasRule[]
  layouts: readonly CanvasKitLayout[]
  library: readonly CanvasLibraryEntry[]
  formats: readonly CanvasFormat[]
  /** The last kit's first. */
  pasteHandlers: readonly CanvasPasteHandler[]
  empty?: CanvasKitEmpty
  labels: Partial<CanvasLabels>
  edgeDefaults: Partial<CanvasEdge>
  look?: CanvasLook
}

/** A kind of node, its fields and component checked against its own data. */
function defineCanvasNode<TData extends CanvasData>(
  definition: CanvasNodeDefinition<TData>
): CanvasNodeDefinition {
  // A kit holds kinds of every data in one list, and each is only given its
  // own. TypeScript before 7 won't put a typed one there by itself.
  return definition as unknown as CanvasNodeDefinition
}

function defineCanvasEdge<TData extends CanvasData = CanvasData>(
  definition: CanvasEdgeDefinition<TData>
): CanvasEdgeDefinition {
  return definition as unknown as CanvasEdgeDefinition
}

/** A kit; the lists it leaves out are empty. */
function defineCanvasKit(
  kit: { name: string } & Partial<Omit<CanvasKit, "name">>
): CanvasKit {
  return {
    nodes: [],
    edges: [],
    tools: [],
    commands: [],
    rules: [],
    layouts: [],
    ...kit,
  }
}

function mergeById<TItem>(
  lists: readonly (readonly TItem[])[],
  getId: (item: TItem) => string
): Map<string, TItem> {
  const merged = new Map<string, TItem>()
  for (const item of lists.flat()) merged.set(getId(item), item)
  return merged
}

/**
 * Every kind once. A kit's own note or frame is listed where that kit has it,
 * not first, where the canvas's plain one was.
 */
function mergeKinds(kits: readonly CanvasKit[]) {
  const [first, ...rest] = kits
  const isBase = first?.name === "base"
  const later = new Set(
    rest.flatMap(({ nodes }) => nodes.map(({ type }) => type))
  )
  return mergeById(
    [
      (first?.nodes ?? []).filter(({ type }) => !isBase || !later.has(type)),
      ...rest.map((kit) => kit.nodes),
    ],
    ({ type }) => type
  )
}

/** Kits as one: where two define the same thing, the later one's counts. */
function resolveCanvasKits(kits: readonly CanvasKit[]): CanvasKitRegistry {
  return {
    kits,
    nodes: mergeKinds(kits),
    edges: mergeById(
      kits.map((kit) => kit.edges),
      ({ type }) => type
    ),
    tools: [
      ...mergeById(
        kits.map((kit) => kit.tools),
        ({ id }) => id
      ).values(),
    ],
    commands: [
      ...mergeById(
        kits.map((kit) => kit.commands),
        ({ id }) => id
      ).values(),
    ],
    rules: kits.flatMap((kit) => kit.rules),
    layouts: [
      ...mergeById(
        kits.map((kit) => kit.layouts),
        ({ id }) => id
      ).values(),
    ],
    library: [
      ...mergeById(
        kits.map((kit) => kit.library ?? []),
        ({ id }) => id
      ).values(),
    ],
    formats: [
      ...mergeById(
        kits.map((kit) => kit.formats ?? []),
        ({ id }) => id
      ).values(),
    ],
    pasteHandlers: kits
      .flatMap(({ onPaste }) => (onPaste ? [onPaste] : []))
      .reverse(),
    empty: kits.reduce<CanvasKitEmpty | undefined>(
      (found, kit) => kit.empty ?? found,
      undefined
    ),
    labels: Object.assign({}, ...kits.map((kit) => kit.labels ?? {})),
    edgeDefaults: Object.assign(
      {},
      ...kits.map((kit) => kit.edgeDefaults ?? {})
    ),
    look: kits.findLast(({ look }) => look)?.look,
  }
}

const NO_KITS = resolveCanvasKits([])

function isSameKits(a: readonly CanvasKit[], b: readonly CanvasKit[]) {
  return a.length === b.length && a.every((kit, index) => kit === b[index])
}

/** How an edge of a type runs: as its kind says, else as the type names. */
function getEdgeRoute(
  kit: Pick<CanvasKitRegistry, "edges">,
  type: string | undefined
): string | undefined {
  return (type ? kit.edges.get(type)?.route : undefined) ?? type
}

const NO_PORTS: readonly CanvasPort[] = []
const NO_FIELDS: readonly CanvasField[] = []

function getKindPorts(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData
): readonly CanvasPort[] {
  const ports = definition?.ports ?? NO_PORTS
  return typeof ports === "function" ? ports(data) : ports
}

function getKindFields(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData
): readonly CanvasField[] {
  const fields = definition?.fields ?? NO_FIELDS
  return typeof fields === "function" ? fields(data) : fields
}

function getKindData(definition: CanvasNodeDefinition): CanvasData {
  const { data } = definition
  if (typeof data === "function") return data()
  return data ? structuredCopy(data) : {}
}

// Plain data copied so two new nodes never share a list. Icons and functions
// keep their identity, which structuredClone would refuse.
function structuredCopy<TValue>(value: TValue): TValue {
  if (Array.isArray(value)) return value.map(structuredCopy) as TValue
  if (typeof value !== "object" || value === null || "$$typeof" in value)
    return value
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, structuredCopy(item)])
  ) as TValue
}

/** What a node of a kind measures as far as its kind says. */
function getKindSize(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData
): Partial<CanvasSize> {
  const size = definition?.size
  return (typeof size === "function" ? size(data) : size) ?? {}
}

/** Whether a kind drawn from its outline is as big as its data asks for. */
function isSizedByData(definition: CanvasNodeDefinition | undefined): boolean {
  return (
    typeof definition?.size === "function" &&
    definition.outline !== undefined &&
    !definition.component
  )
}

/** A new node of a kind, its top start corner at `position`. */
function createKindNode(
  definition: CanvasNodeDefinition,
  id: string,
  position: CanvasPosition,
  data: CanvasData = {}
): CanvasNode {
  return {
    id,
    type: definition.type,
    position,
    data: { ...getKindData(definition), ...data },
    ...(typeof definition.size === "object" ? definition.size : {}),
    ...(definition.color ? { color: definition.color } : {}),
  }
}

/**
 * What the kits have to add, for the library and the menus: one kit's kinds and
 * then the rest of its library, and the next kit's after them.
 */
function getKitEntries(
  registry: CanvasKitRegistry,
  createId: () => string
): CanvasLibraryEntry[] {
  const { kits } = registry
  const places = new Map<string, number>()
  kits.forEach(({ nodes, library = [] }, index) => {
    for (const id of [
      ...nodes.map(({ type }) => type),
      ...library.map((entry) => entry.id),
    ]) {
      const known = kits[places.get(id) ?? -1]
      if (!known || known.name === "base") places.set(id, index)
    }
  })
  const kinds = [...registry.nodes.values()]
    .filter((definition) => definition.isListed !== false)
    .map((definition): CanvasLibraryEntry => ({
      id: definition.type,
      label: definition.label,
      description: definition.description,
      icon: definition.icon,
      group: definition.group,
      keywords: definition.keywords,
      color: definition.color,
      create: (position) => createKindNode(definition, createId(), position),
    }))
  // One made another way takes the place of its kind's own entry.
  const entries = new Map(kinds.map((entry) => [entry.id, entry]))
  for (const entry of registry.library)
    entries.set(entry.id, {
      ...entry,
      create: (position) => entry.create(position, createId),
    })
  return [...entries.values()].sort(
    (a, b) => (places.get(a.id) ?? 0) - (places.get(b.id) ?? 0)
  )
}

/** The first of the usual names a node's data holds. */
function getDataName(data: CanvasData): string | undefined {
  for (const key of ["title", "label", "name", "text"]) {
    const value = data[key]
    if (typeof value === "string" && value.trim()) return value.trim()
  }
  return undefined
}

/** A node's name for people: its kind's own, a usual field, its kind, its id. */
function getKindName(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined
): string {
  const own = definition?.getName?.(node.data)?.trim()
  return own || getDataName(node.data) || definition?.label || node.id
}

/** The field a rename writes. */
function getNameField(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined
): string {
  if (definition?.text) return definition.text
  return (
    ["title", "label", "name", "text"].find(
      (key) => typeof node.data[key] === "string"
    ) ?? "title"
  )
}

const kindIssues = new WeakMap<
  CanvasData,
  { definition: CanvasNodeDefinition; issue: string | undefined }
>()

/** What's wrong with a node: its own `invalid`, else what its kind finds. */
function getNodeIssue(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined
): string | undefined {
  if (node.invalid) return node.invalid
  if (!definition?.validate) return undefined
  const cached = kindIssues.get(node.data)
  if (cached?.definition === definition) return cached.issue
  const answer = definition.validate(node.data)
  const issue = answer === true ? undefined : answer
  kindIssues.set(node.data, { definition, issue })
  return issue
}

/**
 * The handles a kind says it has, for a node that isn't drawn yet. A shape
 * that takes lines on its edge has one of each kind with no id, and one per
 * side to pick.
 */
function getKindHandles(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined
): CanvasHandleSpec[] {
  if (!definition || definition.anchors === "none") return []
  const ports = getKindPorts(definition, node.data).map(
    ({ id, ...port }): CanvasHandleSpec => ({
      ...port,
      id: id ?? null,
      nodeId: node.id,
    })
  )
  if (definition.anchors !== "outline") return ports
  const own = (["source", "target"] as const).map((kind): CanvasHandleSpec => ({
    id: null,
    nodeId: node.id,
    kind,
    side: kind === "source" ? "right" : "left",
  }))
  return [...own, ...ports]
}

function acceptsNode(
  container: boolean | CanvasContainer | undefined,
  node: CanvasNode
): boolean | null {
  if (!container) return null
  if (container === true || !container.accepts) return true
  const { accepts } = container
  return typeof accepts === "function"
    ? accepts(node)
    : accepts.includes(node.type ?? "default")
}

/** Whether a height given to a node is the least it takes, not all of it. */
function isGrowing(definition: CanvasNodeDefinition | undefined) {
  return Boolean(definition?.text) && !definition?.container
}

/** What's left between the insets, across and down, each at least a sliver. */
function getInsetShares({
  top = 0,
  right = 0,
  bottom = 0,
  left = 0,
}: CanvasInset = {}) {
  return {
    left,
    width: Math.max(0.05, 1 - left - right),
    right,
    top,
    height: Math.max(0.05, 1 - top - bottom),
    bottom,
  }
}

/** The box a shape needs around words of a size. */
function getFittedSize(content: CanvasSize, inset?: CanvasInset): CanvasSize {
  const { width, height } = getInsetShares(inset)
  return { width: content.width / width, height: content.height / height }
}

/** Where a shape of a size has room for words. */
function getTextBox(
  { width, height }: CanvasSize,
  inset?: CanvasInset
): CanvasPosition & CanvasSize {
  const shares = getInsetShares(inset)
  return {
    x: width * shares.left,
    y: height * shares.top,
    width: width * shares.width,
    height: height * shares.height,
  }
}

/** Every named field, those inside groups included. */
function getNamedFields<TData extends CanvasData>(
  fields: readonly CanvasField<TData>[]
): Exclude<CanvasField<TData>, { type: "group" | "separator" }>[] {
  return fields.flatMap((field) => {
    if (field.type === "group") return getNamedFields(field.fields)
    return field.type === "separator" ? [] : [field]
  })
}

function getOptionValue(option: CanvasFieldOption) {
  return typeof option === "string" ? option : option.value
}

/** What a node says about itself, under its name. */
function getKindDescription(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData
): string {
  if (definition?.getDescription) return definition.getDescription(data)
  return typeof data.description === "string" ? data.description : ""
}

/** What a value from outside has to be to fit a field; null when it does. */
function getFieldProblem(field: CanvasField, value: unknown): string | null {
  if (value === undefined || value === null) return null
  const name = "label" in field && field.label ? field.label : "This value"
  switch (field.type) {
    case "text":
    case "textarea":
    case "color":
    case "image":
    case "file":
      return typeof value === "string" ? null : `${name} has to be text.`
    case "number":
    case "slider":
    case "angle":
      if (typeof value !== "number" || !Number.isFinite(value))
        return `${name} has to be a number.`
      if (field.min !== undefined && value < field.min)
        return `${name} can't be under ${field.min}.`
      if (field.max !== undefined && value > field.max)
        return `${name} can't be over ${field.max}.`
      return null
    case "switch":
    case "checkbox":
    case "boolean":
      return typeof value === "boolean" ? null : `${name} has to be on or off.`
    case "select":
    case "segmented":
      if (typeof value !== "string") return `${name} has to be text.`
      // Empty is a choice not made yet, which `validate` answers for.
      return value === "" ||
        field.options.some((option) => getOptionValue(option) === value)
        ? null
        : `${name} doesn't have "${value}" as a choice.`
    case "combobox":
      return typeof value === "string" ? null : `${name} has to be text.`
    case "list":
      return Array.isArray(value) ? null : `${name} has to be a list.`
    case "object":
      return typeof value === "object" && !Array.isArray(value)
        ? null
        : `${name} has to be a set of values.`
    default:
      return null
  }
}

/** The first thing in `data` that can't be what its kind's fields say. */
function getDataProblems(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData
): { name: string; message: string }[] {
  if (!definition) return []
  return getNamedFields(getKindFields(definition, data)).flatMap((field) => {
    if (field.name.includes(".")) return []
    const message = getFieldProblem(field, data[field.name])
    return message ? [{ name: field.name, message }] : []
  })
}

export {
  acceptsNode,
  createKindNode,
  defineCanvasEdge,
  defineCanvasKit,
  defineCanvasNode,
  getDataName,
  getDataProblems,
  getEdgeRoute,
  getFieldProblem,
  getFittedSize,
  getInsetShares,
  getKindDescription,
  getKindData,
  getKindFields,
  getKindHandles,
  getKindName,
  getKindPorts,
  getKindSize,
  isSizedByData,
  getKitEntries,
  getNamedFields,
  getNameField,
  getNodeIssue,
  getOptionValue,
  getTextBox,
  isGrowing,
  isSameKits,
  NO_KITS,
  resolveCanvasKits,
  structuredCopy,
  type CanvasContainer,
  type CanvasEdgeDefinition,
  type CanvasEdgeProps,
  type CanvasField,
  type CanvasFieldOption,
  type CanvasInset,
  type CanvasDescribeData,
  type CanvasJsonSchema,
  type CanvasKit,
  type CanvasKitEmpty,
  type CanvasKitLayout,
  type CanvasKitRegistry,
  type CanvasLibraryEntry,
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  type CanvasNodeParts,
  type CanvasNodeProps,
  type CanvasPartPlace,
  type CanvasPort,
  type CanvasResizeLimits,
  type CanvasRule,
  type CanvasRuleChange,
}
