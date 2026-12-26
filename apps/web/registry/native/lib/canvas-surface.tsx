import * as React from "react"
import { type View } from "react-native"
import { makeMutable, type SharedValue } from "react-native-reanimated"

import { type CanvasBentLine } from "@/registry/fabricator/shared/lib/canvas-edge-bends"
import { type CanvasEdgeDrawing } from "@/registry/fabricator/shared/lib/canvas-edge-model"
import { type CanvasSide } from "@/registry/fabricator/shared/lib/canvas-geometry"
import { type CanvasGuide } from "@/registry/fabricator/shared/lib/canvas-guides"
import { type CanvasPartPlace } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  type CanvasConnection,
  type CanvasEdge,
  type CanvasHandleKind,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  type CanvasViewport,
  getPortKey,
} from "@/registry/fabricator/shared/lib/canvas-model"
import { createRouteIndex } from "@/registry/fabricator/shared/lib/canvas-route-index"
import { type CanvasPanelPosition } from "@/registry/fabricator/shared/lib/canvas-viewport"
import {
  createTrackedStore,
  useTrackedSelector,
} from "@/registry/fabricator/shared/lib/tracked-store"
import { type CanvasPlacedGraph } from "@/registry/native/lib/canvas-placed-model"
import {
  type CanvasResizeRule,
  type CanvasTouchHandle,
  type CanvasTouchNode,
} from "@/registry/native/lib/canvas-touch-model"

// What the native Canvas engine shares with its nodes, lines and gestures.
// Where the view and every node are lives in shared values, so a pan, a pinch
// or a drag moves views on the UI thread and React hears of it when it ends.
// The website's engine is React Flow; this is the native one's own.

/** A view as its ref holds it, to measure. */
type CanvasViewRef = React.ComponentRef<typeof View>

type CanvasConnectingFrom = {
  nodeId: string
  handleId: string | null
  kind: CanvasHandleKind
}

/** What a line being dragged would join, and whether it may. */
type CanvasAim = {
  nodeId: string
  handleId: string | null
  kind: CanvasHandleKind
  /** Why it can't; null when it can. */
  refusal: string | null
}

/**
 * What moves right now, for what has to be drawn differently meanwhile: the
 * lines in `edgeIds` are left out of those that stand still.
 */
type CanvasLive = { edgeIds: ReadonlySet<string> } & (
  | { kind: "drag" | "glide" | "resize"; nodeIds: ReadonlySet<string> }
  | {
      kind: "connect"
      from: CanvasConnectingFrom
      /** The edge it already is, when one of its ends is moving. */
      edgeId: string | null
      aim: CanvasAim | null
    }
  | { kind: "bend"; edge: CanvasEdge; line: CanvasBentLine; bendKey: string }
)

/** What a gesture will do, as it's drawn. */
type CanvasSketch =
  | { kind: "select" | "place" | "rect"; rect: CanvasRect }
  | { kind: "line"; from: CanvasPosition; to: CanvasPosition }
  | { kind: "stroke" }
  /** A part of a node on the move, which its kind draws. */
  | { kind: "part" }

/** A place on a selected line to take hold of. */
type CanvasGrip = CanvasPosition & {
  edgeId: string
  /** Which end moves, or which bend. */
  end: CanvasHandleKind | null
  bendKey: string | null
}

type CanvasLaidOut = {
  placed: CanvasPlacedGraph
  /** The same nodes as the UI thread reads them. */
  touch: ReadonlyMap<string, CanvasTouchNode>
  /** Every line's place among those between the same two nodes. */
  lanes: ReadonlyMap<string, number>
  /** The lines as they're drawn, to find the one a press is on. */
  drawings: ReadonlyMap<string, CanvasEdgeDrawing>
}

type HandleView = {
  id: string | null
  kind: CanvasHandleKind
  side: CanvasSide
  ref: React.RefObject<CanvasViewRef | null>
}

/** A drag that's followed in JavaScript, in canvas units. */
type CanvasFollower = {
  update: (at: CanvasPosition) => void
  finish: (at: CanvasPosition) => void
  cancel?: () => void
}

