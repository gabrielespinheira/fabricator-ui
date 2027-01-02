import * as React from "react"
import { cva } from "class-variance-authority"
import {
  type GestureResponderEvent,
  Keyboard,
  View,
  type ViewStyle,
} from "react-native"
import { Gesture, PointerType } from "react-native-gesture-handler"
import Animated, {
  cancelAnimation,
  type FrameInfo,
  makeMutable,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
} from "react-native-reanimated"
import Svg, { G, Path, Rect } from "react-native-svg"

import {
  type CanvasController,
  type CanvasStore,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import { CANVAS_PULL } from "@/registry/fabricator/shared/lib/canvas-drag"
import {
  type CanvasDragBox,
  getDragShift,
  indexCanvasGuides,
} from "@/registry/fabricator/shared/lib/canvas-guides"
import { acceptsNode } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  getEdgesBetween,
  getMarqueeHits,
  getMarqueeTargets,
} from "@/registry/fabricator/shared/lib/canvas-marquee"
import {
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  getDescendantIds,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  CANVAS_SHADES,
  getShade,
} from "@/registry/fabricator/shared/lib/canvas-shades"
import { simplifyStroke } from "@/registry/fabricator/shared/lib/canvas-stroke"
import {
  type CanvasStrokePoint,
  type CanvasTool,
  type CanvasToolGesture,
  DEFAULT_TOOL_SIZE,
  getDragRect,
  getRectAround,
  getToolPreview,
  isDrawingGesture,
  isDrawnRect,
  LEAST_DRAG,
  SELECT_TOOL,
} from "@/registry/fabricator/shared/lib/canvas-tool-model"
import {
  getAutoPanVelocity,
  getVisibleRect,
  isOverlapping,
  pinchViewport,
  screenToCanvas,
} from "@/registry/fabricator/shared/lib/canvas-viewport"
import { useTrackedSelector } from "@/registry/fabricator/shared/lib/tracked-store"
import {
  useCanvasScheme,
  useClassColor,
} from "@/registry/native/lib/canvas-color"
import {
  findLineAt,
  getJoinedEdgeIds,
} from "@/registry/native/lib/canvas-placed-model"
import {
  type CanvasAim,
  type CanvasConnectingFrom,
  type CanvasFollower,
  type CanvasGrip,
  type CanvasSketch,
  type CanvasSurface,
  getAimedConnection,
  useCanvasGesture,
  useCanvasSurface,
} from "@/registry/native/lib/canvas-surface"
import {
  type CanvasCorner,
  type CanvasLineTarget,
  type CanvasResizeRule,
  type CanvasTouchNode,
  findCornerAt,
  findHandleAt,
  findLineTarget,
  findNodeAt,
  getCarriedIds,
  getDragRoots,
  getResizedBox,
  isFillingView,
  isInBox,
} from "@/registry/native/lib/canvas-touch-model"
import { type FeedbackName } from "@/registry/native/lib/feedback"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import { useReleasedCallbacks } from "@/registry/native/lib/released-callbacks"
import { useCanvasContext } from "@/registry/native/ui/canvas-context"
import {
  getBentLine,
  getWaypointsAfter,
} from "@/registry/native/ui/canvas-edge"
import { Text } from "@/registry/native/ui/text"

// Everything a finger, a pen or a mouse does on the native Canvas. One pan
// and one pinch cover the whole surface. When a press starts to move, a
// worklet decides what it's for, from what's under it and the tool in use,
// and the UI thread follows it from there: a drag moves shared values, and
// React hears of it when it starts and when it ends. What a gesture changes,
// it changes through the controller, as on the website.

// MARK: What's shared with the UI thread

/** What a press turned out to be for. */
type CanvasPressMode =
  | "idle"
  | "none"
  | "pan"
  | "drag"
  | "resize"
  | "connect"
  | "bend"
  | "sketch"
  | "stroke"

/** What decides it, besides what's under the press. */
type CanvasTouchSettings = CanvasSize & {
  isEditable: boolean
  /** The tool's gesture when it can draw here. */
  drawing: Exclude<CanvasToolGesture, "select" | "pan"> | null
  isHand: boolean
  /** Its lines may start and end on bare canvas. */
  isLoose: boolean
  /** A finger on bare canvas draws a box. */
  canBox: boolean
  /** And so does a pen or a mouse. */
  canBoxByPointer: boolean
  /** The grid's step, or 0 to move freely. */
  grid: number
  hasGuides: boolean
  minZoom: number
  maxZoom: number
}

type Dragged = {
  rootIds: string[]
  items: { place: CanvasTouchNode["place"]; x: number; y: number }[]
  boxes: CanvasDragBox[]
  others: ReturnType<typeof indexCanvasGuides> | null
}

type Resized = {
  id: string
  box: CanvasRect
  corner: CanvasCorner
  rule: CanvasResizeRule
}

/** A group a drag could end in, the innermost first. */
type Inside = CanvasRect & { id: string }

type Pinching = {
  focalX: number
  focalY: number
  scale: number
  pointers: number
}

function createGestureState() {
  return {
    settings: makeMutable<CanvasTouchSettings>({
      width: 0,
      height: 0,
      isEditable: false,
      drawing: null,
      isHand: false,
      isLoose: false,
      canBox: false,
      canBoxByPointer: false,
      grid: 0,
      hasGuides: false,
      minZoom: 0.1,
      maxZoom: 4,
    }),
    /** Every node a press can mean, the topmost first. */
    nodes: makeMutable<CanvasTouchNode[]>([]),
    grips: makeMutable<CanvasGrip[]>([]),

    mode: makeMutable<CanvasPressMode>("idle"),
    /** Where the press landed, on the frame and on the canvas. */
    press: makeMutable<CanvasPosition>({ x: 0, y: 0 }),
    origin: makeMutable<CanvasPosition>({ x: 0, y: 0 }),
    /** The menu under a finger that rested is open. */
    isHeld: makeMutable(false),
    /** Once a pen has drawn here, fingers are for moving the view. */
    hasPen: makeMutable(false),
    /** Nodes are on their way somewhere. */
    isGliding: makeMutable(false),
    pinching: makeMutable<Pinching | null>(null),

    dragged: makeMutable<Dragged | null>(null),
    resized: makeMutable<Resized | null>(null),
    inside: makeMutable<Inside[]>([]),
    targets: makeMutable<CanvasLineTarget[]>([]),
    target: makeMutable(-1),
  }
}

type GestureState = ReturnType<typeof createGestureState>

// MARK: What JavaScript does with them

type GestureHost = {
  feedback: (name: FeedbackName) => void
  /** The view follows a finger held at its edge. */
  setFollowing: (isFollowing: boolean) => void
  /** Someone moved the view or something in it. */
  onMove: () => void
  /** The view came to rest. */
  onSettle: () => void
  zoomInAt: (point: CanvasPosition) => void
}

