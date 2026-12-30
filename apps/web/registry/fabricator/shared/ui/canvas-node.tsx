"use client"

// A Canvas node and its parts: the frame, a header with an icon tile, a
// title and a status, content that drops away when zoomed out, a footer,
// connection handles, a toolbar over the selected node, and resize grips.
// The frame is the focus target: a group (WAI-ARIA) named by its title and
// described by its connections, so arrow keys can walk the graph. Then what
// the canvas draws for the kinds it knows, and for one that gives no
// component of its own.
//
// Handle, NodeToolbar and NodeResizer come from React Flow; this file,
// canvas-edge.tsx and canvas-engine.tsx are where the Canvas imports it.
import * as React from "react"
import {
  Handle,
  NodeResizer,
  NodeToolbar,
  Position,
  useConnection,
  useUpdateNodeInternals,
} from "@xyflow/react"
import { cn } from "cn"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { getNodeOutline } from "@/registry/bases/__base__/lib/canvas-anchors"
import {
  type CanvasEditing,
  type CanvasState,
} from "@/registry/bases/__base__/lib/canvas-controller"
import { type CanvasSide } from "@/registry/bases/__base__/lib/canvas-geometry"
import {
  type CanvasInset,
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  type CanvasNodeProps,
  type CanvasPort,
  getInsetShares,
  getKindDescription,
  getKindFields,
  getKindPorts,
  getKindSize,
  getNamedFields,
  isGrowing,
  isSizedByData,
} from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  type CanvasData,
  type CanvasHandleKind,
  type CanvasNodeStatus as CanvasRunStatus,
  getPortKey,
} from "@/registry/bases/__base__/lib/canvas-model"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import {
  CanvasTabStopContext,
  useCanvasContext,
  useCanvasNode,
  useDrawnPart,
} from "@/registry/bases/__base__/ui/canvas-context"
import { CANVAS_ICONS } from "@/registry/bases/__base__/ui/canvas-icons"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const POSITIONS: Record<CanvasSide, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
}

const subscribeToNothing = () => () => {}

/** Whether this is the node Tab stops at. */
function useIsTabStop(id: string) {
  const store = React.useContext(CanvasTabStopContext)
  const getSnapshot = () => store?.get().nodeId === id
  return React.useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    getSnapshot,
    getSnapshot
  )
}

/** What a person writes on, which a canvas's look reaches; cards keep their type. */
const WRITTEN: ReadonlySet<string> = new Set(["shape", "text", "note", "group"])

function CanvasNode({
  variant = "default",
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  variant?:
    "default" | "note" | "group" | "placeholder" | "shape" | "text" | "unknown"
}) {
  const node = useCanvasNode()
  const { api, labels, store, kit } = useCanvasContext("CanvasNode")
  const isTabStop = useIsTabStop(node.id)
  const describedBy = React.useId()
  const palette = node.color ? getPaletteVariables(node.color) : undefined

  return (
    <div
      data-slot="canvas-node"
      data-node-id={node.id}
      data-variant={variant}
      data-status={node.status ?? "idle"}
      data-selected={node.isSelected || undefined}
      data-dragging={node.isDragging || undefined}
      data-invalid={node.invalid ? true : undefined}
      data-pending={node.isPending || undefined}
      data-locked={node.isLocked || undefined}
      data-collapsed={node.isCollapsed || undefined}
      data-sized={node.isSized || undefined}
      data-receiving={node.isReceiving || undefined}
      data-mark={node.mark}
      data-current={node.isCurrent || undefined}
      data-colored={palette ? true : undefined}
      data-look={WRITTEN.has(variant) ? kit.look?.name : undefined}
      role="group"
      aria-roledescription={labels.node}
      aria-label={node.name}
      aria-describedby={describedBy}
      tabIndex={isTabStop ? 0 : -1}
      onClick={(event) => {
        if (node.mark) store.get().draft?.onPick?.(node.id)
        // The node itself, when one of its parts was selected.
        if (hasPart(store.get(), node.id) && !isPickingSeveral(event))
          api.select({ nodeIds: [node.id] })
      }}
      onDoubleClick={() => api.openNode(node.id)}
      className={cn(
        "cn-canvas-node cn-canvas-written group/canvas-node relative flex flex-col",
        className
      )}
      style={{ ...palette, ...style }}
      {...props}
    >
      {children}
      <span id={describedBy} className="sr-only">
        {node.description}
      </span>
    </div>
  )
}

