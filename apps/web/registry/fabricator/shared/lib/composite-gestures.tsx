"use client"

import * as React from "react"
import { useRender } from "@base-ui/react/use-render"
import { cn } from "cn"

import {
  announce,
  Gesture,
  useMessages,
  warnOnce,
} from "@/registry/bases/__base__/lib/composite-context"
import {
  acceptsDrop,
  getDropPosition,
  getResizeKeyValue,
  getSwipeDirection,
  resizeWithin,
  resolveSize,
  rubberBand,
  snapPoint,
  type Axis,
  type DropFilter,
  type Point,
  type ResizeOptions,
} from "@/registry/bases/__base__/lib/composite-model"
import { usePointer } from "@/registry/bases/__base__/lib/composite-pointer"
import { useShape } from "@/registry/bases/__base__/lib/composite-primitives"
import {
  FileUpload,
  FileUploadDropzone,
  useFileUpload,
} from "@/registry/bases/__base__/ui/file-upload"

type Content = { children: React.ReactNode }
type RenderProp = { render?: React.ReactElement }

type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right"
type Dimensions = { width: number; height: number }
type ResizeValue<T> = {
  /** @deprecated Use defaultValue. */
  initial?: T
  defaultValue?: T
  value?: T
  onValueChange?: (value: T) => void
  /** Every pointer move, before release. */
  onResize?: (value: T) => void
}
type ResizeProps = Content & {
  label?: string
  className?: string
  handleClassName?: string
  disabled?: boolean
  /** Center an edge grip on the edge instead of inside the frame. */
  straddle?: boolean
  /** Snap only within this many pixels of a stop. Otherwise any size is allowed. */
  snapDistance?: number
} & (
    | (ResizeOptions &
        ResizeValue<number> & {
          handle?: "edge" | "corner"
          position?: Corner | "top" | "bottom" | "left" | "right"
          /** Dragging well below min, or Enter, collapses to this size. */
          collapsedSize?: number
        })
    | (ResizeValue<Dimensions> & {
        axis: "both"
        handle?: "corner"
        position?: Corner
        min: Dimensions
        max: Dimensions
        snapPoints?: { width?: readonly number[]; height?: readonly number[] }
        step?: number
        collapsedSize?: undefined
      })
  )

function dimensions(value: number | Dimensions) {
  return typeof value === "number" ? { width: value, height: value } : value
}