/** Points on screen a press may miss a line by. */
const LINE_REACH = 14
/** Two taps this near each other in time and place are one double tap. */
const DOUBLE_TAP = { delay: 300, drift: 24 }

const merge = (a: readonly string[], b: readonly string[]) => [
  ...new Set([...a, ...b]),
]

function createGestureActions(
  surface: CanvasSurface,
  state: GestureState,
  store: CanvasStore<CanvasController>,
  getHost: () => GestureHost
) {
  /** Ends what's in progress without keeping it. */
  let cancel: (() => void) | null = null
  let follower: CanvasFollower | null = null
  let stroke: { points: CanvasStrokePoint[]; isPen: boolean } | null = null
  let resizing: { id: string; origin: CanvasPosition } | null = null
  let lineTargets: CanvasLineTarget[] = []
  let lastTap = { time: 0, x: 0, y: 0 }

  const getTool = () => {
    const { tool, tools } = store.get()
    return tools.find(({ id }) => id === tool)
  }
  const getGrid = () => {
    const { snapToGrid, gridSize } = store.get()
    return snapToGrid ? gridSize : 0
  }
  const getZoom = () => store.get().api.getViewport().zoom

  const begin = (onCancel: () => void, isFollowing = true) => {
    cancel = onCancel
    const host = getHost()
    host.onMove()
    if (isFollowing) host.setFollowing(true)
  }
  const end = () => {
    cancel = null
    getHost().setFollowing(false)
    getHost().onSettle()
  }

  /** Lets go of what's in progress, as the UI thread already has. */
  const letGo = () => {
    const run = cancel
    if (!run) return
    cancel = null
    run()
    end()
  }

  // MARK: Moving nodes

  /** The groups a node could be dropped in, the innermost first. */
  function getInsides(id: string, carried: ReadonlySet<string>): Inside[] {
    const { api } = store.get()
    const { placed } = surface.graph.get()
    const node = api.getNode(id)
    if (!node || node.extent === "parent") return []
    const accepts = (containerId: string) => {
      const container = placed.get(containerId)
      return container
        ? acceptsNode(container.definition?.container, node)
        : false
    }
    // A node stays with a parent whose kind isn't a container.
    if (node.parentId && accepts(node.parentId) === null) return []
    const getDepth = (parentId: string | undefined): number =>
      parentId ? 1 + getDepth(placed.get(parentId)?.node.parentId) : 0
    return [...placed.values()]
      .filter(
        ({ node: container, isOpen }) =>
          isOpen &&
          !container.locked &&
          !carried.has(container.id) &&
          accepts(container.id) === true
      )
      .map(({ node: container, box }) => ({ id: container.id, ...box }))
      .reverse()
      .sort(
        (a, b) =>
          getDepth(placed.get(b.id)?.node.parentId) -
          getDepth(placed.get(a.id)?.node.parentId)
      )
  }

  function beginDrag(rootIds: string[]) {
    const { api } = store.get()
    const [lead] = rootIds
    if (!lead) return
    if (!api.getNode(lead)?.selected) api.select({ nodeIds: [lead] })
    const nodeIds = getDescendantIds(api.getNodes(), rootIds)
    for (const id of rootIds) nodeIds.add(id)
    surface.live.set({
      live: {
        kind: "drag",
        nodeIds,
        edgeIds: getJoinedEdgeIds(api.getEdges(), nodeIds),
      },
    })
    state.inside.set(getInsides(lead, nodeIds))
    begin(() => {
      for (const id of nodeIds) surface.adrift.set(id, true)
      surface.live.set({ live: null })
    })
    getHost().feedback("grab")
  }

  function endDrag(rootIds: string[], delta: CanvasPosition) {
    const { api } = store.get()
    const { live } = surface.live.get()
    const [lead = ""] = rootIds
    const before = api.getNode(lead)?.position
    if (delta.x !== 0 || delta.y !== 0) api.moveNodes(rootIds, delta)
    const after = api.getNode(lead)?.position
    // When a rule refuses it, the nodes go back from where they were let go.
    const isRefused = before?.x === after?.x && before?.y === after?.y
    if (live?.kind === "drag")
      for (const id of live.nodeIds) surface.adrift.set(id, isRefused)
    surface.live.set({ live: null })
    end()
    getHost().feedback("drop")
  }

  function beginResize(id: string) {
    const { api } = store.get()
    const placed = surface.graph.get().placed.get(id)
    if (!placed) return
    const { node, box } = placed
    // A node's place is counted from the group it's in.
    resizing = {
      id,
      origin: { x: box.x - node.position.x, y: box.y - node.position.y },
    }
    const nodeIds = new Set([id])
    surface.live.set({
      live: {
        kind: "resize",
        nodeIds,
        edgeIds: getJoinedEdgeIds(api.getEdges(), nodeIds),
      },
    })
    begin(() => {
      resizing = null
      surface.live.set({ live: null })
      // The controller puts the node back itself.
      api.cancelGesture()
      api.applyNodeChanges([{ id, type: "dimensions", resizing: false }])
      surface.measure(id)
    }, false)
    getHost().feedback("grab")
  }

  function resizeTo(box: CanvasRect, isEnding: boolean) {
    if (!resizing) return
    const { id, origin } = resizing
    const { api } = store.get()
    const at = { x: box.x - origin.x, y: box.y - origin.y }
    const before = api.getNode(id)?.position
    const changes: CanvasNodeChange[] = [
      {
        id,
        type: "dimensions",
        dimensions: { width: box.width, height: box.height },
        resizing: !isEnding,
        setAttributes: true,
      },
    ]
    if (before && (before.x !== at.x || before.y !== at.y))
      changes.push({ id, type: "position", position: at })
    api.applyNodeChanges(changes)
    if (!isEnding) return
    resizing = null
    surface.live.set({ live: null })
    // Its words may have needed more than the size it was dragged to.
    surface.measure(id)
    end()
    getHost().feedback("drop")
  }

  // MARK: Lines

  /** Every place the line could end, with one for each node as a whole. */
  function getLineTargets(from: CanvasConnectingFrom): CanvasLineTarget[] {
    const { api } = store.get()
    const { placed, touch } = surface.graph.get()
    const kind = from.kind === "source" ? "target" : "source"
    return [...touch.keys()].flatMap((nodeId): CanvasLineTarget[] => {
      const at = placed.get(nodeId)
      if (!at || at.node.connectable === false) return []
      const own = at.handles.flatMap(
        ({ id, kind: ownKind, isSide, x, y }): CanvasLineTarget[] =>
          isSide || ownKind === kind
            ? [{ nodeId, handleId: id, kind, point: { x, y } }]
            : []
      )
      const isOther = nodeId !== from.nodeId
      const takesWhole =
        isOther && api.getHandles(nodeId).some((handle) => handle.kind === kind)
      return takesWhole
        ? [...own, { nodeId, handleId: null, kind, point: null }]
        : own
    })
  }

  function getRefusal(
    from: CanvasConnectingFrom,
    edgeId: string | null,
    target: Pick<CanvasAim, "nodeId" | "handleId">
  ): string | null {
    const { api, labels } = store.get()
    const result = api.validate(getAimedConnection(from, target), {
      movingEdgeId: edgeId ?? undefined,
    })
    return result.isValid
      ? null
      : (result.message ?? labels.issue[result.issue])
  }

  /** What the line would join there: for a whole node, the first that fits. */
  function getAim(
    from: CanvasConnectingFrom,
    edgeId: string | null,
    target: CanvasLineTarget | undefined
  ): CanvasAim | null {
    if (!target) return null
    const { nodeId, handleId, kind, point } = target
    const handleIds = point
      ? [handleId]
      : store
          .get()
          .api.getHandles(nodeId)
          .filter((handle) => handle.kind === kind)
          .map(({ id }) => id)
    const aims = handleIds.map((id) => ({
      nodeId,
      handleId: id,
      kind,
      refusal: getRefusal(from, edgeId, { nodeId, handleId: id }),
    }))
    // One that can't still answers, with its reason.
    return aims.find(({ refusal }) => refusal === null) ?? aims[0] ?? null
  }

  function beginConnect(from: CanvasConnectingFrom, edgeId: string | null) {
    const edgeIds = new Set(edgeId ? [edgeId] : [])
    surface.live.set({
      live: { kind: "connect", from, edgeId, edgeIds, aim: null },
    })
    lineTargets = getLineTargets(from)
    state.targets.set(lineTargets)
    begin(() => surface.live.set({ live: null }))
    getHost().feedback("grab")
  }

  /** Starts moving one end of a line; the other stays where it is. */
  function beginReconnect(edgeId: string, end: "source" | "target") {
    const edge = store.get().api.getEdge(edgeId)
    if (!edge) return
    beginConnect(
      end === "source"
        ? {
            nodeId: edge.target,
            handleId: edge.targetHandle ?? null,
            kind: "target",
          }
        : {
            nodeId: edge.source,
            handleId: edge.sourceHandle ?? null,
            kind: "source",
          },
      edgeId
    )
  }

  function aimAt(index: number) {
    const { live } = surface.live.get()
    if (live?.kind !== "connect") return
    const aim = getAim(live.from, live.edgeId, lineTargets[index])
    surface.live.set({ live: { ...live, aim } })
    if (aim) getHost().feedback(aim.refusal === null ? "tick" : "notch")
  }

  function endConnect(press: CanvasPosition, point: CanvasPosition) {
    const { live } = surface.live.get()
    if (live?.kind !== "connect") return
    const { api } = store.get()
    const { from, edgeId } = live
    const viewport = api.getViewport()
    const start = screenToCanvas(press, viewport)
    const at = screenToCanvas(point, viewport)
    // Found again here: a quick one ends before the aim gets back.
    const nodes = getStillNodes()
    const index = findLineTarget(lineTargets, nodes, at, viewport.zoom)
    const aim = getAim(from, edgeId, lineTargets[index])
    surface.live.set({ live: null })
    end()
    const tool = getTool()
    const line = tool?.gesture === "line" ? tool : undefined
    if (aim) {
      if (aim.refusal !== null) {
        getHost().feedback("deny")
        return
      }
      const connection = getAimedConnection(from, aim)
      getHost().feedback("drop")
      if (edgeId) api.reconnect(edgeId, connection)
      else if (line) {
        const isForwards = from.kind === "source"
        api.commitTool({
          from: {
            point: isForwards ? start : at,
            nodeId: connection.source,
            handleId: connection.sourceHandle,
            kind: "source",
          },
          to: {
            point: isForwards ? at : start,
            nodeId: connection.target,
            handleId: connection.targetHandle,
            kind: "target",
          },
        })
      } else api.connect(connection)
      return
    }
    const under = nodes[findNodeAt(nodes, at, viewport.zoom)]
    if (edgeId || (under && !under.isOpen)) return
    // Over bare canvas it asks what to put there, unless it's an arrow that
    // may end nowhere.
    if (line?.isLoose) {
      api.commitTool({ from: { point: start, ...from }, to: { point: at } })
      return
    }
    api.openInsert({ from, at }, point)
    if (line && !store.get().isToolKept) api.setTool(SELECT_TOOL)
  }

  function beginBend(edgeId: string, bendKey: string) {
    const { api, kit } = store.get()
    const edge = api.getEdge(edgeId)
    const drawing = surface.graph.get().drawings.get(edgeId)
    if (!edge || !drawing) return
    surface.live.set({
      live: {
        kind: "bend",
        edge,
        edgeIds: new Set([edgeId]),
        line: getBentLine(edge, drawing, kit),
        bendKey,
      },
    })
    begin(() => surface.live.set({ live: null }), false)
    getHost().feedback("grab")
  }

  function endBend(delta: CanvasPosition) {
    const { live } = surface.live.get()
    if (live?.kind !== "bend") return
    const { api, kit } = store.get()
    const waypoints = getWaypointsAfter(surface, kit, live, delta)
    surface.live.set({ live: null })
    if (waypoints)
      api.updateEdge(live.edge.id, {
        waypoints: waypoints.length > 0 ? waypoints : undefined,
      })
    end()
    getHost().feedback("drop")
  }

  // MARK: Boxes and drawings

  const setSketch = (sketch: CanvasSketch | null) =>
    surface.sketch.set({ sketch })

  /** Picks what the box touches; while picking several it adds to them. */
  function createBox(from: CanvasPosition): CanvasFollower {
    const { api, selection: before, isSelecting: adds } = store.get()
    const targets = getMarqueeTargets(api.getNodes(), ({ id }) =>
      api.isContainer(id)
    )
    let last: string | null = null
    return {
      update: (at) => {
        const rect = getDragRect(from, at)
        setSketch({ kind: "select", rect })
        const hits = getMarqueeHits(targets, rect)
        const key = hits.join("\n")
        if (key === last) return
        last = key
        const nodeIds = adds ? merge(before.nodeIds, hits) : hits
        const edgeIds = getEdgesBetween(api.getEdges(), nodeIds)
        api.select({
          nodeIds,
          edgeIds: adds ? merge(before.edgeIds, edgeIds) : edgeIds,
        })
      },
      finish: () => {},
      cancel: () => api.select(before),
    }
  }

  /** What the tool in use does with a drag, as on the website. */
  function createDrawing(tool: CanvasTool, from: CanvasPosition) {
    const { api } = store.get()
    const grid = getGrid()
    const size = tool.size ?? DEFAULT_TOOL_SIZE
    const getRect = (at: CanvasPosition) => getDragRect(from, at, { grid })
    const drawings: Partial<Record<CanvasToolGesture, CanvasFollower>> = {
      place: {
        update: (at) =>
          setSketch({ kind: "place", rect: getRectAround(at, size, grid) }),
        finish: (at) =>
          api.commitTool({ point: at, rect: getRectAround(at, size, grid) }),
      },
      rect: {
        update: (at) => {
          const rect = getRect(at)
          const isDrawn = isDrawnRect(rect, getZoom())
          setSketch(isDrawn ? { kind: "rect", rect } : null)
          if (isDrawn) api.updateTool({ rect, isDragged: true })
        },
        finish: (at) => {
          const rect = getRect(at)
          api.commitTool(
            isDrawnRect(rect, getZoom())
              ? { rect, isDragged: true }
              : { rect: getRectAround(from, size, grid), isDragged: false }
          )
        },
        cancel: api.cancelTool,
      },
      line: {
        update: (to) => setSketch({ kind: "line", from, to }),
        finish: (point) => {
          const length = Math.hypot(point.x - from.x, point.y - from.y)
          const zoom = getZoom()
          if (length * zoom < LEAST_DRAG) return
          const nodes = getStillNodes()
          const under = nodes[findNodeAt(nodes, point, zoom)]
          api.commitTool({
            from: { point: from },
            to:
              under && !under.isOpen ? { point, nodeId: under.id } : { point },
          })
        },
      },
    }
    return drawings[tool.gesture] ?? null
  }

  function beginSketch(from: CanvasPosition, isBox: boolean) {
    const tool = getTool()
    follower = isBox ? createBox(from) : tool ? createDrawing(tool, from) : null
    const current = follower
    begin(() => {
      follower = null
      setSketch(null)
      current?.cancel?.()
    })
  }

  /** Takes along the part that's picked in a node. */
  function beginPart(id: string) {
    const current = surface.getPartHost(id)?.follow() ?? null
    follower = current
    setSketch({ kind: "part" })
    begin(() => {
      follower = null
      setSketch(null)
      current?.cancel?.()
    })
    getHost().feedback("grab")
  }

  function sketchTo(at: CanvasPosition, isEnding: boolean) {
    if (!follower) return
    follower.update(at)
    if (!isEnding) return
    const { finish } = follower
    follower = null
    setSketch(null)
    end()
    finish(at)
  }

  function beginStroke(from: CanvasStrokePoint, isPen: boolean) {
    // A finger down right after picking another tool still draws with the last
    // one on the UI thread. The new one can't take a stroke.
    if (getTool()?.gesture !== "stroke") return
    stroke = { points: [from], isPen }
    setSketch({ kind: "stroke" })
    begin(() => {
      stroke = null
      setSketch(null)
      store.get().api.cancelTool()
    }, false)
  }

  function strokeTo(point: CanvasStrokePoint) {
    if (!stroke) return
    stroke.points.push(point)
    store.get().api.updateTool(stroke)
  }

  function endStroke() {
    if (!stroke) return
    const { points, isPen } = stroke
    stroke = null
    end()
    store.get().api.commitTool({
      points: simplifyStroke(points, 0.75 / getZoom()),
      isPen,
    })
    setSketch(null)
  }

  // MARK: Presses that don't move

  /** The nodes as the UI thread has them, at rest where the graph puts them. */
  let still: {
    of: ReadonlyMap<string, CanvasTouchNode>
    nodes: CanvasTouchNode[]
  } | null = null
  function getStillNodes() {
    const { placed, touch } = surface.graph.get()
    if (still?.of !== touch)
      still = {
        of: touch,
        nodes: [...touch.values()].map((node) => {
          const { x = 0, y = 0 } = placed.get(node.id)?.box ?? {}
          return { ...node, place: { get: () => ({ x, y }), set: () => {} } }
        }),
      }
    return still.nodes
  }

  /** What's under a point on the frame. */
  function find(point: CanvasPosition) {
    const viewport = store.get().api.getViewport()
    const at = screenToCanvas(point, viewport)
    const nodes = getStillNodes()
    const node = nodes[findNodeAt(nodes, at, viewport.zoom)]
    // A line runs over the group it's in, and under everything else.
    const edgeId =
      !node || node.isOpen
        ? findLineAt(
            surface.graph.get().drawings,
            at,
            LINE_REACH / viewport.zoom
          )
        : null
    return { at, node: edgeId ? undefined : node, edgeId }
  }

  function placeWithTool(tool: CanvasTool, at: CanvasPosition) {
    const { api } = store.get()
    const rect = getRectAround(at, tool.size ?? DEFAULT_TOOL_SIZE, getGrid())
    if (tool.gesture === "place") api.commitTool({ point: at, rect })
    if (tool.gesture === "rect") api.commitTool({ rect, isDragged: false })
    if (tool.gesture === "stroke")
      api.commitTool({ points: [at], isPen: false })
  }

  /** Adds something to what's picked, or takes it out. */
  function toggle(kind: "nodeIds" | "edgeIds", id: string) {
    const { api, selection } = store.get()
    const { nodeIds, edgeIds } = selection
    const picked = { nodeIds, edgeIds }
    const ids = picked[kind]
    api.select({
      ...picked,
      [kind]: ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id],
    })
  }

  function tapNode(id: string, at: CanvasPosition) {
    const { api, isSelecting, selection } = store.get()
    if (api.getNode(id)?.selectable === false) return
    if (isSelecting) {
      toggle("nodeIds", id)
      return
    }
    const box = surface.graph.get().placed.get(id)?.box
    const partId =
      box && surface.findPart(id, { x: at.x - box.x, y: at.y - box.y })
    if (partId) api.select({ nodeIds: [id], inner: { nodeId: id, id: partId } })
    else if (
      selection.nodeIds.length !== 1 ||
      selection.nodeIds[0] !== id ||
      selection.edgeIds.length > 0 ||
      selection.inner
    )
      api.select({ nodeIds: [id] })
  }

  function tap(point: CanvasPosition) {
    const { api, editing, isSelecting, isEditable, draft, mode, isDisabled } =
      store.get()
    if (mode === "static" || isDisabled) return
    if (editing) Keyboard.dismiss()
    const now = Date.now()
    const isSecond =
      now - lastTap.time < DOUBLE_TAP.delay &&
      Math.hypot(point.x - lastTap.x, point.y - lastTap.y) < DOUBLE_TAP.drift
    lastTap = { time: isSecond ? 0 : now, ...point }

    const { at, node, edgeId } = find(point)
    const tool = getTool()
    if (tool && isDrawingGesture(tool.gesture)) {
      if (isEditable || tool.mode === "any") {
        getHost().feedback("tick")
        placeWithTool(tool, at)
      }
      return
    }
    if (tool?.gesture === "pan") return

    const marked = node?.id ?? edgeId
    if (marked && draft?.marks.has(marked)) {
      draft.onPick?.(marked)
      return
    }
    if (node && (!node.isOpen || !isSelecting)) {
      // Twice on a part of a node is for that part.
      if (isSecond && store.get().selection.inner?.nodeId === node.id)
        api.openInspector()
      else if (isSecond) api.openNode(node.id)
      else {
        getHost().feedback("tick")
        tapNode(node.id, at)
      }
      return
    }
    if (edgeId) {
      getHost().feedback("tick")
      if (isSelecting) toggle("edgeIds", edgeId)
      else api.select({ edgeIds: [edgeId] })
      return
    }
    if (isSecond) getHost().zoomInAt(point)
    // While picking several, a tap beside them keeps them picked.
    else if (!isSelecting) api.clearSelection()
  }

  /** Opens the menu for what's under a finger that rested. */
  function hold(point: CanvasPosition) {
    const { api, mode, isDisabled, isEditable } = store.get()
    if (mode === "static" || isDisabled) return
    const tool = getTool()
    if (isDrawingGesture(tool?.gesture) && (isEditable || tool?.mode === "any"))
      return
    state.isHeld.set(true)
    const { at, node, edgeId } = find(point)
    if (node) {
      // What the menu acts on is what was pressed, unless it's one of several.
      if (!api.getNode(node.id)?.selected) api.select({ nodeIds: [node.id] })
      api.openMenu({ kind: "node", point, id: node.id })
    } else if (edgeId) {
      if (!api.getEdge(edgeId)?.selected) api.select({ edgeIds: [edgeId] })
      api.openMenu({ kind: "edge", point, id: edgeId })
    } else api.openMenu({ kind: "pane", point, at })
  }

  return {
    beginDrag,
    endDrag,
    beginResize,
    resizeTo,
    beginConnect,
    beginReconnect,
    aimAt,
    endConnect,
    beginBend,
    endBend,
    beginSketch,
    beginPart,
    sketchTo,
    beginStroke,
    strokeTo,
    endStroke,
    beginPan: () => getHost().onMove(),
    endPan: () => getHost().onSettle(),
    letGo,
    /** Ends a gesture from outside; false when there's none. */
    cancelGesture: () => {
      if (!cancel) return false
      // The rest of the press moves nothing.
      state.mode.set("none")
      surface.guides.set([])
      surface.over.set(null)
      letGo()
      return true
    },
    tap,
    hold,
  }
}

