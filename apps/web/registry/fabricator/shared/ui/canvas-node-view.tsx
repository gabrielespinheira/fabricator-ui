"use client"

// What the engine draws for each node: the component its kind names, and
// around it what a canvas adds to any of them. That's grips to resize, the
// ports a kind declares when its component draws none, a field to rename it
// in when the component shows no name, dots on a shape's sides, and the whole
// node as a place to drop a connection, or to start one with a connector.
import * as React from "react"
import {
  Handle,
  type NodeProps,
  Position,
  useConnection,
  useNode,
  useOptionsStore,
} from "@xyflow/react"
import { cn } from "cn"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { getNodeOutline } from "@/registry/bases/__base__/lib/canvas-anchors"
import {
  type CanvasApi,
  type CanvasHighlight,
  type CanvasState,
} from "@/registry/bases/__base__/lib/canvas-controller"
import {
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  type CanvasNodeProps,
  getKindName,
  getKindPorts,
  isSizedByData,
} from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  type CanvasData,
  type CanvasHandleKind,
  type CanvasNode,
  getPortKey,
} from "@/registry/bases/__base__/lib/canvas-model"
import { getOutlineAnchor } from "@/registry/bases/__base__/lib/canvas-outline"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import {
  type ReadableStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import {
  CanvasContextError,
  CanvasDrawnPartsContext,
  CanvasNodeContext,
  type CanvasNodeState,
  useCanvasContext,
  useCanvasNode,
} from "@/registry/bases/__base__/ui/canvas-context"
import {
  CANVAS_NODE_TYPES,
  CanvasKindNode,
  CanvasNodeField,
  CanvasNodeResizer,
  CanvasPorts,
  useHandleState,
  usePortsMoved,
} from "@/registry/bases/__base__/ui/canvas-node"

// MARK: The connection being dragged

type CanvasConnecting = {
  /** The handle a line is being dragged from. */
  from: {
    nodeId: string
    handleId: string | null
    kind: CanvasHandleKind
  } | null
  /** The edge it already is, when one of its ends is moving. */
  edgeId: string | null
}

const CanvasConnectingContext =
  React.createContext<ReadableStore<CanvasConnecting> | null>(null)

function useConnecting<T>(select: (connecting: CanvasConnecting) => T) {
  const store = React.useContext(CanvasConnectingContext)
  if (!store) throw new CanvasContextError("CanvasNodeView")
  return useTrackedSelector(store, select)
}

/** The handle a line dropped on a node joins: the first that takes it. */
function getDropHandle(
  api: CanvasApi,
  nodeId: string,
  { from, edgeId }: CanvasConnecting
) {
  if (!from) return null
  const kind = from.kind === "source" ? "target" : "source"
  const handles = api
    .getHandles(nodeId)
    .filter((handle) => handle.kind === kind)
  const [first] = handles
  if (!first || handles.length === 1) return first ?? null
  const isTaking = (id: string | null) => {
    const own = { nodeId: from.nodeId, id: from.handleId }
    const other = { nodeId, id }
    const [source, target] =
      from.kind === "source" ? [own, other] : [other, own]
    return api.validate(
      {
        source: source.nodeId,
        sourceHandle: source.id,
        target: target.nodeId,
        targetHandle: target.id,
      },
      { movingEdgeId: edgeId ?? undefined }
    ).isValid
  }
  // One that can't still answers, with its reason.
  return handles.find(({ id }) => isTaking(id)) ?? first
}

/** What React Flow looks for under the pointer while a line is dragged. */
function getHandleAttributes(
  flowId: string,
  nodeId: string,
  id: string | null,
  kind: CanvasHandleKind
) {
  return {
    "data-id": `${flowId}-${nodeId}-${id}-${kind}`,
    "data-nodeid": nodeId,
    "data-handleid": id ?? undefined,
  }
}

const LIVE_HANDLE = "react-flow__handle connectable connectableend nodrag nopan"

// MARK: The whole node takes a connection

/**
 * Lies over a node while a line is dragged, so letting go anywhere on it
 * joins it to the handle that fits. A handle lies above it, for people who
 * mean that one.
 */
function CanvasDropZone({ clip }: { clip?: string }) {
  const { id } = useCanvasNode()
  const isOffered = useConnecting(
    ({ from }) => from !== null && from.nodeId !== id
  )
  return isOffered ? <CanvasOpenDropZone nodeId={id} clip={clip} /> : null
}

function CanvasOpenDropZone({
  nodeId,
  clip,
}: {
  nodeId: string
  clip?: string
}) {
  const { api } = useCanvasContext("CanvasNodeView")
  const flowId = useOptionsStore((state) => state.rfId)
  const from = useConnecting((connecting) => connecting.from)
  const edgeId = useConnecting((connecting) => connecting.edgeId)
  const handle = React.useMemo(
    () => getDropHandle(api, nodeId, { from, edgeId }),
    [api, nodeId, from, edgeId]
  )
  const state = useConnection((connection) => {
    if (!connection.inProgress || connection.toNode?.id !== nodeId) return null
    if (connection.toHandle?.type === connection.fromHandle.type) return null
    return connection.isValid ? "valid" : "invalid"
  })
  if (!handle) return null
  return (
    <div
      aria-hidden
      data-slot="canvas-drop-zone"
      data-state={state ?? undefined}
      data-outlined={clip ? true : undefined}
      data-handlepos={handle.side}
      {...getHandleAttributes(flowId, nodeId, handle.id, handle.kind)}
      className={cn(
        LIVE_HANDLE,
        handle.kind,
        "cn-canvas-drop-zone group/canvas-drop-zone"
      )}
    >
      {/* The corners a shape leaves free take the line too, so a near miss
          still joins. */}
      {clip && (
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <path d={clip} className="cn-canvas-drop-outline" />
        </svg>
      )}
    </div>
  )
}

// MARK: The whole node starts a line

const HANDLE_POSITIONS = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
}