function hasPart({ selection }: CanvasState, nodeId: string, partId?: string) {
  const { inner } = selection
  return (
    inner?.nodeId === nodeId && (partId === undefined || inner.id === partId)
  )
}

function isPickingSeveral(event: React.MouseEvent) {
  return event.shiftKey || event.metaKey || event.ctrlKey
}

/**
 * Something inside a node that's selected by itself: a table's row, a
 * screen's button. Its kind's `parts` says what it's called and what can be
 * done to it. Enter goes into a node and the arrow keys walk its parts.
 */
function CanvasNodePart({
  partId,
  onClick,
  ...props
}: React.ComponentProps<"div"> & { partId: string }) {
  const node = useCanvasNode()
  const { api, mode, store } = useCanvasContext("CanvasNodePart")
  const isSelected = useCanvasValue({ store }, (state) =>
    hasPart(state, node.id, partId)
  )
  return (
    <div
      data-slot="canvas-node-part"
      data-part-id={partId}
      data-selected={isSelected || undefined}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (mode === "static" || isPickingSeveral(event)) return
        event.stopPropagation()
        api.select({
          nodeIds: [node.id],
          inner: { nodeId: node.id, id: partId },
        })
      }}
      {...props}
    />
  )
}

function CanvasNodeHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="canvas-node-header"
      className={cn(
        "cn-canvas-node-header flex min-w-0 items-center",
        className
      )}
      {...props}
    />
  )
}

function CanvasNodeIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="canvas-node-icon"
      aria-hidden
      className={cn(
        "cn-canvas-node-icon flex shrink-0 items-center justify-center",
        className
      )}
      {...props}
    />
  )
}

// MARK: Text edited in place

/** What's being typed into this node, when `isOwn` says the caller draws it. */
function useNodeEditing(isOwn: (editing: CanvasEditing) => boolean) {
  const node = useCanvasNode()
  const { store } = useCanvasContext("CanvasNode")
  return useCanvasValue({ store }, ({ editing }) =>
    editing?.nodeId === node.id && isOwn(editing) ? editing : null
  )
}

/**
 * The field that takes a text's place while someone edits it. A copy of the
 * text underneath keeps its room, so the node grows as it would around the
 * finished text and never jumps when editing starts.
 *
 * Enter saves, and Shift and Enter adds a line where the text can have
 * several, as a shape's can. In a note Enter adds the line, and ⌘ Enter saves. Leaving the
 * field saves; Escape does too, except on a name, which it puts back.
 */
function CanvasNodeField({
  editing,
  lines = "none",
}: {
  editing: CanvasEditing
  /** Whether it takes line breaks: never, with Shift, or with Enter. */
  lines?: "none" | "some" | "free"
}) {
  const { api, labels } = useCanvasContext("CanvasNodeField")
  useDrawnPart("fields")
  const [value, setValue] = React.useState(editing.value)
  const isDone = React.useRef(false)
  const field = React.useRef<HTMLInputElement & HTMLTextAreaElement>(null)

  React.useLayoutEffect(() => {
    const take = () => {
      field.current?.focus({ preventScroll: true })
      field.current?.select()
      return document.activeElement === field.current
    }
    if (take()) return
    // A node just added is hidden, and takes no focus, until it's measured.
    return startFrames({ write: ({ elapsed }) => !take() && elapsed < 1000 })
  }, [])

  const finish = (text?: string) => {
    if (isDone.current) return
    isDone.current = true
    api.stopEditing(text)
  }

  const onKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    event.stopPropagation()
    if (isImeComposing(event.nativeEvent)) return
    const isSaving =
      event.key === "Enter" &&
      (event.metaKey ||
        event.ctrlKey ||
        (lines !== "free" && !(event.shiftKey && lines === "some")))
    if (!isSaving && event.key !== "Escape") return
    event.preventDefault()
    const frame = event.currentTarget.closest<HTMLElement>(
      "[data-slot=canvas-node]"
    )
    finish(event.key === "Escape" && lines === "none" ? undefined : value)
    // Words left empty take their node with them.
    if (api.getNode(editing.nodeId)) frame?.focus({ preventScroll: true })
    else api.focus()
  }

  const props = {
    ref: field,
    value,
    "aria-label": labels.nameField,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => setValue(event.target.value),
    onBlur: () => finish(value),
    onKeyDown,
  }
  return (
    <span
      data-slot="canvas-node-field"
      // React Flow leaves these alone, so a press puts the caret down.
      className="nodrag nopan nowheel relative block min-w-0"
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <span
        aria-hidden
        className={cn(
          "cn-canvas-node-field-text invisible block",
          lines === "none" ? "whitespace-pre" : "whitespace-pre-wrap"
        )}
      >
        {/* Keeps a line's height while it's empty, and the last one's. */}
        {value}
        {"\u200b"}
      </span>
      {lines === "none" ? (
        <input
          {...props}
          enterKeyHint="done"
          autoComplete="off"
          className="cn-canvas-node-input absolute inset-0 size-full"
        />
      ) : (
        <textarea
          {...props}
          rows={1}
          className="cn-canvas-node-input absolute inset-0 size-full resize-none overflow-hidden"
        />
      )}
    </span>
  )
}

