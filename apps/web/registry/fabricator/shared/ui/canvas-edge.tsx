"use client"

// Canvas edges: one renderer for every kind of line, drawn from the shared
// drawing so React Native and the exports draw the same one. It adds what a
// person can do to a line: words along it, a button that puts a node on it,
// grips that move its ends and grips that bend it. Also the line drawn while
// a connection is dragged.
//
// EdgeLabelRenderer and the node and edge stores come from React Flow.
import * as React from "react"
import {
  type ConnectionLineComponentProps,
  EdgeLabelRenderer,
  type EdgeProps,
  type InternalNode,
  useEdge,
  useReactFlowStoreApi,
} from "@xyflow/react"
import { cn } from "cn"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { getEdgeAnchor } from "@/registry/bases/__base__/lib/canvas-anchors"
import {
  type CanvasBentLine,
  type CanvasEdgeBend,
  getBentWaypoints,
  getEdgeBends,
  getUnbentWaypoints,
} from "@/registry/bases/__base__/lib/canvas-edge-bends"
import {
  type CanvasEdgeAnchor,
  type CanvasEdgeDrawing,
  type CanvasEdgeTip,
  getEdgeDashes,
  getEdgeLabels,
  getEdgeMarkers,
  getEdgeWidth,
  getFacingSides,
} from "@/registry/bases/__base__/lib/canvas-edge-model"
import { type CanvasSide } from "@/registry/bases/__base__/lib/canvas-geometry"
import { getEdgeRoute } from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  getLookLine,
  getLookMarker,
} from "@/registry/bases/__base__/lib/canvas-look"
import {
  type CanvasData,
  type CanvasEdge as CanvasEdgeRecord,
  type CanvasEdgeMarker,
  type CanvasHandleKind,
  type CanvasPosition,
  type CanvasRect,
} from "@/registry/bases/__base__/lib/canvas-model"
import { type CanvasRouteIndex } from "@/registry/bases/__base__/lib/canvas-route-index"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import {
  type ReadableStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import {
  CanvasContextError,
  useCanvasContext,
} from "@/registry/bases/__base__/ui/canvas-context"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: What the engine gives its edges

type CanvasEdgeState = {
  /** Places among the edges between the same two nodes. */
  lanes: ReadonlyMap<string, number>
  /** The edge whose end is being dragged. */
  movingId: string | null
  /** Shows every edge's insert button, not only the one pointed at. */
  showsInsert: boolean
}

type CanvasEdgeSetup = {
  routes: CanvasRouteIndex
  state: ReadableStore<CanvasEdgeState>
  /** Hands over a way to end a drag early, for Escape; returns how to take it back. */
  startGesture: (cancel: () => void) => () => void
}

const CanvasEdgeContext = React.createContext<CanvasEdgeSetup | null>(null)

function useEdgeSetup(part: string) {
  const setup = React.useContext(CanvasEdgeContext)
  if (!setup) throw new CanvasContextError(part)
  return setup
}

/** The edges behind React Flow's copies of them. */
const originals = new WeakMap<object, CanvasEdgeRecord>()

type CanvasEngineEdge = CanvasEdgeRecord & {
  domAttributes?: { "aria-hidden": boolean }
}

/**
 * An edge as React Flow takes it. An end on a shape names no handle, because
 * React Flow leaves out a line whose handle it can't find; the run's dashes
 * are ours, so its own stay off; and screen readers hear a node's
 * connections on the node, not one line at a time by id. One the app draws
 * itself keeps the rest of its fields.
 */
function toEngineEdge(
  edge: CanvasEdgeRecord,
  {
    isSourceFree,
    isTargetFree,
    isOwn,
  }: { isSourceFree: boolean; isTargetFree: boolean; isOwn: boolean }
): CanvasEngineEdge {
  const copy: CanvasEngineEdge = {
    ...edge,
    ...(isOwn ? {} : { animated: false }),
    domAttributes: { "aria-hidden": true },
    ...(isSourceFree ? { sourceHandle: null } : {}),
    ...(isTargetFree ? { targetHandle: null } : {}),
  }
  originals.set(copy, edge)
  return copy
}

/**
 * The app's own edge behind the one React Flow holds. One it made itself, as
 * its `updateEdge` does, gets back from `known` what the copy left out.
 */
function toOwnEdge(
  edge: CanvasEngineEdge,
  known?: CanvasEdgeRecord
): CanvasEdgeRecord {
  const own = originals.get(edge)
  if (own || !known) return own ?? edge
  const { domAttributes: _attributes, ...item } = edge
  return {
    ...item,
    animated: item.animated || known.animated,
    sourceHandle: item.sourceHandle ?? known.sourceHandle,
    targetHandle: item.targetHandle ?? known.targetHandle,
  }
}

// MARK: Where a line meets its nodes

/** What React Flow lifts a selected line by; its words go as high. */
const SELECTED_LEVEL = 1000

type EdgeEnd = {
  type: string | undefined
  data: CanvasData
  box: CanvasRect
  handle: (CanvasPosition & { side: CanvasSide }) | null
  /** How high its lines are drawn: over the group it's in, or with it. */
  level: number
}

function readEnd(
  node: InternalNode | undefined,
  kind: CanvasHandleKind,
  handleId: string | null | undefined
): EdgeEnd | null {
  if (!node) return null
  const { positionAbsolute, handleBounds } = node.internals
  const handles = handleBounds?.[kind] ?? []
  const found = handleId
    ? handles.find(({ id }) => id === handleId)
    : handles[0]
  return {
    type: node.type,
    data: node.data,
    box: {
      x: positionAbsolute.x,
      y: positionAbsolute.y,
      width: node.measured.width ?? 0,
      height: node.measured.height ?? 0,
    },
    handle: found
      ? {
          x: positionAbsolute.x + found.x + found.width / 2,
          y: positionAbsolute.y + found.y + found.height / 2,
          side: found.position,
        }
      : null,
    level: node.parentId || node.selected ? node.internals.z : 0,
  }
}

function isSameEnd(a: EdgeEnd | null, b: EdgeEnd | null) {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.type === b.type &&
      a.data === b.data &&
      a.level === b.level &&
      a.box.x === b.box.x &&
      a.box.y === b.box.y &&
      a.box.width === b.box.width &&
      a.box.height === b.box.height &&
      a.handle?.x === b.handle?.x &&
      a.handle?.y === b.handle?.y &&
      a.handle?.side === b.handle?.side)
  )
}