/**
 * How a node answers for what's drawn in it: a screen of a wireframe has parts
 * a tap picks and a finger moves. Points are counted from its corner.
 */
type CanvasPartHost = {
  /** The part a tap picks there; null picks the node. */
  pick: (point: CanvasPosition) => string | null
  /** The picked part. A drag that starts on it moves it, not the node. */
  held: CanvasRect | null
  /** Moves the picked part along with a finger. */
  follow: () => CanvasFollower | null
  /** Where in it something let go of there would land. */
  getPlace: (point: CanvasPosition, value: unknown) => CanvasPartPlace | null
}

type NodeViews = {
  ref: React.RefObject<CanvasViewRef | null> | null
  handles: Map<string, HandleView>
  parts: Map<string, React.RefObject<CanvasViewRef | null>>
  resize: CanvasResizeRule | null
  stroke: CanvasTouchNode["stroke"]
  partHost: CanvasPartHost | null
}

/** What to do once views were measured. */
type OnMeasured = (
  sizes: ReadonlyMap<string, CanvasSize>,
  hasMovedHandles: boolean
) => void

const NOTHING_LIVE: { live: CanvasLive | null } = { live: null }
const NOTHING_DRAWN: { sketch: CanvasSketch | null } = { sketch: null }

/** A view's box counted from another's, without the zoom. */
function measureIn(
  ref: React.RefObject<CanvasViewRef | null>,
  host: CanvasViewRef | null
): CanvasRect | null {
  let box: CanvasRect | null = null
  if (host)
    ref.current?.measureLayout(host, (x, y, width, height) => {
      box = { x, y, width, height }
    })
  return box
}

function isSameHandle(a: CanvasTouchHandle, b: CanvasTouchHandle | undefined) {
  return (
    b !== undefined &&
    a.id === b.id &&
    a.kind === b.kind &&
    a.side === b.side &&
    a.x === b.x &&
    a.y === b.y
  )
}