const NAME_FIELDS = new Set(["title", "label", "name"])
const isNameEdit = (editing: CanvasEditing) => NAME_FIELDS.has(editing.field)

/** The node's name. Rename (F2) edits it in place. */
function CanvasNodeTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const editing = useNodeEditing(isNameEdit)
  return (
    <div
      data-slot="canvas-node-title"
      className={cn("cn-canvas-node-title min-w-0 flex-1 truncate", className)}
      {...props}
    >
      {editing ? <CanvasNodeField editing={editing} /> : children}
    </div>
  )
}

/**
 * The text of a kind that is mostly text: a note, a shape, a group's label. A
 * double click or Enter edits the field its definition calls `text`.
 */
function CanvasNodeText({
  data,
  children,
  ...props
}: React.ComponentProps<"div"> & { data: CanvasData }) {
  const node = useCanvasNode()
  const { kit, getNode } = useCanvasContext("CanvasNodeText")
  const definition = kit.nodes.get(getNode(node.id)?.type ?? "default")
  const editing = useNodeEditing(
    (current) => current.field === definition?.text || isNameEdit(current)
  )
  const field = getNamedFields(getKindFields(definition, data)).find(
    ({ name }) => name === definition?.text
  )
  const { text } = definition ?? {}
  const value = text === undefined ? undefined : data[text]
  return (
    <div data-slot="canvas-node-text" {...props}>
      {editing ? (
        <CanvasNodeField
          editing={editing}
          lines={
            definition?.container
              ? "none"
              : field?.type === "textarea" && !definition?.outline
                ? "free"
                : "some"
          }
        />
      ) : (
        (children ?? (typeof value === "string" ? value : null))
      )}
    </div>
  )
}

function CanvasNodeDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="canvas-node-description"
      className={cn("cn-canvas-node-description", className)}
      {...props}
    />
  )
}

/** Drops away below the compact zoom, where it would be too small to read. */
function CanvasNodeContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="canvas-node-content"
      className={cn("cn-canvas-node-content min-w-0", className)}
      {...props}
    />
  )
}

/** The node's last line: what's wrong with it when it has no children. */
function CanvasNodeFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const node = useCanvasNode()
  return (
    <div
      data-slot="canvas-node-footer"
      className={cn(
        "cn-canvas-node-footer flex min-w-0 items-center",
        className
      )}
      {...props}
    >
      {props.children ?? node.invalid}
    </div>
  )
}

const STATUS_ICONS: Record<
  Exclude<CanvasRunStatus, "idle" | "running">,
  React.ReactNode