/**
 * The two ends of an edge, read from its own nodes only, and the same object
 * until one of them moves: a node's status changing leaves its lines alone.
 */
function useEdgeEnds({
  source,
  target,
  sourceHandle,
  targetHandle,
}: Pick<
  CanvasEdgeRecord,
  "source" | "target" | "sourceHandle" | "targetHandle"
>) {
  const { optionsStore, nodesStore } = useReactFlowStoreApi()
  const last = React.useRef<{
    source: EdgeEnd | null
    target: EdgeEnd | null
  } | null>(null)
  const subscribe = React.useCallback(
    (onChange: () => void) =>
      optionsStore
        .getState()
        .pubSub.subscribeToNodes([source, target], onChange),
    [optionsStore, source, target]
  )
  const getSnapshot = () => {
    const { nodeLookup } = nodesStore.getState()
    const next = {
      source: readEnd(nodeLookup.get(source), "source", sourceHandle),
      target: readEnd(nodeLookup.get(target), "target", targetHandle),
    }
    const previous = last.current
    if (
      previous &&
      isSameEnd(previous.source, next.source) &&
      isSameEnd(previous.target, next.target)
    )
      return previous
    last.current = next
    return next
  }
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** Draws again when the router has something new to say about a line. */
function useRouteUpdates(routes: CanvasRouteIndex, id: string) {
  const subscribe = React.useCallback(
    (onChange: () => void) => routes.subscribe(id, onChange),
    [routes, id]
  )
  const getSnapshot = () => routes.getVersion(id)
  React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

// MARK: The line

/** What an end shows: an arrowhead, a crow's foot, or nothing. */
function CanvasEdgeMark({
  id,
  marker,
  tip,
  width,
}: {
  id: string
  marker: CanvasEdgeMarker
  tip: CanvasEdgeTip
  width: number
}) {
  const { look } = useCanvasContext("CanvasEdge").kit
  return getLookMarker(look, marker, tip, id).map(({ path, fill }) => (
    <path
      key={path}
      d={path}
      data-slot="canvas-edge-marker"
      data-marker={marker}
      data-fill={fill}
      strokeWidth={width}
      className="cn-canvas-edge-marker"
    />
  ))
}

function CanvasEdge({ id, type, label, selected, animated }: EdgeProps) {
  // React Flow draws an edge only while it holds it.
  const held = useEdge<CanvasEdgeRecord>(id)
  if (!held) return null
  const own = toOwnEdge(held)
  // A component of the app's own may hand these on changed.
  const changes: Partial<CanvasEdgeRecord> = {
    ...(type !== undefined && type !== own.type ? { type } : {}),
    ...(typeof label === "string" && label !== own.label
      ? { label, labels: undefined }
      : {}),
  }
  return (
    <CanvasEdgeView
      edge={Object.keys(changes).length > 0 ? { ...own, ...changes } : own}
      isSelected={Boolean(selected)}
      isAnimated={Boolean(animated) || own.animated === true}
    />
  )
}

function CanvasEdgeView({
  edge,
  isSelected,
  isAnimated,
}: {
  edge: CanvasEdgeRecord
  isSelected: boolean
  isAnimated: boolean
}) {
  const { id } = edge
  const { routes, state } = useEdgeSetup("CanvasEdge")
  const canvas = useCanvasContext("CanvasEdge")
  const { api, kit, isEditable } = canvas
  const lane = useTrackedSelector(state, ({ lanes }) => lanes.get(id) ?? 0)
  const isPending = useCanvasValue(canvas, ({ pending }) => pending.has(id))
  const mark = useCanvasValue(canvas, ({ draft }) => draft?.marks.get(id))
  const isCurrent = useCanvasValue(
    canvas,
    ({ draft }) => draft?.currentIds?.has(id) ?? false
  )
  const highlight = useCanvasValue(canvas, ({ highlights }) =>
    highlights.get(id)
  )
  const ends = useEdgeEnds(edge)
  useRouteUpdates(routes, id)
  const [isNear, setNear] = React.useState(false)
  const [bent, setBent] = React.useState<CanvasPosition[] | null>(null)
  if (!ends.source || !ends.target) return null

  const source = {
    id: edge.source,
    anchor: getEdgeAnchor(
      api.getKind(ends.source.type),
      ends.source.data,
      ends.source.box,
      edge.sourceHandle,
      ends.source.handle
    ),
  }
  const target = {
    id: edge.target,
    anchor: getEdgeAnchor(
      api.getKind(ends.target.type),
      ends.target.data,
      ends.target.box,
      edge.targetHandle,
      ends.target.handle
    ),
  }
  const route = getEdgeRoute(kit, edge.type)
  const markers = getEdgeMarkers(edge)
  const options = {
    type: route,
    startMarker: markers.start,
    endMarker: markers.end,
    lane,
  }
  const waypoints = bent ?? edge.waypoints
  const drawing = routes.draw(id, source, target, { ...options, waypoints })
  const definition = edge.type ? kit.edges.get(edge.type) : undefined
  const Component = definition?.component
  const width = getEdgeWidth(edge.line)
  const dashes = getEdgeDashes(edge.line)
  const color = edge.line?.color
  const isRunning = isAnimated || edge.state === "flowing"
  const canChange = isEditable && !mark

  const attributes = {
    "data-selected": isSelected || undefined,
    "data-animated": isAnimated || undefined,
    "data-pending": isPending || undefined,
    "data-state": edge.state ?? "idle",
    "data-mark": mark,
    "data-current": isCurrent || undefined,
  }

  return (
    <g
      data-slot="canvas-edge-line"
      data-colored={color ? true : undefined}
      data-look={kit.look?.name}
      {...attributes}
      onPointerEnter={() => setNear(true)}
      onPointerLeave={() => setNear(false)}
      onClick={mark ? () => canvas.store.get().draft?.onPick?.(id) : undefined}
      className="cn-canvas-edge-line cn-canvas-edge-ink group/canvas-edge"
      style={color ? getPaletteVariables(color) : undefined}
    >
      {highlight && (
        <path
          d={drawing.path}
          data-slot="canvas-edge-highlight"
          className="cn-canvas-edge-highlight"
          style={getPaletteVariables(highlight.color)}
        />
      )}
      {Component ? (
        <Component edge={edge} drawing={drawing} isSelected={isSelected} />
      ) : (
        <>
          <path
            d={getLookLine(
              kit.look,
              drawing.path,
              id,
              isRunning ||
                mark === "added" ||
                mark === "removed" ||
                Boolean(dashes)
            )}
            data-slot="canvas-edge"
            {...attributes}
            strokeWidth={width}
            strokeDasharray={dashes}
            className="cn-canvas-edge"
          />
          <CanvasEdgeMark
            id={`${id}-start`}
            marker={markers.start}
            tip={drawing.start}
            width={width}
          />
          <CanvasEdgeMark
            id={`${id}-end`}
            marker={markers.end}
            tip={drawing.end}
            width={width}
          />
        </>
      )}
      <path d={drawing.path} className="cn-canvas-edge-hit fill-none" />
      <CanvasEdgeWords
        edge={edge}
        drawing={drawing}
        level={
          (edge.zIndex ?? 0) +
          (isSelected ? SELECTED_LEVEL : 0) +
          Math.max(ends.source.level, ends.target.level)
        }
        isSelected={isSelected}
        isNear={isNear}
        canChange={canChange}
      />
      {canChange && edge.reconnectable !== false && (
        <CanvasEdgeGrips drawing={drawing} />
      )}
      {canChange && isSelected && !Component && (
        <CanvasEdgeBends
          edgeId={id}
          line={{ type: route, drawing, waypoints: waypoints ?? [] }}
          onBend={setBent}
          onSave={(next) =>
            api.updateEdge(id, {
              waypoints: next.length > 0 ? next : undefined,
            })
          }
          getPruned={(next) =>
            routes.prune(source, target, { ...options, waypoints: next })
          }
        />
      )}
    </g>
  )
}

// MARK: Along the line

function getCentredAt({ x, y }: CanvasPosition) {
  return { transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }
}

/** The words on a line, and the button that puts a node there. */
function CanvasEdgeWords({
  edge,
  drawing,
  level,
  isSelected,
  isNear,
  canChange,
}: {
  edge: CanvasEdgeRecord
  drawing: CanvasEdgeDrawing
  /** Where the line is drawn; its words go right over it. */
  level: number
  isSelected: boolean
  isNear: boolean
  canChange: boolean
}) {
  const { api, labels, kit } = useCanvasContext("CanvasEdge")
  const { state } = useEdgeSetup("CanvasEdge")
  const showsInsert = useTrackedSelector(state, (value) => value.showsInsert)
  const words = getEdgeLabels(edge)
  const canInsert =
    canChange && (showsInsert || isNear || isSelected) && api.canInsert(edge.id)
  const isBare = !words.start && !words.middle && !words.end && !canInsert
  if (isBare && !isSelected) return null
  return (
    <EdgeLabelRenderer>
      {(["start", "end"] as const).map((end) =>
        words[end] ? (
          <span
            key={end}
            data-slot="canvas-edge-end-label"
            data-end={end}
            data-selected={isSelected || undefined}
            data-look={kit.look?.name}
            className="cn-canvas-edge-end-label cn-canvas-written pointer-events-none absolute whitespace-nowrap"
            style={{
              ...getCentredAt(
                end === "start" ? drawing.startLabel : drawing.endLabel
              ),
              zIndex: level,
            }}
          >
            {words[end]}
          </span>
        ) : null
      )}
      {/* A selected line always has one: its menu and its bar open there. */}
      {(words.middle || canInsert || isSelected) && (
        <div
          data-slot="canvas-edge-label-anchor"
          data-edge-id={edge.id}
          data-selected={isSelected || undefined}
          data-near={isNear || undefined}
          className="nodrag nopan group/canvas-edge-label pointer-events-auto absolute flex items-center"
          style={{ ...getCentredAt(drawing.label), zIndex: level }}
        >
          {words.middle && <CanvasEdgeLabel>{words.middle}</CanvasEdgeLabel>}
          {canInsert && (
            <button
              type="button"
              data-slot="canvas-edge-insert"
              aria-label={labels.insertNode}
              onClick={() =>
                api.openInsert(
                  { edgeId: edge.id },
                  api.canvasToScreen(drawing.label)
                )
              }
              className="cn-canvas-edge-insert flex items-center justify-center"
            >
              <IconPlaceholder
                lucide="PlusIcon"
                tabler="IconPlus"
                hugeicons="PlusSignIcon"
                phosphor="PlusIcon"
                remixicon="RiAddLine"
                aria-hidden
              />
            </button>
          )}
        </div>
      )}
    </EdgeLabelRenderer>
  )
}

function CanvasEdgeLabel({
  className,
  ...props
}: React.ComponentProps<"span">) {
  const { kit } = useCanvasContext("CanvasEdgeLabel")
  return (
    <span
      data-slot="canvas-edge-label"
      data-look={kit.look?.name}
      className={cn(
        "cn-canvas-edge-label cn-canvas-written max-w-48 truncate",
        className
      )}
      {...props}
    />
  )
}

// MARK: Taking hold of a line

/**
 * Where a drag takes an end to another node. React Flow has its own, at the
 * handle rather than the end of the line drawn; these stand in the right
 * place and pass the press on to it.
 */
function CanvasEdgeGrips({ drawing }: { drawing: CanvasEdgeDrawing }) {
  const { start, end } = drawing
  // On a short line the two leave room for each other.
  const most = Math.hypot(end.x - start.x, end.y - start.y) / 3
  return (["source", "target"] as const).map((kind) => {
    const tip = kind === "source" ? start : end
    return (
      <g
        key={kind}
        data-slot="canvas-edge-grip"
        data-end={kind}
        aria-hidden
        className="cn-canvas-edge-grip"
        style={{
          translate: `calc(${tip.dx} * min(var(--canvas-grip-reach), ${most}px)) calc(${tip.dy} * min(var(--canvas-grip-reach), ${most}px))`,
        }}
        onMouseDown={(event) => {
          if (event.button !== 0) return
          startReconnect(event.currentTarget, kind, event)
          event.stopPropagation()
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0]
          if (!touch || event.touches.length > 1) return
          followTouch(event.currentTarget)
          startReconnect(event.currentTarget, kind, touch)
          event.stopPropagation()
        }}
      >
        <circle cx={tip.x} cy={tip.y} r={4} className="cn-canvas-grip-hit" />
        <circle cx={tip.x} cy={tip.y} r={4} className="cn-canvas-grip-dot" />
      </g>
    )
  })
}

type ScreenPoint = { clientX: number; clientY: number }

function startReconnect(
  grip: Element,
  kind: "source" | "target",
  { clientX, clientY }: ScreenPoint
) {
  grip
    .closest(".react-flow__edge")
    ?.querySelector(`.react-flow__edgeupdater-${kind}`)
    ?.dispatchEvent(
      new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX,
        clientY,
      })
    )
}