const hasConnector = ({ tool, tools }: CanvasState) =>
  tools.find(({ id }) => id === tool)?.gesture === "line"

// Two presses would join two nodes, and here a press alone does nothing.
const ignoreClick = (event: React.MouseEvent) => event.stopPropagation()

/**
 * Lies over a node while a connector is the tool, so a drag that starts
 * anywhere on it draws a line: out of its first source handle, or for a shape
 * from the side that faces the other end. Its own handles lie above.
 */
function CanvasLineStart({
  isOutlined,
  clip,
}: {
  isOutlined: boolean
  clip?: string
}) {
  const node = useCanvasNode()
  const { api, store } = useCanvasContext("CanvasNodeView")
  const isOffered = useCanvasValue({ store }, hasConnector)
  if (!isOffered || !node.isConnectable) return null
  const handle = isOutlined
    ? { id: null, side: "right" as const }
    : api.getHandles(node.id).find(({ kind }) => kind === "source")
  if (!handle) return null
  return (
    <Handle
      type="source"
      id={handle.id}
      position={HANDLE_POSITIONS[handle.side]}
      isConnectableEnd={false}
      aria-hidden
      data-slot="canvas-line-start"
      onClick={ignoreClick}
      className="cn-canvas-line-start"
      style={clip ? { clipPath: `path("${clip}")` } : undefined}
    />
  )
}

// MARK: Shapes, which take a line anywhere on their edge

const SIDES = ["top", "right", "bottom", "left"] as const

/**
 * What React Flow joins a line to when its end is free to slide along a
 * shape. It takes the first of each kind, so these come before anything the
 * shape draws, and nobody sees them.
 */
function CanvasFreeEnds() {
  const { id } = useCanvasNode()
  const flowId = useOptionsStore((state) => state.rfId)
  return (["source", "target"] as const).map((kind) => (
    <div
      key={kind}
      aria-hidden
      data-handlepos={kind === "source" ? Position.Right : Position.Left}
      {...getHandleAttributes(flowId, id, null, kind)}
      className={cn(
        kind,
        "pointer-events-none invisible absolute top-1/2 left-1/2 size-px"
      )}
    />
  ))
}

type CanvasOutlineProps = {
  definition: CanvasNodeDefinition
  data: CanvasData
  width: number
  height: number
}