> = {
  success: (
    <IconPlaceholder
      lucide="CircleCheckIcon"
      tabler="IconCircleCheckFilled"
      hugeicons="CheckmarkCircle01Icon"
      phosphor="CheckCircleIcon"
      remixicon="RiCheckboxCircleFill"
    />
  ),
  warning: (
    <IconPlaceholder
      lucide="TriangleAlertIcon"
      tabler="IconAlertTriangle"
      hugeicons="Alert02Icon"
      phosphor="WarningIcon"
      remixicon="RiErrorWarningLine"
    />
  ),
  error: (
    <IconPlaceholder
      lucide="CircleXIcon"
      tabler="IconCircleX"
      hugeicons="CancelCircleIcon"
      phosphor="XCircleIcon"
      remixicon="RiCloseCircleLine"
    />
  ),
  skipped: (
    <IconPlaceholder
      lucide="SkipForwardIcon"
      tabler="IconPlayerSkipForward"
      hugeicons="NextIcon"
      phosphor="SkipForwardIcon"
      remixicon="RiSkipForwardLine"
    />
  ),
}

/**
 * The node's run state as an icon; colour never carries it alone. An idle node
 * keeps the icon's room, so a run doesn't widen it and move its handles; one
 * without a status never runs and draws nothing.
 */
function CanvasNodeStatus({
  className,
  ...props
}: React.ComponentProps<"span">) {
  const node = useCanvasNode()
  const { labels } = useCanvasContext("CanvasNodeStatus")
  const { status } = node
  if (status === undefined) return null
  const isIdle = status === "idle"
  return (
    <span
      data-slot="canvas-node-status"
      data-status={status}
      role={isIdle ? undefined : "img"}
      aria-label={isIdle ? undefined : labels.status[status]}
      className={cn(
        "cn-canvas-node-status flex shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      {isIdle ? null : status === "running" ? (
        <Spinner variant="ring" aria-hidden />
      ) : (
        STATUS_ICONS[status]
      )}
    </span>
  )
}

// MARK: Handles

type CanvasHandleProps = Omit<
  React.ComponentProps<"div">,
  "id" | "children"
> & {
  /** Unique among the node's handles of the same kind. */
  id?: string
  kind: CanvasHandleKind
  side: CanvasSide
  /** Value types a target takes; `*` takes any. */
  accepts?: readonly string[]
  /** The value type a source gives. */
  produces?: string
  /** Most connections the handle takes. */
  max?: number
  /** Shown beside the handle and read by screen readers. */
  label?: string
  /** Off when words beside the handle say its label already. */
  showLabel?: boolean
}

function CanvasHandle({
  id,
  kind,
  side,
  accepts,
  produces,
  max,
  label,
  showLabel = true,
  className,
  ...props
}: CanvasHandleProps) {
  const node = useCanvasNode()
  const { api, isEditable, labels } = useCanvasContext("CanvasHandle")
  useDrawnPart("handles")
  const handleId = id ?? null
  const acceptsKey = accepts?.join("|")
  const { registerHandle } = api

  React.useEffect(
    () =>
      registerHandle({
        id: handleId,
        nodeId: node.id,
        kind,
        side,
        accepts: acceptsKey?.split("|"),
        produces,
        max,
        label,
      }),
    [
      registerHandle,
      handleId,
      node.id,
      kind,
      side,
      acceptsKey,
      produces,
      max,
      label,
    ]
  )

  const state = useHandleState(node.id, kind, handleId)

  return (
    <Handle
      type={kind}
      position={POSITIONS[side]}
      id={handleId}
      isConnectable={isEditable && node.isConnectable}
      data-slot="canvas-handle"
      data-kind={kind}
      data-side={side}
      data-state={state ?? undefined}
      data-connected={
        node.connectedPorts.has(getPortKey(kind, handleId)) || undefined
      }
      role="group"
      aria-label={label ? `${label}, ${labels.handle}` : labels.handle}
      className={cn("cn-canvas-handle", className)}
      {...props}
    >
      <span
        data-slot="canvas-handle-dot"
        className="cn-canvas-handle-dot pointer-events-none block"
      />
      {label && showLabel && (
        <span
          data-slot="canvas-handle-label"
          data-side={side}
          className="cn-canvas-handle-label pointer-events-none absolute whitespace-nowrap"
        >
          {label}
        </span>
      )}
    </Handle>
  )
}

/**
 * What a handle shows while a connection is dragged. Only its own state, so a
 * drag renders the handle it's over and leaves the others alone.
 */
