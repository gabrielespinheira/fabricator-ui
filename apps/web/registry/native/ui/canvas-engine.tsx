import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  AccessibilityInfo,
  Keyboard,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated, {
  ReduceMotion,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from "react-native-reanimated"
import Svg, { Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import { useTypingInView } from "@/registry/fabricator/shared/hooks/use-canvas"
import {
  getEdgeLanes,
  isRoutedEdge,
} from "@/registry/fabricator/shared/lib/canvas-edge-model"
import { MOST_GLIDING } from "@/registry/fabricator/shared/lib/canvas-glide"
import { getEdgeRoute } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  type CanvasEdge,
  type CanvasNode,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  type CanvasViewport,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  createVisibleGraph,
  getDraftGraph,
} from "@/registry/fabricator/shared/lib/canvas-structure"
import {
  type CanvasToolGesture,
  isDrawingGesture,
} from "@/registry/fabricator/shared/lib/canvas-tool-model"
import {
  type CanvasFitOptions,
  type CanvasLevelOfDetail,
  canvasToScreen,
  getLevelOfDetail,
  getNextZoom,
  getOpeningViewport,
  getViewportForBounds,
  getViewportToReveal,
  getVisibleRect,
  isOverlapping,
  NARROW_WIDTH,
  screenToCanvas,
  zoomAt,
} from "@/registry/fabricator/shared/lib/canvas-viewport"
import { useTrackedSelector } from "@/registry/fabricator/shared/lib/tracked-store"
import {
  type CanvasPlacedGraph,
  getJoinedEdgeIds,
  getLayers,
  getLinePoints,
  getMapFit,
  getPlacedHandle,
  getTouchNodes,
  placeNodes,
} from "@/registry/native/lib/canvas-placed-model"
import {
  type CanvasSurface,
  CanvasSurfaceContext,
  createCanvasSurface,
  useCanvasGesture,
  useCanvasSurface,
} from "@/registry/native/lib/canvas-surface"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMotion } from "@/registry/native/lib/motion"
import {
  CanvasBackground,
  type CanvasBackgroundKind,
} from "@/registry/native/ui/canvas-background"
import {
  CanvasLevelContext,
  CanvasNarrowContext,
  useCanvasContext,
} from "@/registry/native/ui/canvas-context"
import {
  CanvasConnectionLine,
  CanvasEdgeWords,
  CanvasGrips,
  CanvasLines,
  CanvasMovingLine,
  CanvasMovingWords,
  drawLine,
  type DrawnLine,
  getGrips,
  getMovingLines,
} from "@/registry/native/ui/canvas-edge"
import {
  CanvasDropRing,
  CanvasFrameSheet,
  CanvasGuide,
  CanvasReason,
  CanvasSketchView,
  type CanvasTouchSettings,
  useCanvasGestures,
} from "@/registry/native/ui/canvas-gestures"
import { CanvasNodeView } from "@/registry/native/ui/canvas-node-view"
import { DensityScope } from "@/registry/native/ui/density"

// The native engine under a Canvas, in place of the website's React Flow. The
// view and every node's place are shared values, so panning, zooming and
// dragging move views on the UI thread; React lays the graph out, draws what's
// near the view and hears of a gesture when it's over. It hands the controller
// the same port as the website's, so everything above it is the same code.

type CanvasPanInput = "scroll" | "drag"

/** Above this many nodes, those far outside the view aren't drawn. */
const CULL_FROM = 150
/** How much of the frame is drawn beyond each of its sides. */
const MARGIN = 0.5
/** How far the zoom goes from what's drawn before it's drawn again. */
const LEAST_RATIO = 0.7
const MOST_RATIO = 1.45

const NO_IDS: ReadonlySet<string> = new Set()
const EMPTY_SIZE: CanvasSize = { width: 0, height: 0 }

function isSameViewport(a: CanvasViewport, b: CanvasViewport) {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom
}

/** The part of the canvas that's drawn: the view with room around it. */
function getDrawnArea(viewport: CanvasViewport, size: CanvasSize): CanvasRect {
  const view = getVisibleRect(viewport, size)
  return {
    x: view.x - view.width * MARGIN,
    y: view.y - view.height * MARGIN,
    width: view.width * (1 + MARGIN * 2),
    height: view.height * (1 + MARGIN * 2),
  }
}

/** Whether the view has left what was drawn for `last` far enough behind. */
function isFarFrom(
  last: CanvasViewport,
  next: CanvasViewport,
  size: CanvasSize
) {
  const ratio = next.zoom / last.zoom
  if (ratio < LEAST_RATIO || ratio > MOST_RATIO) return true
  const area = getDrawnArea(last, size)
  const view = getVisibleRect(next, size)
  // Half the margin, so there's time to draw before the edge shows.
  const room = {
    x: (area.width - view.width) / 4,
    y: (area.height - view.height) / 4,
  }
  return (
    view.x < area.x + room.x ||
    view.y < area.y + room.y ||
    view.x + view.width > area.x + area.width - room.x ||
    view.y + view.height > area.y + area.height - room.y
  )
}

