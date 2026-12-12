"use client"

import * as React from "react"
import { cn } from "cn"

import {
  acceptsDrop,
  getResizeKeyValue,
  getSwipeDirection,
  resizeWithin,
  type Axis,
  type DropFilter,
  type Point,
  type ResizeOptions,
} from "@/registry/bases/__base__/lib/composite-model"
import { useShape } from "@/registry/bases/__base__/lib/composite-primitives"
import {
  FileUpload,
  FileUploadDropzone,
  useFileUpload,
} from "@/registry/bases/__base__/ui/file-upload"

type Content = { children: React.ReactNode }
type Pointer = { id: number; origin: Point; target: Element }

function getPoint(event: React.PointerEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

function usePointer({
  disabled,
  onMove,
  onEnd,
  onCancel,
  preserveTarget = false,
}: {
  disabled?: boolean
  onMove?: (delta: Point, event: React.PointerEvent) => void
  onEnd: (delta: Point, event: React.PointerEvent) => boolean
  onCancel?: () => void
  preserveTarget?: boolean
}) {
  const pointer = React.useRef<Pointer | null>(null)
  const suppressClick = React.useRef(false)
  const [active, setActive] = React.useState(false)
  const cancel = React.useCallback(() => {
    const current = pointer.current
    if (!current) return
    pointer.current = null
    if (current.target.hasPointerCapture(current.id))
      current.target.releasePointerCapture(current.id)
    suppressClick.current = true
    setActive(false)
    onCancel?.()
  }, [onCancel])

  React.useEffect(() => {
    if (!active) return
    if (disabled) {
      cancel()
      return
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      cancel()
    }
    window.addEventListener("keydown", escape, true)
    window.addEventListener("blur", cancel)
    return () => {
      window.removeEventListener("keydown", escape, true)
      window.removeEventListener("blur", cancel)
    }
  }, [active, disabled, cancel])

  function difference(event: React.PointerEvent) {
    const current = pointer.current
    if (disabled || current?.id !== event.pointerId) return
    return {
      x: event.clientX - current.origin.x,
      y: event.clientY - current.origin.y,
    }
  }
  function abort(event: React.PointerEvent) {
    if (pointer.current?.id === event.pointerId) cancel()
  }

  return {
    onPointerDown(event: React.PointerEvent) {
      if (
        disabled ||
        event.defaultPrevented ||
        !event.isPrimary ||
        event.button !== 0 ||
        pointer.current
      )
        return
      if (!(event.target instanceof Element)) return
      if (
        event.target.closest(
          'input, textarea, select, [contenteditable="true"]'
        )
      )
        return
      if (!preserveTarget && event.target.closest("button, a[href]")) return
      // Capture on the pressed child for Swipe, so a plain tap can still activate it.
      const target = preserveTarget ? event.target : event.currentTarget
      target.setPointerCapture(event.pointerId)
      pointer.current = { id: event.pointerId, origin: getPoint(event), target }
      suppressClick.current = false
      setActive(true)
      event.stopPropagation()
    },
    onPointerMove(event: React.PointerEvent) {
      const delta = difference(event)
      if (delta) onMove?.(delta, event)
    },
    onPointerUp(event: React.PointerEvent) {
      const delta = difference(event)
      if (!delta) return
      pointer.current = null
      setActive(false)
      suppressClick.current = onEnd(delta, event)
    },
    onClickCapture(event: React.MouseEvent) {
      if (!suppressClick.current || event.detail === 0) return
      suppressClick.current = false
      event.preventDefault()
      event.stopPropagation()
    },
    onLostPointerCapture: abort,
    onPointerCancel: abort,
  }
}

type ResizeProps = Content &
  ResizeOptions & {
    handle?: "edge" | "corner"
    initial?: number
    value?: number
    label?: string
    onValueChange?: (value: number) => void
  }

export function Resize({
  children,
  initial,
  handle = "edge",
  value,
  label = "Resize panel",
  onValueChange,
  ...settings
}: ResizeProps) {
  const { axis = "x", min, max, snapPoints, reverse = false } = settings
  const [size, setSize] = React.useState(initial ?? min)
  const [live, setLive] = React.useState<number>()
  const cancelResize = React.useCallback(() => setLive(undefined), [])
  const vertical = axis === "y"
  const committed = resizeWithin(value ?? size, min, max)
  const current = live === undefined ? committed : resizeWithin(live, min, max)
  const adjust = (delta: Point) => committed + delta[axis] * (reverse ? -1 : 1)
  function commit(next: number) {
    setLive(undefined)
    if (next === committed) return
    if (value === undefined) setSize(next)
    onValueChange?.(next)
  }
  const events = usePointer({
    onMove: (delta) => setLive(adjust(delta)),
    onEnd(delta) {
      const moved = delta[axis] !== 0
      commit(
        moved ? resizeWithin(adjust(delta), min, max, snapPoints) : committed
      )
      return moved
    },
    onCancel: cancelResize,
  })
  return (
    <div
      className={cn(
        "relative max-h-full max-w-full",
        vertical ? "w-full" : "h-full"
      )}
      style={vertical ? { height: current } : { width: current }}
    >
      {children}
      <div
        role="separator"
        aria-label={label}
        aria-orientation={vertical ? "horizontal" : "vertical"}
        tabIndex={0}
        aria-valuenow={current}
        aria-valuetext={Math.round(current) + " px"}
        aria-valuemin={min}
        aria-valuemax={max}
        {...events}
        onKeyDown={(event) => {
          if (live !== undefined) return
          const next = getResizeKeyValue(event.key, committed, settings)
          if (next === undefined) return
          event.preventDefault()
          commit(next)
        }}
        className={cn(
          "absolute grid touch-none place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring",
          vertical ? "cursor-ns-resize" : "cursor-ew-resize",
          handle === "corner"
            ? "size-10"
            : vertical
              ? "inset-x-0 h-6"
              : "inset-y-0 w-6",
          (vertical || handle === "corner") &&
            (vertical && reverse ? "top-0" : "bottom-0"),
          (!vertical || handle === "corner") &&
            (!vertical && reverse ? "left-0" : "right-0")
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            handle === "corner"
              ? "size-4 rounded-br-2xl border-r-4 border-b-4 border-current"
              : "rounded-full bg-muted-foreground/50",
            handle === "corner" &&
              reverse &&
              (vertical ? "-rotate-90" : "rotate-90"),
            handle === "edge" && (vertical ? "h-1 w-9" : "h-9 w-1")
          )}
        />
      </div>
    </div>
  )
}

type DropProps = Content & {
  accept?: DropFilter
  onDrop: (id: string) => void
  onReject?: (id: string) => void
  className?: string
}
type Destination = {
  hover: (id?: string) => void
  receive: (id: string) => void
}
const destinations = new WeakMap<Element, Destination>()

function getDestination(event: React.PointerEvent) {
  for (const element of event.currentTarget.ownerDocument.elementsFromPoint(
    event.clientX,
    event.clientY
  )) {
    if (event.currentTarget.contains(element)) continue
    const target = destinations.get(element)
    if (target) return target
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
}: DropProps) {
  const shape = useShape()
  const [over, setOver] = React.useState<string>()
  const state =
    over === undefined
      ? undefined
      : acceptsDrop(over, accept)
        ? "accepted"
        : "rejected"
  return (
    <div
      data-composite-drop=""
      data-composite-shape={shape}
      data-drop-state={state}
      className={className}
      ref={(element) => {
        if (!element) return
        destinations.set(element, {
          hover: setOver,
          receive(id) {
            if (acceptsDrop(id, accept)) onDrop(id)
            else onReject?.(id)
          },
        })
        return () => {
          destinations.delete(element)
        }
      }}
    >
      {children}
    </div>
  )
}

const origin = { x: 0, y: 0 }
type DragProps = Content & {
  axis?: Axis
  id?: string
  label?: string
  onMove?: (point: Point) => void
  disabled?: boolean
}

export function Drag({
  axis,
  children,
  id,
  label,
  onMove,
  disabled = false,
}: DragProps) {
  const [point, setPoint] = React.useState(origin)
  const [live, setLive] = React.useState<Point>()
  const ref = React.useRef<HTMLDivElement>(null)
  const destination = React.useRef<Destination | undefined>(undefined)
  const clearTarget = React.useCallback(() => {
    destination.current?.hover()
    destination.current = undefined
  }, [])
  React.useEffect(() => clearTarget, [clearTarget])
  const resetDrag = React.useCallback(() => {
    setLive(undefined)
    clearTarget()
  }, [clearTarget])

  function position(delta: Point) {
    const node = ref.current
    const parent = node?.offsetParent
    if (!node || !parent) return point
    return {
      x: resizeWithin(
        point.x + (axis === "y" ? 0 : delta.x),
        -node.offsetLeft,
        parent.clientWidth - node.offsetWidth - node.offsetLeft
      ),
      y: resizeWithin(
        point.y + (axis === "x" ? 0 : delta.y),
        -node.offsetTop,
        parent.clientHeight - node.offsetHeight - node.offsetTop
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
      if (id === undefined) {
        setLive(position(delta))
        return
      }
      const target =
        Math.hypot(delta.x, delta.y) >= 4 ? getDestination(event) : undefined
      if (destination.current?.hover !== target?.hover) {
        clearTarget()
        destination.current = target
        target?.hover(id)
      }
      setLive(delta)
    },
    onEnd(delta, event) {
      resetDrag()
      if (id === undefined) move(position(delta))
      else if (Math.hypot(delta.x, delta.y) >= 4)
        getDestination(event)?.receive(id)
      return Math.hypot(delta.x, delta.y) >= 4
    },
    onCancel: resetDrag,
  })
  const current = live ?? point
  return (
    <div
      ref={ref}
      {...events}
      role="group"
      aria-label={label}
      tabIndex={disabled || id !== undefined ? undefined : 0}
      className={cn(
        "relative w-fit rounded-(--radius-control) select-none focus-visible:ring-2 focus-visible:ring-ring",
        !disabled && "cursor-grab touch-none active:cursor-grabbing",
        live && "z-20"
      )}
      style={{ translate: current.x + "px " + current.y + "px" }}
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
      {children}
    </div>
  )
}

export function Swipe({
  children,
  className,
  axis = "x",
  threshold = 40,
  onSwipe,
  disabled,
}: Content & {
  axis?: Axis
  className?: string
  threshold?: number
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
      className={cn(
        !disabled && (axis === "x" ? "touch-pan-y" : "touch-pan-x"),
        className
      )}
    >
      {children}
    </div>
  )
}