function useHandleState(
  nodeId: string,
  kind: CanvasHandleKind,
  handleId: string | null
) {
  return useConnection((connection) => {
    if (!connection.inProgress) return null
    const { fromHandle, toHandle } = connection
    if (
      connection.fromNode.id === nodeId &&
      fromHandle.type === kind &&
      (fromHandle.id ?? null) === handleId
    )
      return "source"
    const isOver =
      connection.toNode?.id === nodeId &&
      toHandle?.type === kind &&
      (toHandle?.id ?? null) === handleId
    if (isOver) return connection.isValid ? "valid" : "invalid"
    return "connecting"
  })
}

// MARK: Over the node

/** Floats over the selected node; actions for it go here. */
function CanvasNodeToolbar({
  side = "top",
  isVisible,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  side?: CanvasSide
  /** Shown while the node is selected unless set. */
  isVisible?: boolean
}) {
  const node = useCanvasNode()
  const { mode } = useCanvasContext("CanvasNodeToolbar")
  return (
    <NodeToolbar
      nodeId={node.id}
      position={POSITIONS[side]}
      offset={8}
      isVisible={isVisible ?? (node.isSelected && mode !== "static")}
      data-slot="canvas-node-toolbar"
      className={cn("cn-canvas-node-toolbar flex items-center", className)}
      {...props}
    />
  )
}

// React Flow takes these as class props; the object form lets the style
// build find and replace the placeholders.
const resizerLineClass = { className: cn("cn-canvas-node-resizer-line") }
  .className
const resizerHandleClass = {
  className: cn("cn-canvas-node-resizer-handle"),
}.className

/** How tall a node's words make it with nothing holding it open. */
function getWordsHeight(node: HTMLElement) {
  const { minHeight } = node.style
  node.style.minHeight = "0"
  const { offsetHeight } = node
  node.style.minHeight = minHeight
  return offsetHeight
}

/**
 * Grips to resize the selected node. One that grows with its words can't go
 * under what they need, so its far edge never moves while it's dragged.
 */
function CanvasNodeResizer({
  minWidth = 120,
  minHeight = 48,
  keepAspectRatio,
}: {
  minWidth?: number
  minHeight?: number
  keepAspectRatio?: boolean
}) {
  const node = useCanvasNode()
  const { api, isEditable } = useCanvasContext("CanvasNodeResizer")
  const marker = React.useRef<HTMLSpanElement>(null)
  const [least, setLeast] = React.useState(0)
  const isVisible = node.isSelected && isEditable && !node.isLocked
  const isMeasured =
    isVisible && isGrowing(api.getKind(api.getNode(node.id)?.type))
  // After every render: its words or its width may be what changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    const element = marker.current?.closest<HTMLElement>(".react-flow__node")
    if (element) setLeast(getWordsHeight(element))
  })
  return (
    <>
      {isMeasured && <span ref={marker} hidden />}
      <NodeResizer
        nodeId={node.id}
        isVisible={isVisible}
        minWidth={minWidth}
        minHeight={isMeasured ? Math.max(minHeight, least) : minHeight}
        keepAspectRatio={keepAspectRatio}
        lineClassName={resizerLineClass}
        handleClassName={resizerHandleClass}
      />
    </>
  )
}

// MARK: The built-in kinds

function readString(data: CanvasData, key: string) {
  const value = data[key]
  return typeof value === "string" ? value : undefined
}

function readIcon(data: CanvasData) {
  const value = data.icon
  return React.isValidElement(value) ? value : null
}

/**
 * The node drawn when a node has no type: an optional icon, its title and
 * description, a target before and a source after, and what's wrong with it.
 * `data.orientation: "vertical"` puts the handles above and below.
 */
function CanvasDefaultNode({ data }: CanvasNodeProps) {
  const isVertical = data.orientation === "vertical"
  const icon = readIcon(data)
  const description = readString(data, "description")
  return (
    <CanvasNode>
      <CanvasNodeHeader>
        {icon && <CanvasNodeIcon>{icon}</CanvasNodeIcon>}
        <CanvasNodeTitle>
          {readString(data, "title") ?? readString(data, "label")}
        </CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      {description && (
        <CanvasNodeContent>
          <CanvasNodeDescription>{description}</CanvasNodeDescription>
        </CanvasNodeContent>
      )}
      <CanvasNodeFooter />
      <CanvasHandle kind="target" side={isVertical ? "top" : "left"} />
      <CanvasHandle kind="source" side={isVertical ? "bottom" : "right"} />
    </CanvasNode>
  )
}