function getCommonBounds(
  graph: CanvasPlacedGraph,
  ids?: readonly string[]
): CanvasRect | null {
  const wanted = ids && new Set(ids)
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const [id, { box }] of graph) {
    if (wanted && !wanted.has(id)) continue
    left = Math.min(left, box.x)
    top = Math.min(top, box.y)
    right = Math.max(right, box.x + box.width)
    bottom = Math.max(bottom, box.y + box.height)
  }
  return left === Infinity
    ? null
    : { x: left, y: top, width: right - left, height: bottom - top }
}

// MARK: The view

type ViewOptions = {
  surface: CanvasSurface
  size: CanvasSize
  minZoom: number
  maxZoom: number
  /** Given by the app, which then says where the view is. */
  viewport?: CanvasViewport
  onViewportChange?: (viewport: CanvasViewport) => void
  onViewportChangeEnd?: (viewport: CanvasViewport) => void
}

/**
 * Where the view is. The UI thread moves it; `at` follows a frame later for
 * JavaScript, and `drawn` is the one React last drew for.
 */
function useCanvasView({
  surface,
  size,
  minZoom,
  maxZoom,
  viewport: given,
  onViewportChange,
  onViewportChangeEnd,
}: ViewOptions) {
  const { x, y, zoom } = surface
  const motion = useMotion("move")
  const [start] = React.useState<CanvasViewport>(() => ({
    x: x.get(),
    y: y.get(),
    zoom: zoom.get(),
  }))
  const [drawn, setDrawn] = React.useState(start)
  const latest = React.useRef({
    size,
    minZoom,
    maxZoom,
    given,
    motion,
    drawn,
    onViewportChange,
    onViewportChangeEnd,
  })
  React.useLayoutEffect(() => {
    latest.current = {
      size,
      minZoom,
      maxZoom,
      given,
      motion,
      drawn,
      onViewportChange,
      onViewportChangeEnd,
    }
  })

  const [view] = React.useState(() => {
    let at = start
    let isMoving = false
    const listeners = new Set<() => void>()

    const draw = (next: CanvasViewport) => {
      latest.current.drawn = next
      setDrawn(next)
    }
    /** The view is somewhere new, as each frame of a move says. */
    const follow = (next: CanvasViewport) => {
      if (isSameViewport(at, next)) return
      at = next
      for (const listener of listeners) listener()
      latest.current.onViewportChange?.(next)
      if (isFarFrom(latest.current.drawn, next, latest.current.size)) draw(next)
    }
    /** The view came to rest. */
    const settle = () => {
      isMoving = false
      follow({ x: x.get(), y: y.get(), zoom: zoom.get() })
      if (!isSameViewport(latest.current.drawn, at)) draw(at)
      latest.current.onViewportChangeEnd?.(at)
      // An app that keeps the view may have wanted it elsewhere.
      requestAnimationFrame(() => {
        const { given: wanted } = latest.current
        if (wanted && !isMoving && !isSameViewport(wanted, at))
          move(wanted, false)
      })
    }
    const move = (next: CanvasViewport, isAnimated = true) => {
      const { enterMs, moveEasing } = latest.current.motion
      if (!isAnimated || enterMs === 0) {
        x.set(next.x)
        y.set(next.y)
        zoom.set(next.zoom)
        follow(next)
        if (!isSameViewport(latest.current.drawn, next)) draw(next)
        return
      }
      const options = {
        duration: enterMs,
        easing: moveEasing,
        reduceMotion: ReduceMotion.Never,
      }
      x.set(withTiming(next.x, options))
      y.set(withTiming(next.y, options))
      zoom.set(
        withTiming(next.zoom, options, (isDone) => {
          "worklet"
          if (isDone) runOnJS(settle)()
        })
      )
    }
    const zoomTo = (next: number, anchor?: CanvasPosition) => {
      const { size: frame, minZoom: least, maxZoom: most } = latest.current
      const middle = { x: frame.width / 2, y: frame.height / 2 }
      move(zoomAt(at, next, anchor ?? middle, least, most))
    }
    return {
      get: () => at,
      getSize: () => latest.current.size,
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
      /** What the UI thread calls, whose worklets take plain numbers best. */
      onFrame: (left: number, top: number, scale: number) =>
        follow({ x: left, y: top, zoom: scale }),
      setMoving: () => {
        isMoving = true
      },
      isMoving: () => isMoving,
      settle,
      move,
      zoomTo,
      zoomBy: (direction: "in" | "out", anchor?: CanvasPosition) => {
        const { minZoom: least, maxZoom: most } = latest.current
        zoomTo(getNextZoom(at.zoom, direction, least, most), anchor)
      },
    }
  })

  const { onFrame, move, isMoving } = view
  useAnimatedReaction(
    () => ({ x: x.get(), y: y.get(), zoom: zoom.get() }),
    (now, before) => {
      if (
        before &&
        (now.x !== before.x || now.y !== before.y || now.zoom !== before.zoom)
      )
        runOnJS(onFrame)(now.x, now.y, now.zoom)
    }
  )

  // A gesture in progress has the view; the app's word counts once it ends.
  React.useLayoutEffect(() => {
    if (given && !isMoving()) move(given, false)
  }, [given, isMoving, move])

  return { view, drawn }
}

