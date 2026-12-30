"use client"

// The gestures React Flow doesn't have: the box that picks several things,
// with any pointer, and what the drawing tools do. Each takes the press before
// React Flow hears of it, so nothing pans or drags meanwhile, and shows what
// it will do in a layer over the nodes. A connector is React Flow's own
// connection instead (canvas-node-view), so only a line that may end on bare
// canvas is drawn here.
import * as React from "react"
import {
  useKeyPress,
  useReactFlowStoreApi,
  useViewportStore,
} from "@xyflow/react"

import {
  type CanvasController,
  type CanvasStore,
} from "@/registry/bases/__base__/lib/canvas-controller"
import { type CanvasLook } from "@/registry/bases/__base__/lib/canvas-look"
import {
  getEdgesBetween,
  getMarqueeHits,
  getMarqueeTargets,
} from "@/registry/bases/__base__/lib/canvas-marquee"
import {
  type CanvasPosition,
  type CanvasRect,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  getStrokeDrawing,
  simplifyStroke,
} from "@/registry/bases/__base__/lib/canvas-stroke"
import {
  type CanvasStrokePoint,
  type CanvasTool,
  DEFAULT_TOOL_SIZE,
  getDragRect,
  getRectAround,
  getStraightEnd,
  getToolPreview,
  isDrawingGesture,
  isDrawnRect,
  LEAST_DRAG,
} from "@/registry/bases/__base__/lib/canvas-tool-model"
import {
  getAutoPanVelocity,
  NARROW_WIDTH,
  screenToCanvas,
} from "@/registry/bases/__base__/lib/canvas-viewport"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import { useCanvasContext } from "@/registry/bases/__base__/ui/canvas-context"
import { useEdgeSetup } from "@/registry/bases/__base__/ui/canvas-edge"

// MARK: What a gesture is

/** What a gesture will do, as it's drawn. */
type CanvasSketch =
  | { kind: "select" | "place" | "rect"; rect: CanvasRect }
  | { kind: "line"; from: CanvasPosition; to: CanvasPosition }
  | { kind: "stroke"; points: readonly CanvasStrokePoint[] }

type Sketches = TrackedStore<{ sketch: CanvasSketch | null }>

const NO_SKETCH: { sketch: CanvasSketch | null } = { sketch: null }

/** Where the pointer is on the canvas, and the keys held with it. */
type Pointer = { at: CanvasPosition; isShift: boolean; isAlt: boolean }

type Gesture = {
  /** Each place the pointer went, several to an update when it's quick. */
  trace?: (at: CanvasPosition, event: PointerEvent) => void
  /** What it looks like with the pointer there. */
  update: (pointer: Pointer) => void
  /** The pointer lifted there. */
  finish: (pointer: Pointer, event: PointerEvent) => void
  /** Escape, or a second finger. */
  cancel?: () => void
}

type GestureOptions = {
  gesture: Gesture
  /** Pixels the pointer moves before it's a gesture; until then it's a click. */
  threshold: number
  /** The view follows a pointer held at its edge. */
  isPanning: boolean
}

/** A press the canvas took, until the pointer lifts. */
type Press = {
  pointerId: number
  pointerType: string
  isDrawing: boolean
  /** Leaves the rest of it to whoever wants it. */
  letGo: () => void
}

type GestureHost = {
  store: CanvasStore<CanvasController>
  sketches: Sketches
  panBy: (delta: CanvasPosition) => void
  /** The engine's settings as they are now. */
  getSettings: () => { isScrollPan: boolean; isSpaceHeld: boolean }
  /** Hands over a way to end the gesture early, for Escape. */
  startGesture: (cancel: () => void) => () => void
}

const TYPING = "input, textarea, select, [contenteditable]"
/** What a press on a node may mean, before a box can start from it. */
const CONTROLS = "button, a, .nodrag, .react-flow__handle"
/** Pixels before a press is a box: a finger is never still. */
const LEAST_BOX = { mouse: 4, touch: 8 }
/** `getAutoPanVelocity` counts in pixels per frame of a 60 Hz screen. */
const FRAME = 1000 / 60

const isPane = (element: Element) =>
  element.classList.contains("react-flow__pane")