type GestureActions = ReturnType<typeof createGestureActions>

// MARK: On the UI thread

/** Points on screen a press may miss a line's grip by. */
const GRIP_REACH = 22
/** Points a press moves before it's more than a tap: a finger is never still. */
const LEAST_MOVE = 6
/** `getAutoPanVelocity` counts in points per frame of a 60 Hz screen. */
const FRAME = 1000 / 60

/** Follows a press, once it moves, to where the finger is. */
function createFollow(
  { x, y, zoom, finger, moved, guides, over }: CanvasSurface,
  state: GestureState,
  { aimAt, sketchTo, resizeTo }: GestureActions
) {
  const { mode, origin, settings, nodes } = state
  const { dragged, resized, inside, targets, target } = state

  const getAt = (): CanvasPosition => {
    "worklet"
    const { x: left, y: top } = finger.get()
    return {
      x: (left - x.get()) / zoom.get(),
      y: (top - y.get()) / zoom.get(),
    }
  }
  const getDelta = (): CanvasPosition => {
    "worklet"
    const at = getAt()
    const from = origin.get()
    return { x: at.x - from.x, y: at.y - from.y }
  }

  const drag = (current: Dragged) => {
    "worklet"
    const { grid } = settings.get()
    const delta = getDelta()
    const { shift, guides: lines } = getDragShift(
      current.boxes.map((box) => ({
        ...box,
        x: box.x + delta.x,
        y: box.y + delta.y,
      })),
      current.others ?? [],
      { threshold: CANVAS_PULL / zoom.get(), grid }
    )
    const total = { x: delta.x + shift.x, y: delta.y + shift.y }
    moved.set(total)
    for (const { place, x: left, y: top } of current.items)
      place.set({ x: left + total.x, y: top + total.y })
    if (lines.length > 0 || guides.get().length > 0) guides.set(lines)
    const [lead] = current.boxes
    if (!lead) return
    const middle = {
      x: lead.x + total.x + lead.width / 2,
      y: lead.y + total.y + lead.height / 2,
    }
    const found = inside
      .get()
      .find(
        (box) =>
          middle.x >= box.x &&
          middle.x <= box.x + box.width &&
          middle.y >= box.y &&
          middle.y <= box.y + box.height
      )
    const parentId = nodes
      .get()
      .find(({ id }) => id === current.rootIds[0])?.parentId
    const next = found && found.id !== parentId ? found : null
    const last = over.get()
    if (next?.x !== last?.x || next?.y !== last?.y || !next !== !last)
      over.set(next)
  }

  const aim = () => {
    "worklet"
    const next = findLineTarget(targets.get(), nodes.get(), getAt(), zoom.get())
    if (next === target.get()) return
    target.set(next)
    runOnJS(aimAt)(next)
  }

  const resize = ({ box, corner, rule }: Resized, isEnding: boolean) => {
    "worklet"
    const { grid } = settings.get()
    const delta = getDelta()
    const snap = (from: number, by: number) =>
      grid > 0 ? Math.round((from + by) / grid) * grid - from : by
    const next = getResizedBox(
      box,
      corner,
      {
        x: snap(corner.x === 1 ? box.x + box.width : box.x, delta.x),
        y: snap(corner.y === 1 ? box.y + box.height : box.y, delta.y),
      },
      rule
    )
    runOnJS(resizeTo)(next, isEnding)
  }

  const follow = (isEnding = false) => {
    "worklet"
    const current = mode.get()
    const node = dragged.get()
    const sized = resized.get()
    if (current === "drag" && node) drag(node)
    if (current === "connect" && !isEnding) aim()
    if (current === "resize" && sized) resize(sized, isEnding)
    if (current === "sketch") runOnJS(sketchTo)(getAt(), isEnding)
    if (current === "bend") {
      const { grid } = settings.get()
      const { x: left, y: top } = getDelta()
      moved.set(
        grid > 0
          ? {
              x: Math.round(left / grid) * grid,
              y: Math.round(top / grid) * grid,
            }
          : { x: left, y: top }
      )
    }
  }
  return { follow, getAt }
}