type CanvasView = ReturnType<typeof useCanvasView>["view"]

// MARK: What to draw

/** Nodes and lines as they're drawn, with a proposal's among them. */
function useDrawnGraph() {
  const { nodes, edges, draft } = useCanvasContext("CanvasEngine")
  const [getVisible] = React.useState(() =>
    createVisibleGraph<CanvasNode, CanvasEdge>()
  )
  return React.useMemo(() => {
    const visible = getVisible(nodes, edges)
    return getDraftGraph(visible.nodes, visible.edges, draft)
  }, [getVisible, nodes, edges, draft])
}

/** The nodes with the boxes and handles their views were measured at. */
function usePlacedNodes(surface: CanvasSurface, nodes: CanvasNode[]) {
  const { api, kit } = useCanvasContext("CanvasEngine")
  const [version, setVersion] = React.useState(0)
  React.useLayoutEffect(
    () =>
      surface.onMeasured((sizes) => {
        const changes = [...sizes].flatMap(([id, dimensions]) =>
          api.getNode(id)
            ? [{ id, type: "dimensions" as const, dimensions }]
            : []
        )
        if (changes.length > 0)
          api.applyNodeChanges(changes, { history: false })
        setVersion((last) => last + 1)
      }),
    [api, surface]
  )
  return React.useMemo(
    () =>
      placeNodes(
        nodes,
        kit,
        surface.sizes,
        surface.handles,
        surface.graph.get().placed
      ),
    // The sizes and handles are read again when `version` says they changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodes, kit, surface, version]
  )
}

/** Lines cut to those whose own box is near the view. */
function isNear({ drawing }: DrawnLine, area: CanvasRect) {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const { x, y } of getLinePoints(drawing.path)) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return isOverlapping(area, {
    x: left - 1,
    y: top - 1,
    width: right - left + 2,
    height: bottom - top + 2,
  })
}

/** The lines that stand still, each as it's drawn now. */
function useDrawnLines(
  surface: CanvasSurface,
  edges: readonly CanvasEdge[],
  placed: CanvasPlacedGraph
) {
  const { api, kit } = useCanvasContext("CanvasEngine")
  const { routes } = surface
  const [version, setVersion] = React.useState(0)
  const lanes = React.useMemo(() => getEdgeLanes(edges), [edges])
  const lines = React.useMemo(
    () =>
      edges.flatMap((edge): DrawnLine[] => {
        if (edge.hidden) return []
        const drawing = drawLine(routes, lanes, kit, placed, edge)
        return drawing ? [{ edge, drawing }] : []
      }),
    // The router says when it has a better way for one of them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [edges, kit, lanes, placed, routes, version]
  )

  const hasRouted = React.useMemo(
    () =>
      isRoutedEdge(getEdgeRoute(kit, api.getEdgeDefaults().type), []) ||
      edges.some(({ type, waypoints }) =>
        isRoutedEdge(getEdgeRoute(kit, type), waypoints ?? [])
      ),
    [api, edges, kit]
  )
  React.useLayoutEffect(() => {
    if (!hasRouted) return
    const onChange = () => setVersion((last) => last + 1)
    const stops = edges.map(({ id }) => routes.subscribe(id, onChange))
    return () => {
      for (const stop of stops) stop()
    }
  }, [edges, hasRouted, routes])
  const resizing = useCanvasGesture(surface, (live) =>
    live?.kind === "resize" ? live.nodeIds : null
  )
  React.useLayoutEffect(() => {
    if (!hasRouted) return
    const boxes = new Map<string, CanvasRect>()
    // Lines run through an open group, not round it.
    for (const [id, { box, isOpen }] of placed)
      if (!isOpen && box.width > 0) boxes.set(id, box)
    routes.update(boxes, resizing ?? undefined)
  }, [hasRouted, placed, resizing, routes])

  return { lines, lanes }
}

// MARK: Motion

/**
 * Puts every node where the graph has it: at once, or on its way there each
 * time `glide` goes up, with the lines it has following.
 */
function useNodePlaces(
  surface: CanvasSurface,
  placed: CanvasPlacedGraph,
  isGliding: SharedValue<boolean>
) {
  const { api, glide, nodes } = useCanvasContext("CanvasEngine")
  const { enterMs, settleEasing } = useMotion("settle")
  const isLive = useCanvasGesture(surface, (live) => live !== null)
  const last = React.useRef(glide)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useLayoutEffect(() => {
    const { adrift, setPlace } = surface
    const isAsked = last.current !== glide
    last.current = glide
    const animate = (
      place: SharedValue<CanvasPosition>,
      to: CanvasPosition
    ) => {
      place.set(
        withTiming(to, {
          duration: enterMs,
          easing: settleEasing,
          reduceMotion: ReduceMotion.Never,
        })
      )
    }
    const isAsking = isAsked || [...adrift.values()].some(Boolean)
    const moved = new Set<string>()
    const canTravel =
      enterMs > 0 &&
      isAsking &&
      [...placed].filter(([id, { box }]) => surface.isAway(id, box)).length <=
        MOST_GLIDING
    for (const [id, { box }] of placed) {
      const isRefused = adrift.get(id)
      const travels = canTravel && (isAsked || isRefused === true)
      const isMoved = setPlace(id, box, {
        isForced: isRefused !== undefined,
        animate: travels ? animate : undefined,
      })
      if (isMoved && travels) moved.add(id)
    }
    adrift.clear()
    if (moved.size === 0) return

    clearTimeout(timer.current)
    const live = {
      kind: "glide" as const,
      nodeIds: moved,
      edgeIds: getJoinedEdgeIds(api.getEdges(), moved),
    }
    isGliding.set(true)
    surface.live.set({ live })
    timer.current = setTimeout(() => {
      isGliding.set(false)
      if (surface.live.get().live === live) surface.live.set({ live: null })
    }, enterMs)
  }, [api, enterMs, glide, isGliding, isLive, placed, settleEasing, surface])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  React.useEffect(() => {
    const known = new Set(nodes.map(({ id }) => id))
    surface.forget((id) => known.has(id) || placed.has(id))
  }, [nodes, placed, surface])
}