/**
 * React Flow takes the line away while its end moves, and a touch goes on
 * reporting to the grip it began on, which has gone with it. So the grip
 * passes what it hears on to the document, where React Flow listens.
 */
function followTouch(grip: Element) {
  const host = grip.ownerDocument
  const pass = (name: string) => (event: Event) => {
    const touch = event instanceof TouchEvent && event.changedTouches[0]
    if (!touch) return
    const { clientX, clientY } = touch
    host.dispatchEvent(new MouseEvent(name, { clientX, clientY, button: 0 }))
  }
  const controller = new AbortController()
  const { signal } = controller
  const finish = (event: Event) => {
    pass("mouseup")(event)
    controller.abort()
  }
  grip.addEventListener("touchmove", pass("mousemove"), { signal })
  grip.addEventListener("touchend", finish, { signal })
  grip.addEventListener("touchcancel", finish, { signal })
}

/** Pixels a press moves before it bends a line, so a click only selects. */
const LEAST_BEND = 3

type BendDrag = {
  line: CanvasBentLine
  bend: CanvasEdgeBend
  from: ScreenPoint
  waypoints: CanvasPosition[] | null
  letGo: () => void
}

/**
 * The places a selected line can be bent: a dot on each run or bend. Drag to
 * move it, double-click a bend to take it out.
 */