/** Everything a canvas keeps between renders, made once. */
function createCanvasSurface({ x, y, zoom }: CanvasViewport) {
  const views = new Map<string, NodeViews>()
  const places = new Map<string, SharedValue<CanvasPosition>>()
  /** What each place was last set to from here. */
  const written = new Map<string, CanvasPosition>()
  const sizes = new Map<string, CanvasSize>()
  const handles = new Map<string, readonly CanvasTouchHandle[]>()
  const waiting = new Set<string>()
  const frame: React.RefObject<CanvasViewRef | null> = { current: null }
  let onMeasured: OnMeasured | null = null
  let isFlushing = false
  /** How a press reads a node changed, though its size may not have. */
  let isStale = false

  function getViews(id: string): NodeViews {
    const known = views.get(id)
    if (known) return known
    const next: NodeViews = {
      ref: null,
      handles: new Map(),
      parts: new Map(),
      resize: null,
      stroke: undefined,
      partHost: null,
    }
    views.set(id, next)
    return next
  }

  function measureHandles(id: string, { ref, handles: own }: NodeViews) {
    const last = handles.get(id) ?? []
    const next = [...own.values()].flatMap(
      ({ ref: view, ...spec }): CanvasTouchHandle[] => {
        const box = measureIn(view, ref?.current ?? null)
        return box
          ? [
              {
                ...spec,
                x: box.x + box.width / 2,
                y: box.y + box.height / 2,
              },
            ]
          : []
      }
    )
    const isSame =
      next.length === last.length &&
      next.every((handle, index) => isSameHandle(handle, last[index]))
    if (isSame) return false
    handles.set(id, next)
    return true
  }

  /** Reads what's waiting off the screen, all at once. */
  function flush() {
    if (waiting.size === 0) return
    const ids = [...waiting]
    waiting.clear()
    const changed = new Map<string, CanvasSize>()
    let hasMovedHandles = isStale
    isStale = false
    for (const id of ids) {
      const own = views.get(id)
      if (!own?.ref) continue
      const box = measureIn(own.ref, own.ref.current)
      if (!box || box.width === 0) continue
      const { width, height } = box
      const last = sizes.get(id)
      if (last?.width !== width || last.height !== height) {
        sizes.set(id, { width, height })
        changed.set(id, { width, height })
      }
      if (measureHandles(id, own)) hasMovedHandles = true
    }
    if (changed.size > 0 || hasMovedHandles)
      onMeasured?.(changed, hasMovedHandles)
  }

  /** Asks for a node's size and handles again, before the next frame. */
  function measure(id: string) {
    waiting.add(id)
    if (isFlushing) return
    isFlushing = true
    queueMicrotask(() => {
      isFlushing = false
      flush()
    })
  }

  return {
    x: makeMutable(x),
    y: makeMutable(y),
    zoom: makeMutable(zoom),
    size: makeMutable<CanvasSize>({ width: 0, height: 0 }),
    /** The finger, from the frame's corner. */
    finger: makeMutable<CanvasPosition>({ x: 0, y: 0 }),
    /** How far a drag or a bend has gone, in canvas units. */
    moved: makeMutable<CanvasPosition>({ x: 0, y: 0 }),
    /** The stroke being drawn, as a path. */
    stroke: makeMutable(""),
    /** What a drag is lined up with. */
    guides: makeMutable<CanvasGuide[]>([]),
    /** The group a drag would go into, as its box on the canvas. */
    over: makeMutable<CanvasRect | null>(null),

    live: createTrackedStore(NOTHING_LIVE),
    sketch: createTrackedStore(NOTHING_DRAWN),
    /** The graph as it's laid out, for what isn't drawn by React. */
    graph: createTrackedStore<CanvasLaidOut>({
      placed: new Map(),
      touch: new Map(),
      lanes: new Map(),
      drawings: new Map(),
    }),
    routes: createRouteIndex(),

    /**
     * Nodes a drag moved without the graph; true for those a refused drop left
     * where they shouldn't be, which travel back.
     */
    adrift: new Map<string, boolean>(),

    sizes,
    handles,
    measure,
    flush,
    onMeasured: (next: OnMeasured) => {
      onMeasured = next
    },

    /** Where a node is drawn, which a drag moves without telling React. */
    getPlace: (id: string, start?: CanvasPosition) => {
      const known = places.get(id)
      if (known) return known
      const next = makeMutable(start ?? { x: 0, y: 0 })
      places.set(id, next)
      written.set(id, start ?? { x: 0, y: 0 })
      return next
    },
    /** Puts a node where the graph has it; `animate` makes the way there. */
    setPlace: (
      id: string,
      { x: left, y: top }: CanvasPosition,
      {
        isForced = false,
        animate,
      }: {
        /** A gesture moved it, so what was written last no longer holds. */
        isForced?: boolean
        animate?: (
          place: SharedValue<CanvasPosition>,
          to: CanvasPosition
        ) => void
      } = {}
    ) => {
      const place = places.get(id)
      const last = written.get(id)
      if (!place || (!isForced && last?.x === left && last.y === top))
        return false
      const to = { x: left, y: top }
      written.set(id, to)
      if (animate) animate(place, to)
      else place.set(to)
      return true
    },
    /** Whether the graph now has a node somewhere else. */
    isAway: (id: string, { x: left, y: top }: CanvasPosition) => {
      const last = written.get(id)
      return last !== undefined && (last.x !== left || last.y !== top)
    },
    forget: (isKept: (id: string) => boolean) => {
      for (const id of [...places.keys()]) {
        if (isKept(id)) continue
        places.delete(id)
        written.delete(id)
        sizes.delete(id)
        handles.delete(id)
      }
    },

    getViews,
    getStroke: (id: string) => views.get(id)?.stroke,
    getResize: (id: string) => views.get(id)?.resize ?? null,
    getPartHost: (id: string) => views.get(id)?.partHost ?? null,
    addNode: (id: string, ref: React.RefObject<CanvasViewRef | null>) => {
      const own = getViews(id)
      own.ref = ref
      return () => {
        if (own.ref === ref) own.ref = null
      }
    },
    addHandle: (id: string, handle: HandleView) => {
      const key = getPortKey(handle.kind, handle.id)
      const { handles: own } = getViews(id)
      own.set(key, handle)
      measure(id)
      return () => {
        if (own.get(key) === handle) own.delete(key)
        measure(id)
      }
    },
    addPart: (
      id: string,
      partId: string,
      ref: React.RefObject<CanvasViewRef | null>
    ) => {
      const { parts } = getViews(id)
      parts.set(partId, ref)
      return () => {
        if (parts.get(partId) === ref) parts.delete(partId)
      }
    },
    setResize: (id: string, rule: CanvasResizeRule | null) => {
      getViews(id).resize = rule
      isStale = true
      measure(id)
    },
    setStroke: (id: string, stroke: CanvasTouchNode["stroke"]) => {
      getViews(id).stroke = stroke
      isStale = true
      measure(id)
    },
    /** For a node that knows where its parts are without a view for each. */
    setPartHost: (id: string, host: CanvasPartHost | null) => {
      getViews(id).partHost = host
      isStale = true
      measure(id)
    },
    /** The part of a node under a point counted from its corner. */
    findPart: (id: string, point: CanvasPosition): string | null => {
      const own = views.get(id)
      if (!own?.ref) return null
      if (own.partHost) return own.partHost.pick(point)
      let found: { id: string; area: number } | null = null
      for (const [partId, ref] of own.parts) {
        const box = measureIn(ref, own.ref.current)
        if (
          !box ||
          point.x < box.x ||
          point.y < box.y ||
          point.x > box.x + box.width ||
          point.y > box.y + box.height
        )
          continue
        // The smallest is the innermost.
        const area = box.width * box.height
        if (!found || area <= found.area) found = { id: partId, area }
      }
      return found?.id ?? null
    },

    /** The canvas's frame, which panels are measured in. */
    frame,
    /** Where a panel's content is, `padding` being the room around it. */
    getPanelBox: (
      ref: React.RefObject<CanvasViewRef | null>,
      position: CanvasPanelPosition,
      padding: number
    ) => {
      const box = measureIn(ref, frame.current)
      if (!box || box.width <= padding * 2 || box.height <= padding * 2)
        return null
      const rect = {
        x: box.x + padding,
        y: box.y + padding,
        width: box.width - padding * 2,
        height: box.height - padding * 2,
      }
      return { position, rect }
    },
  }
}