// MARK: The engine

type CanvasEngineProps = {
  canvasId: string
  /** Smaller type and tighter nodes, for a dense graph. */
  isDense: boolean
  panOn: CanvasPanInput
  background: CanvasBackgroundKind | "none"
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
  children?: React.ReactNode
}

const START: CanvasViewport = { x: 0, y: 0, zoom: 1 }

function CanvasEngine({
  canvasId,
  isDense,
  panOn,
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
  children,
}: CanvasEngineProps) {
  const canvas = useCanvasContext("CanvasEngine")
  const { api, store, kit, mode, isEditable, isDisabled } = canvas
  const { tool, tools, gridSize, snapToGrid, hasOwnInsert, isSelecting } =
    canvas
  const feedback = useFeedback()
  const [surface] = React.useState(() =>
    createCanvasSurface(viewport ?? defaultViewport ?? START)
  )
  const [size, setSize] = React.useState(EMPTY_SIZE)
  const { view, drawn } = useCanvasView({
    surface,
    size,
    minZoom,
    maxZoom,
    viewport,
    onViewportChange,
    onViewportChangeEnd,
  })
  const level = getLevelOfDetail(drawn.zoom)
  React.useLayoutEffect(() => onLevelOfDetail(level), [level, onLevelOfDetail])

  const isStatic = mode === "static"
  const isInteractive = !isStatic && !isDisabled
  const activeTool = tools.find(({ id }) => id === tool)
  const isHand = activeTool?.gesture === "pan"
  const drawing =
    activeTool && (isEditable || activeTool.mode === "any")
      ? getDrawingGesture(activeTool.gesture)
      : null

  // MARK: What to draw

  const graph = useDrawnGraph()
  const placed = usePlacedNodes(surface, graph.nodes)
  const area = React.useMemo(() => getDrawnArea(drawn, size), [drawn, size])
  const isCulling = graph.nodes.length > CULL_FROM && size.width > 0
  const layers = React.useMemo(
    () => getLayers(placed, isCulling ? area : null),
    [area, isCulling, placed]
  )
  const touchNodes = React.useMemo(
    () =>
      getTouchNodes(layers, surface.graph.get().touch, {
        isEditable,
        getPlace: surface.getPlace,
        getStroke: surface.getStroke,
        getResize: surface.getResize,
        getPartHost: surface.getPartHost,
      }),
    [isEditable, layers, surface]
  )
  const { lines, lanes } = useDrawnLines(surface, graph.edges, placed)
  const movingIds = useCanvasGesture(surface, (live) => live?.edgeIds ?? NO_IDS)
  const { under, over } = React.useMemo(() => {
    const shown = lines.filter(
      (line) =>
        !movingIds.has(line.edge.id) && (!isCulling || isNear(line, area))
    )
    // A selected line is drawn over the nodes, as it is on the website.
    return {
      under: shown.filter(({ edge }) => !edge.selected),
      over: shown.filter(({ edge }) => edge.selected),
    }
  }, [area, isCulling, lines, movingIds])
  const isDrawing = drawing !== null
  const grips = React.useMemo(
    () =>
      isEditable && !isDrawing && !isHand
        ? getGrips(over, kit, drawn.zoom)
        : [],
    [drawn.zoom, isDrawing, isEditable, isHand, kit, over]
  )

  // MARK: Gestures

  // Set once a person pans, zooms or drags; until then the view keeps its fit.
  const hasMoved = React.useRef(false)
  const host = {
    feedback,
    onMove: () => {
      hasMoved.current = true
      view.setMoving()
    },
    onSettle: view.settle,
    zoomInAt: (point: CanvasPosition) => {
      hasMoved.current = true
      view.zoomBy("in", point)
    },
  }
  const { gesture, state, cancelGesture, onPress, onLongPress } =
    useCanvasGestures({ surface, isInteractive, store, host })
  const canBox = isSelecting || tools.length > 0
  React.useLayoutEffect(() => {
    const settings: CanvasTouchSettings = {
      ...size,
      isEditable,
      drawing,
      isHand,
      isLoose: activeTool?.isLoose === true,
      canBox: canBox && size.width >= NARROW_WIDTH,
      canBoxByPointer: mode === "edit" && panOn === "scroll",
      grid: snapToGrid ? gridSize : 0,
      hasGuides,
      minZoom,
      maxZoom,
    }
    state.settings.set(settings)
  }, [
    activeTool,
    canBox,
    drawing,
    gridSize,
    hasGuides,
    isEditable,
    isHand,
    maxZoom,
    minZoom,
    mode,
    panOn,
    size,
    snapToGrid,
    state,
  ])
  React.useLayoutEffect(() => {
    surface.graph.set({
      placed,
      touch: new Map(touchNodes.map((node) => [node.id, node])),
      lanes,
      drawings: new Map(lines.map(({ edge, drawing }) => [edge.id, drawing])),
    })
  }, [lanes, lines, placed, surface, touchNodes])
  React.useLayoutEffect(() => surface.size.set(size), [size, surface])
  React.useLayoutEffect(() => state.nodes.set(touchNodes), [state, touchNodes])
  React.useLayoutEffect(() => state.grips.set(grips), [state, grips])
  useNodePlaces(surface, placed, state.isGliding)

  const isShown = useEngineView({
    surface,
    view,
    size,
    placed,
    fitView: fitView ?? (viewport ?? defaultViewport) === undefined,
    minZoom,
    maxZoom,
    hasMoved,
    cancelGesture,
  })
  useKeyboardRoom(surface, view, placed)
  useTypingInView({ api, store })

  const { x, y, zoom } = surface
  const layerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: zoom.get() },
    ],
  }))
  const layer = [LAYER_ORIGIN, layerStyle]
  // A finger can't point at a line to find its button. A canvas that is drawn
  // on shows it once the line is selected, clear of the drawing.
  const showsInsert = hasOwnInsert || tools.length === 0
  const showsWords = level !== "outline"

  return (
    <CanvasSurfaceContext.Provider value={surface}>
      <CanvasLevelContext.Provider value={level}>
        <View
          ref={surface.frame}
          collapsable={false}
          data-slot="canvas-engine"
          onLayout={({ nativeEvent }) => {
            const { width, height } = nativeEvent.layout
            setSize({ width, height })
          }}
          className="cn-canvas-engine flex-1 overflow-hidden"
        >
          <GestureDetector gesture={gesture}>
            <View collapsable={false} className="absolute inset-0">
              <Pressable
                accessible={false}
                disabled={!isInteractive}
                delayLongPress={HOLD}
                onPress={onPress}
                onLongPress={onLongPress}
                className="absolute inset-0"
                // Until the first fit nobody sees the view jump to it.
                style={isShown ? undefined : HIDDEN}
              >
                {background !== "none" && level !== "outline" && (
                  <CanvasBackground
                    id={`${canvasId}-grid`}
                    kind={background}
                    size={size}
                  />
                )}
                {/* The website's sizes, not the finger's: one graph has the same
                    measures on both, and zooming makes it as large as needed. */}
                <DensityScope density={isDense ? "compact" : "default"}>
                  <Animated.View
                    pointerEvents="box-none"
                    className="absolute top-0 left-0"
                    style={layer}
                  >
                    {layers.under.map((item) => (
                      <CanvasNodeView key={item.node.id} placed={item} />
                    ))}
                  </Animated.View>
                  <Animated.View
                    pointerEvents="box-none"
                    className="absolute top-0 left-0"
                    style={layer}
                  >
                    <CanvasLines lines={under} area={area} zoom={drawn.zoom} />
                    {showsWords &&
                      under.map(({ edge, drawing: line }) => (
                        <CanvasEdgeWords
                          key={edge.id}
                          edge={edge}
                          drawing={line}
                          showsInsert={showsInsert}
                        />
                      ))}
                  </Animated.View>
                  <CanvasMoving size={size} edges={graph.edges} layer={layer} />
                  <Animated.View
                    pointerEvents="box-none"
                    className="absolute top-0 left-0"
                    style={layer}
                  >
                    {layers.over.map((item) => (
                      <CanvasNodeView key={item.node.id} placed={item} />
                    ))}
                  </Animated.View>
                  <Animated.View
                    pointerEvents="box-none"
                    className="absolute top-0 left-0"
                    style={layer}
                  >
                    <CanvasLines lines={over} area={area} zoom={drawn.zoom} />
                    <CanvasGrips grips={grips} zoom={drawn.zoom} />
                    {over.map(({ edge, drawing: line }) => (
                      <CanvasEdgeWords
                        key={edge.id}
                        edge={edge}
                        drawing={line}
                        showsInsert={showsInsert}
                      />
                    ))}
                  </Animated.View>
                </DensityScope>
                {isInteractive && (
                  <>
                    <CanvasDropRing />
                    <CanvasGuide orientation="vertical" />
                    <CanvasGuide orientation="horizontal" />
                    <CanvasConnecting size={size} />
                    <CanvasSketchView size={size} />
                    <CanvasReason size={size} />
                  </>
                )}
              </Pressable>
            </View>
          </GestureDetector>
          {/* Beside what takes the gestures, so a drag on a panel is its own. */}
          <CanvasNarrowContext.Provider
            value={size.width > 0 && size.width < NARROW_WIDTH}
          >
            <View pointerEvents="box-none" className="absolute inset-0">
              {children}
            </View>
          </CanvasNarrowContext.Provider>
        </View>
      </CanvasLevelContext.Provider>
    </CanvasSurfaceContext.Provider>
  )
}

