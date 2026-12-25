"use client"

import * as React from "react"
import { cn } from "cn"

import {
  announce,
  useMessages,
} from "@/registry/bases/__base__/lib/composite-context"
import {
  activeItem,
  destinations,
  type DropHover,
} from "@/registry/bases/__base__/lib/composite-destinations"
import {
  type FileDropProps,
  FileTarget,
} from "@/registry/bases/__base__/lib/composite-drop-files"
import {
  type ElementProps,
  useTraitCorner,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  acceptsDrop,
  type Axis,
  type DropFilter,
  type DropPosition,
} from "@/registry/bases/__base__/lib/composite-model"
import { useTrackedSelector } from "@/registry/bases/__base__/lib/tracked-store"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

type DropState = {
  /** A dragged item is over this target. */
  active: boolean
  accepted: boolean
  /** A drag this target accepts is in progress anywhere, for empty-lane hints. */
  available: boolean
  id?: string
  type?: string
  position?: DropPosition
}

type ItemDropProps = ElementProps & {
  render?: React.ReactElement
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

export type DropProps = ItemDropProps | FileDropProps

/** Takes a dragged item with onDrop, or files from the desktop with onFiles. */
export function Drop(props: FileDropProps): React.ReactElement
export function Drop(props: ItemDropProps): React.ReactElement
export function Drop(props: DropProps) {
  return "onFiles" in props ? (
    <FileTarget {...props} />
  ) : (
    <ItemTarget {...props} />
  )
}

// An error in the app's code is reported as any other, and the drag goes on.
function attempt(run: () => void) {
  try {
    run()
  } catch (error) {
    setTimeout(() => {
      throw error
    })
  }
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
  disabled = false,
  render,
  ref,
  ...props
}: ItemDropProps) {
  const messages = useMessages()
  const corner = useTraitCorner(render)
  const [hover, setHover] = React.useState<DropHover>()
  const node = React.useRef<HTMLElement>(null)
  const now = {
    accept,
    onDrop,
    onReject,
    onDragEnter,
    onDragLeave,
    label,
    messages,
  }
  const latest = React.useRef(now)
  React.useLayoutEffect(() => {
    latest.current = now
  })
  React.useLayoutEffect(() => {
    const element = node.current
    if (!element || disabled) return
    let over: string | undefined
    destinations.set(element, {
      axis,
      hasLine: indicator === "line",
      nest,
      getLabel: () => latest.current.label,
      accepts: ({ id, type }) => acceptsDrop(id, latest.current.accept, type),
      hover(next) {
        const id = next?.item.id
        const left = over
        over = id
        setHover(next)
        if (left === id) return
        if (left !== undefined)
          attempt(() => latest.current.onDragLeave?.(left))
        if (id !== undefined) attempt(() => latest.current.onDragEnter?.(id))
      },
      receive({ item: { id, type, label }, position }) {
        over = undefined
        setHover(undefined)
        const { accept, onDrop, onReject, messages } = latest.current
        const isAccepted = acceptsDrop(id, accept, type)
        if (isAccepted) onDrop(id, position, type)
        else {
          announce(messages.rejected(label))
          onReject?.(id)
        }
        return isAccepted
      },
    })
    return () => {
      destinations.delete(element)
      setHover(undefined)
    }
  }, [axis, indicator, nest, disabled])
  const isAvailable = useTrackedSelector(
    activeItem,
    (item) =>
      item !== null && !disabled && acceptsDrop(item.id, accept, item.type)
  )
  const { item, position, offset = 0 } = hover ?? {}
  const isAccepted =
    item !== undefined && acceptsDrop(item.id, accept, item.type)
  const isLine = indicator === "line" && position !== "inside"
  const content = (
    <>
      {typeof children === "function"
        ? children({
            active: item !== undefined,
            accepted: isAccepted,
            available: isAvailable,
            id: item?.id,
            type: item?.type,
            position,
          })
        : children}
      {item && indicator !== "none" && (isAccepted || showRejected) && (
        <span
          aria-hidden="true"
          data-slot="composite-drop-indicator"
          data-indicator={isLine ? "line" : "target"}
          className={cn(
            // Borders, which contrast themes keep.
            "pointer-events-none absolute z-10 border-current",
            isAccepted ? "text-ring" : "text-destructive",
            isLine
              ? cn(
                  axis === "y"
                    ? "inset-x-0 border-t-2"
                    : "inset-y-0 border-l-2",
                  axis === "y"
                    ? position === "before"
                      ? "-top-(--composite-gap-offset) -translate-y-1/2"
                      : "-bottom-(--composite-gap-offset) translate-y-1/2"
                    : position === "before"
                      ? "-start-(--composite-gap-offset) -translate-x-1/2 rtl:translate-x-1/2"
                      : "-end-(--composite-gap-offset) translate-x-1/2 rtl:-translate-x-1/2"
                )
              : "inset-0 rounded-[inherit] border-2 bg-current/10",
            indicatorClassName
          )}
          style={
            isLine
              ? ({
                  "--composite-gap-offset": offset + "px",
                } as React.CSSProperties)
              : undefined
          }
        />
      )}
    </>
  )
  const own = {
    "data-slot": "composite-drop",
    "data-drop-state": item
      ? isAccepted
        ? "accepted"
        : "rejected"
      : isAvailable
        ? "available"
        : undefined,
    "data-drop-position": position,
    className: cn(
      indicator !== "none" && "relative",
      corner?.className,
      className,
      item && activeClassName
    ),
    style: corner?.style,
    children: content,
  }
  return useRender({
    render,
    defaultTagName: "div",
    ref: [node, ref ?? null],
    props: mergeProps<"div">(own, props),
  })
}