function CanvasEdgeBends({
  edgeId,
  line,
  onBend,
  onSave,
  getPruned,
}: {
  edgeId: string
  line: CanvasBentLine
  onBend: (waypoints: CanvasPosition[] | null) => void
  onSave: (waypoints: CanvasPosition[]) => void
  getPruned: (waypoints: CanvasPosition[]) => CanvasPosition[]
}) {
  const { api } = useCanvasContext("CanvasEdge")
  const { startGesture } = useEdgeSetup("CanvasEdge")
  const drag = React.useRef<BendDrag | null>(null)
  const pressed = React.useRef<string | null>(null)
  const [isDragging, setDragging] = React.useState(false)
  const bends = getEdgeBends(line)

  const finish = () => {
    const ended = drag.current
    drag.current = null
    ended?.letGo()
    setDragging(false)
    onBend(null)
    return ended
  }

  return (
    <g
      data-slot="canvas-edge-bends"
      data-edge-id={edgeId}
      data-dragging={isDragging || undefined}
      aria-hidden
      className="cn-canvas-edge-bends"
      onPointerDown={(event) => {
        const { target } = event
        const grip =
          target instanceof Element ? target.closest("[data-bend]") : null
        const bend = bends.find(
          ({ key }) => key === grip?.getAttribute("data-bend")
        )
        if (!bend || event.button !== 0 || !event.isPrimary) return
        event.stopPropagation()
        event.currentTarget.setPointerCapture(event.pointerId)
        pressed.current = bend.key
        drag.current = {
          line,
          bend,
          from: { clientX: event.clientX, clientY: event.clientY },
          waypoints: null,
          letGo: startGesture(finish),
        }
      }}
      onPointerMove={(event) => {
        const { current } = drag
        if (!current) return
        const { clientX, clientY } = event
        const { from } = current
        if (
          !current.waypoints &&
          Math.hypot(clientX - from.clientX, clientY - from.clientY) <
            LEAST_BEND
        )
          return
        const before = api.screenToCanvas({ x: from.clientX, y: from.clientY })
        const after = api.screenToCanvas({ x: clientX, y: clientY })
        current.waypoints = getBentWaypoints(current.line, current.bend, {
          x: after.x - before.x,
          y: after.y - before.y,
        })
        setDragging(true)
        onBend(current.waypoints)
      }}
      onPointerUp={() => {
        const ended = finish()
        if (ended?.waypoints) onSave(getPruned(ended.waypoints))
      }}
      onPointerCancel={finish}
      onDoubleClick={(event) => {
        event.stopPropagation()
        const bend = bends.find((one) => one.key === pressed.current)
        if (bend?.isSet) onSave(getUnbentWaypoints(line, bend))
      }}
    >
      {bends.map((bend) => (
        <g
          key={bend.key}
          data-bend={bend.key}
          data-axis={bend.axis}
          data-set={bend.isSet || undefined}
          className="cn-canvas-edge-bend"
        >
          <circle
            cx={bend.x}
            cy={bend.y}
            r={4}
            className="cn-canvas-grip-hit"
          />
          <circle
            cx={bend.x}
            cy={bend.y}
            r={4}
            className="cn-canvas-grip-dot"
          />
        </g>
      ))}
    </g>
  )
}