/** How long a finger rests before the menu opens. */
const HOLD = 450
const LAYER_ORIGIN = { transformOrigin: "top left" } as const
const HIDDEN = { opacity: 0 } as const

function getDrawingGesture(
  gesture: CanvasToolGesture
): CanvasTouchSettings["drawing"] {
  return isDrawingGesture(gesture) ? gesture : null
}

/** The lines a gesture moves, worked out on the UI thread. */
function CanvasMoving({
  size,
  edges,
  layer,
}: {
  size: CanvasSize
  edges: readonly CanvasEdge[]
  layer: React.ComponentProps<typeof Animated.View>["style"]
}) {
  const { kit } = useCanvasContext("CanvasEngine")
  const surface = useCanvasSurface("CanvasEngine")
  // A connection's aim changes as it goes, and moves none of these.
  const live = useCanvasGesture(surface, (now) =>
    now?.kind === "connect" ? null : now
  )
  const { touch, lanes } = useTrackedSelector(surface.graph, (now) => now)
  const moving = getMovingLines(live, edges, touch, kit, lanes)
  if (moving.length === 0) return null
  return (
    <>
      <CanvasFrameSheet size={size}>
        {moving.map((line) => (
          <CanvasMovingLine key={line.edge.id} {...line} />
        ))}
      </CanvasFrameSheet>
      <Animated.View
        pointerEvents="none"
        className="absolute top-0 left-0"
        style={layer}
      >
        {moving.map((line) => (
          <CanvasMovingWords key={line.edge.id} {...line} />
        ))}
      </Animated.View>
    </>
  )
}

