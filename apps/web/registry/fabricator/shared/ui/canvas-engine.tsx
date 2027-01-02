"use client"

// The Canvas's adapter to React Flow 13. It hands React Flow the graph as it
// should be drawn and the settings for what a person is doing, and turns
// what React Flow reports into calls on the controller. Everything else is
// read from the controller, so nothing passes the graph down to here.
//
// React Flow's own look is never used: its structural stylesheet sits in the
// `base` layer (the item's css) and every colour comes from the `--xy-*`
// variables the style map sets.
import * as React from "react"
import {
  Background,
  BackgroundVariant,
  type Edge,
  type EdgeChangeset,
  type EdgeProps,
  type EdgeTypes,
  type FinalConnectionState,
  MiniMap,
  type MiniMapNodeProps,
  type NodeChangeset,
  type NodeHandle,
  type NodeTypes,
  type OnConnectStart,
  type OnReconnect,
  type Position,
  ReactFlow,
  type ReactFlowProps,
  type ReactFlowStoreApi,
  useConnection,
  useReactFlow,
  useReactFlowStoreApi,
  useViewportStore,
  ViewportPortal,
} from "@xyflow/react"
import { cn } from "cn"

import { useTypingInView } from "@/registry/bases/__base__/hooks/use-canvas"
import {
  type CanvasApi,
  type CanvasMenuTarget,
  isDevelopment,
} from "@/registry/bases/__base__/lib/canvas-controller"
import { createDragSnap } from "@/registry/bases/__base__/lib/canvas-drag"
import {
  getEdgeLanes,
  isRoutedEdge,
} from "@/registry/bases/__base__/lib/canvas-edge-model"
import {
  easeGlide,
  getGlideStart,
  getGlidingNodes,
} from "@/registry/bases/__base__/lib/canvas-glide"
import { type CanvasGuide } from "@/registry/bases/__base__/lib/canvas-guides"
import {
  type CanvasKitRegistry,
  getEdgeRoute,
  isGrowing,
} from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  getKnownSizes,
  getLikelyBoxes,
  getLikelyHandles,
  getLikelySize,
  getNodesInReach,
  sortByDistance,
} from "@/registry/bases/__base__/lib/canvas-measure-model"
import {
  type CanvasConnection,
  type CanvasEdge as CanvasEdgeRecord,
  type CanvasEdgeChange,
  type CanvasHandleKind,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  type CanvasViewport,
  getAbsolutePosition,
  getDescendantIds,
  getNodeSize,
  getReadingOrder,
  indexNodes,
} from "@/registry/bases/__base__/lib/canvas-model"
import { createRouteIndex } from "@/registry/bases/__base__/lib/canvas-route-index"
import {
  createVisibleGraph,
  getDraftGraph,
} from "@/registry/bases/__base__/lib/canvas-structure"
import {
  type CanvasTool,
  isDrawingGesture,
  SELECT_TOOL,
} from "@/registry/bases/__base__/lib/canvas-tool-model"
import { isSideId } from "@/registry/bases/__base__/lib/canvas-validation"
import {
  type CanvasFitOptions,
  type CanvasLevelOfDetail,
  type CanvasPanelBox,
  getLevelOfDetail,
  getMotionDuration,
  getNextZoom,
  getOpeningViewport,
  getViewportForBounds,
  getViewportToReveal,
  getVisibleRect,
} from "@/registry/bases/__base__/lib/canvas-viewport"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import {
  type CanvasTabStop,
  CanvasTabStopContext,
  useCanvasContext,
} from "@/registry/bases/__base__/ui/canvas-context"
import {
  CanvasConnectionLine,
  CanvasEdge,
  CanvasEdgeContext,
  type CanvasEdgeSetup,
  type CanvasEdgeState,
  readEnd,
  toEngineEdge,
  toOwnEdge,
} from "@/registry/bases/__base__/ui/canvas-edge"
import { CanvasGestures } from "@/registry/bases/__base__/ui/canvas-gestures"
import {
  type CanvasConnecting,
  CanvasConnectingContext,
  CanvasNodeView,
} from "@/registry/bases/__base__/ui/canvas-node-view"

// The Canvas's own node and edge types are structural subsets of React
// Flow's, so React Flow is handed them as they are.
type CanvasEngineNode = CanvasNode & {
  initialWidth?: number
  initialHeight?: number
  handles?: NodeHandle[]
  style?: React.CSSProperties
  className?: string
}

type CanvasEdgeComponent = React.FunctionComponent<EdgeProps>

type CanvasPanInput = "scroll" | "drag"

type EngineStores = ReactFlowStoreApi<CanvasEngineNode, CanvasEdgeRecord>

// MARK: The graph as React Flow takes it

/** Every kind of node goes through one component, one no kit knows included. */
const NODE_TYPES = new Proxy<NodeTypes>(
  {},
  { get: (_, type) => (typeof type === "string" ? CanvasNodeView : undefined) }
)

// React Flow draws an edge again each time a node at either end changes in
// any way; ours follow their own nodes.
const CanvasEdgeView = React.memo(CanvasEdge)

function getEdgeTypes(
  own: Record<string, CanvasEdgeComponent> | undefined
): EdgeTypes {
  return new Proxy<EdgeTypes>(
    {},
    {
      get: (_, type) =>
        typeof type === "string" ? (own?.[type] ?? CanvasEdgeView) : undefined,
    }
  )
}

/** A drawn shape takes the pointer itself, not the box around it. */
const DRAWN = { pointerEvents: "none" } as const