// MARK: The line being dragged

const OPPOSITE: Record<CanvasSide, CanvasSide> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
}

/** The id the router knows the dragged line by; no edge has it. */
const CONNECTION_ID = "\u0000connection"

/**
 * The line drawn while a connection is dragged, as it'll be once it's made;
 * dashed red over a target it can't take.
 */
function CanvasConnectionLine({
  fromNode,
  fromHandle,
  toNode,
  toHandle,
  toX,
  toY,
  connectionStatus,
}: ConnectionLineComponentProps) {
  const { api, kit } = useCanvasContext("CanvasConnectionLine")
  const { routes, state } = useEdgeSetup("CanvasConnectionLine")
  const movingId = useTrackedSelector(state, (value) => value.movingId)
  useRouteUpdates(routes, CONNECTION_ID)
  const from = readEnd(fromNode, fromHandle.type, fromHandle.id)
  if (!from) return null

  const look: Partial<CanvasEdgeRecord> =
    (movingId ? api.getEdge(movingId) : undefined) ??
    api.getEdgeDefaults({
      source: fromNode.id,
      target: connectionStatus === "valid" ? toNode?.id : undefined,
    })
  const start = getEdgeAnchor(
    api.getKind(from.type),
    from.data,
    from.box,
    fromHandle.id,
    from.handle
  )
  const to =
    connectionStatus === "valid" && toNode && toHandle
      ? readEnd(toNode, toHandle.type, toHandle.id)
      : null
  const pointer = { x: toX, y: toY, width: 0, height: 0 }
  const side =
    start.handle?.side ??
    start.side ??
    getFacingSides(start.box, pointer)[0] ??
    "right"
  const end: CanvasEdgeAnchor = to
    ? getEdgeAnchor(
        api.getKind(to.type),
        to.data,
        to.box,
        toHandle?.id,
        to.handle
      )
    : { box: pointer, handle: { x: toX, y: toY, side: OPPOSITE[side] } }

  // Dragging a line's source end, or out of a target, draws it backwards.
  const isBackwards = fromHandle.type === "target"
  const own = { id: fromNode.id, anchor: start }
  const other = { id: to ? (toNode?.id ?? "") : "", anchor: end }
  const markers = getEdgeMarkers(look)
  const drawing = routes.draw(
    CONNECTION_ID,
    isBackwards ? other : own,
    isBackwards ? own : other,
    {
      type: getEdgeRoute(kit, look.type),
      startMarker: markers.start,
      endMarker: markers.end,
    }
  )
  const width = getEdgeWidth(look.line)
  const tip = isBackwards ? drawing.start : drawing.end
  // Its own kind of handle takes no line, and says nothing about it: a drag
  // that starts beside others would flash red on its way out.
  const isRefused =
    toHandle !== null &&
    toHandle.type !== fromHandle.type &&
    connectionStatus !== "valid"
  return (
    <g
      data-slot="canvas-connection-line"
      data-status={isRefused ? "invalid" : (connectionStatus ?? "none")}
      className="cn-canvas-connection"
    >
      <path
        d={getLookLine(kit.look, drawing.path, CONNECTION_ID)}
        strokeWidth={width}
        className="cn-canvas-connection-line fill-none"
      />
      <CanvasEdgeMark
        id="connection-start"
        marker={markers.start}
        tip={drawing.start}
        width={width}
      />
      <CanvasEdgeMark
        id="connection-end"
        marker={markers.end}
        tip={drawing.end}
        width={width}
      />
      <circle
        cx={to ? tip.x : toX}
        cy={to ? tip.y : toY}
        r={3}
        className="cn-canvas-connection-end"
      />
    </g>
  )
}

export {
  CanvasConnectionLine,
  CanvasEdge,
  CanvasEdgeContext,
  CanvasEdgeLabel,
  readEnd,
  toEngineEdge,
  toOwnEdge,
  useEdgeSetup,
  type CanvasEdgeSetup,
  type CanvasEdgeState,
}