/** The line being dragged from a handle. */
function CanvasConnecting({ size }: { size: CanvasSize }) {
  const surface = useCanvasSurface("CanvasEngine")
  const live = useCanvasGesture(surface, (now) =>
    now?.kind === "connect" ? now : null
  )
  const touch = useTrackedSelector(surface.graph, (now) => now.touch)
  return live ? (
    <CanvasFrameSheet size={size}>
      <CanvasConnectionLine live={live} touch={touch} />
    </CanvasFrameSheet>
  ) : null
}

// MARK: The engine port and the first fit

type EngineViewOptions = {
  surface: CanvasSurface
  view: CanvasView
  size: CanvasSize
  placed: CanvasPlacedGraph
  fitView: boolean | CanvasFitOptions
  minZoom: number
  maxZoom: number
  hasMoved: React.RefObject<boolean>
  cancelGesture: () => boolean
}

/** Gives the controller its engine, and says whether the view is ready. */
function useEngineView({
  surface,
  view,
  size,
  placed,
  fitView,
  minZoom,
  maxZoom,
  hasMoved,
  cancelGesture,
}: EngineViewOptions) {
  const { api, mode, canUndo } = useCanvasContext("CanvasEngine")
  const isStatic = mode === "static"
  const latest = React.useRef({ placed, fitView, isStatic, minZoom, maxZoom })
  React.useLayoutEffect(() => {
    latest.current = { placed, fitView, isStatic, minZoom, maxZoom }
  })

  const fits = React.useMemo(() => {
    /** A fit never zooms a small graph past 100%: it would read as zoomed in. */
    const getFitOptions = (options: CanvasFitOptions = {}) => ({
      ...options,
      minZoom: options.minZoom ?? latest.current.minZoom,
      maxZoom: options.maxZoom ?? Math.min(1, latest.current.maxZoom),
    })
    const fit = (options?: CanvasFitOptions, isAnimated = true) => {
      const bounds = getCommonBounds(latest.current.placed, options?.nodeIds)
      const frame = view.getSize()
      if (!bounds || frame.width === 0) return
      view.move(
        api.getClearView((insets) =>
          getViewportForBounds(bounds, frame, getFitOptions(options), insets)
        ),
        isAnimated
      )
    }
    /** The view a canvas starts with, and keeps as its frame changes size. */
    const open = () => {
      const { fitView: options, isStatic: isPicture } = latest.current
      const given = typeof options === "object" ? options : undefined
      if (isPicture) {
        fit(given, false)
        return
      }
      const bounds = getCommonBounds(latest.current.placed, given?.nodeIds)
      if (!bounds) return
      view.move(
        api.getClearView((insets) =>
          getOpeningViewport(
            bounds,
            view.getSize(),
            { ...getFitOptions(given), minZoom: given?.minZoom },
            insets
          )
        ),
        false
      )
    }
    return { fit, open }
  }, [api, view])

  React.useLayoutEffect(() => {
    // Any move asked for in code ends the first fit too.
    const ask =
      <TArguments extends unknown[]>(run: (...args: TArguments) => void) =>
      (...args: TArguments) => {
        hasMoved.current = true
        run(...args)
      }
    // A proposed node is drawn a few frames after it's asked for.
    const revealNode = (id: string, framesLeft = 30) => {
      const box = latest.current.placed.get(id)?.box
      if (!box || box.width === 0) {
        if (framesLeft > 0)
          requestAnimationFrame(() => revealNode(id, framesLeft - 1))
        return
      }
      const now = view.get()
      const next = getViewportToReveal(
        box,
        now,
        view.getSize(),
        undefined,
        api.getInsets(box)
      )
      if (next === now) return
      hasMoved.current = true
      view.move(next)
    }
    api.registerEngine({
      fitView: ask((options) => fits.fit(options)),
      zoomIn: ask(() => view.zoomBy("in")),
      zoomOut: ask(() => view.zoomBy("out")),
      zoomTo: ask((zoom) => view.zoomTo(zoom)),
      setViewport: ask((next, options) =>
        view.move(next, options?.animate !== false)
      ),
      getViewport: view.get,
      subscribeToViewport: view.subscribe,
      getSize: view.getSize,
      // Native points are already counted from the frame's corner.
      screenToCanvas: (point) => screenToCanvas(point, view.get()),
      canvasToScreen: (point) => canvasToScreen(point, view.get()),
      revealNode: (id) => revealNode(id),
      focusNode: (id) => {
        revealNode(id)
        AccessibilityInfo.announceForAccessibility(api.getNodeName(id))
      },
      cancelGesture,
      getFrame: () => surface.frame.current,
      getPartPlace: (nodeId, value, at) => {
        const box = latest.current.placed.get(nodeId)?.box
        const host = surface.getPartHost(nodeId)
        return box && host
          ? host.getPlace({ x: at.x - box.x, y: at.y - box.y }, value)
          : null
      },
      getHandlePoint: (nodeId, kind, handleId) => {
        const node = latest.current.placed.get(nodeId)
        return (node && getPlacedHandle(node, kind, handleId)) ?? null
      },
    })
    return () => api.registerEngine(null)
  }, [api, cancelGesture, fits, hasMoved, surface, view])

  const hasNodes = placed.size > 0
  const [isOpened, setOpened] = React.useState(false)
  // Someone put the first node here, and it shouldn't move from under them.
  const isStartedHere = hasNodes && !isOpened && canUndo
  const isWaiting = !isOpened && hasNodes && !isStartedHere
  const isReady =
    isWaiting &&
    size.width > 0 &&
    [...placed.values()].every(({ box }) => box.width > 0)
  React.useLayoutEffect(() => {
    if (isOpened || !hasNodes) return
    if (isStartedHere) setOpened(true)
    if (!isReady) return
    if (fitView !== false || isStatic) fits.open()
    setOpened(true)
  }, [fitView, fits, hasNodes, isOpened, isReady, isStartedHere, isStatic])

  const keepsFit = isStatic || fitView !== false
  const fittedSize = React.useRef(size)
  React.useLayoutEffect(() => {
    const last = fittedSize.current
    fittedSize.current = size
    if (!isOpened || !keepsFit || last.width === 0) return
    if (last.width === size.width && last.height === size.height) return
    if (isStatic || !hasMoved.current) fits.open()
  }, [fits, hasMoved, isOpened, isStatic, keepsFit, size])

  return !isWaiting || fitView === false
}

