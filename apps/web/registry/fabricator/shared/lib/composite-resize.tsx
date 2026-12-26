"use client"

import * as React from "react"
import { cn } from "cn"

import {
  announce,
  useMessages,
} from "@/registry/bases/__base__/lib/composite-context"
import { isRtl } from "@/registry/bases/__base__/lib/composite-dom"
import type { ElementProps } from "@/registry/bases/__base__/lib/composite-frame"
import {
  getResizeKeyValue,
  type Point,
  type ResizeOptions,
  resizeWithin,
  resolveSize,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  ownTouch,
  usePointer,
} from "@/registry/bases/__base__/lib/composite-pointer"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { mergeProps } from "@/registry/bases/__base__/lib/use-render"

type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right"
type Size = { width: number; height: number }

type SizeProps<T> = {
  /** The starting size, which a double-click on the grip restores. */
  defaultValue?: T
  value?: T
  /** The committed size. */
  onValueChange?: (value: T) => void
  /** The size on every frame of a drag. */
  onResize?: (value: T) => void
}

export type ResizeProps = ElementProps<"defaultValue" | "onResize"> & {
  children: React.ReactNode
  label?: string
  className?: string
  handleClassName?: string
  disabled?: boolean
  /** Center an edge grip on the edge instead of inside the frame. */
  straddle?: boolean
  /** Snap only within this many pixels of a stop. Otherwise any size is allowed. */
  snapDistance?: number
} & (
    | (SizeProps<number> &
        Omit<ResizeOptions, "reverse"> & {
          /** Grip on the starting edge: the left one, or the top one for height. */
          reverse?: boolean
          handle?: "edge" | "corner"
          position?: Corner | "top" | "bottom" | "left" | "right"
          /** Dragging well below min, or Enter, collapses to this size. */
          collapsedSize?: number
        })
    | (SizeProps<Size> & {
        axis: "both"
        handle?: "corner"
        position?: Corner
        min: Size
        max: Size
        snapPoints?: { width?: readonly number[]; height?: readonly number[] }
        step?: number
        reverse?: undefined
        collapsedSize?: undefined
      })
  )

const HANDLE = '[data-slot="composite-resize-handle"]'

function toSize(value: number | Size): Size {
  return typeof value === "number" ? { width: value, height: value } : value
}