type CanvasSurface = ReturnType<typeof createCanvasSurface>

const CanvasSurfaceContext = React.createContext<CanvasSurface | null>(null)

class CanvasSurfaceError extends Error {
  constructor(part: string) {
    super(`${part} must be inside a <Canvas>.`)
    this.name = "CanvasSurfaceError"
  }
}

function useCanvasSurface(part: string) {
  const surface = React.useContext(CanvasSurfaceContext)
  if (!surface) throw new CanvasSurfaceError(part)
  return surface
}

/** One thing about the gesture in progress; renders when the answer changes. */
function useCanvasGesture<TValue>(
  { live }: Pick<CanvasSurface, "live">,
  select: (live: CanvasLive | null) => TValue
) {
  return useTrackedSelector(live, (state) => select(state.live))
}

/** The connection a line let go over a handle would make. */
function getAimedConnection(
  from: CanvasConnectingFrom,
  target: Pick<CanvasAim, "nodeId" | "handleId">
): CanvasConnection {
  return from.kind === "source"
    ? {
        source: from.nodeId,
        sourceHandle: from.handleId,
        target: target.nodeId,
        targetHandle: target.handleId,
      }
    : {
        source: target.nodeId,
        sourceHandle: target.handleId,
        target: from.nodeId,
        targetHandle: from.handleId,
      }
}

export {
  CanvasSurfaceContext,
  createCanvasSurface,
  getAimedConnection,
  measureIn,
  useCanvasGesture,
  useCanvasSurface,
  type CanvasAim,
  type CanvasConnectingFrom,
  type CanvasFollower,
  type CanvasGrip,
  type CanvasLive,
  type CanvasPartHost,
  type CanvasSketch,
  type CanvasSurface,
}