export function Resize(props: ResizeProps) {
  const messages = useMessages()
  const {
    axis = "x",
    position,
    step,
    disabled,
    straddle,
    snapDistance,
    label = messages.resizePanel,
  } = props
  const both = axis === "both"
  const vertical = axis === "y"
  const corner = both || props.handle === "corner" || position?.includes("-")
  const reverse = props.axis !== "both" && props.reverse
  const left = position ? position.includes("left") : !vertical && reverse
  const top = position ? position.includes("top") : vertical && reverse
  const start = props.defaultValue ?? props.initial ?? props.min
  const [size, setSize] = React.useState(() => dimensions(start))
  const [live, setLive] = React.useState<Dimensions>()
  const expanded = React.useRef<Dimensions>(dimensions(start))
  const min = dimensions(props.min)
  const max = dimensions(props.max)
  const collapsed = props.axis === "both" ? undefined : props.collapsedSize
  const widthStops =
    props.axis === "both" ? props.snapPoints?.width : props.snapPoints
  const heightStops =
    props.axis === "both" ? props.snapPoints?.height : props.snapPoints
  const source = props.value === undefined ? size : dimensions(props.value)
  const lower = (value: number) =>
    collapsed !== undefined && value === collapsed ? collapsed : undefined
  const width =
    lower(source.width) ?? resizeWithin(source.width, min.width, max.width)
  const height =
    lower(source.height) ?? resizeWithin(source.height, min.height, max.height)
  const current = live ?? { width, height }
  const isCollapsed =
    collapsed !== undefined && (vertical ? height : width) === collapsed
  const cancel = React.useCallback(() => setLive(undefined), [])
  function adjust(delta: Point, settle = false) {
    const resolve = (
      raw: number,
      low: number,
      high: number,
      stops?: readonly number[]
    ) =>
      settle
        ? resolveSize(raw, {
            min: low,
            max: high,
            snapPoints: stops,
            snapDistance,
            collapsedSize: collapsed,
          })
        : Math.max(collapsed ?? low, Math.min(high, raw))
    return {
      width:
        vertical || !delta.x
          ? width
          : resolve(
              width + delta.x * (left ? -1 : 1),
              min.width,
              max.width,
              widthStops
            ),
      height:
        axis === "x" || !delta.y
          ? height
          : resolve(
              height + delta.y * (top ? -1 : 1),
              min.height,
              max.height,
              heightStops
            ),
    }
  }
  function commit(next: Dimensions) {
    setLive(undefined)
    if (next.width === width && next.height === height) return
    if (!(
      collapsed !== undefined &&
      (vertical ? next.height : next.width) === collapsed
    ))
      expanded.current = next
    else announce(messages.collapsed)
    if (props.value === undefined) setSize(next)
    if (props.axis === "both") props.onValueChange?.(next)
    else props.onValueChange?.(vertical ? next.height : next.width)
  }
  const events = usePointer({
    disabled,
    onMove: (delta) => {
      const next = adjust(delta)
      setLive(next)
      if (props.axis === "both") props.onResize?.(next)
      else props.onResize?.(vertical ? next.height : next.width)
    },
    onEnd(delta) {
      commit(adjust(delta, true))
      return Boolean((!vertical && delta.x) || (axis !== "x" && delta.y))
    },
    onCancel: cancel,
  })
  const value = vertical ? current.height : current.width
  return (
    <div
      data-composite-resize={axis}
      data-collapsed={isCollapsed ? "" : undefined}
      className={cn(
        "relative max-h-full max-w-full",
        !both && (vertical ? "w-full" : "h-full"),
        // Keyboard steps, snapping and double-click resets glide; the pointer stays direct.
        !live &&
          "transition-[width,height] duration-popup ease-out motion-reduce:transition-none",
        props.className
      )}
      style={{
        width: vertical ? undefined : current.width,
        height: axis === "x" ? undefined : current.height,
      }}
    >
      {props.children}
      {!disabled && (
        <div
          role="separator"
          aria-label={label}
          aria-orientation={vertical ? "horizontal" : "vertical"}
          tabIndex={0}
          aria-valuenow={value}
          aria-valuetext={
            isCollapsed
              ? messages.collapsed
              : both
                ? Math.round(current.width) +
                  " × " +
                  Math.round(current.height) +
                  " px"
                : Math.round(value) + " px"
          }
          aria-valuemin={collapsed ?? (vertical ? min.height : min.width)}
          aria-valuemax={vertical ? max.height : max.width}
          aria-keyshortcuts={
            both ? "ArrowLeft ArrowRight ArrowUp ArrowDown Home End" : undefined
          }
          data-resizing={live ? "" : undefined}
          {...events}
          onDoubleClick={() => commit(dimensions(start))}
          onKeyDown={(event) => {
            if (live) return
            if (event.key === "Enter" && collapsed !== undefined) {
              event.preventDefault()
              const restore = expanded.current
              commit(
                isCollapsed
                  ? restore
                  : {
                      width: vertical ? width : collapsed,
                      height: vertical ? collapsed : height,
                    }
              )
              return
            }
            const w = vertical
              ? undefined
              : getResizeKeyValue(event.key, width, {
                  axis: "x",
                  min: min.width,
                  max: max.width,
                  snapPoints: widthStops,
                  reverse: left,
                  step,
                })
            const h =
              axis === "x"
                ? undefined
                : getResizeKeyValue(event.key, height, {
                    axis: "y",
                    min: min.height,
                    max: max.height,
                    snapPoints: heightStops,
                    reverse: top,
                    step,
                  })
            if (w === undefined && h === undefined) return
            event.preventDefault()
            commit({ width: w ?? width, height: h ?? height })
          }}
          className={cn(
            "group/grip absolute z-10 grid touch-none place-items-center rounded-full text-foreground/50 transition-colors duration-feedback select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-resizing:text-foreground",
            both
              ? Boolean(top) === Boolean(left)
                ? "cursor-nwse-resize"
                : "cursor-nesw-resize"
              : vertical
                ? "cursor-ns-resize"
                : "cursor-ew-resize",
            corner ? "size-10" : vertical ? "inset-x-0 h-6" : "inset-y-0 w-6",
            (vertical || corner) && (top ? "top-0" : "bottom-0"),
            (!vertical || corner) && (left ? "left-0" : "right-0"),
            straddle &&
              !corner &&
              (vertical
                ? top
                  ? "-translate-y-1/2"
                  : "translate-y-1/2"
                : left
                  ? "-translate-x-1/2"
                  : "translate-x-1/2"),
            props.handleClassName
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none transition-transform duration-feedback group-hover/grip:scale-105 group-data-resizing/grip:scale-110",
              corner
                ? "size-6 rounded-tr-[3px] rounded-br-[1.125rem] rounded-bl-[3px] border-r-[5px] border-b-[5px] border-current"
                : "rounded-full bg-current",
              corner && left && (top ? "rotate-180" : "rotate-90"),
              corner && top && !left && "-rotate-90",
              !corner && (vertical ? "h-1 w-9" : "h-9 w-1")
            )}
          />
        </div>
      )}
    </div>
  )
}

