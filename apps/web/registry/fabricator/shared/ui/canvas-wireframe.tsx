"use client"

// Wireframes on the canvas: phones, tablets and browser windows holding real
// components, joined by lines from the button that opens the next one. What a
// screen holds, its links and its code are in lib/canvas-wireframe-model.ts,
// shared with React Native. Here a screen is drawn, its elements are picked
// and moved through a layer that lies over them, and a prototype plays it.
import * as React from "react"
import { cn } from "cn"
import { createPortal } from "react-dom"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import {
  type CanvasApi,
  type CanvasController,
} from "@/registry/bases/__base__/lib/canvas-controller"
import {
  type CanvasKit,
  type CanvasNodeComponent,
} from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  type CanvasPosition,
  type CanvasRect,
  getPortKey,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  type CanvasElementDefinition,
  type CanvasElementProps,
  defineCanvasElement,
} from "@/registry/bases/__base__/lib/canvas-wireframe-elements"
import {
  getElementBoxes,
  getScreenDrop,
  getScreenPortAt,
  getStartScreen,
  isSameDrop,
  isSameLayout,
  type ScreenLayout,
} from "@/registry/bases/__base__/lib/canvas-wireframe-layout"
import {
  createWireframeKit as createKit,
  type ElementKinds,
  getElementLinks,
  getElementName,
  getLinkPort,
  getScreenLinks,
  getScreenMarkup,
  getScreenSize,
  isGreyscale,
  isScreen,
  readDevice,
  SCREEN,
  setScreenLink,
  type WireframeKitOptions,
  type WireframeLabels,
  type WireframeScreen,
  type WireframeScreenData,
} from "@/registry/bases/__base__/lib/canvas-wireframe-model"
import {
  type CanvasElement,
  type ElementDrop,
  findElement,
  flattenElements,
  getElementPath,
  getPressedElement,
  readElements,
} from "@/registry/bases/__base__/lib/canvas-wireframe-tree"
import { isHandheldVariant } from "@/registry/bases/__base__/lib/device-model"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  CanvasHandle,
  CanvasNode,
  CanvasNodePart,
  type CanvasNodeProps,
  CanvasNodeTitle,
  useCanvas,
  useCanvasNode,
  useCanvasPortsMoved,
} from "@/registry/bases/__base__/ui/canvas"
import { createDiagramKit } from "@/registry/bases/__base__/ui/canvas-diagram"
import { drawMarkup, GLYPHS } from "@/registry/bases/__base__/ui/canvas-markup"
import {
  getDroppedEntry,
  LIBRARY_PART_MIME,
} from "@/registry/bases/__base__/ui/canvas-panels"
import {
  ELEMENT_ICONS,
  WIREFRAME_ICONS,
} from "@/registry/bases/__base__/ui/canvas-wireframe-icons"
import { ControlSelect } from "@/registry/bases/__base__/ui/controls"
import { Device } from "@/registry/bases/__base__/ui/device"

type ScreenKit = { kinds: ElementKinds; labels: WireframeLabels }

/** What a kit's screens hold, by the component that draws them. */
const SCREEN_KITS = new WeakMap<object, ScreenKit>()

function getScreenKit(api: CanvasApi) {
  const component = api.getKind(SCREEN)?.component
  return component ? SCREEN_KITS.get(component) : undefined
}

// MARK: Moving an element

type ElementMove = {
  /** The element on its way; null for one that comes from the library. */
  from: { nodeId: string; id: string } | null
  /** The screen it's over and where in it it would land. */
  to: { nodeId: string; drop: ElementDrop } | null
}

type ScreenPort = {
  getDrop(point: CanvasPosition, moving: MovingElement): ElementDrop
  getPortAt(point: CanvasPosition): string | null
  /** Scrolls when the pointer is by its top or bottom; false when it didn't. */
  scrollTowards(point: CanvasPosition, delta: number): boolean
}

type MovingElement = { type: string | null; id?: string }

/** What the screens of one canvas share while an element moves among them. */
type ScreenDesk = {
  screens: Map<string, ScreenPort>
  move: TrackedStore<ElementMove>
  /** Where the element being moved is drawn, in window pixels. */
  point: CanvasPosition
  placeGhost: (() => void) | null
}

const NO_MOVE: ElementMove = { from: null, to: null }
const DESKS = new WeakMap<CanvasApi, ScreenDesk>()