type PressPointer = {
  pointerType: PointerType
  numberOfPointers: number
  stylusData?: { pressure: number }
}

/** Decides what a press that starts to move is for, and starts it. */
function createStart(
  { x, y, zoom, moved, stroke }: CanvasSurface,
  state: GestureState,
  actions: GestureActions
) {
  const { settings, nodes, grips, mode, origin, press } = state
  const { isHeld, hasPen, isGliding, dragged, resized, targets, target } = state
  const {
    beginDrag,
    beginResize,
    beginConnect,
    beginReconnect,
    beginBend,
    beginPart,
    beginSketch,
    beginStroke,
    beginPan,
  } = actions

  const connect = (from: CanvasConnectingFrom) => {
    "worklet"
    targets.set([])
    target.set(-1)
    mode.set("connect")
    runOnJS(beginConnect)(from, null)
  }

  const pan = () => {
    "worklet"
    mode.set("pan")
    runOnJS(beginPan)()
  }

  const drag = (node: CanvasTouchNode) => {
    "worklet"
    const list = nodes.get()
    const { hasGuides, width, height } = settings.get()
    const rootIds = getDragRoots(list, node)
    // The one under the finger answers for the others.
    rootIds.sort((a, b) => Number(b === node.id) - Number(a === node.id))
    const carried = new Set(getCarriedIds(list, rootIds))
    const roots = new Set(rootIds)
    const items: Dragged["items"] = []
    const boxes: CanvasDragBox[] = []
    const others: CanvasRect[] = []
    // Nodes further off than a screen don't pull.
    const view = getVisibleRect(
      { x: x.get(), y: y.get(), zoom: zoom.get() },
      { width, height }
    )
    const near = {
      x: view.x - view.width,
      y: view.y - view.height,
      width: view.width * 3,
      height: view.height * 3,
    }
    for (const one of list) {
      const { x: left, y: top } = one.place.get()
      const box = { x: left, y: top, width: one.width, height: one.height }
      if (!carried.has(one.id)) {
        if (hasGuides && isOverlapping(near, box)) others.push(box)
        continue
      }
      items.push({ place: one.place, x: left, y: top })
      if (!roots.has(one.id)) continue
      const parent = one.isHeld
        ? list.find(({ id }) => id === one.parentId)
        : undefined
      const at = parent?.place.get()
      const dragBox: CanvasDragBox =
        parent && at
          ? {
              ...box,
              within: {
                x: at.x,
                y: at.y,
                width: parent.width,
                height: parent.height,
              },
            }
          : box
      if (one.id === rootIds[0]) boxes.unshift(dragBox)
      else boxes.push(dragBox)
    }
    moved.set({ x: 0, y: 0 })
    dragged.set({
      rootIds,
      items,
      boxes,
      others: hasGuides ? indexCanvasGuides(others) : null,
    })
    mode.set("drag")
    runOnJS(beginDrag)(rootIds)
  }

  /** A selected line's grip, a handle or a corner under the press. */
  const take = (at: CanvasPosition) => {
    "worklet"
    const list = nodes.get()
    const scale = zoom.get()
    let grip: CanvasGrip | null = null
    let least = GRIP_REACH / scale
    for (const one of grips.get()) {
      const distance = Math.hypot(one.x - at.x, one.y - at.y)
      if (distance > least) continue
      least = distance
      grip = one
    }
    if (grip?.end) {
      targets.set([])
      target.set(-1)
      mode.set("connect")
      runOnJS(beginReconnect)(grip.edgeId, grip.end)
      return true
    }
    if (grip?.bendKey) {
      moved.set({ x: 0, y: 0 })
      mode.set("bend")
      runOnJS(beginBend)(grip.edgeId, grip.bendKey)
      return true
    }
    const handle = findHandleAt(list, at, scale)
    if (handle) {
      connect({
        nodeId: handle.node.id,
        handleId: handle.handle.id,
        kind: handle.handle.kind,
      })
      return true
    }
    const corner = findCornerAt(list, at, scale)
    if (corner?.node.resize) {
      const { node } = corner
      const { x: left, y: top } = node.place.get()
      resized.set({
        id: node.id,
        box: { x: left, y: top, width: node.width, height: node.height },
        corner: corner.corner,
        rule: node.resize ?? {
          minWidth: 0,
          minHeight: 0,
          isProportional: false,
        },
      })
      mode.set("resize")
      runOnJS(beginResize)(node.id)
      return true
    }
    return false
  }

  /** What the tool in use does with it; false when it only pans. */
  const draw = (at: CanvasPosition, event: PressPointer) => {
    "worklet"
    const { drawing, isLoose } = settings.get()
    if (drawing === "stroke") {
      const isPen = event.pointerType === PointerType.STYLUS
      if (event.pointerType === PointerType.TOUCH && hasPen.get()) return false
      const pressure = isPen ? event.stylusData?.pressure : undefined
      stroke.set(`M${at.x} ${at.y}`)
      mode.set("stroke")
      runOnJS(beginStroke)(
        pressure === undefined ? at : { ...at, pressure },
        isPen
      )
      return true
    }
    if (drawing === "line") {
      const list = nodes.get()
      const on = findHandleAt(list, at, zoom.get())
      if (on?.handle.kind === "source") {
        connect({ nodeId: on.node.id, handleId: on.handle.id, kind: "source" })
        return true
      }
      const node = list[findNodeAt(list, at, zoom.get())]
      const source = node?.handles.find(
        ({ kind, isSide }) => kind === "source" && !isSide
      )
      if (
        node?.isConnectable &&
        !node.isOpen &&
        (node.isOutlined || source !== undefined)
      ) {
        connect({
          nodeId: node.id,
          handleId: node.isOutlined ? null : (source?.id ?? null),
          kind: "source",
        })
        return true
      }
      if (!isLoose) return false
    }
    mode.set("sketch")
    runOnJS(beginSketch)(at, false)
    return true
  }

  return (event: PressPointer) => {
    "worklet"
    // A move asked for in code gives way to a finger.
    cancelAnimation(x)
    cancelAnimation(y)
    cancelAnimation(zoom)
    const now = settings.get()
    const { x: left, y: top } = press.get()
    const at = {
      x: (left - x.get()) / zoom.get(),
      y: (top - y.get()) / zoom.get(),
    }
    origin.set(at)
    if (isHeld.get()) {
      mode.set("none")
      return
    }
    // Two fingers on a trackpad scroll the view.
    const isScroll = event.numberOfPointers === 0
    if (isScroll || now.isHand || isGliding.get()) {
      pan()
      return
    }
    if (now.drawing) {
      if (!draw(at, event)) pan()
      return
    }
    if (now.isEditable && take(at)) return
    const list = nodes.get()
    const node = list[findNodeAt(list, at, zoom.get())]
    const isFinger = event.pointerType === PointerType.TOUCH
    if (node?.held) {
      const { x: nodeX, y: nodeY } = node.place.get()
      if (isInBox({ x: at.x - nodeX, y: at.y - nodeY }, node.held)) {
        mode.set("sketch")
        runOnJS(beginPart)(node.id)
        return
      }
    }
    if (node) {
      const isStill = isFinger && isFillingView(node, zoom.get(), now)
      if (node.isMovable && !isStill) drag(node)
      else pan()
      return
    }
    if (isFinger ? now.canBox && !hasPen.get() : now.canBoxByPointer) {
      mode.set("sketch")
      runOnJS(beginSketch)(at, true)
      return
    }
    pan()
  }
}