type DropPosition = "inside" | "before" | "after"
type DropHover = {
  id: string
  type?: string
  position: DropPosition
  offset?: number
}
type DropState = {
  /** A dragged item is over this target. */
  active: boolean
  accepted: boolean
  /** A drag this target accepts is in progress anywhere, for empty-lane hints. */
  available: boolean
  id?: string
  position?: DropPosition
}
type DropProps = RenderProp & {
  /** IDs or types to accept, or a predicate. A string matches either. */
  accept?: DropFilter
  onDrop: (id: string, position: DropPosition, type?: string) => void
  onReject?: (id: string) => void
  onDragEnter?: (id: string) => void
  onDragLeave?: (id: string) => void
  /** The destination's name for keyboard moves. Defaults to its text. */
  label?: string
  className?: string
  activeClassName?: string
  indicator?: "target" | "line" | "none"
  indicatorClassName?: string
  /** With a line, the middle half drops inside, as in a tree. */
  nest?: boolean
  /** Paint the indicator for items this target rejects. */
  showRejected?: boolean
  axis?: Axis
  disabled?: boolean
  children: React.ReactNode | ((state: DropState) => React.ReactNode)
}
type Destination = {
  axis: Axis
  line: boolean
  nest: boolean
  label: () => string
  accepts: (id: string, type?: string) => boolean
  hover: (over?: DropHover) => void
  receive: (over: DropHover) => void
}
const destinations = new Map<Element, Destination>()

// The item being dragged, shared so every target can show an empty-lane hint.
type ActiveDrag = { id: string; type?: string } | null
let activeDrag: ActiveDrag = null
const dragListeners = new Set<() => void>()
function setActiveDrag(next: ActiveDrag) {
  activeDrag = next
  dragListeners.forEach((listener) => listener())
}
function subscribeToDrag(listener: () => void) {
  dragListeners.add(listener)
  return () => {
    dragListeners.delete(listener)
  }
}
function useActiveDrag() {
  return React.useSyncExternalStore(
    subscribeToDrag,
    () => activeDrag,
    () => null
  )
}

// A line between two rows sits in the gap, not on either row's edge.
function getGapOffset(element: Element, position: DropPosition, axis: Axis) {
  const sibling =
    position === "before"
      ? element.previousElementSibling
      : position === "after"
        ? element.nextElementSibling
        : null
  if (!sibling) return 0
  const own = element.getBoundingClientRect()
  const other = sibling.getBoundingClientRect()
  const gap =
    axis === "y"
      ? position === "before"
        ? own.top - other.bottom
        : other.top - own.bottom
      : position === "before"
        ? Math.abs(own.left - other.right)
        : Math.abs(other.left - own.right)
  return gap > 0 && gap < 64 ? gap / 2 : 0
}

function findDestination(
  point: Point,
  doc: Document,
  source: Element,
  id: string,
  type?: string
) {
  for (const element of doc.elementsFromPoint(point.x, point.y)) {
    // Neither the item itself nor the target it already sits in.
    if (source.contains(element) || element.contains(source)) continue
    const target = destinations.get(element)
    if (!target) continue
    let position: DropPosition = "inside"
    if (target.line) {
      const rect = element.getBoundingClientRect()
      position =
        target.axis === "x"
          ? getDropPosition(
              point.x - rect.left,
              rect.width,
              getComputedStyle(element).direction === "rtl",
              target.nest
            )
          : getDropPosition(point.y - rect.top, rect.height, false, target.nest)
    }
    return {
      element,
      target,
      over: {
        id,
        type,
        position,
        offset: getGapOffset(element, position, target.axis),
      },
    }
  }
}
export type DestinationMatch = ReturnType<typeof findDestination>

/** Hover and drop on Drop targets from another drag engine, such as Sort. */
export function useDestinationTracking() {
  const current = React.useRef<DestinationMatch>(undefined)
  const clear = React.useCallback(() => {
    current.current?.target.hover()
    current.current = undefined
    if (activeDrag) setActiveDrag(null)
  }, [])
  React.useEffect(() => clear, [clear])
  return {
    track(point: Point, source: Element, id: string, type?: string) {
      if (activeDrag?.id !== id) setActiveDrag({ id, type })
      const next = findDestination(
        point,
        source.ownerDocument,
        source,
        id,
        type
      )
      const previous = current.current
      if (previous?.target !== next?.target) clear()
      if (
        next &&
        (previous?.target !== next.target ||
          previous.over.position !== next.over.position)
      )
        next.target.hover(next.over)
      current.current = next
      return next
    },
    clear,
    current,
  }
}