function getDesk(api: CanvasApi): ScreenDesk {
  let desk = DESKS.get(api)
  if (!desk) {
    desk = {
      screens: new Map(),
      move: createTrackedStore(NO_MOVE),
      point: { x: 0, y: 0 },
      placeGhost: null,
    }
    DESKS.set(api, desk)
  }
  return desk
}

const SCREEN_SLOT = "[data-slot=canvas-screen]"
const DRAG_THRESHOLD = { mouse: 4, touch: 8 }

/** The screen under a point of the window, whatever lies over it. */
function getScreenAt({ x, y }: CanvasPosition) {
  for (const element of document.elementsFromPoint(x, y)) {
    const screen = element.closest<HTMLElement>(SCREEN_SLOT)
    if (screen) return screen.dataset.nodeId ?? null
  }
  return null
}

/**
 * Follows a press on an element until it's let go: past the threshold the
 * element is on its way, and it lands in whichever screen it's dropped on.
 */
function followElement(
  press: PointerEvent,
  api: CanvasApi,
  from: { nodeId: string; id: string },
  type: string
) {
  const desk = getDesk(api)
  const watch = new AbortController()
  const { signal } = watch
  const start = { x: press.clientX, y: press.clientY }
  const threshold =
    DRAG_THRESHOLD[press.pointerType === "touch" ? "touch" : "mouse"]
  let isMoving = false
  let stopFrames: (() => void) | undefined

  const update = () => {
    const nodeId = getScreenAt(desk.point)
    const screen = nodeId ? desk.screens.get(nodeId) : undefined
    const to =
      nodeId && screen
        ? {
            nodeId,
            drop: screen.getDrop(desk.point, {
              type,
              id: nodeId === from.nodeId ? from.id : undefined,
            }),
          }
        : null
    if (!isSameDrop(desk.move.get().to, to)) desk.move.set({ from, to })
    desk.placeGhost?.()
  }
  const stop = () => {
    watch.abort()
    stopFrames?.()
    if (isMoving) desk.move.set(NO_MOVE)
  }
  const begin = () => {
    isMoving = true
    desk.move.set({ from, to: null })
    // A screen longer than its device scrolls while the pointer waits by an end.
    stopFrames = startFrames({
      write: ({ delta }) => {
        const nodeId = getScreenAt(desk.point)
        const screen = nodeId ? desk.screens.get(nodeId) : undefined
        if (screen?.scrollTowards(desk.point, delta)) update()
      },
    })
  }

  const options = { signal, capture: true }
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerId !== press.pointerId) return
      desk.point = { x: event.clientX, y: event.clientY }
      const travel = Math.hypot(desk.point.x - start.x, desk.point.y - start.y)
      if (!isMoving && travel < threshold) return
      if (!isMoving) begin()
      event.stopPropagation()
      update()
    },
    options
  )
  window.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerId !== press.pointerId) return
      const { to } = desk.move.get()
      const wasMoving = isMoving
      stop()
      if (!wasMoving) return
      // The click this press ends in would pick what's under it.
      window.addEventListener("click", (click) => click.stopPropagation(), {
        capture: true,
        once: true,
        signal: AbortSignal.timeout(50),
      })
      if (to)
        api.movePart(from, {
          nodeId: to.nodeId,
          parentId: to.drop.parentId,
          index: to.drop.index,
        })
    },
    options
  )
  window.addEventListener("pointercancel", stop, options)
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !isMoving) return
      event.preventDefault()
      event.stopPropagation()
      stop()
    },
    options
  )
}

/** What's being moved, under the pointer and over every screen. */
function ElementGhost({
  api,
  children,
}: {
  api: CanvasApi
  children: React.ReactNode
}) {
  const element = React.useRef<HTMLDivElement>(null)
  const frame = api.getFrame()
  React.useLayoutEffect(() => {
    const desk = getDesk(api)
    desk.placeGhost = () => {
      const root = element.current?.offsetParent?.getBoundingClientRect()
      if (!element.current || !root) return
      const { x, y } = desk.point
      element.current.style.translate = `${x - root.left}px ${y - root.top}px`
    }
    desk.placeGhost()
    return () => {
      desk.placeGhost = null
    }
  }, [api])
  if (!(frame instanceof HTMLElement)) return null
  return createPortal(
    <div
      ref={element}
      aria-hidden
      data-slot="canvas-screen-ghost"
      className="cn-canvas-screen-ghost pointer-events-none absolute top-0 left-0 flex items-center"
    >
      {children}
    </div>,
    frame
  )
}