// MARK: The gesture

type CanvasGestureOptions = {
  surface: CanvasSurface
  /** Off for a picture and for a disabled canvas. */
  isInteractive: boolean
  store: CanvasStore<CanvasController>
  host: Omit<GestureHost, "setFollowing">
}

/**
 * The gesture for a canvas's frame, its presses that don't move, and what
 * they read, which the engine keeps up to date.
 */
function useCanvasGestures({
  surface,
  isInteractive,
  store,
  host,
}: CanvasGestureOptions) {
  const [state] = React.useState(createGestureState)
  const latest = React.useRef<GestureHost>({ ...host, setFollowing: () => {} })
  const [ownActions] = React.useState(() =>
    createGestureActions(surface, state, store, () => latest.current)
  )
  const actions = useReleasedCallbacks(ownActions)
  const { follow, getAt, start } = React.useMemo(
    () => ({
      ...createFollow(surface, state, actions),
      start: createStart(surface, state, actions),
    }),
    [actions, state, surface]
  )

  // The view moves towards a finger held at its edge, and what it holds along.
  const { x, y, finger } = surface
  const { mode, press, settings } = state
  const followEdge = React.useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      "worklet"
      const current = mode.get()
      if (current !== "drag" && current !== "connect" && current !== "sketch")
        return
      const to = finger.get()
      const from = press.get()
      const speed = getAutoPanVelocity(to, settings.get())
      const share = (timeSincePreviousFrame ?? FRAME) / FRAME
      // Towards an edge only: a drag that starts beside one goes away from it.
      const isTowards = (by: number, now: number, then: number) =>
        by > 0 ? now < then : now > then
      const dx = isTowards(speed.x, to.x, from.x) ? speed.x * share : 0
      const dy = isTowards(speed.y, to.y, from.y) ? speed.y * share : 0
      if (dx === 0 && dy === 0) return
      x.set(x.get() + dx)
      y.set(y.get() + dy)
      follow()
    },
    [finger, follow, mode, press, settings, x, y]
  )
  const { setActive } = useFrameCallback(followEdge, false)
  React.useLayoutEffect(() => {
    latest.current = { ...host, setFollowing: setActive }
  })

  const gesture = React.useMemo(() => {
    const { isHeld, hasPen, pinching, dragged, resized } = state
    const { zoom, stroke, moved, guides, over } = surface
    const {
      endDrag,
      endConnect,
      endBend,
      endStroke,
      strokeTo,
      beginPan,
      endPan,
      letGo,
    } = actions

    const finish = () => {
      "worklet"
      const current = mode.get()
      if (current === "none") return
      if (current === "pan") runOnJS(endPan)()
      if (current === "drag") {
        const { rootIds = [] } = dragged.get() ?? {}
        runOnJS(endDrag)(rootIds, moved.get())
      }
      if (current === "resize" || current === "sketch") follow(true)
      if (current === "connect") runOnJS(endConnect)(press.get(), finger.get())
      if (current === "bend") runOnJS(endBend)(moved.get())
      if (current === "stroke") runOnJS(endStroke)()
    }
    const rest = () => {
      "worklet"
      mode.set("idle")
      dragged.set(null)
      resized.set(null)
      if (guides.get().length > 0) guides.set([])
      over.set(null)
    }

    const pan = Gesture.Pan()
      .enabled(isInteractive)
      .maxPointers(1)
      .minDistance(LEAST_MOVE)
      .enableTrackpadTwoFingerGesture(true)
      .onBegin((event) => {
        isHeld.set(false)
        press.set({ x: event.x, y: event.y })
        finger.set({ x: event.x, y: event.y })
        if (event.pointerType === PointerType.STYLUS) hasPen.set(true)
      })
      .onStart((event) => {
        if (pinching.get()) {
          mode.set("pan")
          return
        }
        finger.set({ x: event.x, y: event.y })
        start(event)
      })
      .onChange((event) => {
        const current = mode.get()
        finger.set({ x: event.x, y: event.y })
        if (current === "pan") {
          if (pinching.get()) return
          x.set(x.get() + event.changeX)
          y.set(y.get() + event.changeY)
          return
        }
        if (current === "stroke") {
          const at = getAt()
          const pressure = event.stylusData?.pressure
          stroke.set(`${stroke.get()}L${at.x} ${at.y}`)
          runOnJS(strokeTo)(pressure === undefined ? at : { ...at, pressure })
          return
        }
        follow()
      })
      .onFinalize((_event, isDone) => {
        if (mode.get() === "idle") return
        if (isDone) finish()
        else if (mode.get() === "pan") runOnJS(endPan)()
        else runOnJS(letGo)()
        rest()
      })

    // Pan and pinch run together and both move the canvas by the step since
    // their last event, never from where they started: a pan that woke on the
    // first finger, a pinch that loses a finger, and a pan that carries on
    // after it, each pick up where the other left the canvas.
    const pinch = Gesture.Pinch()
      .enabled(isInteractive)
      .onStart(({ focalX, focalY, scale, numberOfPointers }) => {
        // The second finger says the first wasn't meant to drag or draw.
        const current = mode.get()
        if (current !== "idle" && current !== "pan" && current !== "none") {
          rest()
          mode.set("pan")
          runOnJS(letGo)()
        }
        cancelAnimation(x)
        cancelAnimation(y)
        cancelAnimation(zoom)
        pinching.set({ focalX, focalY, scale, pointers: numberOfPointers })
        runOnJS(beginPan)()
      })
      .onUpdate(({ focalX, focalY, scale, numberOfPointers }) => {
        const last = pinching.get()
        const next = { focalX, focalY, scale, pointers: numberOfPointers }
        pinching.set(next)
        // iOS moves the centre onto the finger that stays when one lifts, and
        // back when it lands: wait for two fingers and start the step there.
        if (!last || numberOfPointers < 2 || numberOfPointers !== last.pointers)
          return
        const { minZoom, maxZoom } = settings.get()
        const viewport = pinchViewport(
          { x: x.get(), y: y.get(), zoom: zoom.get() },
          {
            focal: { x: focalX, y: focalY },
            previousFocal: { x: last.focalX, y: last.focalY },
            scaleChange: last.scale === 0 ? 1 : scale / last.scale,
          },
          minZoom,
          maxZoom
        )
        x.set(viewport.x)
        y.set(viewport.y)
        zoom.set(viewport.zoom)
      })
      .onFinalize(() => {
        if (!pinching.get()) return
        pinching.set(null)
        runOnJS(endPan)()
      })
    return Gesture.Simultaneous(pan, pinch)
  }, [
    actions,
    finger,
    follow,
    getAt,
    isInteractive,
    mode,
    press,
    settings,
    start,
    state,
    surface,
    x,
    y,
  ])

  /** Where a press landed, from the frame's corner. */
  const withPoint =
    (run: (point: CanvasPosition) => void) =>
    (event: GestureResponderEvent) => {
      const { pageX, pageY } = event.nativeEvent
      surface.frame.current?.measure((_x, _y, _width, _height, left, top) =>
        run({ x: pageX - left, y: pageY - top })
      )
    }
  return {
    gesture,
    state,
    cancelGesture: actions.cancelGesture,
    onPress: withPoint(actions.tap),
    onLongPress: withPoint(actions.hold),
  }
}