type FileDropProps = Pick<
  React.ComponentProps<typeof FileUpload>,
  | "accept"
  | "multiple"
  | "maxSize"
  | "maxFiles"
  | "disabled"
  | "onFileReject"
  | "className"
> & {
  onFiles: (files: File[]) => void
  children:
    | React.ReactNode
    | ((state: { active: boolean; files: readonly File[] }) => React.ReactNode)
}

function FileTarget({ children }: Pick<FileDropProps, "children">) {
  const shape = useShape()
  const { isDragging, files } = useFileUpload()
  return (
    <FileUploadDropzone
      data-composite-shape={shape}
      data-drop-state={isDragging ? "active" : undefined}
    >
      {typeof children === "function"
        ? children({ active: isDragging, files })
        : children}
    </FileUploadDropzone>
  )
}

export function Drop(props: FileDropProps): React.ReactElement
export function Drop(props: DropProps): React.ReactElement
export function Drop(props: FileDropProps | DropProps) {
  if ("onFiles" in props) {
    const { children, onFiles, ...upload } = props
    return (
      <FileUpload {...upload} onValueChange={onFiles}>
        <FileTarget>{children}</FileTarget>
      </FileUpload>
    )
  }
  return <ItemTarget {...props} />
}

function ItemTarget({
  accept,
  children,
  onDrop,
  onReject,
  onDragEnter,
  onDragLeave,
  label,
  className,
  activeClassName,
  indicator = "none",
  indicatorClassName,
  nest = false,
  showRejected = false,
  axis = "y",
  disabled,
  render,
}: DropProps) {
  const shape = useShape()
  const messages = useMessages()
  const [hover, setHover] = React.useState<DropHover>()
  const hovered = React.useRef<DropHover>(undefined)
  const dragging = useActiveDrag()
  const node = React.useRef<HTMLElement>(null)
  const latest = React.useRef({
    accept,
    onDrop,
    onReject,
    onDragEnter,
    onDragLeave,
    label,
    messages,
  })
  React.useLayoutEffect(() => {
    latest.current = {
      accept,
      onDrop,
      onReject,
      onDragEnter,
      onDragLeave,
      label,
      messages,
    }
  })
  React.useLayoutEffect(() => {
    const element = node.current
    if (!element || disabled) return
    destinations.set(element, {
      axis,
      line: indicator === "line",
      nest,
      label: () =>
        latest.current.label ??
        element.getAttribute("aria-label") ??
        (element.textContent ?? "").trim().slice(0, 40),
      accepts: (id, type) => acceptsDrop(id, latest.current.accept, type),
      hover(over) {
        const previous = hovered.current
        if (previous?.id !== over?.id) {
          if (previous) latest.current.onDragLeave?.(previous.id)
          if (over) latest.current.onDragEnter?.(over.id)
        }
        hovered.current = over
        setHover(over)
      },
      receive({ id, type, position }) {
        hovered.current = undefined
        setHover(undefined)
        if (acceptsDrop(id, latest.current.accept, type))
          latest.current.onDrop(id, position, type)
        else {
          announce(latest.current.messages.rejected(id))
          latest.current.onReject?.(id)
        }
      },
    })
    return () => {
      destinations.delete(element)
    }
  }, [axis, indicator, nest, disabled])
  const over = disabled ? undefined : hover
  const accepted = !!over && acceptsDrop(over.id, accept, over.type)
  const available =
    !disabled && !!dragging && acceptsDrop(dragging.id, accept, dragging.type)
  const visible = over && indicator !== "none" && (accepted || showRejected)
  const position = over?.position
  const offset = over?.offset ?? 0
  const line = indicator === "line" && position !== "inside"
  const content = (
    <>
      {typeof children === "function"
        ? children({ active: !!over, accepted, available, ...over })
        : children}
      {visible && (
        <span
          data-drop-indicator={line ? "line" : "target"}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute z-10",
            accepted ? "text-ring" : "text-destructive",
            !line
              ? "inset-0 rounded-[inherit] bg-current/10 ring-2 ring-current ring-inset"
              : cn(
                  "rounded-full bg-current",
                  axis === "y" ? "inset-x-0 h-0.5" : "inset-y-0 w-0.5",
                  axis === "y"
                    ? position === "before"
                      ? "top-0 -translate-y-1/2"
                      : "bottom-0 translate-y-1/2"
                    : position === "before"
                      ? "start-0 -translate-x-1/2 rtl:translate-x-1/2"
                      : "end-0 translate-x-1/2 rtl:-translate-x-1/2"
                ),
            indicatorClassName
          )}
          style={
            line && offset
              ? axis === "y"
                ? position === "before"
                  ? { top: -offset }
                  : { bottom: -offset }
                : position === "before"
                  ? { insetInlineStart: -offset }
                  : { insetInlineEnd: -offset }
              : undefined
          }
        />
      )}
    </>
  )
  return useRender({
    render,
    defaultTagName: "div",
    ref: node,
    props: {
      "data-composite-drop": "",
      "data-composite-shape": shape,
      "data-drop-state": over
        ? accepted
          ? "accepted"
          : "rejected"
        : available
          ? "available"
          : undefined,
      "data-drop-position": over?.position,
      className: cn(
        indicator !== "none" && "relative",
        className,
        over && activeClassName
      ),
      children: content,
    },
  })
}