function isSameList<TItem>(a: readonly TItem[], b: readonly TItem[]) {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

/** What a node of a kind is to React Flow, besides what it is to the app. */
function getNodeTraits(kit: CanvasKitRegistry, node: CanvasNode) {
  const definition = kit.nodes.get(node.type ?? "default")
  return {
    isHighlight: definition?.isHighlight?.(node.data) ?? false,
    isShape:
      definition?.anchors === "outline" || definition?.anchors === "none",
    // Joined at an outline or not joined at all, such as a stroke of a pen.
    isDrawn:
      definition?.outline !== undefined || definition?.anchors === "none",
    // A height it was given is the least it takes: its words can need more.
    least: isGrowing(definition) ? node.height : undefined,
  }
}

/**
 * The nodes and edges with what only React Flow needs to know, as copies kept
 * for as long as the original lasts, so what didn't change stays still.
 */
function createEngineGraph() {
  const nodeCopies = new WeakMap<
    CanvasNode,
    { key: string; node: CanvasEngineNode }
  >()
  const edgeCopies = new WeakMap<
    CanvasEdgeRecord,
    { key: string; edge: CanvasEdgeRecord }
  >()
  let lastEdges: CanvasEdgeRecord[] = []

  const isOutlined = (kit: CanvasKitRegistry, type: string | undefined) =>
    kit.nodes.get(type ?? "default")?.anchors === "outline"

  return {
    getNodes: (
      nodes: CanvasNode[],
      kit: CanvasKitRegistry,
      canMove: boolean,
      stillId: string | null,
      waiting: ReadonlySet<string>
    ): CanvasEngineNode[] => {
      let hasCopies = false
      const sizes = waiting.size > 0 ? getKnownSizes(nodes) : null
      const next = nodes.map((node) => {
        const { isShape, isDrawn, isHighlight, least } = getNodeTraits(
          kit,
          node
        )
        const isStill =
          Boolean(node.locked) ||
          node.id === stillId ||
          (!canMove && node.draggable)
        const likely =
          sizes && waiting.has(node.id) && !node.measured?.width
            ? getLikelySize(node, kit, sizes)
            : null
        if (
          !isShape &&
          !isHighlight &&
          !isStill &&
          least === undefined &&
          !likely
        )
          return node
        hasCopies = true
        const key = `${isShape}|${isDrawn}|${isHighlight}|${isStill}|${least !== undefined}|${likely ? `${likely.width}x${likely.height}` : ""}`
        const known = nodeCopies.get(node)
        if (known?.key === key) return known.node
        const copy: CanvasEngineNode = {
          ...node,
          // The node's own layer is what blends with the ones under it.
          ...(isHighlight
            ? { className: cn("cn-canvas-highlight group/canvas-item") }
            : isShape
              ? { className: "group/canvas-item" }
              : {}),
          ...(isStill ? { draggable: false } : {}),
          ...(least === undefined
            ? {}
            : { height: undefined, initialHeight: least }),
          // With a size and ports to go by, React Flow can leave it out.
          ...(likely
            ? {
                initialWidth: likely.width,
                initialHeight: likely.height,
                handles: getLikelyHandles(node, kit, likely).map((handle) => ({
                  ...handle,
                  // React Flow's enum names the same four sides.
                  position: handle.position as Position,
                })),
              }
            : {}),
          style: {
            ...(isShape && isDrawn ? DRAWN : {}),
            ...(least === undefined ? {} : { minHeight: least }),
          },
        }
        nodeCopies.set(node, { key, node: copy })
        return copy
      })
      return hasCopies ? next : nodes
    },

    getEdges: (
      edges: CanvasEdgeRecord[],
      nodes: readonly CanvasNode[],
      kit: CanvasKitRegistry,
      ownTypes: Record<string, CanvasEdgeComponent> | undefined
    ): CanvasEdgeRecord[] => {
      const shapes = new Set<string>()
      for (const node of nodes)
        if (isOutlined(kit, node.type)) shapes.add(node.id)
      const isFree = (id: string, handleId: string | null | undefined) =>
        shapes.has(id) && (!handleId || isSideId(handleId))
      const next = edges.map((edge) => {
        const isSourceFree = isFree(edge.source, edge.sourceHandle)
        const isTargetFree = isFree(edge.target, edge.targetHandle)
        const isOwn = Boolean(edge.type && ownTypes?.[edge.type])
        if (isOwn && !isSourceFree && !isTargetFree) return edge
        const key = `${isSourceFree}|${isTargetFree}|${isOwn}`
        const known = edgeCopies.get(edge)
        if (known?.key === key) return known.edge
        const copy = toEngineEdge(edge, { isSourceFree, isTargetFree, isOwn })
        edgeCopies.set(edge, { key, edge: copy })
        return copy
      })
      // Dragging a node changes the nodes on every move and none of these.
      if (!isSameList(lastEdges, next)) lastEdges = next
      return lastEdges
    },
  }
}

/**
 * The app's own node behind one React Flow hands back whole, as it does after
 * a call to its `updateNode`.
 */
function toOwnNode(item: CanvasEngineNode, own: CanvasNode | undefined) {
  const {
    style,
    className: _className,
    initialWidth: _width,
    initialHeight: _height,
    handles: _handles,
    ...node
  } = item
  if (node.draggable === false) node.draggable = own?.draggable
  if (style?.minHeight !== undefined) node.height ??= own?.height
  return node
}

/** How long a port that just came has to be measured. */
const PORT_GRACE = 500

/** Edges whose port their node hasn't drawn. */
function getLooseEdges(
  stores: EngineStores | null,
  edges: readonly CanvasEdgeRecord[]
) {
  const { nodeLookup } = stores?.nodesStore.getState() ?? {}
  const isDrawn = (
    nodeId: string,
    kind: CanvasHandleKind,
    handleId: string | null | undefined
  ) => {
    const bounds = nodeLookup?.get(nodeId)?.internals.handleBounds
    return (
      !handleId || !bounds || bounds[kind]?.some(({ id }) => id === handleId)
    )
  }
  return edges.filter(
    ({ hidden, source, target, sourceHandle, targetHandle }) =>
      !hidden &&
      !(
        isDrawn(source, "source", sourceHandle) &&
        isDrawn(target, "target", targetHandle)
      )
  )
}

/** Reads nodes' sizes off the page again, once they've been drawn. */
function measureNodes(stores: EngineStores | null, ids: readonly string[]) {
  if (!stores) return
  const { domNode, updateNodeInternals } = stores.optionsStore.getState()
  requestAnimationFrame(() => {
    const updates = new Map(
      ids.flatMap((id) => {
        const nodeElement = domNode?.querySelector<HTMLDivElement>(
          `.react-flow__node[data-id="${CSS.escape(id)}"]`
        )
        return nodeElement ? [[id, { id, nodeElement, force: true }]] : []
      })
    )
    updateNodeInternals(updates, { triggerFitView: false })
  })
}

// MARK: Motion

type GlideTravel = {
  from: ReadonlyMap<string, CanvasPosition>
  progress: number
}

type Glides = TrackedStore<{ travel: GlideTravel | null }>

/** How long one of the look's motions takes here, in ms; 0 under reduced motion. */
function readMotion(element: Element | null, role: "move" | "settle") {
  if (!element || isMotionReduced()) return 0
  const style = getComputedStyle(element)
  return getMotionDuration(
    style.getPropertyValue(`--motion-${role}`),
    style.getPropertyValue("--motion-scale")
  )
}

/**
 * The nodes on their way to where the graph has them, each time `glide` goes
 * up. The travel lives in a store, so each frame is drawn in that frame.
 */
function useGlide(
  nodes: CanvasNode[],
  glide: number,
  glides: Glides,
  getElement: () => Element | null
) {
  const travel = useTrackedSelector(glides, (state) => state.travel)
  const shown = React.useMemo(
    () =>
      travel ? getGlidingNodes(nodes, travel.from, travel.progress) : nodes,
    [nodes, travel]
  )
  const last = React.useRef({ glide, shown })
  React.useLayoutEffect(() => {
    const before = last.current
    last.current = { glide, shown }
    if (before.glide === glide) return
    const from = getGlideStart(before.shown, nodes)
    const element = getElement()
    const duration = readMotion(element, "settle")
    if (!from || duration === 0) {
      glides.set({ travel: null })
      return
    }
    last.current = { glide, shown: before.shown }
    glides.set({ travel: { from, progress: 0 } })
    const travelling = glides.get().travel
    let current = travelling
    startFrames(
      {
        write: ({ elapsed }) => {
          // Something newer took over, or a press ended it.
          if (glides.get().travel !== current) return false
          const share = elapsed / duration
          current = share >= 1 ? null : { from, progress: easeGlide(share) }
          glides.set({ travel: current })
          return share < 1
        },
      },
      element
    )
  }, [glide, nodes, shown, glides, getElement])
  return shown
}

// MARK: Measuring a large graph

const NOTHING_WAITS: ReadonlySet<string> = new Set()
/** Few enough that drawing them to measure them fits in an idle moment. */
const MEASURED_AT_ONCE = 24
/** Turns to wait for sizes still on their way: an empty node never has one. */
const MOST_HELD_TURNS = 30

/**
 * Calls back after the next frame, once the page has nothing better to do, so
 * there's always a frame between two turns. Safari has to guess at idle.
 */
function onIdle(run: () => void) {
  let handle = 0
  const canAsk = typeof requestIdleCallback === "function"
  const frame = requestAnimationFrame(() => {
    handle = canAsk
      ? requestIdleCallback(run, { timeout: 500 })
      : window.setTimeout(run, 16)
  })
  return () => {
    cancelAnimationFrame(frame)
    if (canAsk) cancelIdleCallback(handle)
    else window.clearTimeout(handle)
  }
}

/**
 * The nodes that wait to be measured. React Flow draws a node to measure it,
 * so a large graph that opens on a view of its own starts with what that view
 * needs, and the rest are measured from the nearest outwards while the page is
 * idle: an arrangement, a fit and an export need every size.
 */
function useMeasureQueue({
  nodes,
  edges,
  stores,
  isStaged,
}: {
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdgeRecord[]
  stores: React.RefObject<EngineStores | null>
  /** Read once: what is measured at first is measured for good. */
  isStaged: boolean
}) {
  const { api, kit } = useCanvasContext("CanvasEngine")
  const [waiting, setWaiting] = React.useState<ReadonlySet<string>>(() =>
    isStaged
      ? new Set(
          nodes.flatMap(({ id, hidden, measured }) =>
            hidden || measured?.width ? [] : [id]
          )
        )
      : NOTHING_WAITS
  )
  const isWaiting = waiting.size > 0
  const latest = React.useRef({ nodes, edges, waiting })
  React.useLayoutEffect(() => {
    latest.current = { nodes, edges, waiting }
  })

  React.useLayoutEffect(() => {
    if (!isWaiting || !stores.current) return
    const { nodesStore, viewportStore } = stores.current
    let boxed: readonly CanvasNode[] | null = null
    let boxes: ReturnType<typeof getLikelyBoxes> = new Map()
    const getBoxes = () => {
      if (boxed !== latest.current.nodes) {
        boxed = latest.current.nodes
        boxes = getLikelyBoxes(boxed, kit)
      }
      return boxes
    }
    const getView = () => {
      const { width, height, transform } = viewportStore.getState()
      const [x, y, zoom] = transform
      return {
        zoom,
        rect: width ? getVisibleRect({ x, y, zoom }, { width, height }) : null,
      }
    }
    const release = (ids: Iterable<string>) =>
      setWaiting((current) => {
        const next = new Set(current)
        for (const id of ids) next.delete(id)
        return next.size === current.size ? current : next
      })
    const isRouted = ({ type, waypoints }: CanvasEdgeRecord) =>
      isRoutedEdge(
        getEdgeRoute(kit, type ?? api.getEdgeDefaults().type),
        waypoints ?? []
      )
    const releaseInView = () => {
      const { rect, zoom } = getView()
      if (rect)
        release(
          getNodesInReach(
            getBoxes(),
            latest.current.edges,
            rect,
            zoom,
            isRouted
          )
        )
    }
    // What was asked for before shows first.
    const isMeasuring = () => {
      const { nodeLookup } = nodesStore.getState()
      return latest.current.nodes.some(
        ({ id, hidden }) =>
          !hidden &&
          !latest.current.waiting.has(id) &&
          !nodeLookup.get(id)?.measured.width
      )
    }
    let heldTurns = 0
    let cancelTurn = onIdle(function takeTurn() {
      const { rect } = getView()
      if (rect && (!isMeasuring() || ++heldTurns > MOST_HELD_TURNS)) {
        heldTurns = 0
        release(
          sortByDistance([...latest.current.waiting], getBoxes(), rect).slice(
            0,
            MEASURED_AT_ONCE
          )
        )
      }
      cancelTurn = onIdle(takeTurn)
    })
    releaseInView()
    const stop = viewportStore.subscribe(releaseInView)
    return () => {
      cancelTurn()
      stop()
    }
  }, [api, isWaiting, kit, stores])

  return waiting
}

// MARK: Pointers

const COARSE = "(pointer: coarse)"

function subscribeToCoarse(onChange: () => void) {
  const media = window.matchMedia(COARSE)
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

/** Whether the main pointer is a finger. */
function useIsCoarse() {
  return React.useSyncExternalStore(
    subscribeToCoarse,
    () => window.matchMedia(COARSE).matches,
    () => false
  )
}

/** How long a finger rests before the menu opens, and how far it may drift. */
const HOLD = { delay: 500, drift: 10 }

/** What's on the canvas under an element, or null for a panel over it. */
function getMenuTarget(
  element: Element,
  point: CanvasPosition,
  api: CanvasApi
): CanvasMenuTarget | null {
  if (!element.closest(".react-flow__pane")) return null
  const nodeId = element.closest(".react-flow__node")?.getAttribute("data-id")
  if (nodeId && api.getNode(nodeId)) return { kind: "node", point, id: nodeId }
  const edgeId =
    element.closest("[data-edge-id]")?.getAttribute("data-edge-id") ??
    element.closest(".react-flow__edge")?.getAttribute("data-id")
  if (edgeId && api.getEdge(edgeId)) return { kind: "edge", point, id: edgeId }
  if (element.closest(".react-flow__nodesselection"))
    return { kind: "selection", point }
  return { kind: "pane", point, at: api.screenToCanvas(point) }
}

function openMenuAt(element: Element, point: CanvasPosition, api: CanvasApi) {
  const target = getMenuTarget(element, point, api)
  if (!target) return false
  // What the menu acts on is what was pressed, unless it's one of several.
  if (target.kind === "node" && !api.getNode(target.id)?.selected)
    api.select({ nodeIds: [target.id] })
  if (target.kind === "edge" && !api.getEdge(target.id)?.selected)
    api.select({ edgeIds: [target.id] })
  api.openMenu(target)
  return true
}

const TYPING = "input, textarea, select, [contenteditable]"

/**
 * The menu under a right click or a finger that rests, which with a drawing
 * tool draws instead. Phones that send `contextmenu` for a long press open the
 * menu that way. Until the finger lifts, nothing under the menu pans, drags or
 * takes the press for a tap.
 */
function useMenuPress(
  api: CanvasApi,
  { isOff, isDrawing }: { isOff: boolean; isDrawing: boolean }
) {
  const press = React.useRef<{
    x: number
    y: number
    timer: number
    isHeld: boolean
  } | null>(null)

  const end = () => {
    window.clearTimeout(press.current?.timer)
    press.current = null
  }

  const holdStill = (element: Element) => {
    const page = element.ownerDocument
    const controller = new AbortController()
    const options = {
      capture: true,
      passive: false,
      signal: controller.signal,
    }
    const release = (event: Event) => {
      event.preventDefault()
      controller.abort()
      end()
    }
    page.addEventListener(
      "touchmove",
      (event) => {
        event.stopPropagation()
        if (event.cancelable) event.preventDefault()
      },
      options
    )
    page.addEventListener("touchend", release, options)
    page.addEventListener("touchcancel", release, options)
  }

  const open = (element: Element, point: CanvasPosition) => {
    if (!openMenuAt(element, point, api)) return false
    if (press.current) {
      window.clearTimeout(press.current.timer)
      press.current.isHeld = true
      holdStill(element)
    }
    return true
  }

  return {
    onPointerDownCapture: (event: React.PointerEvent) => {
      const { target, clientX: x, clientY: y, pointerType, isPrimary } = event
      const isSecond = press.current !== null
      end()
      if (isOff || isDrawing || isSecond) return
      if (pointerType === "mouse" || !isPrimary) return
      if (!(target instanceof Element) || target.closest(TYPING)) return
      press.current = {
        x,
        y,
        isHeld: false,
        timer: window.setTimeout(() => open(target, { x, y }), HOLD.delay),
      }
    },
    onPointerMoveCapture: (event: React.PointerEvent) => {
      const { current } = press
      if (!current || current.isHeld) return
      const { clientX, clientY } = event
      if (Math.hypot(clientX - current.x, clientY - current.y) > HOLD.drift)
        end()
    },
    onPointerUpCapture: () => {
      if (!press.current?.isHeld) end()
    },
    onPointerCancelCapture: () => {
      if (!press.current?.isHeld) end()
    },
    onContextMenu: (event: React.MouseEvent) => {
      const { target, clientX, clientY } = event
      if (isOff || event.defaultPrevented) return
      if (!(target instanceof Element) || target.closest(TYPING)) return
      if (press.current?.isHeld) event.preventDefault()
      else if (open(target, { x: clientX, y: clientY })) event.preventDefault()
    },
  }
}

function getEventPoint(event: MouseEvent | TouchEvent): CanvasPosition | null {
  if ("clientX" in event) return { x: event.clientX, y: event.clientY }
  const touch = event.changedTouches[0]
  return touch ? { x: touch.clientX, y: touch.clientY } : null
}

/** Whether a point on screen is bare canvas, or the inside of a group. */
function isOpenCanvas({ x, y }: CanvasPosition, api: CanvasApi) {
  const element = document.elementFromPoint(x, y)
  const nodeId = element?.closest(".react-flow__node")?.getAttribute("data-id")
  if (nodeId) return api.isContainer(nodeId)
  return Boolean(element?.closest(".react-flow__pane"))
}

// MARK: Connections

const NOT_CONNECTING: CanvasConnecting = { from: null, edgeId: null }

function toConnection(value: {
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}): CanvasConnection {
  return {
    source: value.source,
    target: value.target,
    sourceHandle: value.sourceHandle ?? null,
    targetHandle: value.targetHandle ?? null,
  }
}

/**
 * A line being dragged, as the graph has it. React Flow isn't told which side
 * of a shape a line keeps to, nor what's inside a collapsed group, so the end
 * that stays is read from the edge itself.
 */
function getDraggedConnection(
  value: Parameters<typeof toConnection>[0],
  { from, edgeId }: CanvasConnecting,
  api: CanvasApi
): CanvasConnection {
  const connection = toConnection(value)
  const edge = edgeId ? api.getEdge(edgeId) : undefined
  if (!edge || !from) return connection
  return from.kind === "source"
    ? {
        ...connection,
        source: edge.source,
        sourceHandle: edge.sourceHandle ?? null,
      }
    : {
        ...connection,
        target: edge.target,
        targetHandle: edge.targetHandle ?? null,
      }
}

/** How much of the view a node fills when a finger on it pans, not moves it. */
const FILLING = 0.25

/**
 * The node a finger pressed that isn't selected and fills the view, such as a
 * phone's screen on a phone. Moving that one instead of the view would leave no
 * room to pan in; once it's selected, it moves.
 */
function getFillingNode(
  { target, pointerType }: React.PointerEvent,
  root: HTMLElement | null,
  api: CanvasApi
): string | null {
  if (pointerType !== "touch" || !(target instanceof Element)) return null
  const element = target.closest(".react-flow__node")
  const id = element?.getAttribute("data-id")
  if (!root || !element || !id || api.getNode(id)?.selected) return null
  const { width, height } = element.getBoundingClientRect()
  const view = root.clientWidth * root.clientHeight
  return width * height > view * FILLING ? id : null
}

/** The connector in use, whose lines the tool makes something of itself. */
function getLineTool(api: CanvasApi): CanvasTool | undefined {
  const { state } = api.getCommandContext()
  const tool = state.tools.find(({ id }) => id === state.tool)
  return tool?.gesture === "line" ? tool : undefined
}

// MARK: The engine

// React Flow takes these as class props; the object form lets the style
// build find and replace the placeholders.
const backgroundPatternClass = {
  className: cn("cn-canvas-background-pattern"),
}.className
const minimapNodeClass = { className: cn("cn-canvas-minimap-node") }.className

const MINIMAP_SIZE = { width: 132, height: 88 }

const BACKGROUNDS = {
  dots: BackgroundVariant.Dots,
  lines: BackgroundVariant.Lines,
  cross: BackgroundVariant.Cross,
} as const

const SELECT_SEVERAL = ["Meta", "Control", "Shift"]
const NO_ATTRIBUTION = { hideAttribution: true }
/** More nodes than this, and only the ones in view are drawn. */
const MOST_DRAWN = 300

type Guides = { lines: readonly CanvasGuide[] }
const NO_GUIDES: Guides = { lines: [] }

const NO_SIZES: ReadonlyMap<string, CanvasSize> = new Map()

/** Everything a canvas keeps between renders, made once. */
function createEngineParts(
  edges: CanvasEdgeRecord[],
  showsInsert: boolean,
  isOpening: boolean
) {
  const routes = createRouteIndex()
  const edgeState = createTrackedStore<CanvasEdgeState>({
    lanes: getEdgeLanes(edges),
    movingId: null,
    showsInsert,
  })
  /** Ends the drag in progress, such as a line being bent. */
  let cancel: (() => void) | null = null
  const setup: CanvasEdgeSetup = {
    routes,
    state: edgeState,
    startGesture: (next) => {
      cancel = next
      return () => {
        if (cancel === next) cancel = null
      }
    },
  }
  return {
    setup,
    edgeState,
    getVisible: createVisibleGraph<CanvasNode, CanvasEdgeRecord>(),
    graph: createEngineGraph(),
    glides: createTrackedStore<{ travel: GlideTravel | null }>({
      travel: null,
    }),
    guides: createTrackedStore<Guides>(NO_GUIDES),
    /** Waiting for its first fit, so nobody sees the view jump to it. */
    opening: createTrackedStore({ isOpening }),
    connecting: createTrackedStore<CanvasConnecting>(NOT_CONNECTING),
    tabStop: createTrackedStore<CanvasTabStop>({ nodeId: null }),
    dragSnap: createDragSnap(),
    cancelGesture: () => {
      const run = cancel
      cancel = null
      run?.()
      return run !== null
    },
  }
}

type EngineParts = ReturnType<typeof createEngineParts>

type CanvasEngineProps = {
  canvasId: string
  panOn: CanvasPanInput
  edgeTypes?: Record<string, CanvasEdgeComponent>
  background: "dots" | "lines" | "cross" | "none"
  guides: boolean
  /** Fits when it opens; not when the app gives the view to start from. */
  fitView?: boolean | CanvasFitOptions
  minZoom: number
  maxZoom: number
  viewport?: CanvasViewport
  defaultViewport?: CanvasViewport
  onViewportChange?: (viewport: CanvasViewport) => void
  onViewportChangeEnd?: (viewport: CanvasViewport) => void
  onLevelOfDetail: (level: CanvasLevelOfDetail) => void
  /** Passed to React Flow as is; web only. */
  reactFlow?: Partial<ReactFlowProps<CanvasNode, CanvasEdgeRecord>>
  children?: React.ReactNode
}

function CanvasEngine({
  canvasId,
  panOn,
  edgeTypes,
  background,
  guides: hasGuides,
  fitView,
  minZoom,
  maxZoom,
  viewport,
  defaultViewport,
  onViewportChange,
  onViewportChangeEnd,
  onLevelOfDetail,
  reactFlow,
  children,
}: CanvasEngineProps) {
  const {
    api,
    kit,
    nodes,
    edges,
    draft,
    glide,
    mode,
    isEditable,
    isDisabled,
    tool,
    tools,
    gridSize,
    snapToGrid,
    hasOwnInsert,
    store,
  } = useCanvasContext("CanvasEngine")
  useTypingInView({ api, store })
  const isCoarse = useIsCoarse()
  // A finger can't point at a line to find its button. A canvas that is drawn
  // on shows it once the line is selected, clear of the drawing.
  const showsEveryInsert = hasOwnInsert || (isCoarse && tools.length === 0)
  const fitsAtFirst = fitView ?? defaultViewport === undefined
  const [parts] = React.useState(() =>
    createEngineParts(
      edges,
      showsEveryInsert,
      fitsAtFirst !== false && nodes.some((node) => !node.hidden)
    )
  )
  const { setup, edgeState, connecting, guides, dragSnap, glides } = parts
  const root = React.useRef<HTMLDivElement>(null)
  const getRoot = React.useCallback(() => root.current, [])
  const stores = React.useRef<EngineStores | null>(null)
  const looseCheck = React.useRef(0)
  const isOpening = useTrackedSelector(
    parts.opening,
    (state) => state.isOpening
  )
  const [isActive, setActive] = React.useState(false)
  const [isNear, setNear] = React.useState(false)
  const [isTouch, setTouch] = React.useState(false)
  const [stillId, setStillId] = React.useState<string | null>(null)
  // Where the pointer went down, and how far it had gone when a drag began.
  const pressedAt = React.useRef({ x: 0, y: 0 })
  const lead = React.useRef<{ x: number; y: number } | undefined>(undefined)
  // Escape let go of a drag or a line; what React Flow still says of it until
  // the pointer lifts is ignored.
  const isLetGo = React.useRef({ drag: false, line: false })

  const isStatic = mode === "static"
  const activeTool = tools.find(({ id }) => id === tool)
  const isHand = activeTool?.gesture === "pan"
  const isDrawing =
    isDrawingGesture(activeTool?.gesture) &&
    (isEditable || activeTool?.mode === "any")
  const isScrollPan = mode === "edit" && panOn === "scroll" && !isHand
  const canMove = isEditable && !isHand && !isDrawing
  const canConnect =
    isEditable && !isHand && (!isDrawing || activeTool?.gesture === "line")
  // In view mode the page scrolls past the canvas until it's clicked or
  // focused; then the wheel zooms it.
  const capturesWheel = mode === "edit" || (mode === "view" && isActive)

  // MARK: What to draw

  // A proposal's new nodes aren't in the graph, which keeps the others' sizes.
  const [draftSizes, setDraftSizes] = React.useState(NO_SIZES)
  const drawn = React.useMemo(() => {
    const visible = parts.getVisible(nodes, edges)
    if (!draft) return visible
    const graph = getDraftGraph(visible.nodes, visible.edges, draft)
    return {
      ...graph,
      nodes: graph.nodes.map((node) => {
        const measured = node.measured ?? draftSizes.get(node.id)
        return measured === node.measured ? node : { ...node, measured }
      }),
    }
  }, [parts, nodes, edges, draft, draftSizes])
  const shownNodes = useGlide(drawn.nodes, glide, glides, getRoot)
  const waiting = useMeasureQueue({
    nodes: drawn.nodes,
    edges: drawn.edges,
    stores,
    // A fit needs every size first, and a picture of a graph always fits.
    isStaged:
      fitsAtFirst === false && !isStatic && drawn.nodes.length > MOST_DRAWN,
  })
  const engineNodes = React.useMemo(
    () => parts.graph.getNodes(shownNodes, kit, canMove, stillId, waiting),
    [parts, shownNodes, kit, canMove, stillId, waiting]
  )
  const engineEdges = React.useMemo(
    () => parts.graph.getEdges(drawn.edges, drawn.nodes, kit, edgeTypes),
    [parts, drawn, kit, edgeTypes]
  )
  const engineEdgeTypes = React.useMemo(
    () => getEdgeTypes(edgeTypes),
    [edgeTypes]
  )

  React.useLayoutEffect(() => {
    edgeState.set({
      ...edgeState.get(),
      lanes: getEdgeLanes(drawn.edges),
      showsInsert: showsEveryInsert,
    })
  }, [edgeState, drawn.edges, showsEveryInsert])

  // MARK: What React Flow reports

  // Set once a person pans, zooms or drags; until then the view keeps its fit.
  const hasMoved = React.useRef(false)
  // The latest settings, for callbacks that keep one identity.
  const latest = React.useRef({ hasGuides, grid: 0 })
  React.useLayoutEffect(() => {
    latest.current = { hasGuides, grid: snapToGrid ? gridSize : 0 }
  })

  const onNodesChange = React.useCallback(
    (changeset: NodeChangeset<CanvasEngineNode>) => {
      const changes = changeset.toArray().map((change): CanvasNodeChange =>
        change.type === "replace"
          ? {
              ...change,
              item: toOwnNode(change.item, api.getNode(change.id)),
            }
          : change
      )
      const sizes = changes.flatMap((change) =>
        change.type === "dimensions" &&
        change.dimensions &&
        !api.getNode(change.id)
          ? [[change.id, change.dimensions] as const]
          : []
      )
      if (sizes.length > 0)
        setDraftSizes((current) => new Map([...current, ...sizes]))

      const isEnding = changes.some(
        (change) => change.type === "position" && change.dragging === false
      )
      const flow = stores.current?.viewportStore.getState()
      const isDrag =
        !isLetGo.current.drag &&
        changes.some(
          (change) =>
            change.type === "position" && change.dragging !== undefined
        )
      if (!flow || !isDrag) {
        api.applyNodeChanges(changes)
        const resized = changes.flatMap((change) =>
          change.type === "dimensions" &&
          change.resizing !== undefined &&
          isGrowing(api.getKind(api.getNode(change.id)?.type))
            ? [change.id]
            : []
        )
        // Its words may have needed more than the size it was dragged to.
        if (resized.length > 0) measureNodes(stores.current, resized)
      } else {
        hasMoved.current = true
        const [x, y, zoom] = flow.transform
        const snapped = dragSnap.snap(changes, {
          nodes: api.getNodes(),
          zoom,
          view: getVisibleRect({ x, y, zoom }, flow),
          grid: latest.current.grid,
          hasGuides: latest.current.hasGuides,
          lead: lead.current,
        })
        guides.set(
          snapped.guides.length > 0 ? { lines: snapped.guides } : NO_GUIDES
        )
        api.applyNodeChanges(snapped.changes)
      }
      if (!isEnding) return
      isLetGo.current.drag = false
      lead.current = undefined
      dragSnap.end()
      guides.set(NO_GUIDES)
    },
    [api, dragSnap, guides]
  )

  // React Flow drags from where the pointer is once it has moved enough, so a
  // node would trail it by that much, most of all by touch.
  const onNodeDragStart = React.useCallback(
    (event: MouseEvent | TouchEvent) => {
      const point = "touches" in event ? event.touches[0] : event
      const { zoom } = api.getViewport()
      lead.current = point && {
        x: (point.clientX - pressedAt.current.x) / zoom,
        y: (point.clientY - pressedAt.current.y) / zoom,
      }
    },
    [api]
  )

  const onEdgesChange = React.useCallback(
    (changeset: EdgeChangeset<CanvasEdgeRecord>) => {
      api.applyEdgeChanges(
        changeset.toArray().map((change): CanvasEdgeChange =>
          change.type === "replace"
            ? {
                ...change,
                item: toOwnEdge(change.item, api.getEdge(change.id)),
              }
            : change
        )
      )
    },
    [api]
  )

  const isValidConnection = React.useCallback(
    (value: CanvasConnection | Edge) => {
      const state = connecting.get()
      return api.validate(getDraggedConnection(value, state, api), {
        movingEdgeId: state.edgeId ?? undefined,
      }).isValid
    },
    [api, connecting]
  )

  // Where the press that draws a line landed, which a handle as large as its
  // node doesn't say.
  const lineStart = React.useRef<CanvasPosition | null>(null)
  const onConnectStart = React.useCallback<OnConnectStart>(
    (event, { nodeId, handleId, handleType }) => {
      isLetGo.current.line = false
      const pressed = getEventPoint(event)
      lineStart.current = pressed && api.screenToCanvas(pressed)
      if (!nodeId || !handleType) return
      connecting.set({
        from: { nodeId, handleId: handleId ?? null, kind: handleType },
        edgeId: edgeState.get().movingId,
      })
    },
    [api, connecting, edgeState]
  )

  const onConnect = React.useCallback(
    (value: CanvasConnection) => {
      if (isLetGo.current.line) return
      const connection = toConnection(value)
      const line = stores.current?.connectionStore.getState().connection
      if (!line?.inProgress || !getLineTool(api)) {
        api.connect(connection)
        return
      }
      const isForwards = line.fromHandle.type === "source"
      const start = lineStart.current ?? line.from
      api.commitTool({
        from: {
          point: isForwards ? start : line.to,
          nodeId: connection.source,
          handleId: connection.sourceHandle,
          kind: "source",
        },
        to: {
          point: isForwards ? line.to : start,
          nodeId: connection.target,
          handleId: connection.targetHandle,
          kind: "target",
        },
      })
    },
    [api]
  )

  const onReconnectStart = React.useCallback(
    (_event: React.MouseEvent, edge: CanvasEdgeRecord) => {
      edgeState.set({ ...edgeState.get(), movingId: edge.id })
    },
    [edgeState]
  )

  const onReconnect = React.useCallback<OnReconnect<CanvasEdgeRecord>>(
    (edge, connection) => {
      if (isLetGo.current.line) return
      api.reconnect(
        edge.id,
        getDraggedConnection(connection, connecting.get(), api)
      )
    },
    [api, connecting]
  )

  const onReconnectEnd = React.useCallback(() => {
    edgeState.set({ ...edgeState.get(), movingId: null })
  }, [edgeState])

  // A new line let go over bare canvas asks what to put there, unless it's an
  // arrow that may end nowhere.
  const onConnectEnd = React.useCallback(
    (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const { from, edgeId } = connecting.get()
      connecting.set(NOT_CONNECTING)
      const point = getEventPoint(event)
      if (isLetGo.current.line || edgeId || !from || !point) return
      if (state.toHandle || !state.to || !isOpenCanvas(point, api)) return
      const line = getLineTool(api)
      if (line?.isLoose) {
        api.commitTool({
          from: { point: lineStart.current ?? state.from, ...from },
          to: { point: state.to },
        })
        return
      }
      api.openInsert({ from, at: state.to }, point)
      if (line && !api.getCommandContext().state.isToolKept)
        api.setTool(SELECT_TOOL)
    },
    [api, connecting]
  )

  // MARK: The view

  const onError = React.useCallback(
    (code: string, message: string) => {
      if (!isDevelopment()) return
      const warn = (words: string) => console.warn(`[Canvas]: ${words}`)
      if (code !== "008") return warn(message)
      // It says so too of a port that came in this very render, such as one of
      // a row moved to another table: only one still missing is worth a word.
      window.clearTimeout(looseCheck.current)
      looseCheck.current = window.setTimeout(() => {
        for (const { id } of getLooseEdges(stores.current, api.getEdges()))
          warn(`The connection "${id}" names a handle its node doesn't have.`)
      }, PORT_GRACE)
    },
    [api]
  )

  const onMove = React.useCallback(
    (event: MouseEvent | TouchEvent | null, next: CanvasViewport) => {
      if (event) hasMoved.current = true
      onViewportChange?.(next)
    },
    [onViewportChange]
  )
  const onMoveEnd = React.useCallback(
    (_event: MouseEvent | TouchEvent | null, next: CanvasViewport) => {
      onViewportChangeEnd?.(next)
    },
    [onViewportChangeEnd]
  )

  const cancelGesture = React.useCallback(() => {
    guides.set(NO_GUIDES)
    if (parts.cancelGesture()) return true
    const { current } = stores
    if (current?.connectionStore.getState().connection.inProgress) {
      isLetGo.current.line = true
      connecting.set(NOT_CONNECTING)
      current.optionsStore.getState().cancelConnection()
      return true
    }
    // The controller puts the nodes back itself.
    isLetGo.current.drag = api.getNodes().some(({ dragging }) => dragging)
    return false
  }, [api, connecting, guides, parts])

  const { onPointerDownCapture, ...press } = useMenuPress(api, {
    isOff: isStatic || isDisabled,
    isDrawing,
  })

  return (
    <CanvasConnectingContext value={connecting}>
      <CanvasTabStopContext value={parts.tabStop}>
        <CanvasEdgeContext value={setup}>
          <ReactFlow<CanvasEngineNode, CanvasEdgeRecord>
            ref={root}
            id={canvasId}
            nodes={engineNodes}
            edges={engineEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={engineEdgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectStart={onConnectStart}
            onConnectEnd={onConnectEnd}
            onReconnect={onReconnect}
            onReconnectStart={onReconnectStart}
            onReconnectEnd={onReconnectEnd}
            isValidConnection={isValidConnection}
            connectionLineComponent={CanvasConnectionLine}
            connectionRadius={24}
            onError={onError}
            onMove={onMove}
            onMoveEnd={onMoveEnd}
            viewport={viewport}
            defaultViewport={defaultViewport}
            minZoom={minZoom}
            maxZoom={maxZoom}
            // Edits
            nodesDraggable={canMove}
            nodesConnectable={canConnect}
            edgesReconnectable={canMove}
            elementsSelectable={
              !isStatic && !isDisabled && !isHand && !isDrawing
            }
            // A finger is never still, and one that rests opens the menu.
            nodeDragThreshold={isTouch ? 8 : 1}
            // Panning and zooming, per mode and per pointer
            panOnScroll={isScrollPan}
            // As far as the fingers move, like a page; its default is half of that.
            panOnScrollSpeed={1}
            zoomOnScroll={!isStatic && !isScrollPan && capturesWheel}
            zoomOnPinch={!isStatic}
            zoomOnDoubleClick={!isStatic && !isEditable && !isDrawing}
            panOnDrag={
              isStatic
                ? false
                : (isScrollPan || isDrawing) && !isTouch
                  ? MIDDLE_BUTTON
                  : true
            }
            preventScrolling={capturesWheel}
            // Space pans only here: React Flow would stop it scrolling the page.
            panActivationKeyCode={isNear || isActive ? "Space" : null}
            // CanvasGestures draws the box that picks several.
            selectionKeyCode={null}
            multiSelectionKeyCode={SELECT_SEVERAL}
            // The Canvas owns the keyboard (canvas-keyboard).
            deleteKeyCode={null}
            disableKeyboardA11y
            nodesFocusable={false}
            edgesFocusable={false}
            elevateNodesOnSelect
            autoPanOnConnect
            autoPanOnNodeDrag
            onlyRenderVisibleElements={nodes.length > MOST_DRAWN}
            proOptions={NO_ATTRIBUTION}
            onFocus={(event) => {
              setActive(true)
              const id = event.target
                .closest("[data-slot=canvas-node]")
                ?.getAttribute("data-node-id")
              if (id) parts.tabStop.set({ nodeId: id })
            }}
            onNodeDragStart={onNodeDragStart}
            onPointerDownCapture={(event) => {
              pressedAt.current = { x: event.clientX, y: event.clientY }
              setTouch(event.pointerType !== "mouse")
              setStillId(getFillingNode(event, root.current, api))
              glides.set({ travel: null })
              onPointerDownCapture(event)
            }}
            onPointerDown={() => setActive(true)}
            onPointerEnter={() => setNear(true)}
            onPointerLeave={() => {
              setNear(false)
              setActive(false)
            }}
            {...press}
            data-slot="canvas-engine"
            data-gesture={isHand || isDrawing ? activeTool?.gesture : undefined}
            data-opening={isOpening || undefined}
            className="cn-canvas-engine group/canvas-engine"
            {...reactFlow}
          >
            {background !== "none" && (
              <Background
                id={`${canvasId}-grid`}
                variant={BACKGROUNDS[background]}
                gap={gridSize}
                size={background === "cross" ? 6 : 1}
                className="cn-canvas-background"
                patternClassName={backgroundPatternClass}
              />
            )}
            <CanvasGuides guides={guides} />
            <CanvasEngineBridge
              parts={parts}
              storesRef={stores}
              nodes={drawn.nodes}
              shownNodes={shownNodes}
              edges={drawn.edges}
              minZoom={minZoom}
              maxZoom={maxZoom}
              fitView={fitsAtFirst}
              hasMoved={hasMoved}
              cancelGesture={cancelGesture}
              onLevelOfDetail={onLevelOfDetail}
            />
            {!isStatic && <CanvasReason />}
            {!isStatic && !isDisabled && (
              <CanvasGestures getRoot={getRoot} isScrollPan={isScrollPan} />
            )}
            {children}
          </ReactFlow>
        </CanvasEdgeContext>
      </CanvasTabStopContext>
    </CanvasConnectingContext>
  )
}

const MIDDLE_BUTTON = [1]

/** The lines a dragged node snapped to. */
function CanvasGuides({ guides }: { guides: TrackedStore<Guides> }) {
  const lines = useTrackedSelector(guides, (state) => state.lines)
  if (lines.length === 0) return null
  return (
    <ViewportPortal>
      {lines.map((guide) => (
        <div
          key={`${guide.orientation}-${guide.position}`}
          data-slot="canvas-guide"
          data-orientation={guide.orientation}
          className="cn-canvas-guide pointer-events-none absolute top-0 left-0"
          style={
            guide.orientation === "vertical"
              ? {
                  transform: `translate(${guide.position}px, ${guide.from}px)`,
                  height: guide.to - guide.from,
                }
              : {
                  transform: `translate(${guide.from}px, ${guide.position}px)`,
                  width: guide.to - guide.from,
                }
          }
        />
      ))}
    </ViewportPortal>
  )
}

/** Why the handle under the pointer can't take the line, beside the pointer. */
function CanvasReason() {
  const { api, labels } = useCanvasContext("CanvasReason")
  const connecting = React.useContext(CanvasConnectingContext)
  const refused = useConnection((connection) => {
    if (!connection.inProgress || connection.isValid) return null
    const { fromHandle, toHandle, pointer } = connection
    if (!toHandle || toHandle.type === fromHandle.type) return null
    const [source, target] =
      fromHandle.type === "source"
        ? [fromHandle, toHandle]
        : [toHandle, fromHandle]
    return {
      source: source.nodeId,
      sourceHandle: source.id ?? null,
      target: target.nodeId,
      targetHandle: target.id ?? null,
      x: pointer.x,
      y: pointer.y,
    }
  })
  if (!refused || !connecting) return null
  const { x, y, ...value } = refused
  const state = connecting.get()
  const result = api.validate(getDraggedConnection(value, state, api), {
    movingEdgeId: state.edgeId ?? undefined,
  })
  if (result.isValid) return null
  return (
    <div
      data-slot="canvas-reason"
      className="cn-canvas-reason pointer-events-none absolute top-0 left-0"
      style={{ translate: `${x}px ${y}px` }}
    >
      {result.message ?? labels.issue[result.issue]}
    </div>
  )
}

// MARK: Inside React Flow

/** Whether React Flow has a size for every node, measured or to go by. */
function isMeasured({ nodesStore }: EngineStores) {
  const { nodeLookup } = nodesStore.getState()
  for (const node of nodeLookup.values())
    if (!node.hidden && !node.measured.width && !node.initialWidth) return false
  return nodeLookup.size > 0
}

/**
 * What needs React Flow's own stores: the engine port the controller moves the
 * view through, the first fit and keeping it as the frame changes size, the
 * boxes lines go round, and which node Tab stops at.
 */
function CanvasEngineBridge({
  parts,
  storesRef,
  nodes,
  shownNodes,
  edges,
  minZoom,
  maxZoom,
  fitView,
  hasMoved,
  cancelGesture,
  onLevelOfDetail,
}: {
  parts: EngineParts
  storesRef: React.RefObject<EngineStores | null>
  /** The nodes where the graph has them. */
  nodes: CanvasNode[]
  /** The same ones, on their way there. */
  shownNodes: CanvasNode[]
  edges: CanvasEdgeRecord[]
  minZoom: number
  maxZoom: number
  fitView: boolean | CanvasFitOptions
  hasMoved: React.RefObject<boolean>
  cancelGesture: () => boolean
  onLevelOfDetail: (level: CanvasLevelOfDetail) => void
}) {
  const { api, kit, mode, isDisabled, isSelecting, canUndo } =
    useCanvasContext("CanvasEngineBridge")
  const flow = useReactFlow<CanvasEngineNode, CanvasEdgeRecord>()
  const stores = useReactFlowStoreApi<CanvasEngineNode, CanvasEdgeRecord>()
  const isStatic = mode === "static"

  // The latest of what the port reads, which keeps one identity.
  const latest = React.useRef({ nodes, fitView, isStatic, minZoom, maxZoom })
  React.useLayoutEffect(() => {
    storesRef.current = stores
    latest.current = { nodes, fitView, isStatic, minZoom, maxZoom }
  })

  const level = useViewportStore((state) =>
    getLevelOfDetail(state.transform[2])
  )
  React.useLayoutEffect(() => onLevelOfDetail(level), [level, onLevelOfDetail])

  const view = React.useMemo(() => {
    const getElement = () => stores.optionsStore.getState().domNode
    const getSize = (): CanvasSize => {
      const { width, height } = stores.viewportStore.getState()
      return { width, height }
    }
    const getDuration = () => readMotion(getElement(), "move")
    // React Flow has every size, also of a graph whose owner keeps none.
    const getRect = (
      node: CanvasNode,
      nodesById: ReadonlyMap<string, CanvasNode>
    ): CanvasRect => {
      const own = getNodeSize(node)
      const { measured, initialWidth, initialHeight } =
        stores.nodesStore.getState().nodeLookup.get(node.id) ?? {}
      return {
        ...getAbsolutePosition(node, nodesById),
        width: own.width || (measured?.width ?? initialWidth ?? 0),
        height: own.height || (measured?.height ?? initialHeight ?? 0),
      }
    }
    const getBounds = (ids?: readonly string[]): CanvasRect | null => {
      const all = latest.current.nodes
      const nodesById = indexNodes(all)
      const wanted = ids && new Set(ids)
      let left = Infinity
      let top = Infinity
      let right = -Infinity
      let bottom = -Infinity
      for (const node of all) {
        if (node.hidden || (wanted && !wanted.has(node.id))) continue
        const rect = getRect(node, nodesById)
        left = Math.min(left, rect.x)
        top = Math.min(top, rect.y)
        right = Math.max(right, rect.x + rect.width)
        bottom = Math.max(bottom, rect.y + rect.height)
      }
      return left === Infinity
        ? null
        : { x: left, y: top, width: right - left, height: bottom - top }
    }
    /** A fit never zooms a small graph past 100%: it would read as zoomed in. */
    const getFitOptions = (options: CanvasFitOptions = {}) => ({
      ...options,
      minZoom: options.minZoom ?? latest.current.minZoom,
      maxZoom: options.maxZoom ?? Math.min(1, latest.current.maxZoom),
    })
    const move = (viewport: CanvasViewport, duration: number) => {
      void flow.setViewport(viewport, { duration })
    }
    const fit = (options: CanvasFitOptions | undefined, duration: number) => {
      const bounds = getBounds(options?.nodeIds)
      const size = getSize()
      if (!bounds || size.width === 0) return
      move(
        api.getClearView((insets) =>
          getViewportForBounds(bounds, size, getFitOptions(options), insets)
        ),
        duration
      )
    }
    /** The view a canvas starts with, and keeps as its frame changes size. */
    const open = () => {
      const { fitView: options, isStatic: isPicture } = latest.current
      const given = typeof options === "object" ? options : undefined
      if (isPicture) {
        fit(given, 0)
        return
      }
      const bounds = getBounds(given?.nodeIds)
      if (!bounds) return
      move(
        api.getClearView((insets) =>
          getOpeningViewport(
            bounds,
            getSize(),
            { ...getFitOptions(given), minZoom: given?.minZoom },
            insets
          )
        ),
        0
      )
    }
    const zoomBy = (direction: "in" | "out") => {
      const { minZoom: least, maxZoom: most } = latest.current
      void flow.zoomTo(getNextZoom(flow.getZoom(), direction, least, most), {
        duration: getDuration(),
      })
    }
    return {
      getElement,
      getSize,
      getDuration,
      getRect,
      fit,
      open,
      move,
      zoomBy,
    }
  }, [api, flow, stores])

  // MARK: The engine port

  React.useEffect(() => {
    // Any move asked for in code ends the first fit too.
    const ask =
      <TArguments extends unknown[]>(run: (...args: TArguments) => void) =>
      (...args: TArguments) => {
        hasMoved.current = true
        run(...args)
      }
    const getFrame = () =>
      view.getElement()?.closest<HTMLElement>("[data-slot=canvas]") ?? null
    // A proposed node is drawn without being in the graph, so where it is comes
    // from the drawing, a few frames after it's asked for.
    const getDrawnBounds = (id: string) => {
      const drawnNode = flow.getInternalNode(id)
      const { width, height } = drawnNode?.measured ?? {}
      return drawnNode && width !== undefined && height !== undefined
        ? { ...drawnNode.internals.positionAbsolute, width, height }
        : null
    }
    const revealNode = (id: string, framesLeft = 30) => {
      const bounds = api.getNodeBounds(id) ?? getDrawnBounds(id)
      if (!bounds) {
        if (framesLeft > 0)
          requestAnimationFrame(() => revealNode(id, framesLeft - 1))
        return
      }
      const viewport = flow.getViewport()
      const next = getViewportToReveal(
        bounds,
        viewport,
        view.getSize(),
        undefined,
        api.getInsets(bounds)
      )
      if (next === viewport) return
      hasMoved.current = true
      view.move(next, view.getDuration())
    }
    api.registerEngine({
      fitView: ask((options) => view.fit(options, view.getDuration())),
      zoomIn: ask(() => view.zoomBy("in")),
      zoomOut: ask(() => view.zoomBy("out")),
      zoomTo: ask((zoom) => {
        void flow.zoomTo(zoom, { duration: view.getDuration() })
      }),
      setViewport: ask((next, options) =>
        view.move(next, options?.animate === false ? 0 : view.getDuration())
      ),
      getViewport: () => flow.getViewport(),
      subscribeToViewport: (listener) =>
        stores.viewportStore.subscribe(listener),
      getSize: view.getSize,
      screenToCanvas: (point) => flow.screenToFlowPosition(point),
      canvasToScreen: (point) => flow.flowToScreenPosition(point),
      revealNode: (id) => revealNode(id),
      focusNode: (id) => {
        revealNode(id)
        // A node outside the view may not be drawn yet.
        requestAnimationFrame(() => {
          getFrame()
            ?.querySelector<HTMLElement>(
              `[data-slot=canvas-node][data-node-id="${CSS.escape(id)}"]`
            )
            ?.focus({ preventScroll: true })
        })
      },
      focus: () => getFrame()?.focus({ preventScroll: true }),
      cancelGesture,
      writeText: (text) => {
        // It can refuse, and then the copy still pastes within the page.
        void navigator.clipboard?.writeText(text).catch(() => undefined)
      },
      getFrame,
      getHandlePoint: (nodeId, kind, handleId) =>
        readEnd(
          stores.nodesStore.getState().nodeLookup.get(nodeId),
          kind,
          handleId
        )?.handle ?? null,
    })
    return () => api.registerEngine(null)
  }, [api, cancelGesture, flow, hasMoved, stores, view])

  // MARK: The first fit

  const hasNodes = nodes.some((node) => !node.hidden)
  const [isOpened, setOpened] = React.useState(false)
  // Someone put the first node here, and it shouldn't move from under them.
  const isStartedHere = hasNodes && !isOpened && canUndo
  const isWaiting = !isOpened && hasNodes && !isStartedHere
  const isReady = useIsReady(stores, isWaiting)
  React.useLayoutEffect(() => {
    if (isOpened || !hasNodes) return
    if (isStartedHere) setOpened(true)
    if (!isReady) return
    if (fitView !== false || isStatic) view.open()
    setOpened(true)
  }, [fitView, hasNodes, isOpened, isReady, isStartedHere, isStatic, view])

  const { opening } = parts
  const isOpening = isWaiting && fitView !== false
  React.useLayoutEffect(() => {
    if (opening.get().isOpening !== isOpening) opening.set({ isOpening })
  }, [opening, isOpening])

  const keepsFit = isStatic || fitView !== false
  React.useEffect(() => {
    if (!isOpened || !keepsFit) return
    // The frame's size, as React Flow has it, once it has changed.
    let { width, height } = stores.viewportStore.getState()
    return stores.viewportStore.subscribe((state) => {
      if (state.width === width && state.height === height) return
      width = state.width
      height = state.height
      if (isStatic || !hasMoved.current) view.open()
    })
  }, [hasMoved, isOpened, isStatic, keepsFit, stores, view])

  // MARK: Boxes for the router

  const hasRouted = React.useMemo(
    () =>
      isRoutedEdge(getEdgeRoute(kit, api.getEdgeDefaults().type), []) ||
      edges.some(({ type, waypoints }) =>
        isRoutedEdge(getEdgeRoute(kit, type), waypoints ?? [])
      ),
    [api, edges, kit]
  )
  const { routes } = parts.setup
  React.useLayoutEffect(() => {
    if (!hasRouted) return
    const nodesById = indexNodes(shownNodes)
    const settled = indexNodes(nodes)
    const boxes = new Map<string, CanvasRect>()
    const moving = new Set<string>()
    for (const node of shownNodes) {
      if (node.hidden) continue
      // Lines run through an open group, not round it.
      const isOpen = kit.nodes.get(node.type ?? "default")?.container
      if (!isOpen || node.collapsed)
        boxes.set(node.id, view.getRect(node, nodesById))
      if (node.dragging || node.resizing || settled.get(node.id) !== node)
        moving.add(node.id)
    }
    if (moving.size > 0)
      for (const id of getDescendantIds(shownNodes, [...moving])) moving.add(id)
    routes.update(boxes, moving.size > 0 ? moving : undefined)
  }, [hasRouted, isOpened, kit, nodes, routes, shownNodes, view])

  // MARK: Where Tab stops

  const { tabStop } = parts
  const isStopless = isStatic || isDisabled
  React.useLayoutEffect(() => {
    if (isStopless) {
      tabStop.set({ nodeId: null })
      return
    }
    const { nodeId } = tabStop.get()
    if (nodeId && nodes.some((node) => node.id === nodeId && !node.hidden))
      return
    const [first] = getReadingOrder(nodes.filter((node) => !node.hidden))
    if (first) tabStop.set({ nodeId: first.id })
  }, [isStopless, nodes, tabStop])

  React.useEffect(() => {
    if (isStopless || nodes.length <= MOST_DRAWN) return
    // Out of view a node isn't drawn, and Tab would pass the canvas by.
    let timer = 0
    const stop = stores.viewportStore.subscribe(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const drawn = [
          ...(view
            .getElement()
            ?.querySelectorAll<HTMLElement>("[data-slot=canvas-node]") ?? []),
        ]
        const { nodeId } = tabStop.get()
        const [first] = drawn
        if (first && !drawn.some((node) => node.dataset.nodeId === nodeId))
          tabStop.set({ nodeId: first.dataset.nodeId ?? null })
      }, 150)
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [isStopless, nodes.length, stores, tabStop, view])

  // MARK: Picking several by touch

  React.useEffect(() => {
    if (!isSelecting) return
    const { optionsStore } = stores
    const add = () => {
      if (!optionsStore.getState().multiSelectionActive)
        optionsStore.setState({ multiSelectionActive: true })
    }
    add()
    const stop = optionsStore.subscribe(add)
    return () => {
      stop()
      optionsStore.setState({ multiSelectionActive: false })
    }
  }, [isSelecting, stores])

  return null
}

const subscribeToNothing = () => () => {}

/** Whether there's a frame, a view to move and a size for every node. */
function useIsReady(stores: EngineStores, isAsking: boolean) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const stops = [
        stores.nodesStore.subscribe(onChange),
        stores.viewportStore.subscribe(onChange),
        stores.optionsStore.subscribe(onChange),
      ]
      return () => {
        for (const stop of stops) stop()
      }
    },
    [stores]
  )
  const getSnapshot = () =>
    isAsking &&
    stores.optionsStore.getState().panZoom !== null &&
    stores.viewportStore.getState().width > 0 &&
    isMeasured(stores)
  return React.useSyncExternalStore(
    isAsking ? subscribe : subscribeToNothing,
    getSnapshot,
    () => false
  )
}

/** Where the map is on the canvas, for a fit to keep the nodes out of. */
function getMinimapBox(
  map: Element | null | undefined,
  frame: unknown
): CanvasPanelBox | null {
  if (!map || !(frame instanceof HTMLElement)) return null
  const { left, top } = frame.getBoundingClientRect()
  const { x, y, width, height } = map.getBoundingClientRect()
  return {
    position: "bottom-end",
    rect: { x: x - left, y: y - top, width, height },
    isMap: true,
  }
}

/**
 * React Flow's own rectangle names its shape rendering by browser, so Safari
 * and Firefox report a hydration mismatch on every map drawn by a server.
 */
const MinimapNode = React.memo(function MinimapNode({
  className,
  x,
  y,
  width,
  height,
  borderRadius,
}: MiniMapNodeProps) {
  return (
    <rect
      className={cn("react-flow__minimap-node", className)}
      x={x}
      y={y}
      width={width}
      height={height}
      rx={borderRadius}
      ry={borderRadius}
    />
  )
})

/** A map of the whole canvas; drag or scroll it to move the view. */
function CanvasMinimap({ className }: { className?: string }) {
  const { api, labels, mode, store } = useCanvasContext("CanvasMinimap")
  const isEmpty = useTrackedSelector(store, ({ nodes }) => nodes.length === 0)
  const ref = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(
    () =>
      api.registerPanel(() =>
        getMinimapBox(ref.current?.firstElementChild, api.getFrame())
      ),
    [api]
  )
  if (isEmpty) return null
  return (
    // React Flow's map takes neither a ref nor a data-slot.
    <div ref={ref} data-slot="canvas-minimap" className="contents">
      <MiniMap<CanvasEngineNode>
        ariaLabel={labels.minimap}
        pannable={mode !== "static"}
        zoomable={mode !== "static"}
        position="bottom-right"
        nodeBorderRadius={4}
        nodeClassName={minimapNodeClass}
        nodeComponent={MinimapNode}
        // React Flow sizes the map's drawing from these; its default is 200
        // by 150, which crowds a canvas.
        style={MINIMAP_SIZE}
        className={cn("cn-canvas-minimap", className)}
      />
    </div>
  )
}

/** Draws in the canvas's own space, so it pans and zooms with the nodes. */
function CanvasLayer({ children }: { children: React.ReactNode }) {
  return <ViewportPortal>{children}</ViewportPortal>
}

export {
  CanvasEngine,
  CanvasLayer,
  CanvasMinimap,
  useIsCoarse,
  type CanvasEdgeComponent,
  type CanvasEngineNode,
  type CanvasPanInput,
}