// MARK: What's drawn meanwhile

const canvasSketchVariants = cva("cn-canvas-sketch")
const canvasSketchFillVariants = cva("cn-canvas-sketch-fill")
const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedG = Animated.createAnimatedComponent(G)

type MatrixProps = React.ComponentProps<typeof G> & { matrix?: number[] }

/** Draws in canvas units over the frame, moving with the view. */
function CanvasFrameSheet({
  size,
  style,
  children,
}: {
  size: CanvasSize
  style?: ViewStyle
  children: React.ReactNode
}) {
  const { x, y, zoom } = useCanvasSurface("CanvasEngine")
  const animatedProps = useAnimatedProps<MatrixProps>(() => ({
    matrix: [zoom.get(), 0, 0, zoom.get(), x.get(), y.get()],
  }))
  return (
    <View pointerEvents="none" className="absolute top-0 left-0" style={style}>
      <Svg width={size.width} height={size.height}>
        <AnimatedG animatedProps={animatedProps}>{children}</AnimatedG>
      </Svg>
    </View>
  )
}

/** The box, the shape or the line a gesture is drawing. */
function CanvasSketchView({ size }: { size: CanvasSize }) {
  const surface = useCanvasSurface("CanvasEngine")
  const sketch = useTrackedSelector(surface.sketch, (state) => state.sketch)
  if (!sketch || sketch.kind === "part") return null
  return <CanvasOpenSketch sketch={sketch} size={size} />
}