/** A panel with a grip that sets its width, its height or both. */
export function Resize(props: ResizeProps) {
  const messages = useMessages()
  const {
    axis = "x",
    handle,
    position,
    reverse: isReversed = false,
    min: least,
    max: most,
    value,
    defaultValue = least,
    onValueChange,
    onResize,
    step,
    snapPoints,
    disabled = false,
    straddle,
    snapDistance,
    label = messages.resizePanel,
    collapsedSize,
    className,
    handleClassName,
    children,
    ref,
    style,
    ...rest
  } = props
  const isBoth = props.axis === "both"
  const hasWidth = axis !== "y"
  const hasHeight = axis !== "x"
  const isCorner =
    isBoth || handle === "corner" || Boolean(position?.includes("-"))
  const isTop = position ? position.includes("top") : !hasWidth && isReversed
  // A named side is that side. Otherwise the grip follows the text direction.
  const side = position?.includes("left")
    ? "left"
    : position?.includes("right")
      ? "right"
      : hasWidth && isReversed
        ? "start"
        : "end"

  const min = toSize(least)
  const max = toSize(most)
  const stops =
    props.axis === "both"
      ? props.snapPoints
      : { width: props.snapPoints, height: props.snapPoints }
  const start = limit(defaultValue)
  const [local, setLocal] = React.useState(start)
  const size = limit(value ?? local)
  /** The size it opens to again. */
  const expanded = React.useRef(min)
  const frame = React.useRef<HTMLDivElement>(null)
  const merged = useMergedRef<HTMLElement>(frame, ref)
  const grip = React.useRef<HTMLDivElement>(null)
  const held = React.useRef<{ from: Size; base: Size; at: Size }>(undefined)

  function mapSize(get: (key: "width" | "height") => number): Size {
    return { width: get("width"), height: get("height") }
  }
  function limit(value: number | Size) {
    const wanted = toSize(value)
    return mapSize((key) =>
      wanted[key] === collapsedSize
        ? wanted[key]
        : resizeWithin(wanted[key], min[key], max[key])
    )
  }
  /** The one number a single axis reports. */
  function getValue({ width, height }: Size) {
    return hasWidth ? width : height
  }
  function getValueProps(next: Size) {
    const pixels = mapSize((key) => Math.round(next[key]))
    return {
      "aria-valuenow": getValue(pixels),
      "aria-valuetext":
        getValue(next) === collapsedSize
          ? messages.collapsed
          : isBoth
            ? pixels.width + " × " + pixels.height + " px"
            : getValue(pixels) + " px",
    }
  }
  /** Writes a size to the frame and its grip, without a render. */
  function draw(next: Size) {
    if (!frame.current) return
    held.current &&= { ...held.current, at: next }
    if (hasWidth) frame.current.style.width = next.width + "px"
    if (hasHeight) frame.current.style.height = next.height + "px"
    for (const [name, value] of Object.entries(getValueProps(next)))
      grip.current?.setAttribute(name, String(value))
  }
  React.useLayoutEffect(() => {
    if (getValue(size) !== collapsedSize) expanded.current = size
    // Whatever renders the panel while it is held leaves it as wide as it is.
    if (held.current) draw(held.current.at)
  })

  /** What is on screen: less than the size where the container has no room. */
  function getShown(next: Size) {
    const { offsetWidth: width = 0, offsetHeight: height = 0 } =
      frame.current ?? {}
    const shown = { width, height }
    return mapSize((key) =>
      // Layout sizes are whole pixels.
      Math.abs(shown[key] - next[key]) < 1 ? next[key] : shown[key]
    )
  }
  function growsLeft() {
    if (side === "left" || side === "right") return side === "left"
    return frame.current !== null && isRtl(frame.current)
      ? side === "end"
      : side === "start"
  }
  function pull(base: Size, delta: Point): Size {
    const by = {
      width: hasWidth ? delta.x * (growsLeft() ? -1 : 1) : 0,
      height: hasHeight ? delta.y * (isTop ? -1 : 1) : 0,
    }
    return mapSize((key) =>
      by[key]
        ? resizeWithin(base[key] + by[key], collapsedSize ?? min[key], max[key])
        : base[key]
    )
  }
  /** What a release commits. A side the grip never moved keeps its size. */
  function settle(next: Size, base: Size, from: Size) {
    // Past the edge of the container there is nothing to commit.
    const shown = getShown(next)
    return mapSize((key) =>
      next[key] === base[key]
        ? from[key]
        : resolveSize(Math.min(next[key], shown[key]), {
            min: min[key],
            max: max[key],
            snapPoints: stops?.[key],
            snapDistance,
            collapsedSize,
          })
    )
  }
  function report(next: Size) {
    if (props.axis === "both") props.onResize?.(next)
    else props.onResize?.(getValue(next))
  }
  function commit(next: Size, from: Size) {
    // A controlled panel waits for its new value.
    draw(value === undefined ? next : size)
    if (next.width === from.width && next.height === from.height) return
    if (getValue(next) === collapsedSize) announce(messages.collapsed)
    if (value === undefined) setLocal(next)
    if (props.axis === "both") props.onValueChange?.(next)
    else props.onValueChange?.(getValue(next))
  }
  // Marked on the elements, so holding the grip renders nothing either.
  function mark(isResizing: boolean) {
    frame.current?.toggleAttribute("data-resizing", isResizing)
    grip.current?.toggleAttribute("data-resizing", isResizing)
  }
  function release() {
    const current = held.current
    held.current = undefined
    mark(false)
    return current
  }

  const onPointerDown = usePointer({
    axis: axis === "both" ? undefined : axis,
    disabled,
    handle: HANDLE,
    isSizing: true,
    onStart() {
      const base = getShown(size)
      held.current = { from: size, base, at: base }
      mark(true)
    },
    onMove({ delta }) {
      if (!held.current) return
      const next = pull(held.current.base, delta)
      draw(next)
      report(next)
    },
    onEnd({ delta }) {
      if (!held.current) return
      const { from, base } = held.current
      const next = pull(base, delta)
      draw(next)
      const settled = settle(next, base, from)
      release()
      commit(settled, from)
    },
    onCancel() {
      const current = release()
      if (!current) return
      draw(current.from)
      // A size the app followed frame by frame goes back too.
      report(current.from)
    },
  })

  /** Whether an event is for the grip, and the app has nothing against it. */
  function isOnGrip({ defaultPrevented, target }: React.SyntheticEvent) {
    return !defaultPrevented && target === grip.current
  }
  function onKeyDown(event: React.KeyboardEvent) {
    if (!isOnGrip(event) || held.current) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === "Enter" && collapsedSize !== undefined) {
      event.preventDefault()
      const isCollapsed = getValue(size) === collapsedSize
      return commit(
        isCollapsed ? expanded.current : toSize(collapsedSize),
        size
      )
    }
    // A glide still under way ends at the size.
    const isGliding = Boolean(frame.current?.getAnimations?.().length)
    const base = isGliding ? size : getShown(size)
    const width = hasWidth
      ? getResizeKeyValue(event.key, base.width, {
          axis: "x",
          min: min.width,
          max: max.width,
          snapPoints: stops?.width,
          reverse: growsLeft(),
          step,
        })
      : undefined
    const height = hasHeight
      ? getResizeKeyValue(event.key, base.height, {
          axis: "y",
          min: min.height,
          max: max.height,
          snapPoints: stops?.height,
          reverse: isTop,
          step,
        })
      : undefined
    if (width === undefined && height === undefined) return
    event.preventDefault()
    commit({ width: width ?? size.width, height: height ?? size.height }, size)
  }

  const row = isTop ? "top" : "bottom"
  return (
    <div
      data-slot="composite-resize"
      // On the panel and not on its grip, so that an app's own are first.
      {...mergeProps<"div">(
        {
          onPointerDown,
          onKeyDown,
          onDoubleClick(event) {
            if (!disabled && isOnGrip(event)) commit(start, size)
          },
        },
        rest
      )}
      ref={merged}
      data-collapsed={
        collapsedSize !== undefined && getValue(size) === collapsedSize
          ? ""
          : undefined
      }
      className={cn(
        "relative max-h-full max-w-full",
        !hasHeight && "h-full",
        !hasWidth && "w-full",
        // Keys, snapping and a restore glide there. The pointer is direct.
        "transition-[width,height] duration-move ease-enter data-resizing:transition-none",
        className
      )}
      style={{
        ...style,
        ...(hasWidth && { width: size.width }),
        ...(hasHeight && { height: size.height }),
      }}
    >
      {children}
      {!disabled && (
        <div
          ref={grip}
          role="separator"
          data-slot="composite-resize-handle"
          tabIndex={0}
          aria-label={label}
          aria-orientation={hasWidth ? "vertical" : "horizontal"}
          aria-valuemin={collapsedSize ?? getValue(min)}
          aria-valuemax={getValue(max)}
          {...getValueProps(size)}
          {...ownTouch(isBoth ? undefined : hasWidth ? "x" : "y")}
          className={cn(
            "group/grip absolute z-10 grid touch-none place-items-center rounded-(--radius-control) text-foreground/50 transition-colors duration-feedback ease-feedback outline-none select-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring data-resizing:text-foreground",
            // A finger needs more room than the grip shows.
            "before:absolute pointer-coarse:before:-inset-2.5",
            isBoth
              ? isTop === (side === "left")
                ? "cursor-nwse-resize"
                : "cursor-nesw-resize"
              : hasWidth
                ? "cursor-ew-resize"
                : "cursor-ns-resize",
            isCorner
              ? "size-(--density-40)"
              : hasWidth
                ? "inset-y-0 w-[max(1.5rem,var(--density-24))]"
                : "inset-x-0 h-[max(1.5rem,var(--density-24))]",
            (!hasWidth || isCorner) && (isTop ? "top-0" : "bottom-0"),
            (hasWidth || isCorner) && edges[side],
            straddle &&
              !isCorner &&
              (hasWidth
                ? straddles[side]
                : isTop
                  ? "-translate-y-1/2"
                  : "translate-y-1/2"),
            handleClassName
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none transition-[scale] duration-feedback ease-feedback group-hover/grip:scale-105 group-data-resizing/grip:scale-110",
              isCorner
                ? cn(
                    "size-(--density-24) rounded-tr-[3px] rounded-br-[1.125rem] rounded-bl-[3px] border-r-[5px] border-b-[5px] border-current",
                    corners[row][side]
                  )
                : cn(
                    "rounded-full border-current",
                    hasWidth
                      ? "h-(--density-36) border-l-(length:--density-4)"
                      : "w-(--density-36) border-t-(length:--density-4)"
                  )
            )}
          />
        </div>
      )}
    </div>
  )
}

const edges = {
  left: "left-0",
  right: "right-0",
  start: "start-0",
  end: "end-0",
}
const straddles = {
  left: "-translate-x-1/2",
  right: "translate-x-1/2",
  start: "-translate-x-1/2 rtl:translate-x-1/2",
  end: "translate-x-1/2 rtl:-translate-x-1/2",
}
// The curve is drawn for the bottom right and turned to the other corners.
const corners = {
  top: {
    left: "rotate-180",
    right: "-rotate-90",
    start: "rotate-180 rtl:-rotate-90",
    end: "-rotate-90 rtl:rotate-180",
  },
  bottom: {
    left: "rotate-90",
    right: "",
    start: "rotate-90 rtl:rotate-0",
    end: "rtl:rotate-90",
  },
}