// MARK: Measuring

function toLocalRect(element: Element, frame: DOMRect, scale: number) {
  const { left, top, width, height } = element.getBoundingClientRect()
  return {
    x: (left - frame.left) / scale,
    y: (top - frame.top) / scale,
    width: width / scale,
    height: height / scale,
  }
}

/**
 * Where each element is on its screen. It reads the page again when what the
 * screen holds changes, and when any of it changes size by itself, as an
 * image does when it arrives.
 */
function useScreenLayout(
  scroller: React.RefObject<HTMLDivElement | null>,
  elements: readonly CanvasElement[],
  kinds: ElementKinds
) {
  const [layout, setLayout] = React.useState<ScreenLayout | null>(null)

  const measure = React.useCallback(() => {
    const view = scroller.current
    const node = view?.closest<HTMLElement>(SCREEN_SLOT)
    if (!view || !node || node.offsetWidth === 0) return
    const frame = node.getBoundingClientRect()
    const scale = frame.width / node.offsetWidth || 1
    const drawn = new Map(
      [...view.querySelectorAll<HTMLElement>("[data-element-id]")].map(
        (element) => [element.dataset.elementId, element]
      )
    )
    const next: ScreenLayout = {
      boxes: getElementBoxes(elements, kinds, (id) => {
        const element = drawn.get(id)
        return element ? toLocalRect(element, frame, scale) : null
      }),
      root: toLocalRect(view, frame, scale),
      hasAbove: view.scrollTop > 1,
      hasBelow: view.scrollTop + view.clientHeight < view.scrollHeight - 1,
    }
    setLayout((current) => (isSameLayout(current, next) ? current : next))
  }, [scroller, elements, kinds])

  React.useLayoutEffect(() => {
    const view = scroller.current
    if (!view) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(view)
    for (const element of view.querySelectorAll("[data-element-id]"))
      observer.observe(element)
    view.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      view.removeEventListener("scroll", measure)
    }
  }, [scroller, measure])

  return layout
}

// MARK: The layer over a screen

const isPickingSeveral = (event: React.MouseEvent) =>
  event.shiftKey || event.metaKey || event.ctrlKey

function getPartId(target: EventTarget) {
  return target instanceof Element
    ? (target.closest<HTMLElement>("[data-part-id]")?.dataset.partId ?? null)
    : null
}

type ScreenPartsProps = {
  elements: readonly CanvasElement[]
  layout: ScreenLayout
  screenKit: ScreenKit
  scroller: React.RefObject<HTMLDivElement | null>
}

/**
 * Lies over what the screen shows, which takes no presses itself. A press
 * picks the outermost element, and another one level further in; a drag moves
 * it, within the screen or to another.
 */