/** A dot on each side: a line from or to one keeps to that side. */
function CanvasSides({ definition, data, width, height }: CanvasOutlineProps) {
  const node = useCanvasNode()
  const { isEditable } = useCanvasContext("CanvasNodeView")
  const flowId = useOptionsStore((state) => state.rfId)
  const takesLine = useConnecting(
    ({ from }) => from?.kind === "source" && from.nodeId !== node.id
  )
  const polygon = getNodeOutline(definition, data, { width, height })?.polygon
  const box = { x: 0, y: 0, width, height }
  return SIDES.map((side) => {
    const position = HANDLE_POSITIONS[side]
    const { x, y } = getOutlineAnchor(polygon, box, side)
    const style = {
      top: y,
      left: x,
      right: "auto",
      bottom: "auto",
      transform: "translate(-50%, -50%)",
    }
    return (
      <React.Fragment key={side}>
        <CanvasSideDot
          side={side}
          position={position}
          isConnectable={isEditable && node.isConnectable}
          style={style}
        />
        <div
          aria-hidden
          data-handlepos={position}
          {...getHandleAttributes(flowId, node.id, side, "target")}
          className={cn(
            "target cn-canvas-side-target absolute",
            takesLine
              ? cn(LIVE_HANDLE, "pointer-events-auto")
              : "pointer-events-none"
          )}
          style={style}
        />
      </React.Fragment>
    )
  })
}

function CanvasSideDot({
  side,
  position,
  isConnectable,
  style,
}: {
  side: (typeof SIDES)[number]
  position: Position
  isConnectable: boolean
  style: React.CSSProperties
}) {
  const node = useCanvasNode()
  const state = useHandleState(node.id, "source", side)
  return (
    <Handle
      type="source"
      id={side}
      position={position}
      isConnectable={isConnectable}
      aria-hidden
      data-slot="canvas-side"
      data-side={side}
      data-state={state ?? undefined}
      data-selected={node.isSelected || undefined}
      data-connectable={isConnectable || undefined}
      className="cn-canvas-side group/canvas-side"
      style={style}
    >
      <span
        data-slot="canvas-handle-dot"
        className="cn-canvas-side-dot pointer-events-none block"
      />
    </Handle>
  )
}

// MARK: The node

/**
 * Focus goes to the canvas when the node that had it leaves, as an undo can
 * make it, so the next key still reaches the canvas.
 */
function useFocusHandback(id: string, api: CanvasApi) {
  React.useLayoutEffect(
    () => () => {
      const frame = document.activeElement?.closest<HTMLElement>(
        "[data-slot=canvas-node]"
      )
      if (frame?.dataset.nodeId !== id) return
      queueMicrotask(() => {
        if (document.activeElement === document.body) api.focus()
      })
    },
    [id, api]
  )
}

const NOTHING_DRAWN = { handles: 0, fields: 0 }

/** Which parts to add because a node's component draws none of its own. */
function useMissingParts(hasPorts: boolean, isEditing: boolean) {
  const drawn = React.useRef({ ...NOTHING_DRAWN })
  const [missing, setMissing] = React.useState({ ports: false, field: false })
  // After every render: the component's own parts have counted themselves in
  // by then, and any render of it may have drawn others.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    const ports = hasPorts && drawn.current.handles === 0
    const field = isEditing && drawn.current.fields === 0
    if (missing.ports !== ports || missing.field !== field)
      setMissing({ ports, field })
  })
  return { drawn, missing }
}

/** The kind's component, which draws again only when something it's given changes. */
const CanvasNodeBody = React.memo(function CanvasNodeBody({
  component: Component,
  ...props
}: CanvasNodeProps & { component: CanvasNodeComponent }) {
  return <Component {...props} />
})

const NO_PORTS: ReadonlySet<string> = new Set()
const BUILT_IN = new Map<string, CanvasNodeComponent>(
  Object.entries(CANVAS_NODE_TYPES)
)