/** A sticky note: text on a warm tint, resizable, no connections. */
function CanvasNoteNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="note">
      <CanvasNodeResizer minWidth={120} minHeight={64} />
      <CanvasNodeText
        data={data}
        data-slot="canvas-note-text"
        className="cn-canvas-note-text"
      >
        {readString(data, "text") ?? readString(data, "label")}
      </CanvasNodeText>
    </CanvasNode>
  )
}

/** A frame other nodes sit in; drag a node onto it to put it inside. */
function CanvasGroupNode({ data }: CanvasNodeProps) {
  const node = useCanvasNode()
  if (node.isCollapsed) return <CanvasCollapsedGroup data={data} />
  return (
    <CanvasNode variant="group">
      <CanvasNodeResizer minWidth={160} minHeight={96} />
      <CanvasNodeText
        data={data}
        data-slot="canvas-group-label"
        className="cn-canvas-group-label"
      >
        {readString(data, "label") ?? readString(data, "title")}
      </CanvasNodeText>
    </CanvasNode>
  )
}

/** A group as one step: its name, how much it holds, and a way back in. */
function CanvasCollapsedGroup({ data }: { data: CanvasData }) {
  const node = useCanvasNode()
  const { store, labels, isEditable, setCollapsed } =
    useCanvasContext("CanvasGroupNode")
  const count = useCanvasValue(
    { store },
    ({ nodes }) => nodes.filter(({ parentId }) => parentId === node.id).length
  )
  return (
    <CanvasNode>
      <CanvasNodeHeader>
        <CanvasNodeIcon>{CANVAS_ICONS.group}</CanvasNodeIcon>
        <CanvasNodeTitle>
          {readString(data, "label") ?? readString(data, "title")}
        </CanvasNodeTitle>
        <CanvasNodeStatus />
        {isEditable && !node.isLocked && (
          <button
            type="button"
            data-slot="canvas-node-expand"
            aria-label={labels.expand}
            className="nodrag cn-canvas-node-expand flex shrink-0 items-center justify-center"
            onClick={() => setCollapsed([node.id], false)}
          >
            <IconPlaceholder
              lucide="UnfoldVerticalIcon"
              tabler="IconArrowsMoveVertical"
              hugeicons="UnfoldVerticalIcon"
              phosphor="ArrowsVerticalIcon"
              remixicon="RiExpandVerticalLine"
              aria-hidden
            />
          </button>
        )}
      </CanvasNodeHeader>
      <CanvasNodeContent>
        <CanvasNodeDescription>{labels.contents(count)}</CanvasNodeDescription>
      </CanvasNodeContent>
      <CanvasHandle kind="target" side="left" />
      <CanvasHandle kind="source" side="right" />
    </CanvasNode>
  )
}

/** Holds a place for a node not chosen yet, such as the next step. */
function CanvasPlaceholderNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="placeholder">
      <IconPlaceholder
        lucide="PlusIcon"
        tabler="IconPlus"
        hugeicons="PlusSignIcon"
        phosphor="PlusIcon"
        remixicon="RiAddLine"
        aria-hidden
      />
      <span className="truncate">{readString(data, "label")}</span>
      <CanvasHandle kind="target" side="left" />
    </CanvasNode>
  )
}

const CANVAS_NODE_TYPES = {
  default: CanvasDefaultNode,
  note: CanvasNoteNode,
  group: CanvasGroupNode,
  placeholder: CanvasPlaceholderNode,
} satisfies Record<string, CanvasNodeComponent>

// MARK: Kinds without a component

/** Where each of several handles on one side goes, evenly spread along it. */
function getPortStyle(port: CanvasPort, ports: readonly CanvasPort[]) {
  const beside = ports.filter(({ side }) => side === port.side)
  if (beside.length < 2) return undefined
  const at = `${((beside.indexOf(port) + 1) / (beside.length + 1)) * 100}%`
  return port.side === "left" || port.side === "right"
    ? { top: at }
    : { left: at }
}