/** Space kept between what's being typed and the keyboard. */
const KEYBOARD_GAP = 24

/** Moves the view up when the keyboard would cover the text being edited. */
function useKeyboardRoom(
  surface: CanvasSurface,
  view: CanvasView,
  placed: CanvasPlacedGraph
) {
  const { editing } = useCanvasContext("CanvasEngine")
  const editedId = editing?.nodeId
  const latest = React.useRef(placed)
  React.useLayoutEffect(() => {
    latest.current = placed
  })
  React.useEffect(() => {
    if (!editedId) return
    const clear = (keyboardTop: number) => {
      const box = latest.current.get(editedId)?.box
      if (!box) return
      surface.frame.current?.measure((_x, _y, _width, _height, _left, top) => {
        const now = view.get()
        const start = top + now.y + box.y * now.zoom
        const over =
          start + box.height * now.zoom - (keyboardTop - KEYBOARD_GAP)
        if (over <= 0) return
        // A tall one keeps its start in sight.
        const by = Math.min(over, Math.max(0, start - top - KEYBOARD_GAP))
        view.move({ ...now, y: now.y - by })
      })
    }
    const metrics = Keyboard.metrics()
    if (metrics) clear(metrics.screenY)
    const shown = Keyboard.addListener("keyboardDidShow", (event) =>
      clear(event.endCoordinates.screenY)
    )
    return () => shown.remove()
  }, [editedId, surface, view])
}

// MARK: Beside the graph

const minimapNodeVariants = cva("cn-canvas-minimap-node")
const MINIMAP = { width: 132, height: 88 }
/** Windows narrower than this have no room for a map. */
const TABLET = 768

/** A map of the whole canvas with the view framed; tap to move there. Tablets only. */
function CanvasMinimap({ className }: { className?: string }) {
  const { width } = useWindowDimensions()
  return width < TABLET ? null : <CanvasOpenMinimap className={className} />
}