const origin = { x: 0, y: 0 }
type Bounds =
  | "parent"
  | "none"
  | HTMLElement
  | React.RefObject<HTMLElement | null>
type DragState = {
  dragging: boolean
  point: Point
  /** Spread on the part that starts a drag when handle is set. */
  handleProps: {
    "data-composite-drag-handle": ""
    className: string
  }
}
type DragProps = RenderProp & {
  axis?: Axis
  /** Transfer this ID to a Drop. Without it, the piece moves freely. */
  id?: string
  /** A kind a Drop can accept, such as "card". */
  type?: string
  label?: string
  /** Free mode. Controlled offset from the resting position. */
  value?: Point
  defaultValue?: Point
  /** Free mode. The committed offset after release or a keyboard move. */
  onMove?: (point: Point) => void
  /** Free mode. Every pointer move. */
  onDrag?: (point: Point) => void
  disabled?: boolean
  bounds?: Bounds
  /** Pixels per arrow key press. */
  step?: number
  /** Snap the resting offset to a grid, one size or [x, y]. */
  grid?: number | readonly [number, number]
  /** Only parts given handleProps start a drag. */
  handle?: boolean
  className?: string
  style?: React.CSSProperties
  draggingClassName?: string
  draggingStyle?: React.CSSProperties
  children: React.ReactNode | ((state: DragState) => React.ReactNode)
}

function getBoundary(bounds: Bounds, node: HTMLElement) {
  if (bounds === "none") return null
  if (bounds === "parent") return node.parentElement
  return "current" in bounds ? bounds.current : bounds
}

// The range of offsets that keeps the piece inside the boundary's padding box.
function clampToBoundary(
  next: Point,
  current: Point,
  node: HTMLElement,
  boundary: HTMLElement
) {
  const rect = node.getBoundingClientRect()
  const outer = boundary.getBoundingClientRect()
  const left = outer.left + boundary.clientLeft
  const top = outer.top + boundary.clientTop
  const baseLeft = rect.left - current.x
  const baseTop = rect.top - current.y
  return {
    x: resizeWithin(
      next.x,
      left - baseLeft,
      left + boundary.clientWidth - rect.width - baseLeft
    ),
    y: resizeWithin(
      next.y,
      top - baseTop,
      top + boundary.clientHeight - rect.height - baseTop
    ),
  }
}

function getScrollParent(element: Element | null): Element | null {
  for (let node = element; node; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (
      /(auto|scroll)/.test(style.overflowX + style.overflowY) &&
      (node.scrollWidth > node.clientWidth ||
        node.scrollHeight > node.clientHeight)
    )
      return node
  }
  return null
}

// A keyboard drop usually remounts the piece in its new place. The new
// element with the same ID takes focus back from the document body.
let refocusId: string | undefined

type Slot = { element: Element; target: Destination; position: DropPosition }
function getSlots(source: Element, id: string, type?: string) {
  const slots: Slot[] = []
  const elements = [...destinations.keys()]
    .filter((element) => element.isConnected && !element.contains(source))
    .sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    )
  for (const element of elements) {
    const target = destinations.get(element)
    if (!target || !target.accepts(id, type)) continue
    const positions: DropPosition[] = target.line
      ? target.nest
        ? ["before", "inside", "after"]
        : ["before", "after"]
      : ["inside"]
    for (const position of positions) slots.push({ element, target, position })
  }
  return slots
}