function CanvasNodeRenderer({
  id,
  type,
  data,
  selected,
  dragging,
  isConnectable,
  width,
  height,
}: NodeProps) {
  const { api, kit, store } = useCanvasContext("CanvasNodeView")
  useFocusHandback(id, api)
  // Status, colour and the rest are the canvas's own fields, read off the node.
  const node = useNode<CanvasNode>(id)
  const subscribe = React.useCallback(
    (onChange: () => void) => api.subscribeToNode(id, onChange),
    [api, id]
  )
  const getMeta = () => api.getNodeMeta(id)
  const meta = React.useSyncExternalStore(subscribe, getMeta, getMeta)
  const { mark, isCurrent, highlight, editing, isReceiving } = useCanvasValue(
    { store },
    (state) => ({
      mark: state.draft?.marks.get(id),
      isCurrent: state.draft?.currentIds?.has(id) ?? false,
      highlight: state.highlights.get(id),
      editing: state.editing?.nodeId === id ? state.editing : null,
      isReceiving: state.dropTarget === id,
    })
  )

  const definition = kit.nodes.get(type)
  const { status, result, color } = node ?? {}
  const invalid = node?.invalid ?? meta?.issue
  const isLocked = node?.locked === true
  const isCollapsed = node?.collapsed === true
  const isSized = node?.width !== undefined || isSizedByData(definition)
  // A proposal isn't in the graph yet, so it's named from what's drawn.
  const name =
    node && (mark || !meta) ? getKindName(node, definition) : (meta?.name ?? id)
  const description = meta?.description ?? ""
  const isPending = meta?.isPending ?? false
  const connectedPorts = meta?.connectedPorts ?? NO_PORTS
  const state = React.useMemo<CanvasNodeState>(
    () => ({
      id,
      name,
      description,
      status,
      result,
      color,
      invalid,
      isSelected: selected,
      isDragging: dragging,
      isPending,
      isConnectable,
      isLocked,
      isCollapsed,
      isSized,
      isReceiving,
      mark,
      isCurrent,
      connectedPorts,
    }),
    [
      id,
      name,
      description,
      status,
      result,
      color,
      invalid,
      selected,
      dragging,
      isPending,
      isConnectable,
      isLocked,
      isCollapsed,
      isSized,
      isReceiving,
      mark,
      isCurrent,
      connectedPorts,
    ]
  )

  const component =
    definition?.component ?? BUILT_IN.get(type) ?? CanvasKindNode
  const ports = getKindPorts(definition, data)
  const isOwn = definition?.component !== undefined
  const { drawn, missing } = useMissingParts(
    isOwn && ports.length > 0,
    editing !== null
  )
  // A row moved in a table takes its lines along, though the table's size stays.
  usePortsMoved(id, ports.map((port) => getPortKey(port.kind, port.id)).join())
  const isOutlined = definition?.anchors === "outline"
  const isOpen = Boolean(definition?.container) && !isCollapsed
  const outline = getNodeOutline(definition, data, {
    width: width ?? 0,
    height: height ?? 0,
  })?.outline
  const clip = outline ? (outline.hit ?? outline.path) : undefined

  return (
    <CanvasNodeContext value={state}>
      {isOutlined && <CanvasFreeEnds />}
      <CanvasDrawnPartsContext value={drawn}>
        <CanvasNodeBody
          component={component}
          id={id}
          type={type}
          data={data}
          selected={selected}
          dragging={dragging}
          isConnectable={isConnectable}
          status={status}
          invalid={invalid}
          width={width}
          height={height}
        />
      </CanvasDrawnPartsContext>
      {isOwn && definition.resize && (
        <CanvasNodeResizer
          {...(typeof definition.resize === "object" ? definition.resize : {})}
        />
      )}
      {missing.ports && <CanvasPorts ports={ports} />}
      {isOutlined && (
        <CanvasSides
          definition={definition}
          data={data}
          width={width ?? 0}
          height={height ?? 0}
        />
      )}
      {missing.field && editing && (
        <div
          data-slot="canvas-node-rename"
          className="cn-canvas-node-rename absolute inset-x-0"
        >
          <CanvasNodeField editing={editing} />
        </div>
      )}
      {highlight && <CanvasNodeHighlight {...highlight} />}
      {!isOpen && !mark && definition?.anchors !== "none" && (
        <>
          <CanvasLineStart isOutlined={isOutlined} clip={clip} />
          <CanvasDropZone clip={clip} />
        </>
      )}
    </CanvasNodeContext>
  )
}

/** The ring of someone else's selection, with their name on it. */
function CanvasNodeHighlight({ color, label }: CanvasHighlight) {
  return (
    <span
      data-slot="canvas-node-highlight"
      className="cn-canvas-node-highlight pointer-events-none absolute"
      style={getPaletteVariables(color)}
    >
      <span className="cn-canvas-node-highlight-label absolute max-w-full truncate">
        {label}
      </span>
    </span>
  )
}

const CanvasNodeView = React.memo(CanvasNodeRenderer)

export { CanvasConnectingContext, CanvasNodeView, type CanvasConnecting }