const merge = (a: readonly string[], b: readonly string[]) => [
  ...new Set([...a, ...b]),
]

// MARK: The gestures

/** Picks what the box touches; `adds` keeps what was picked before. */
function createBox(
  { store, sketches }: GestureHost,
  from: CanvasPosition,
  adds: boolean
): Gesture {
  const { api, selection: before } = store.get()
  const targets = getMarqueeTargets(api.getNodes(), ({ id }) =>
    api.isContainer(id)
  )
  let last: string | null = null
  return {
    update: ({ at }) => {
      const rect = getDragRect(from, at)
      sketches.set({ sketch: { kind: "select", rect } })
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

/** What the tool in use does with a drag, or null when it has none of its own. */
function createDrawing(
  { store, sketches }: GestureHost,
  tool: CanvasTool,
  from: CanvasPosition,
  isPen: boolean
): Gesture | null {
  const { api, gridSize, snapToGrid } = store.get()
  const grid = snapToGrid ? gridSize : 0
  const getZoom = () => api.getViewport().zoom

  if (tool.gesture === "place") {
    const size = tool.size ?? DEFAULT_TOOL_SIZE
    return {
      update: ({ at }) => {
        const rect = getRectAround(at, size, grid)
        sketches.set({ sketch: { kind: "place", rect } })
      },
      finish: ({ at }) =>
        api.commitTool({ point: at, rect: getRectAround(at, size, grid) }),
    }
  }

  if (tool.gesture === "rect") {
    const getRect = ({ at, isShift, isAlt }: Pointer) =>
      getDragRect(from, at, { isSquare: isShift, isCentered: isAlt, grid })
    return {
      update: (pointer) => {
        const rect = getRect(pointer)
        const isDrawn = isDrawnRect(rect, getZoom())
        sketches.set({ sketch: isDrawn ? { kind: "rect", rect } : null })
        if (isDrawn) api.updateTool({ rect, isDragged: true })
      },
      finish: (pointer) => {
        const rect = getRect(pointer)
        const size = tool.size ?? DEFAULT_TOOL_SIZE
        api.commitTool(
          isDrawnRect(rect, getZoom())
            ? { rect, isDragged: true }
            : { rect: getRectAround(from, size, grid), isDragged: false }
        )
      },
      cancel: api.cancelTool,
    }
  }

  if (tool.gesture === "stroke") {
    const points: CanvasStrokePoint[] = []
    return {
      trace: (at, { pressure }) => {
        points.push(isPen ? { ...at, pressure } : at)
      },
      update: () => {
        sketches.set({ sketch: { kind: "stroke", points } })
        api.updateTool({ points, isPen })
      },
      finish: () =>
        api.commitTool({
          points: simplifyStroke(points, 0.75 / getZoom()),
          isPen,
        }),
      cancel: api.cancelTool,
    }
  }

  if (tool.gesture === "line") {
    const getEnd = ({ at, isShift }: Pointer) =>
      isShift ? getStraightEnd(from, at) : at
    return {
      update: (pointer) =>
        sketches.set({ sketch: { kind: "line", from, to: getEnd(pointer) } }),
      finish: (pointer, event) => {
        const point = getEnd(pointer)
        const length = Math.hypot(point.x - from.x, point.y - from.y)
        if (length * getZoom() < LEAST_DRAG) return
        const nodeId = document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest(".react-flow__node")
          ?.getAttribute("data-id")
        const isOnNode = nodeId && !api.isContainer(nodeId)
        api.commitTool({
          from: { point: from },
          to: isOnNode ? { point, nodeId } : { point },
        })
      },
    }
  }

  return null
}

// MARK: Taking the press

/** Stops the click that a finished gesture would end in. */
function skipClick() {
  const controller = new AbortController()
  window.addEventListener("click", (event) => event.stopPropagation(), {
    capture: true,
    signal: controller.signal,
  })
  window.setTimeout(() => controller.abort(), 0)
}

/** Follows a press until the pointer lifts. */
function followPress(
  root: HTMLElement,
  event: PointerEvent,
  { store, sketches, panBy, startGesture }: GestureHost,
  create: (from: CanvasPosition) => GestureOptions | null,
  onEnd: () => void
): Omit<Press, "isDrawing"> | null {
  const { api } = store.get()
  const { pointerId, pointerType } = event
  // Read once: every move after this only does sums.
  const { left, top } = root.getBoundingClientRect()
  const start = { x: event.clientX - left, y: event.clientY - top }
  const options = create(screenToCanvas(start, api.getViewport()))
  if (!options) return null
  const { gesture, threshold, isPanning } = options

  const controller = new AbortController()
  const listening = { capture: true, signal: controller.signal }
  let last = start
  let keys = { isShift: event.shiftKey, isAlt: event.altKey }
  let isStarted = false
  /** Escape ended it, with the pointer still down. */
  let isOver = false
  const stops: (() => void)[] = []

  const toFrame = ({ clientX, clientY }: PointerEvent) => ({
    x: clientX - left,
    y: clientY - top,
  })
  const getPointer = (): Pointer => ({
    at: screenToCanvas(last, api.getViewport()),
    ...keys,
  })
  const stop = () => {
    for (const run of stops.splice(0)) run()
    sketches.set(NO_SKETCH)
  }
  const cancel = () => {
    if (isOver) return
    isOver = true
    stop()
    if (isStarted) gesture.cancel?.()
  }
  const end = () => {
    controller.abort()
    stop()
    onEnd()
  }
  const begin = () => {
    isStarted = true
    root.setPointerCapture(pointerId)
    stops.push(startGesture(cancel))
    if (!isPanning) return
    // The box keeps its corner on the canvas while the view moves under it.
    stops.push(api.subscribeToViewport(() => gesture.update(getPointer())))
    stops.push(
      startFrames(
        {
          write: ({ delta }) => {
            const { x, y } = getAutoPanVelocity(last, api.getSize())
            // Towards an edge only: a drag that starts beside one goes away
            // from it.
            const isTowards = (speed: number, now: number, then: number) =>
              speed > 0 ? now < then : now > then
            const pan = {
              x: isTowards(x, last.x, start.x) ? (x * delta) / FRAME : 0,
              y: isTowards(y, last.y, start.y) ? (y * delta) / FRAME : 0,
            }
            if (pan.x || pan.y) panBy(pan)
          },
        },
        root
      )
    )
  }

  const follow = (move: PointerEvent) => {
    last = toFrame(move)
    keys = { isShift: move.shiftKey, isAlt: move.altKey }
  }
  const isMine = (move: PointerEvent) => move.pointerId === pointerId

  window.addEventListener(
    "pointermove",
    (move) => {
      if (!isMine(move) || isOver) return
      // A finger that rested has the menu open.
      if (store.get().overlay) {
        end()
        return
      }
      follow(move)
      if (!isStarted) {
        if (Math.hypot(last.x - start.x, last.y - start.y) < threshold) return
        begin()
      }
      if (gesture.trace) {
        const viewport = api.getViewport()
        const steps = move.getCoalescedEvents?.() ?? []
        for (const step of steps.length > 0 ? steps : [move])
          gesture.trace(screenToCanvas(toFrame(step), viewport), step)
      }
      gesture.update(getPointer())
    },
    listening
  )
  window.addEventListener(
    "pointerup",
    (up) => {
      if (!isMine(up)) return
      const isFinished = isStarted && !isOver
      if (isFinished) follow(up)
      const pointer = getPointer()
      end()
      if (isStarted) skipClick()
      if (isFinished) gesture.finish(pointer, up)
    },
    listening
  )
  window.addEventListener(
    "pointercancel",
    (event) => {
      if (!isMine(event)) return
      cancel()
      end()
    },
    listening
  )
  // Shift and Alt change the drawing without the pointer moving.
  const onKey = (key: KeyboardEvent) => {
    if (!isStarted || isOver) return
    if (key.shiftKey === keys.isShift && key.altKey === keys.isAlt) return
    keys = { isShift: key.shiftKey, isAlt: key.altKey }
    gesture.update(getPointer())
  }
  window.addEventListener("keydown", onKey, listening)
  window.addEventListener("keyup", onKey, listening)

  if (threshold === 0) {
    begin()
    gesture.trace?.(getPointer().at, event)
    gesture.update(getPointer())
  }
  return {
    pointerId,
    pointerType,
    letGo: () => {
      cancel()
      if (root.hasPointerCapture(pointerId))
        root.releasePointerCapture(pointerId)
      end()
    },
  }
}

/** Takes the presses that are ours from a canvas's frame. */
function takePresses(root: HTMLElement, host: GestureHost) {
  const { store, getSettings } = host
  const controller = new AbortController()
  const { signal } = controller
  let press: Press | null = null
  // Once a pen has drawn here, fingers are for moving the view.
  let hasPen = false

  /** Whether a press with a drawing tool is for us to draw. */
  const canDraw = (
    tool: CanvasTool,
    { pointerType }: PointerEvent,
    target: Element
  ) => {
    if (!store.get().isEditable && tool.mode !== "any") return false
    if (tool.gesture === "stroke") return pointerType !== "touch" || !hasPen
    if (tool.gesture !== "line") return true
    return tool.isLoose === true && !target.closest(".react-flow__handle")
  }

  const canBox = ({ pointerType, shiftKey }: PointerEvent, target: Element) => {
    const { isSelecting, tools, api } = store.get()
    if (pointerType === "touch")
      return (
        isPane(target) &&
        !hasPen &&
        api.getSize().width >= NARROW_WIDTH &&
        (isSelecting || tools.length > 0)
      )
    if (isPane(target)) return shiftKey || getSettings().isScrollPan
    // Shift starts one over a node too, and still adds the node with a click.
    return (
      shiftKey &&
      target.closest(".react-flow__node") !== null &&
      !target.closest(CONTROLS)
    )
  }

  const take = (event: PointerEvent, target: Element) => {
    const { api, tools, tool: id, isSelecting } = store.get()
    const tool = tools.find((item) => item.id === id)
    const drawing = isDrawingGesture(tool?.gesture) ? tool : undefined
    if (tool?.gesture === "pan") return
    if (drawing ? !canDraw(drawing, event, target) : !canBox(event, target))
      return
    const { shiftKey, metaKey, pointerType } = event
    const followed = followPress(
      root,
      event,
      host,
      (from) => {
        if (!drawing)
          return {
            gesture: createBox(host, from, shiftKey || metaKey || isSelecting),
            threshold: LEAST_BOX[pointerType === "touch" ? "touch" : "mouse"],
            isPanning: true,
          }
        const gesture = createDrawing(
          host,
          drawing,
          from,
          pointerType === "pen"
        )
        return (
          gesture && {
            gesture,
            threshold: 0,
            isPanning: drawing.gesture !== "stroke",
          }
        )
      },
      () => {
        press = null
      }
    )
    press = followed && { ...followed, isDrawing: drawing !== undefined }
    // So Escape and the other keys reach the canvas while it's drawn on.
    if (drawing) api.focus()
  }

  root.addEventListener(
    "pointerdown",
    (event) => {
      const { target, pointerType, pointerId } = event
      if (pointerType === "pen") hasPen = true
      if (press) {
        // The side of a hand that holds a pen isn't a second finger.
        if (press.pointerType === "pen" && pointerType === "touch") return
        // A second finger means a pinch. The same pointer pressing again means
        // its release never reached the page.
        const isAgain = press.pointerId === pointerId
        press.letGo()
        if (!isAgain) return
      }
      if (!(target instanceof Element) || !target.closest(".react-flow__pane"))
        return
      if (event.button !== 0 || !event.isPrimary || event.ctrlKey) return
      if (target.closest(TYPING) || getSettings().isSpaceHeld) return
      take(event, target)
    },
    { capture: true, signal }
  )

  // React Flow pans and drags from these two.
  const hold = (event: Event) => {
    if (!press) return
    event.stopPropagation()
    if (press.isDrawing && event.cancelable) event.preventDefault()
  }
  root.addEventListener("mousedown", hold, { capture: true, signal })
  root.addEventListener("touchstart", hold, {
    capture: true,
    passive: false,
    signal,
  })

  // While picking several by touch, a tap beside them keeps them picked.
  root.addEventListener(
    "click",
    (event) => {
      if (!store.get().isSelecting) return
      if (event.target instanceof Element && isPane(event.target))
        event.stopPropagation()
    },
    { capture: true, signal }
  )

  return () => {
    press?.letGo()
    controller.abort()
  }
}

// MARK: What's drawn meanwhile

function CanvasSketchView({ sketches }: { sketches: Sketches }) {
  const sketch = useTrackedSelector(sketches, (state) => state.sketch)
  return sketch ? <CanvasOpenSketch sketch={sketch} /> : null
}

/** The path a drag has reached, in the canvas's look. */
function drawPreview(look: CanvasLook | undefined, path: string) {
  return look ? look.drawLine(path, "preview") : path
}

function CanvasOpenSketch({ sketch }: { sketch: CanvasSketch }) {
  const { tool, tools, getToolSettings, kit } =
    useCanvasContext("CanvasGestures")
  const { look } = kit
  const [x, y, zoom] = useViewportStore((state) => state.transform)
  const isBox = sketch.kind === "select"
  const preview = isBox
    ? {}
    : getToolPreview(
        tools.find(({ id }) => id === tool),
        getToolSettings(tool)
      )
  const { color, width = 2, opacity, outline, isMarker } = preview
  return (
    <svg
      aria-hidden
      data-slot="canvas-sketch"
      data-kind={sketch.kind}
      data-colored={color ? true : undefined}
      data-marker={isMarker || undefined}
      className="cn-canvas-sketch pointer-events-none absolute inset-0 size-full"
      style={color ? getPaletteVariables(color) : undefined}
    >
      <g transform={`translate(${x} ${y}) scale(${zoom})`} style={{ opacity }}>
        {sketch.kind === "stroke" ? (
          <CanvasSketchStroke points={sketch.points} width={width} />
        ) : sketch.kind === "line" ? (
          <path
            d={drawPreview(
              look,
              `M${sketch.from.x} ${sketch.from.y}L${sketch.to.x} ${sketch.to.y}`
            )}
            strokeWidth={width}
            className="cn-canvas-sketch-line fill-none"
          />
        ) : outline ? (
          <path
            d={drawPreview(look, outline(sketch.rect).path)}
            transform={`translate(${sketch.rect.x} ${sketch.rect.y})`}
            vectorEffect="non-scaling-stroke"
            className="cn-canvas-sketch-box"
          />
        ) : (
          <rect
            {...sketch.rect}
            vectorEffect="non-scaling-stroke"
            className="cn-canvas-sketch-box"
          />
        )}
      </g>
    </svg>
  )
}

function CanvasSketchStroke({
  points,
  width,
}: {
  points: readonly CanvasStrokePoint[]
  width: number
}) {
  const { path, isFilled } = getStrokeDrawing(points, width)
  return (
    <path
      d={path}
      data-filled={isFilled || undefined}
      strokeWidth={isFilled ? undefined : width}
      className="cn-canvas-sketch-stroke"
    />
  )
}

// MARK: On the canvas

const KEEPS_DEFAULT = { preventDefault: false }

/** Takes the box and the tools' drawings, and shows them. Goes inside React Flow. */
function CanvasGestures({
  getRoot,
  isScrollPan,
}: {
  getRoot: () => HTMLElement | null
  /** The wheel pans, so a drag on bare canvas is free for the box. */
  isScrollPan: boolean
}) {
  const { store } = useCanvasContext("CanvasGestures")
  const { startGesture } = useEdgeSetup("CanvasGestures")
  const { optionsStore } = useReactFlowStoreApi()
  const isSpaceHeld = useKeyPress("Space", KEEPS_DEFAULT)
  const [sketches] = React.useState<Sketches>(() =>
    createTrackedStore(NO_SKETCH)
  )
  const settings = React.useRef({ isScrollPan, isSpaceHeld })
  React.useLayoutEffect(() => {
    settings.current = { isScrollPan, isSpaceHeld }
  })
  React.useEffect(() => {
    const root = getRoot()
    if (!root) return
    return takePresses(root, {
      store,
      sketches,
      startGesture,
      getSettings: () => settings.current,
      panBy: (delta) => {
        void optionsStore.getState().panBy(delta)
      },
    })
  }, [getRoot, optionsStore, sketches, startGesture, store])
  return <CanvasSketchView sketches={sketches} />
}

export { CanvasGestures }