export function Drag({
  axis,
  children,
  id,
  type,
  label,
  value,
  defaultValue = origin,
  onMove,
  onDrag,
  disabled = false,
  bounds = id === undefined ? "parent" : "none",
  step = 10,
  grid,
  handle = false,
  className,
  style,
  draggingClassName,
  draggingStyle,
  render,
}: DragProps) {
  const messages = useMessages()
  const [local, setLocal] = React.useState(defaultValue)
  const point = value ?? local
  const [live, setLive] = React.useState<Point>()
  const [lift, setLift] = React.useState<DOMRect>()
  const [picked, setPicked] = React.useState<number>()
  const ref = React.useRef<HTMLDivElement>(null)
  const instructions = React.useId()
  const transfer = id !== undefined
  const tracking = useDestinationTracking()
  const scroll = React.useRef<{ frame: number; point?: Point }>({ frame: 0 })
  if (transfer && onMove)
    warnOnce(
      "drag-transfer-onmove",
      "Drag with an id transfers to a Drop, so onMove never fires. Handle the change in Drop onDrop."
    )
  const stopScroll = React.useCallback(() => {
    cancelAnimationFrame(scroll.current.frame)
    scroll.current = { frame: 0 }
  }, [])
  const resetDrag = React.useCallback(() => {
    setLive(undefined)
    setLift(undefined)
    setActiveDrag(null)
    stopScroll()
    tracking.clear()
  }, [tracking, stopScroll])
  React.useEffect(() => () => stopScroll(), [stopScroll])
  React.useLayoutEffect(() => {
    const node = ref.current
    if (!node || id === undefined || refocusId !== id) return
    refocusId = undefined
    if (!node.contains(node.ownerDocument.activeElement)) node.focus()
  }, [id])

  function position(delta: Point) {
    const next = {
      x: point.x + (axis === "y" ? 0 : delta.x),
      y: point.y + (axis === "x" ? 0 : delta.y),
    }
    const node = ref.current
    const boundary = node && getBoundary(bounds, node)
    if (!node || !boundary) return next
    return clampToBoundary(next, live ?? point, node, boundary)
  }
  function move(next: Point) {
    const snapped = snapPoint(next, grid)
    const node = ref.current
    const boundary = node && getBoundary(bounds, node)
    const settled =
      node && boundary && grid
        ? clampToBoundary(snapped, point, node, boundary)
        : snapped
    if (point.x === settled.x && point.y === settled.y) return
    if (value === undefined) setLocal(settled)
    onMove?.(settled)
  }
  // Scroll the container under the pointer while it rests near an edge.
  function autoScroll(at: Point) {
    scroll.current.point = at
    if (scroll.current.frame) return
    const tick = () => {
      const target = scroll.current.point
      const node = ref.current
      if (!target || !node) return stopScroll()
      const under = node.ownerDocument
        .elementsFromPoint(target.x, target.y)
        .find((element) => !node.contains(element))
      const container = getScrollParent(under ?? null)
      if (container) {
        const rect = container.getBoundingClientRect()
        const edge = 40
        const speed = (distance: number) =>
          distance < edge ? Math.ceil((edge - distance) / 4) : 0
        container.scrollBy(
          speed(target.x - rect.left) * -1 + speed(rect.right - target.x),
          speed(target.y - rect.top) * -1 + speed(rect.bottom - target.y)
        )
      }
      scroll.current.frame = requestAnimationFrame(tick)
    }
    scroll.current.frame = requestAnimationFrame(tick)
  }
  const events = usePointer({
    disabled: disabled || picked !== undefined,
    handle: handle ? "[data-composite-drag-handle]" : undefined,
    onMove(delta, event) {
      if (!live && Math.hypot(delta.x, delta.y) < 4) return
      const node = ref.current
      if (!live && node && transfer) {
        // Lift out of clipping ancestors, leaving the same space behind.
        setLift(node.getBoundingClientRect())
        setActiveDrag({ id, type })
      }
      if (transfer && node) {
        tracking.track({ x: event.clientX, y: event.clientY }, node, id, type)
        autoScroll({ x: event.clientX, y: event.clientY })
        setLive({
          x: axis === "y" ? 0 : delta.x,
          y: axis === "x" ? 0 : delta.y,
        })
        return
      }
      const next = position(delta)
      setLive(next)
      onDrag?.(next)
    },
    onEnd(delta, event) {
      const moved = !!live || Math.hypot(delta.x, delta.y) >= 4
      const node = ref.current
      const match =
        transfer && moved && node
          ? findDestination(
              { x: event.clientX, y: event.clientY },
              node.ownerDocument,
              node,
              id,
              type
            )
          : undefined
      resetDrag()
      if (!moved) return false
      if (!transfer) move(position(delta))
      else if (match) match.target.receive(match.over)
      return true
    },
    onCancel: resetDrag,
  })
  const slots = React.useRef<Slot[]>([])
  function hoverSlot(index: number) {
    const slot = slots.current[index]
    for (const other of slots.current)
      if (other.target !== slot?.target) other.target.hover()
    if (!slot || !id) return
    slot.target.hover({
      id,
      type,
      position: slot.position,
      offset: getGapOffset(slot.element, slot.position, slot.target.axis),
    })
    slot.element.scrollIntoView({ block: "nearest", inline: "nearest" })
    const name = slot.target.label()
    announce(
      messages.over(
        slot.position === "inside" ? name : slot.position + " " + name
      )
    )
  }
  function endKeyboard(drop: boolean) {
    const slot = picked === undefined ? undefined : slots.current[picked]
    for (const other of slots.current) other.target.hover()
    setPicked(undefined)
    setActiveDrag(null)
    if (drop && slot && id) {
      refocusId = id
      requestAnimationFrame(() => {
        if (refocusId === id) refocusId = undefined
      })
      slot.target.receive({ id, type, position: slot.position })
      announce(messages.dropped(label ?? id))
    } else announce(messages.cancelled(label ?? id ?? ""))
  }
  function onTransferKey(event: React.KeyboardEvent<HTMLElement>) {
    const node = ref.current
    if (!node || !id || disabled || event.target !== event.currentTarget) return
    const select = event.key === " " || event.key === "Enter"
    if (picked === undefined) {
      if (!select) return
      event.preventDefault()
      slots.current = getSlots(node, id, type)
      if (!slots.current.length) {
        announce(messages.noTarget)
        return
      }
      announce(messages.pickedUp(label ?? id))
      setActiveDrag({ id, type })
      setPicked(0)
      hoverSlot(0)
      return
    }
    if (select) {
      event.preventDefault()
      endKeyboard(true)
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      endKeyboard(false)
    } else if (event.key.startsWith("Arrow")) {
      event.preventDefault()
      const forward = event.key === "ArrowDown" || event.key === "ArrowRight"
      const count = slots.current.length
      const next = (picked + (forward ? 1 : count - 1)) % count
      setPicked(next)
      hoverSlot(next)
    }
  }
  const current = live ?? (transfer ? origin : point)
  const lifted = transfer && lift && live
  const touch =
    handle || disabled
      ? undefined
      : axis === "x"
        ? "touch-pan-y"
        : axis === "y"
          ? "touch-pan-x"
          : "touch-none"
  const state: DragState = {
    dragging: !!live || picked !== undefined,
    point: current,
    handleProps: {
      "data-composite-drag-handle": "",
      className: cn(
        "cursor-grab touch-none active:cursor-grabbing",
        disabled && "pointer-events-none"
      ),
    },
  }
  const element = useRender({
    render,
    defaultTagName: "div",
    ref,
    props: {
      "data-composite-drag": transfer ? "transfer" : "free",
      "data-dragging": state.dragging ? "" : undefined,
      ...events,
      role: transfer ? "button" : "group",
      "aria-roledescription": transfer ? "draggable" : undefined,
      "aria-label": label,
      "aria-describedby": transfer && !disabled ? instructions : undefined,
      "aria-pressed": transfer ? picked !== undefined : undefined,
      "aria-disabled": transfer && disabled ? true : undefined,
      tabIndex: disabled ? undefined : 0,
      className: cn(
        "relative rounded-(--radius-control) select-none focus-visible:ring-2 focus-visible:ring-ring",
        !transfer && "w-fit",
        !disabled && !handle && "cursor-grab active:cursor-grabbing",
        touch,
        live
          ? "z-20"
          : "transition-[translate] duration-popup ease-out motion-reduce:transition-none",
        className,
        state.dragging && draggingClassName
      ),
      style: {
        ...style,
        ...(state.dragging && draggingStyle),
        ...(lifted && {
          position: "fixed",
          left: lift.left,
          top: lift.top,
          width: lift.width,
          height: lift.height,
          margin: 0,
          zIndex: 50,
        }),
        translate: current.x + "px " + current.y + "px",
      },
      onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
        if (transfer) return onTransferKey(event)
        if (disabled || event.target !== event.currentTarget || live) return
        if (event.key === "Home") {
          event.preventDefault()
          move(defaultValue)
          return
        }
        const x =
          event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0
        const y =
          event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
        if ((x && axis !== "y") || (y && axis !== "x")) {
          event.preventDefault()
          const size =
            typeof grid === "number" ? grid : (grid?.[x ? 0 : 1] ?? step)
          move(position({ x: x * size, y: y * size }))
        }
      },
      onBlur() {
        if (picked !== undefined) endKeyboard(false)
      },
      children: (
        <Gesture.Provider value>
          {typeof children === "function" ? children(state) : children}
          {transfer && !disabled && (
            <span id={instructions} hidden>
              {messages.dragInstructions}
            </span>
          )}
        </Gesture.Provider>
      ),
    },
  })
  return (
    <>
      {lifted && (
        <div
          aria-hidden="true"
          data-composite-drag-placeholder=""
          style={{ width: lift.width, height: lift.height, flexShrink: 0 }}
        />
      )}
      {element}
    </>
  )
}