function CanvasOpenSketch({
  sketch,
  size,
}: {
  sketch: Exclude<CanvasSketch, { kind: "part" }>
  size: CanvasSize
}) {
  const { api, tool, tools, getToolSettings, kit } =
    useCanvasContext("CanvasGestures")
  // The path a drag has reached, in the canvas's look.
  const draw = (path: string) => kit.look?.drawLine(path, "preview") ?? path
  const getMark = usePaletteMark()
  const scheme = useCanvasScheme()
  const ink = useClassColor(canvasSketchVariants(), "#171717")
  const wash = useClassColor(canvasSketchFillVariants(), "#17171710")
  const preview =
    sketch.kind === "select"
      ? {}
      : getToolPreview(
          tools.find(({ id }) => id === tool),
          getToolSettings(tool)
        )
  const { color, width = 2, opacity, outline, isMarker } = preview
  const mark = color ? getMark(color) : ink
  const stroke =
    color && isMarker ? getShade(mark, CANVAS_SHADES.marker[scheme]) : mark
  // As thin on screen at any zoom.
  const hairline = 1.5 / api.getViewport().zoom
  return (
    <CanvasFrameSheet
      size={size}
      style={
        isMarker
          ? { mixBlendMode: scheme === "dark" ? "screen" : "multiply" }
          : undefined
      }
    >
      <G opacity={opacity ?? 1} data-slot="canvas-sketch">
        {sketch.kind === "stroke" ? (
          <CanvasSketchStroke color={stroke} width={width} />
        ) : sketch.kind === "line" ? (
          <Path
            d={draw(
              `M${sketch.from.x} ${sketch.from.y}L${sketch.to.x} ${sketch.to.y}`
            )}
            fill="none"
            stroke={stroke}
            strokeWidth={width}
            strokeLinecap="round"
          />
        ) : outline ? (
          <G x={sketch.rect.x} y={sketch.rect.y}>
            <Path
              d={draw(outline(sketch.rect).path)}
              fill={wash}
              stroke={stroke}
              strokeWidth={hairline}
              strokeLinejoin="round"
            />
          </G>
        ) : (
          <Rect
            {...sketch.rect}
            fill={wash}
            stroke={stroke}
            strokeWidth={hairline}
          />
        )}
      </G>
    </CanvasFrameSheet>
  )
}