function CanvasPorts({ ports }: { ports: readonly CanvasPort[] }) {
  return ports.map((port) => (
    <CanvasHandle
      key={getPortKey(port.kind, port.id)}
      {...port}
      style={getPortStyle(port, ports)}
    />
  ))
}

function usePortsMoved(id: string, key: string) {
  const update = useUpdateNodeInternals()
  const last = React.useRef(key)
  React.useLayoutEffect(() => {
    // Where they are at first is read when the node is measured.
    if (last.current === key) return
    last.current = key
    update(id)
  }, [id, key, update])
}

/**
 * Has the lines follow ports that moved inside a node whose size stayed the
 * same. `key` says where they are, such as their ids in order.
 */
function useCanvasPortsMoved(key: string) {
  usePortsMoved(useCanvasNode().id, key)
}

/**
 * The shape of a kind with an `outline`, drawn at the node's size and in the
 * canvas's look when a kit brings one.
 */
function CanvasShape({
  definition,
  data,
  width = 0,
  height = 0,
  className,
  ...props
}: Omit<React.ComponentProps<"svg">, "width" | "height"> & {
  definition: CanvasNodeDefinition
  data: CanvasData
  width?: number
  height?: number
}) {
  const { id } = useCanvasNode()
  const { look } = useCanvasContext("CanvasShape").kit
  const drawn = getNodeOutline(definition, data, { width, height })
  if (drawn && look) {
    const inked = look.drawShape(drawn.outline, { id, data })
    return (
      <svg
        aria-hidden
        data-slot="canvas-shape"
        data-outline={definition.type}
        data-look={look.name}
        className={cn(
          "cn-canvas-shape-ink absolute inset-0 size-full overflow-visible",
          className
        )}
        {...props}
      >
        {/* Pressed anywhere inside, even where nothing fills it. */}
        <path
          data-slot="canvas-shape-path"
          data-tinted={inked.isTinted || undefined}
          d={drawn.outline.path}
          className="cn-canvas-shape-area"
        />
        {drawn.outline.hit && (
          <path d={drawn.outline.hit} className="cn-canvas-shape-hit" />
        )}
        {inked.hatch && (
          <path
            data-slot="canvas-shape-hatch"
            d={inked.hatch}
            strokeWidth={inked.hatchWidth}
            className="cn-canvas-shape-hatch pointer-events-none"
          />
        )}
        <path
          data-slot="canvas-shape-line"
          d={inked.line}
          strokeWidth={inked.lineWidth}
          strokeDasharray={inked.dashes}
          className="cn-canvas-shape-line pointer-events-none"
        />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden
      data-slot="canvas-shape"
      data-outline={definition.type}
      className={cn(
        "cn-canvas-shape absolute inset-0 size-full overflow-visible",
        className
      )}
      {...props}
    >
      {drawn && (
        <path
          data-slot="canvas-shape-path"
          d={drawn.outline.path}
          className="cn-canvas-shape-path"
        />
      )}
      {/* Presses land on what lines attach to, such as a bracket's whole box. */}
      {drawn?.outline.hit && (
        <path d={drawn.outline.hit} className="cn-canvas-shape-hit" />
      )}
      {drawn?.outline.detail && (
        <path
          d={drawn.outline.detail}
          className="cn-canvas-shape-detail pointer-events-none"
        />
      )}
    </svg>
  )
}

/**
 * Keeps words inside a shape. The tracks share the box out as the inset says,
 * so a shape nobody has sized is as big as its words need, and one that has
 * been wraps them.
 */
function CanvasShapeWords({
  inset,
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & { inset?: CanvasInset }) {
  const { left, width, right, top, height, bottom } = getInsetShares(inset)
  // Shares under 1 in all wouldn't fill the box; as hundreds they always do.
  const track = (...shares: number[]) =>
    shares.map((share) => `minmax(0, ${Math.round(share * 100)}fr)`).join(" ")
  return (
    <div
      data-slot="canvas-shape-words"
      className={cn("cn-canvas-shape-words relative grid flex-1", className)}
      style={{
        gridTemplateColumns: track(left, width, right),
        gridTemplateRows: track(top, height, bottom),
        ...style,
      }}
      {...props}
    />
  )
}

/**
 * What a kind looks like when it brings no component: a group for one that
 * holds others, its shape for one with an outline, else a card with its icon,
 * name and ports.
 */
function CanvasKindNode(props: CanvasNodeProps) {
  const node = useCanvasNode()
  const { kit } = useCanvasContext("CanvasKindNode")
  const { type, data } = props
  const definition = kit.nodes.get(type)
  const description = getKindDescription(definition, data)
  if (!definition) return <CanvasUnknownNode {...props} />
  const asked = isSizedByData(definition)
    ? getKindSize(definition, data)
    : undefined
  const { width, height } = { ...props, ...asked }
  const ports = getKindPorts(definition, data)
  const resize = definition.resize && (
    <CanvasNodeResizer
      {...(typeof definition.resize === "object" ? definition.resize : {})}
    />
  )
  if (definition.outline)
    return (
      <CanvasNode variant="shape" style={asked}>
        {resize}
        <CanvasShape
          definition={definition}
          data={data}
          width={width}
          height={height}
        />
        <CanvasShapeWords inset={definition.inset}>
          <CanvasNodeText data={data} className="cn-canvas-shape-text">
            {definition.text ? undefined : node.name}
          </CanvasNodeText>
        </CanvasShapeWords>
        <CanvasPorts ports={ports} />
      </CanvasNode>
    )
  if (definition.container) return <CanvasGroupNode {...props} />
  return (
    <CanvasNode>
      {resize}
      <CanvasNodeHeader>
        {definition.icon && <CanvasNodeIcon>{definition.icon}</CanvasNodeIcon>}
        <CanvasNodeTitle>{node.name}</CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      {description && (
        <CanvasNodeContent>
          <CanvasNodeDescription>{description}</CanvasNodeDescription>
        </CanvasNodeContent>
      )}
      <CanvasNodeFooter />
      <CanvasPorts ports={ports} />
    </CanvasNode>
  )
}

/**
 * A node whose kind no kit knows: a kit is missing, or a newer version saved
 * it. It keeps its place and its connections, and saves back as it came.
 */
function CanvasUnknownNode({ type }: CanvasNodeProps) {
  const node = useCanvasNode()
  const { labels } = useCanvasContext("CanvasUnknownNode")
  return (
    <CanvasNode variant="unknown">
      <CanvasNodeHeader>
        <CanvasNodeTitle>
          {node.name === node.id ? labels.unknownNode : node.name}
        </CanvasNodeTitle>
      </CanvasNodeHeader>
      <CanvasNodeContent>
        <CanvasNodeDescription>
          {labels.unknownNodeDescription(type)}
        </CanvasNodeDescription>
      </CanvasNodeContent>
      {/* One for each line it came with, so none is lost from view. */}
      {[...node.connectedPorts].map((key) => {
        const isSource = key.startsWith("source:")
        const id = key.slice(key.indexOf(":") + 1)
        return (
          <CanvasHandle
            key={key}
            id={id || undefined}
            kind={isSource ? "source" : "target"}
            side={isSource ? "right" : "left"}
          />
        )
      })}
    </CanvasNode>
  )
}

export {
  CANVAS_NODE_TYPES,
  CanvasDefaultNode,
  CanvasGroupNode,
  CanvasHandle,
  CanvasKindNode,
  CanvasNode,
  CanvasNodeContent,
  CanvasNodeDescription,
  CanvasNodeField,
  CanvasNodeFooter,
  CanvasNodeHeader,
  CanvasNodeIcon,
  CanvasNodePart,
  CanvasNodeResizer,
  CanvasNodeStatus,
  CanvasNodeText,
  CanvasNodeTitle,
  CanvasNodeToolbar,
  CanvasNoteNode,
  CanvasPlaceholderNode,
  CanvasPorts,
  CanvasShape,
  CanvasShapeWords,
  useCanvasPortsMoved,
  useHandleState,
  usePortsMoved,
  type CanvasHandleProps,
  type CanvasNodeComponent,
  type CanvasNodeProps,
}