function CanvasOpenMinimap({ className }: { className?: string }) {
  const { labels, api, mode } = useCanvasContext("CanvasMinimap")
  const surface = useCanvasSurface("CanvasMinimap")
  const placed = useTrackedSelector(surface.graph, (graph) => graph.placed)
  const { color } = useResolveClassNames(minimapNodeVariants())
  const fill = typeof color === "string" ? color : "#d4d4d4"
  const bounds = React.useMemo(() => getCommonBounds(placed), [placed])
  const { x, y, zoom, size } = surface
  // Follows the view without React: the further it's panned from the content,
  // the smaller both are drawn.
  const fit = useDerivedValue(() => {
    const view = getView(x.get(), y.get(), zoom.get(), size.get())
    return getMapFit(bounds ?? view, view, MINIMAP)
  })
  // Where it is on the canvas, for a fit to keep nodes out from under it.
  const box = React.useRef<CanvasRect | null>(null)
  React.useLayoutEffect(
    () =>
      api.registerPanel(() =>
        box.current
          ? { position: "bottom-end", rect: box.current, isMap: true }
          : null
      ),
    [api]
  )
  if (!bounds) return null
  return (
    <Pressable
      data-slot="canvas-minimap"
      accessibilityRole="button"
      accessibilityLabel={labels.minimap}
      disabled={mode === "static"}
      onLayout={({ nativeEvent }) => {
        box.current = nativeEvent.layout
      }}
      onPress={({ nativeEvent }) => {
        const { zoom } = api.getViewport()
        const size = api.getSize()
        const map = fit.get()
        const at = {
          x: (nativeEvent.locationX - map.x) / map.scale,
          y: (nativeEvent.locationY - map.y) / map.scale,
        }
        api.setViewport({
          x: size.width / 2 - at.x * zoom,
          y: size.height / 2 - at.y * zoom,
          zoom,
        })
      }}
      className={cn(
        "cn-canvas-minimap absolute right-0 bottom-0 overflow-hidden",
        className
      )}
      style={MINIMAP}
    >
      <CanvasMinimapNodes
        placed={placed}
        bounds={bounds}
        fill={fill}
        fit={fit}
      />
      <CanvasMinimapFrame fit={fit} />
    </Pressable>
  )
}

/** What the canvas shows, in its own space. */
function getView(x: number, y: number, zoom: number, size: CanvasSize) {
  "worklet"
  return {
    x: -x / zoom,
    y: -y / zoom,
    width: size.width / zoom,
    height: size.height / zoom,
  }
}

type CanvasMapFit = SharedValue<ReturnType<typeof getMapFit>>

/** The nodes, drawn once as large as the map can show them and scaled from there. */
const CanvasMinimapNodes = React.memo(function CanvasMinimapNodes({
  placed,
  bounds,
  fill,
  fit,
}: {
  placed: CanvasPlacedGraph
  bounds: CanvasRect
  fill: string
  fit: CanvasMapFit
}) {
  const drawn = getMapFit(bounds, bounds, MINIMAP)
  const style = useAnimatedStyle(() => {
    const { x, y, scale } = fit.get()
    const share = scale / drawn.scale
    return {
      transform: [
        { translateX: x - drawn.x * share },
        { translateY: y - drawn.y * share },
        { scale: share },
      ],
    }
  })
  return (
    <Animated.View pointerEvents="none" style={[LAYER_ORIGIN, style]}>
      <Svg {...MINIMAP}>
        {[...placed].map(([id, { box }]) => (
          <Rect
            key={id}
            x={box.x * drawn.scale + drawn.x}
            y={box.y * drawn.scale + drawn.y}
            width={Math.max(2, box.width * drawn.scale)}
            height={Math.max(2, box.height * drawn.scale)}
            rx={2}
            fill={fill}
          />
        ))}
      </Svg>
    </Animated.View>
  )
})

/** What the view shows, which follows it without React. */
function CanvasMinimapFrame({ fit }: { fit: CanvasMapFit }) {
  const { x, y, zoom, size } = useCanvasSurface("CanvasMinimap")
  const style = useAnimatedStyle(() => {
    const map = fit.get()
    const view = getView(x.get(), y.get(), zoom.get(), size.get())
    return {
      width: view.width * map.scale,
      height: view.height * map.scale,
      transform: [
        { translateX: view.x * map.scale + map.x },
        { translateY: view.y * map.scale + map.y },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      className="cn-canvas-minimap-frame absolute top-0 left-0"
      style={style}
    />
  )
}

/** Draws in the canvas's own space, so it pans and zooms with the nodes. */
function CanvasLayer({ children }: { children: React.ReactNode }) {
  const { x, y, zoom } = useCanvasSurface("CanvasLayer")
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: zoom.get() },
    ],
  }))
  return (
    <Animated.View
      pointerEvents="box-none"
      data-slot="canvas-layer"
      className="absolute top-0 left-0"
      style={[LAYER_ORIGIN, style]}
    >
      {children}
    </Animated.View>
  )
}

export { CanvasEngine, CanvasLayer, CanvasMinimap, type CanvasPanInput }