/** The stroke under the finger, which the UI thread draws as it goes. */
function CanvasSketchStroke({
  color,
  width,
}: {
  color: string
  width: number
}) {
  const { stroke } = useCanvasSurface("CanvasGestures")
  const animatedProps = useAnimatedProps(() => ({ d: stroke.get() }))
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

/** A line across the canvas where a dragged node lines up with another. */
function CanvasGuide({
  orientation,
}: {
  orientation: "vertical" | "horizontal"
}) {
  const { guides, x, y, zoom } = useCanvasSurface("CanvasEngine")
  const style = useAnimatedStyle(() => {
    const guide = guides.get().find((one) => one.orientation === orientation)
    if (!guide) return { opacity: 0, width: 0, height: 0 }
    const length = (guide.to - guide.from) * zoom.get()
    const isVertical = orientation === "vertical"
    return {
      opacity: 1,
      width: isVertical ? 1 : length,
      height: isVertical ? length : 1,
      transform: [
        {
          translateX:
            (isVertical ? guide.position : guide.from) * zoom.get() + x.get(),
        },
        {
          translateY:
            (isVertical ? guide.from : guide.position) * zoom.get() + y.get(),
        },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="canvas-guide"
      data-orientation={orientation}
      className="cn-canvas-guide absolute top-0 left-0"
      style={style}
    />
  )
}

/** The group a drag would end in, ringed. */
function CanvasDropRing() {
  const { over, x, y, zoom } = useCanvasSurface("CanvasEngine")
  const style = useAnimatedStyle(() => {
    const box = over.get()
    if (!box) return { opacity: 0, width: 0, height: 0 }
    return {
      opacity: 1,
      width: box.width * zoom.get(),
      height: box.height * zoom.get(),
      transform: [
        { translateX: box.x * zoom.get() + x.get() },
        { translateY: box.y * zoom.get() + y.get() },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="canvas-drop-ring"
      className="cn-canvas-drop-ring absolute top-0 left-0"
      style={style}
    />
  )
}

/** Why the handle under the finger can't take the line, over the finger. */
function CanvasReason({ size }: { size: CanvasSize }) {
  const surface = useCanvasSurface("CanvasEngine")
  const { finger } = surface
  const refusal = useCanvasGesture(surface, (live) =>
    live?.kind === "connect" ? (live.aim?.refusal ?? null) : null
  )
  const style = useAnimatedStyle(() => {
    const { x: left, y: top } = finger.get()
    return { transform: [{ translateX: left }, { translateY: top }] }
  })
  if (!refusal) return null
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute top-0 left-0"
      style={[{ maxWidth: size.width }, style]}
    >
      <View
        data-slot="canvas-reason"
        className="cn-canvas-reason -translate-x-1/2 -translate-y-full"
      >
        <Text className="cn-canvas-reason-text">{refusal}</Text>
      </View>
    </Animated.View>
  )
}

export {
  CanvasDropRing,
  CanvasFrameSheet,
  CanvasGuide,
  CanvasReason,
  CanvasSketchView,
  useCanvasGestures,
  type CanvasTouchSettings,
}
