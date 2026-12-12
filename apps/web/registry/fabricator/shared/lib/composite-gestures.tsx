"use client"

import * as React from "react"
import { cn } from "cn"

import {
  acceptsDrop,
  getDropPosition,
  getResizeKeyValue,
  getSwipeDirection,
  resizeWithin,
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

type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right"
type Dimensions = { width: number; height: number }
type ResizeValue<T> = {
  initial?: T
  value?: T
  onValueChange?: (value: T) => void
}
type ResizeProps = Content & {
  label?: string
  className?: string
  handleClassName?: string
  disabled?: boolean
} & (
    | (ResizeOptions &
        ResizeValue<number> & {
          handle?: "edge" | "corner"
          position?: Corner | "top" | "bottom" | "left" | "right"
        })
    | (ResizeValue<Dimensions> & {
        axis: "both"
        handle?: "corner"
        position?: Corner
        min: Dimensions
        max: Dimensions
        snapPoints?: { width?: readonly number[]; height?: readonly number[] }
        step?: number
      })
  )

function dimensions(value: number | Dimensions) {
  return typeof value === "number" ? { width: value, height: value } : value
}

export function Resize(props: ResizeProps) {
  const { axis = "x", position, step, disabled, label = "Resize panel" } = props
  const both = axis === "both"
  const vertical = axis === "y"
  const corner = both || props.handle === "corner" || position?.includes("-")
  const reverse = props.axis !== "both" && props.reverse
  const left = position ? position.includes("left") : !vertical && reverse
  const top = position ? position.includes("top") : vertical && reverse
  const [size, setSize] = React.useState(() =>
    dimensions(props.initial ?? props.min)
  )
  const [live, setLive] = React.useState<Dimensions>()
  const min = dimensions(props.min)
  const max = dimensions(props.max)
  const widthStops =
    props.axis === "both" ? props.snapPoints?.width : props.snapPoints
  const heightStops =
    props.axis === "both" ? props.snapPoints?.height : props.snapPoints
  const source = props.value === undefined ? size : dimensions(props.value)
  const width = resizeWithin(source.width, min.width, max.width)
  const height = resizeWithin(source.height, min.height, max.height)
  const current = live ?? { width, height }
  const cancel = React.useCallback(() => setLive(undefined), [])
  function adjust(delta: Point, snap = false) {
    return {
      width:
        vertical || !delta.x
          ? width
          : resizeWithin(
              width + delta.x * (left ? -1 : 1),
              min.width,
              max.width,
              snap ? widthStops : undefined
            ),
      height:
        axis === "x" || !delta.y
          ? height
          : resizeWithin(
              height + delta.y * (top ? -1 : 1),
              min.height,
              max.height,
              snap ? heightStops : undefined
            ),
    }
  }
  function commit(next: Dimensions) {
    setLive(undefined)
    if (next.width === width && next.height === height) return
    if (props.value === undefined) setSize(next)
    if (props.axis === "both") props.onValueChange?.(next)
    else props.onValueChange?.(vertical ? next.height : next.width)
  }
  const events = usePointer({
    disabled,
    onMove: (delta) => setLive(adjust(delta)),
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
      className={cn(
        "relative max-h-full max-w-full",
        !both && (vertical ? "w-full" : "h-full"),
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
            both
              ? Math.round(current.width) +
                " × " +
                Math.round(current.height) +
                " px"
              : Math.round(value) + " px"
          }
          aria-valuemin={vertical ? min.height : min.width}
          aria-valuemax={vertical ? max.height : max.width}
          aria-keyshortcuts={
            both ? "ArrowLeft ArrowRight ArrowUp ArrowDown Home End" : undefined
          }
          data-resizing={live ? "" : undefined}
          {...events}
          onKeyDown={(event) => {
            if (live) return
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
            "group/grip absolute grid touch-none place-items-center rounded-full text-foreground/50 transition-colors duration-feedback select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-resizing:text-foreground",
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
type DropHover = { id: string; position: DropPosition }
type DropState = {
  active: boolean
  accepted: boolean
  id?: string
  position?: DropPosition
}
type DropProps = {
  accept?: DropFilter
  onDrop: (id: string, position: DropPosition) => void
  onReject?: (id: string) => void
  className?: string
  activeClassName?: string
  indicator?: "target" | "line" | "none"
  indicatorClassName?: string
  axis?: Axis
  disabled?: boolean
  children: React.ReactNode | ((state: DropState) => React.ReactNode)
}
type Destination = {
  axis: Axis
  line: boolean
  hover: (over?: DropHover) => void
  receive: (over: DropHover) => void
}
const destinations = new WeakMap<Element, Destination>()

function getDestination(event: React.PointerEvent, id: string) {
  for (const element of event.currentTarget.ownerDocument.elementsFromPoint(
    event.clientX,
    event.clientY
  )) {
    if (event.currentTarget.contains(element)) continue
    const target = destinations.get(element)
    if (!target) continue
    let position: DropPosition = "inside"
    if (target.line) {
      const rect = element.getBoundingClientRect()
      position =
        target.axis === "x"
          ? getDropPosition(
              event.clientX - rect.left,
              rect.width,
              getComputedStyle(element).direction === "rtl"
            )
          : getDropPosition(event.clientY - rect.top, rect.height)
    }
    return { target, over: { id, position } }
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
  className,
  activeClassName,
  indicator = "none",
  indicatorClassName,
  axis = "y",
  disabled,
}: DropProps) {
  const shape = useShape()
  const [hover, setHover] = React.useState<DropHover>()
  const over = disabled ? undefined : hover
  const accepted = !!over && acceptsDrop(over.id, accept)
  const before = over?.position === "before"
  return (
    <div
      data-composite-drop=""
      data-composite-shape={shape}
      data-drop-state={over ? (accepted ? "accepted" : "rejected") : undefined}
      data-drop-position={over?.position}
      className={cn(
        indicator !== "none" && "relative",
        className,
        over && activeClassName
      )}
      ref={(element) => {
        if (!element || disabled) return
        destinations.set(element, {
          axis,
          line: indicator === "line",
          hover: setHover,
          receive({ id, position }) {
            if (acceptsDrop(id, accept)) onDrop(id, position)
            else onReject?.(id)
          },
        })
        return () => {
          destinations.delete(element)
        }
      }}
    >
      {typeof children === "function"
        ? children({ active: !!over, accepted, ...over })
        : children}
      {over && indicator !== "none" && (
        <span
          data-drop-indicator={indicator}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute z-10",
            accepted ? "text-ring" : "text-destructive",
            indicator === "target"
              ? "inset-0 rounded-[inherit] bg-current/10 ring-2 ring-current ring-inset"
              : cn(
                  "rounded-full bg-current",
                  axis === "y" ? "inset-x-0 h-0.5" : "inset-y-0 w-0.5",
                  axis === "y"
                    ? before
                      ? "top-0"
                      : "bottom-0"
                    : before
                      ? "start-0"
                      : "end-0"
                ),
            indicatorClassName
          )}
        />
      )}
    </div>
  )
}

const origin = { x: 0, y: 0 }
type DragProps = {
  axis?: Axis
  id?: string
  label?: string
  onMove?: (point: Point) => void
  disabled?: boolean
  bounds?: "parent" | "none"
  className?: string
  style?: React.CSSProperties
  draggingClassName?: string
  draggingStyle?: React.CSSProperties
  children:
    | React.ReactNode
    | ((state: { dragging: boolean; point: Point }) => React.ReactNode)
}

export function Drag({
  axis,
  children,
  id,
  label,
  onMove,
  disabled = false,
  bounds = id === undefined ? "parent" : "none",
  className,
  style,
  draggingClassName,
  draggingStyle,
}: DragProps) {
  const [point, setPoint] = React.useState(origin)
  const [live, setLive] = React.useState<Point>()
  const ref = React.useRef<HTMLDivElement>(null)
  const destination = React.useRef<ReturnType<typeof getDestination>>(undefined)
  const clearTarget = React.useCallback(() => {
    destination.current?.target.hover()
    destination.current = undefined
  }, [])
  React.useEffect(() => clearTarget, [clearTarget])
  const resetDrag = React.useCallback(() => {
    setLive(undefined)
    clearTarget()
  }, [clearTarget])

  function position(delta: Point) {
    const next = {
      x: point.x + (axis === "y" ? 0 : delta.x),
      y: point.y + (axis === "x" ? 0 : delta.y),
    }
    const node = ref.current
    const parent = node?.parentElement
    if (bounds === "none" || !node || !parent) return next
    // offsetParent can be a distant ancestor when the immediate parent is static.
    const left =
      node.offsetLeft -
      (node.offsetParent === parent ? 0 : parent.offsetLeft + parent.clientLeft)
    const top =
      node.offsetTop -
      (node.offsetParent === parent ? 0 : parent.offsetTop + parent.clientTop)
    return {
      x: resizeWithin(
        next.x,
        -left,
        parent.clientWidth - node.offsetWidth - left
      ),
      y: resizeWithin(
        next.y,
        -top,
        parent.clientHeight - node.offsetHeight - top
      ),
    }
  }
  function move(next: Point) {
    if (point.x === next.x && point.y === next.y) return
    setPoint(next)
    onMove?.(next)
  }
  const events = usePointer({
    disabled,
    onMove(delta, event) {
      if (!live && Math.hypot(delta.x, delta.y) < 4) return
      if (id !== undefined) {
        const next = getDestination(event, id)
        const previous = destination.current
        if (previous?.target.hover !== next?.target.hover) clearTarget()
        if (
          next &&
          (previous?.target.hover !== next.target.hover ||
            previous.over.position !== next.over.position)
        )
          next.target.hover(next.over)
        destination.current = next
      }
      setLive(position(delta))
    },
    onEnd(delta, event) {
      const moved = !!live || Math.hypot(delta.x, delta.y) >= 4
      resetDrag()
      if (!moved) return false
      if (id === undefined) move(position(delta))
      else {
        const next = getDestination(event, id)
        if (next) next.target.receive(next.over)
      }
      return true
    },
    onCancel: resetDrag,
  })
  const current = live ?? point
  return (
    <div
      ref={ref}
      data-composite-drag=""
      data-dragging={live ? "" : undefined}
      {...events}
      role="group"
      aria-label={label}
      tabIndex={disabled || id !== undefined ? undefined : 0}
      className={cn(
        "relative w-fit rounded-(--radius-control) select-none focus-visible:ring-2 focus-visible:ring-ring",
        !disabled && "cursor-grab touch-none active:cursor-grabbing",
        live && "z-20",
        className,
        live && draggingClassName
      )}
      style={{
        ...style,
        ...(live && draggingStyle),
        translate: current.x + "px " + current.y + "px",
      }}
      onKeyDown={(event) => {
        if (
          disabled ||
          id !== undefined ||
          event.target !== event.currentTarget ||
          live
        )
          return
        if (event.key === "Home") {
          event.preventDefault()
          move(origin)
          return
        }
        const x =
          event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0
        const y =
          event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
        if ((x && axis !== "y") || (y && axis !== "x")) {
          event.preventDefault()
          move(position({ x: x * 10, y: y * 10 }))
        }
      }}
    >
      {typeof children === "function"
        ? children({ dragging: !!live, point: current })
        : children}
    </div>
  )
}

export function Swipe({
  children,
  className,
  axis = "x",
  threshold = 40,
  cursor,
  onSwipe,
  disabled,
}: Content & {
  axis?: Axis
  className?: string
  threshold?: number
  cursor?: React.CSSProperties["cursor"]
  disabled?: boolean
  onSwipe: (direction: "left" | "right" | "up" | "down") => void
}) {
  const events = usePointer({
    disabled,
    preserveTarget: true,
    onEnd(delta) {
      const direction = getSwipeDirection(delta, axis, threshold)
      if (!direction) return false
      onSwipe(direction)
      return true
    },
  })
  return (
    <div
      {...events}
      style={{ cursor: disabled ? undefined : cursor }}
      className={cn(
        !disabled && (axis === "x" ? "touch-pan-y" : "touch-pan-x"),
        className
      )}
    >
      {children}
    </div>
  )
}