function ScreenParts({
  elements,
  layout,
  screenKit: { kinds, labels },
  scroller,
}: ScreenPartsProps) {
  const node = useCanvasNode()
  const canvas = useCanvas()
  const { api, isEditable, mode } = canvas
  const selectedId = useCanvasValue(canvas, ({ selection: { inner } }) =>
    inner?.nodeId === node.id ? inner.id : null
  )
  const [hoveredId, setHovered] = React.useState<string | null>(null)
  const [isTouch, setTouch] = React.useState(false)
  const movingId = useTrackedSelector(getDesk(api).move, ({ from }) =>
    from?.nodeId === node.id ? from.id : null
  )
  const drop = useTrackedSelector(getDesk(api).move, ({ to }) =>
    to?.nodeId === node.id ? to.drop : null
  )
  const { boxes, root } = layout
  const canMove = isEditable && !node.isLocked
  const pick = (id: string) => getPressedElement(elements, id, selectedId)

  // What's picked from the keyboard or the outline can be past the edge.
  const selectedBox = boxes.find(({ id }) => id === selectedId)?.rect
  React.useLayoutEffect(() => {
    const view = scroller.current
    if (!view || !selectedBox) return
    const above = selectedBox.y - root.y
    const below = selectedBox.y + selectedBox.height - (root.y + root.height)
    if (above < 0) view.scrollTop += above
    else if (below > 0) view.scrollTop += Math.min(below, above)
    // Only when another one is picked: a person can scroll away from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selectedBox === undefined])

  const onPointerDown = (event: React.PointerEvent) => {
    const isFinger = event.pointerType === "touch"
    setTouch(isFinger)
    const pressed = getPartId(event.target)
    if (!canMove || !pressed || event.button !== 0 || isPickingSeveral(event))
      return
    const isInSelected =
      selectedId !== null &&
      getElementPath(elements, pressed).includes(selectedId)
    // A finger pans and moves the screen until an element is picked.
    if (isFinger && !isInSelected) return
    const id = isInSelected ? selectedId : pick(pressed)
    const type = findElement(elements, id)?.element.type
    if (type)
      followElement(event.nativeEvent, api, { nodeId: node.id, id }, type)
  }

  const moving = movingId && findElement(elements, movingId)?.element
  const line = drop && {
    ...drop.line,
    x: drop.line.x - root.x,
    y: drop.line.y - root.y,
  }
  return (
    <>
      <div
        data-slot="canvas-screen-parts"
        className="cn-canvas-screen-parts pointer-events-auto absolute overflow-hidden"
        style={{
          left: root.x,
          top: root.y,
          width: root.width,
          height: root.height,
        }}
        onPointerDownCapture={onPointerDown}
        onPointerOver={(event) => {
          const id = getPartId(event.target)
          setHovered(event.pointerType === "touch" ? null : id)
        }}
        onPointerLeave={() => setHovered(null)}
        onDoubleClick={(event) => {
          if (!getPartId(event.target)) return
          event.stopPropagation()
          api.openInspector()
        }}
      >
        {boxes.map(({ id, rect, isPinned }) => {
          const element = findElement(elements, id)?.element
          if (!element) return null
          const kind = kinds.get(element.type)?.label
          const name = getElementName(kinds, element, labels)
          return (
            <CanvasNodePart
              key={id}
              partId={id}
              role="img"
              aria-label={kind && kind !== name ? `${kind}: ${name}` : name}
              data-hovered={
                (hoveredId !== null && !movingId && pick(hoveredId) === id) ||
                undefined
              }
              data-moving={movingId === id || undefined}
              data-pinned={isPinned || undefined}
              onClick={(event) => {
                if (mode === "static" || isPickingSeveral(event)) return
                event.preventDefault()
                event.stopPropagation()
                api.select({
                  nodeIds: [node.id],
                  inner: { nodeId: node.id, id: pick(id) },
                })
              }}
              className={cn(
                "cn-canvas-screen-part absolute",
                // React Flow leaves these alone, so a drag is ours.
                canMove && (!isTouch || selectedId !== null) && "nodrag nopan"
              )}
              style={{
                left: rect.x - root.x,
                top: rect.y - root.y,
                width: rect.width,
                height: rect.height,
              }}
            />
          )
        })}
        {line && (
          <div
            aria-hidden
            data-direction={line.width === 0 ? "row" : "column"}
            className="cn-canvas-screen-drop pointer-events-none absolute"
            style={{
              left: line.x,
              top: line.y,
              width: line.width || undefined,
              height: line.height || undefined,
            }}
          />
        )}
        {elements.length === 0 && isEditable && !drop && (
          <p className="cn-canvas-screen-empty absolute inset-0 flex items-center justify-center">
            {labels.emptyScreen}
          </p>
        )}
      </div>
      {moving && (
        <ElementGhost api={api}>
          {kinds.get(moving.type)?.icon}
          <span className="truncate">
            {getElementName(kinds, moving, labels)}
          </span>
        </ElementGhost>
      )}
    </>
  )
}

/** Scrolls a screen that holds more than its device shows. */
function ScreenMore({
  side,
  label,
  scroller,
}: {
  side: "above" | "below"
  label: string
  scroller: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <Button
      variant="secondary"
      size="icon-sm"
      tabIndex={-1}
      aria-label={label}
      data-side={side}
      className="cn-canvas-screen-more nodrag nopan pointer-events-auto absolute"
      onClick={(event) => {
        event.stopPropagation()
        const view = scroller.current
        const page = (view?.clientHeight ?? 0) * 0.6
        view?.scrollBy({ top: side === "below" ? page : -page })
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {side === "below" ? WIREFRAME_ICONS.down : WIREFRAME_ICONS.up}
    </Button>
  )
}

// MARK: The screen

/** How near the top or the bottom an element scrolls the screen, in pixels. */
const SCROLL_EDGE = 36
const SCROLL_SPEED = 0.35

/** The size a name on the canvas keeps on the page, however far it's zoomed out. */
const MOST_TITLE_SCALE = 4

/** Keeps the frame's name readable: it's drawn over the canvas, not in it. */
function useSteadyScale(
  api: CanvasApi,
  ...elements: React.RefObject<HTMLElement | null>[]
) {
  const latest = React.useRef(elements)
  React.useLayoutEffect(() => {
    let last = 0
    const place = () => {
      const { zoom } = api.getViewport()
      if (zoom === last) return
      last = zoom
      const scale = Math.min(MOST_TITLE_SCALE, Math.max(1, 1 / zoom))
      for (const { current } of latest.current)
        current?.style.setProperty("--canvas-screen-scale", String(scale))
    }
    place()
    return api.subscribeToViewport(place)
  }, [api])
}

function WireframeScreenNode({
  id,
  data,
  kinds,
  labels,
}: CanvasNodeProps<WireframeScreenData> & ScreenKit) {
  const node = useCanvasNode()
  const canvas = useCanvas()
  const { api } = canvas
  const { connectedPorts } = node
  const hasNoColor = useCanvasValue(canvas, ({ toolSettings }) =>
    isGreyscale(toolSettings)
  )
  const prefix = React.useId()
  const scroller = React.useRef<HTMLDivElement>(null)
  const title = React.useRef<HTMLDivElement>(null)
  const layer = React.useRef<HTMLDivElement>(null)
  useSteadyScale(api, title, layer)

  const device = readDevice(data.device)
  const size = getScreenSize(device)
  const elements = React.useMemo(
    () => readElements(data.content),
    [data.content]
  )
  // Only the drawing cares which are joined: a row that opens a screen says so.
  const drawing = React.useMemo(
    () =>
      drawMarkup(
        getScreenMarkup(data, kinds, {
          isLinked: (port) => connectedPorts.has(getPortKey("source", port)),
          className: "flex-1",
          labels,
        }),
        { prefix }
      ),
    [data, kinds, connectedPorts, labels, prefix]
  )
  const layout = useScreenLayout(scroller, elements, kinds)

  const ways = flattenElements(elements).flatMap((element) =>
    getElementLinks(kinds, element).map((link) => ({ ...link, element }))
  )
  const boxOf = new Map(layout?.boxes.map((box) => [box.id, box.rect]))
  const getHandleTop = (elementId: string) => {
    const box = boxOf.get(elementId)
    if (!box || !layout) return size.height / 2
    const { y, height } = layout.root
    return Math.min(y + height, Math.max(y, box.y + box.height / 2))
  }
  useCanvasPortsMoved(
    ways
      .map(
        ({ id: port, element }) =>
          `${port}@${Math.round(getHandleTop(element.id))}`
      )
      .join()
  )

  // Asked in the middle of a drag, so it reads what's on the page by then.
  const now = { layout, elements, kinds }
  const latest = React.useRef(now)
  React.useLayoutEffect(() => {
    latest.current = now
  })
  React.useEffect(() => {
    const { screens } = getDesk(api)
    screens.set(id, {
      getDrop: (point, moving) =>
        getScreenDrop(latest.current, toScreenPoint(id, point), moving),
      getPortAt: (point) =>
        getScreenPortAt(latest.current, toScreenPoint(id, point)),
      scrollTowards: (point, delta) => {
        const view = scroller.current
        if (!view) return false
        const { top, bottom } = view.getBoundingClientRect()
        const direction =
          point.y < top + SCROLL_EDGE
            ? -1
            : point.y > bottom - SCROLL_EDGE
              ? 1
              : 0
        const before = view.scrollTop
        if (direction) view.scrollTop += direction * delta * SCROLL_SPEED
        return view.scrollTop !== before
      },
    })
    return () => {
      screens.delete(id)
    }
  }, [api, id])

  const path = typeof data.path === "string" ? data.path : ""
  return (
    <CanvasNode
      variant="shape"
      data-slot="canvas-node"
      className="cn-canvas-screen"
      style={size}
    >
      <div
        ref={title}
        data-slot="canvas-screen-title"
        className="cn-canvas-screen-title pointer-events-auto absolute flex items-baseline"
      >
        <CanvasNodeTitle
          className="cn-canvas-screen-name"
          onDoubleClick={(event) => {
            event.stopPropagation()
            api.startEditing(id)
          }}
        >
          {data.title || labels.screen}
        </CanvasNodeTitle>
        {path && <span className="cn-canvas-screen-path truncate">{path}</span>}
      </div>
      <div
        ref={layer}
        data-slot="canvas-screen"
        data-node-id={id}
        className="pointer-events-auto relative size-full"
        {...getScreenDrops(id, canvas, layer)}
      >
        <Device
          variant={device}
          url={path || undefined}
          title={data.title}
          data-greyscale={hasNoColor || undefined}
          data-handheld={isHandheldVariant(device) || undefined}
          className="cn-canvas-screen-device size-full"
        >
          <div
            ref={scroller}
            inert
            data-slot="canvas-screen-content"
            className="cn-canvas-screen-content size-full overflow-hidden"
          >
            <div className="cn-canvas-screen-page flex min-h-full flex-col">
              {drawing}
            </div>
          </div>
        </Device>
        {layout && (
          <ScreenParts
            elements={elements}
            layout={layout}
            screenKit={{ kinds, labels }}
            scroller={scroller}
          />
        )}
        {layout?.hasAbove && (
          <ScreenMore
            side="above"
            label={labels.more.above}
            scroller={scroller}
          />
        )}
        {layout?.hasBelow && (
          <ScreenMore
            side="below"
            label={labels.more.below}
            scroller={scroller}
          />
        )}
      </div>
      {ways.map(({ id: port, label, element }) => (
        <CanvasHandle
          key={port}
          id={port}
          kind="source"
          side="right"
          max={1}
          label={[getElementName(kinds, element, labels), label]
            .filter(Boolean)
            .join(", ")}
          className="cn-canvas-screen-handle"
          style={{ top: getHandleTop(element.id) }}
        />
      ))}
    </CanvasNode>
  )
}

/** A point of the window in a screen's own pixels. */
function toScreenPoint(nodeId: string, { x, y }: CanvasPosition) {
  const screen = document.querySelector<HTMLElement>(
    `${SCREEN_SLOT}[data-node-id="${CSS.escape(nodeId)}"]`
  )
  if (!screen) return { x, y }
  const { left, top, width } = screen.getBoundingClientRect()
  const scale = width / screen.offsetWidth || 1
  return { x: (x - left) / scale, y: (y - top) / scale }
}

/** Takes what's dragged out of the library, at the place it's let go over. */
function getScreenDrops(
  nodeId: string,
  { api, store }: Pick<CanvasController, "api" | "store">,
  frame: React.RefObject<HTMLElement | null>
) {
  const takes = ({ dataTransfer }: React.DragEvent) =>
    dataTransfer.types.includes(LIBRARY_PART_MIME) && api.canEdit(nodeId)
  const getDrop = (event: React.DragEvent, type: string | null) =>
    getDesk(api)
      .screens.get(nodeId)
      ?.getDrop({ x: event.clientX, y: event.clientY }, { type })
  const clear = () => getDesk(api).move.set(NO_MOVE)
  return {
    onDragOver: (event: React.DragEvent) => {
      if (!takes(event)) return
      event.preventDefault()
      event.stopPropagation()
      event.dataTransfer.dropEffect = "copy"
      const drop = getDrop(event, null)
      const to = drop ? { nodeId, drop } : null
      const { move } = getDesk(api)
      if (!isSameDrop(move.get().to, to)) move.set({ from: null, to })
    },
    onDragLeave: (event: React.DragEvent) => {
      const { relatedTarget } = event
      const isStillIn =
        relatedTarget instanceof Node && frame.current?.contains(relatedTarget)
      if (!isStillIn) clear()
    },
    onDrop: (event: React.DragEvent) => {
      if (!takes(event)) return
      const entry = getDroppedEntry(event.dataTransfer, store.get().library)
      clear()
      if (!entry?.part) return
      event.preventDefault()
      event.stopPropagation()
      const { value } = entry.part
      const [element] = readElements([
        { id: "new", ...(typeof value === "object" ? value : {}) },
      ])
      const drop = getDrop(event, element?.type ?? null)
      api.addPart(
        nodeId,
        value,
        drop && { parentId: drop.parentId, index: drop.index }
      )
    },
  }
}

// MARK: What a button opens

const NOTHING = "none"

/** The screen the picked button, row or tab opens: the line from it, as a row. */
function ScreenLinkField({
  labels,
  link,
}: {
  labels: WireframeLabels
  link?: string
}) {
  const canvas = useCanvas()
  const { api } = canvas
  const inner = useCanvasValue(canvas, ({ selection }) => selection.inner)
  const port = inner ? getLinkPort(inner.id, link) : null
  const target = useCanvasValue(canvas, ({ edges }) =>
    port
      ? (edges.find(
          (edge) => edge.source === inner?.nodeId && edge.sourceHandle === port
        )?.target ?? NOTHING)
      : NOTHING
  )
  const screens = useCanvasValue(canvas, ({ nodes }) =>
    nodes
      .filter((node) => isScreen(node) && node.id !== inner?.nodeId)
      .map((node) => `${node.id}\n${api.getNodeName(node.id)}`)
      .join("\r")
  )
  return (
    <ControlSelect
      value={target}
      onValueChange={(next) => {
        if (inner && port)
          setScreenLink(api, inner.nodeId, port, next === NOTHING ? null : next)
      }}
      options={[
        { value: NOTHING, label: labels.opensNothing },
        ...screens
          .split("\r")
          .filter(Boolean)
          .map((row) => {
            const [value = "", label = ""] = row.split("\n")
            return { value, label }
          }),
      ]}
    />
  )
}

// MARK: Playing it

type CanvasPrototypeProps = React.ComponentProps<"section"> & {
  /** The canvas whose screens it plays; the one around it when unset. */
  controller?: CanvasController
  /** The screen it starts on: the one selected, or the first across, when unset. */
  startId?: string
  /** Called with the id of the screen it shows. */
  onScreenChange?: (id: string) => void
}

/** The largest a screen can be drawn in the room there is, never enlarged. */
function useFit(size: { width: number; height: number }) {
  const [scale, setScale] = React.useState(0)
  const stage = React.useRef<HTMLDivElement>(null)
  const { width, height } = size
  React.useLayoutEffect(() => {
    const element = stage.current
    if (!element) return
    const fit = () => {
      const style = getComputedStyle(element)
      const room = {
        width:
          element.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight),
        height:
          element.clientHeight -
          parseFloat(style.paddingTop) -
          parseFloat(style.paddingBottom),
      }
      setScale(Math.min(1, room.width / width, room.height / height))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [width, height])
  return { stage, scale }
}

/**
 * Plays the wireframe in its device: a press on what a line leaves opens the
 * screen it goes to. It fills the room it's given, such as a dialog's.
 */
function CanvasPrototype({
  controller,
  startId,
  onScreenChange,
  className,
  ...props
}: CanvasPrototypeProps) {
  const canvas = useCanvas(controller)
  const { api, nodes, edges } = canvas
  const screens = nodes.filter(isScreen)
  const [opened, setOpened] = React.useState<readonly string[]>(() => {
    const first = startId ?? getStartScreen(screens, canvas.selection.nodeIds)
    return first ? [first] : []
  })
  const known = opened.filter((id) => screens.some((node) => node.id === id))
  const screen = screens.find(({ id }) => id === known.at(-1)) ?? screens[0]
  const screenKit = getScreenKit(api)
  const prefix = React.useId()
  const page = React.useRef<HTMLDivElement>(null)
  const device = readDevice(screen?.data.device)
  const size = getScreenSize(device)
  const { stage, scale } = useFit(size)
  if (!screen || !screenKit) return null
  const { kinds, labels } = screenKit
  const links = getScreenLinks(
    edges,
    new Set(screens.map(({ id }) => id))
  )(screen.id)

  const show = (next: readonly string[]) => {
    setOpened(next)
    const id = next.at(-1)
    if (id) onScreenChange?.(id)
    // The button that was pressed is gone: the page that came takes focus.
    requestAnimationFrame(() => page.current?.focus({ preventScroll: true }))
  }
  const goBack = () => show(known.slice(0, -1))
  const onClick = (event: React.MouseEvent) => {
    if (!(event.target instanceof Element)) return
    const pressed = event.target.closest<HTMLElement>("[data-link]")
    const port = pressed?.dataset.link
    const target = port === undefined ? undefined : links.ports.get(port)
    if (target) show([...known, target])
    else if (port?.endsWith(":back") && known.length > 1) goBack()
    else if (!event.target.closest("button, a, input, textarea, [role]")) {
      const next = links.whole
      if (next) show([...known, next])
    }
  }

  const name = screen.data.title || labels.screen
  const path = typeof screen.data.path === "string" ? screen.data.path : ""
  return (
    <section
      data-slot="canvas-prototype"
      aria-label={labels.prototype}
      className={cn(
        "cn-canvas-prototype flex min-h-0 min-w-0 flex-col",
        className
      )}
      {...props}
    >
      <div className="cn-canvas-prototype-bar flex shrink-0 items-center">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={labels.previous}
          disabled={known.length < 2}
          onClick={goBack}
        >
          {WIREFRAME_ICONS.back}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={labels.restart}
          disabled={known.length < 2}
          onClick={() => show(known.slice(0, 1))}
        >
          {WIREFRAME_ICONS.restart}
        </Button>
        <p aria-live="polite" className="cn-canvas-prototype-name truncate">
          {name}
          {path && <span className="cn-canvas-screen-path"> {path}</span>}
        </p>
      </div>
      <div
        ref={stage}
        className="cn-canvas-prototype-stage flex min-h-0 flex-1 items-center justify-center overflow-hidden"
      >
        <div
          className="shrink-0"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <Device
            variant={device}
            url={path || undefined}
            title={screen.data.title}
            data-handheld={isHandheldVariant(device) || undefined}
            className="cn-canvas-screen-device cn-canvas-prototype-device"
            style={{ ...size, scale }}
          >
            <div
              // A page of its own each time, from its top.
              key={`${known.length}:${screen.id}`}
              ref={page}
              tabIndex={-1}
              role="group"
              aria-label={name}
              onClick={onClick}
              data-slot="canvas-prototype-screen"
              className="cn-canvas-prototype-screen cn-canvas-screen-content size-full overflow-y-auto overscroll-contain"
            >
              <div className="cn-canvas-screen-page flex min-h-full flex-col">
                {drawMarkup(
                  getScreenMarkup(screen.data, kinds, {
                    isLinked: (port) => links.ports.has(port),
                    className: "flex-1",
                    labels,
                  }),
                  { prefix, isLinked: (port) => links.ports.has(port) }
                )}
              </div>
            </div>
          </Device>
        </div>
      </div>
    </section>
  )
}

// MARK: The kit

function createScreen(
  kinds: ElementKinds,
  labels: WireframeLabels
): CanvasNodeComponent<WireframeScreenData> {
  const Screen: CanvasNodeComponent<WireframeScreenData> = (props) => (
    <WireframeScreenNode {...props} kinds={kinds} labels={labels} />
  )
  SCREEN_KITS.set(Screen, { kinds, labels })
  return Screen
}

const diagram = createDiagramKit()

/**
 * The wireframe kit with elements of your own, the devices you design for, or
 * other places to import the exported code from.
 */
function createWireframeKit(options?: WireframeKitOptions): CanvasKit {
  return createKit(
    {
      diagram,
      elements: { icons: ELEMENT_ICONS, glyphs: GLYPHS },
      icons: WIREFRAME_ICONS,
      createScreen,
      createLinkField: (labels, link) => (
        <ScreenLinkField labels={labels} link={link} />
      ),
      getPortAt: (api, nodeId, point) =>
        getDesk(api)
          .screens.get(nodeId)
          ?.getPortAt(api.canvasToScreen(point)) ?? null,
    },
    options
  )
}

/**
 * Screens of real components, joined into a flow that plays and exports as
 * React or HTML: `<Canvas kits={[wireframeKit]} />`.
 */
const wireframeKit = createWireframeKit()

export {
  CanvasPrototype,
  createWireframeKit,
  defineCanvasElement,
  wireframeKit,
  type CanvasElement,
  type CanvasElementDefinition,
  type CanvasElementProps,
  type CanvasPrototypeProps,
  type WireframeKitOptions,
  type WireframeLabels,
  type WireframeScreen,
  type WireframeScreenData,
}