type SwipeDirection = "left" | "right" | "up" | "down"
type SwipeState = { offset: number; swiping: boolean }
export function Swipe({
  children,
  className,
  axis = "x",
  threshold = 40,
  cursor,
  onSwipe,
  canSwipe,
  follow = false,
  keyboard = false,
  label,
  onSwipeStart,
  onSwipeMove,
  onSwipeCancel,
  disabled,
  render,
}: RenderProp & {
  children: React.ReactNode | ((state: SwipeState) => React.ReactNode)
  axis?: Axis
  className?: string
  threshold?: number
  cursor?: React.CSSProperties["cursor"]
  disabled?: boolean
  onSwipe: (direction: SwipeDirection) => void
  /** Return false at an end. Travel that way resists and fires nothing. */
  canSwipe?: (direction: SwipeDirection) => boolean
  /** Move the content with the pointer and settle back on release. */
  follow?: boolean
  /** Arrow keys swipe while the region has focus. Name it with label. */
  keyboard?: boolean
  label?: string
  onSwipeStart?: () => void
  onSwipeMove?: (offset: number) => void
  onSwipeCancel?: () => void
}) {
  const [offset, setOffset] = React.useState<number>()
  const node = React.useRef<HTMLElement>(null)
  const samples = React.useRef<{ at: number; value: number }[]>([])
  function directionOf(distance: number): SwipeDirection {
    if (axis === "x") return distance < 0 ? "left" : "right"
    return distance < 0 ? "up" : "down"
  }
  function resist(distance: number) {
    if (!distance || canSwipe?.(directionOf(distance)) !== false)
      return distance
    const size =
      (axis === "x" ? node.current?.clientWidth : node.current?.clientHeight) ??
      300
    return rubberBand(distance, size / 2)
  }
  const events = usePointer({
    disabled,
    preserveTarget: true,
    onMove(delta) {
      const distance = delta[axis]
      if (offset === undefined) {
        if (Math.abs(distance) < 4) return
        onSwipeStart?.()
      }
      samples.current = [
        ...samples.current.slice(-4),
        { at: performance.now(), value: distance },
      ]
      const next = resist(distance)
      setOffset(next)
      onSwipeMove?.(next)
    },
    onEnd(delta) {
      const recent = samples.current
      samples.current = []
      setOffset(undefined)
      const first = recent[0]
      const last = recent[recent.length - 1]
      const velocity =
        first && last && last.at > first.at
          ? (last.value - first.value) / (last.at - first.at)
          : 0
      const direction = getSwipeDirection(delta, axis, threshold, velocity)
      if (!direction || canSwipe?.(direction) === false) {
        if (Math.abs(delta[axis]) >= 4) onSwipeCancel?.()
        return Math.abs(delta[axis]) >= threshold
      }
      onSwipe(direction)
      return true
    },
    onCancel() {
      samples.current = []
      setOffset(undefined)
      onSwipeCancel?.()
    },
  })
  const swiping = offset !== undefined
  const state = { offset: offset ?? 0, swiping }
  // An arrow names where the content goes next, so it swipes the opposite way.
  function keyDirection(key: string): SwipeDirection | undefined {
    if (axis === "x")
      return key === "ArrowLeft"
        ? "right"
        : key === "ArrowRight"
          ? "left"
          : undefined
    return key === "ArrowUp" ? "down" : key === "ArrowDown" ? "up" : undefined
  }
  return useRender({
    render,
    defaultTagName: "div",
    ref: node,
    props: {
      ...events,
      "data-swiping": swiping ? "" : undefined,
      tabIndex: keyboard && !disabled ? 0 : undefined,
      role: keyboard ? "group" : undefined,
      "aria-label": label,
      onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
        if (!keyboard || disabled || event.target !== event.currentTarget)
          return
        const rtl =
          axis === "x" &&
          getComputedStyle(event.currentTarget).direction === "rtl"
        const key = rtl
          ? event.key === "ArrowLeft"
            ? "ArrowRight"
            : event.key === "ArrowRight"
              ? "ArrowLeft"
              : event.key
          : event.key
        const direction = keyDirection(key)
        if (!direction || canSwipe?.(direction) === false) return
        event.preventDefault()
        onSwipe(direction)
      },
      style: {
        cursor: disabled ? undefined : cursor,
        translate:
          follow && swiping
            ? axis === "x"
              ? offset + "px 0"
              : "0 " + offset + "px"
            : undefined,
      },
      className: cn(
        !disabled && (axis === "x" ? "touch-pan-y" : "touch-pan-x"),
        keyboard && "outline-none focus-visible:ring-2 focus-visible:ring-ring",
        follow &&
          !swiping &&
          "transition-[translate] duration-popup ease-out motion-reduce:transition-none",
        className
      ),
      children: (
        <Gesture.Provider value>
          {typeof children === "function" ? children(state) : children}
        </Gesture.Provider>
      ),
    },
  })
}
