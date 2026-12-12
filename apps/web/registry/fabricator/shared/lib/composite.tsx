"use client"
import * as React from "react"
import { cn } from "cn"

import { MotionSpeed } from "@/registry/bases/__base__/lib/composite-layers"
import { moveItem } from "@/registry/bases/__base__/lib/composite-model"
import { useShape } from "@/registry/bases/__base__/lib/composite-primitives"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import {
  ContextMenu as Menu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from "@/registry/bases/__base__/ui/context-menu"

export {
  Surface,
  Text,
  Group,
  Button,
  Input,
  Image,
  Icon,
} from "@/registry/bases/__base__/lib/composite-primitives"
export {
  Float,
  Fade,
  Motion,
  Scroll,
} from "@/registry/bases/__base__/lib/composite-layers"
export {
  Drag,
  Drop,
  Resize,
  Swipe,
} from "@/registry/bases/__base__/lib/composite-gestures"

type SortProps = {
  items: readonly string[]
  axis?: "x" | "y"
  handle?: "inside" | "outside"
  fixed?: readonly string[]
  getLabel?: (id: string) => string
  onMove: (order: string[]) => void
  children: (id: string) => React.ReactNode
}
function SortItem({
  id,
  label,
  handle,
  index,
  axis,
  disabled,
  move,
  children,
}: {
  id: string
  label: string
  handle: SortProps["handle"]
  index: number
  axis: "x" | "y"
  disabled: boolean
  move: (id: string, to: number) => void
  children: React.ReactNode
}) {
  const binding = useSortableItem({ id, index, disabled })
  return (
    <div
      ref={binding.attach}
      className={cn(
        "relative flex shrink-0 items-center gap-1",
        binding.isDragging && "z-10"
      )}
    >
      {children}
      {!disabled && (
        <button
          type="button"
          ref={binding.attachHandle}
          aria-label={"Move " + label}
          aria-keyshortcuts={
            axis === "x" ? "ArrowLeft ArrowRight" : "ArrowUp ArrowDown"
          }
          title="Drag or use arrow keys"
          // The grip owns a held touch. Only the label should open a menu.
          onTouchStart={(event) => event.stopPropagation()}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          className={cn(
            "grid size-7 cursor-grab touch-none place-items-center rounded-(--radius-control) text-muted-foreground hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11",
            handle === "inside" && "absolute end-1"
          )}
          onKeyDown={(event) => {
            const change =
              event.key === (axis === "x" ? "ArrowRight" : "ArrowDown")
                ? 1
                : event.key === (axis === "x" ? "ArrowLeft" : "ArrowUp")
                  ? -1
                  : 0
            if (change) {
              event.preventDefault()
              event.stopPropagation()
              const rtl =
                axis === "x" &&
                getComputedStyle(event.currentTarget).direction === "rtl"
              move(id, index + (rtl ? -change : change))
            }
          }}
        >
          <span aria-hidden="true" className="grid grid-cols-2 gap-0.5">
            {[0, 1, 2, 3, 4, 5].map((dot) => (
              <span key={dot} className="size-[3px] rounded-full bg-current" />
            ))}
          </span>
        </button>
      )}
    </div>
  )
}
export function Sort({
  items,
  axis = "y",
  handle = "outside",
  fixed = [],
  getLabel = (id) => id,
  onMove,
  children,
}: SortProps) {
  const [announcement, setAnnouncement] = React.useState("")
  function move(id: string, to: number) {
    const next = moveItem(items, id, to, fixed)
    if (next.indexOf(id) === items.indexOf(id)) return
    onMove(next)
    setAnnouncement(
      getLabel(id) + " moved to position " + (to + 1) + " of " + next.length
    )
  }
  return (
    <SortableProvider
      axis={axis}
      onMove={(event) => move(event.id, event.toIndex)}
    >
      <div className={cn("flex gap-1", axis === "y" && "flex-col")}>
        {items.map((id, index) => (
          <SortItem
            key={id}
            id={id}
            label={getLabel(id)}
            handle={handle}
            index={index}
            axis={axis}
            disabled={fixed.includes(id)}
            move={move}
          >
            {children(id)}
          </SortItem>
        ))}
      </div>
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </SortableProvider>
  )
}

type Action = {
  icon?: React.ReactNode
  label: string
  onPress: (id: string) => void
  disabled?: boolean
  destructive?: boolean
}
export function ContextMenu({
  children,
  actions,
  onOpenChange,
}: {
  children: React.ReactNode
  actions: readonly Action[]
  onOpenChange?: (open: boolean, id: string) => void
}) {
  const trigger = React.useRef<HTMLElement | null>(null)
  const target = React.useRef("")
  const speed = React.useContext(MotionSpeed)
  const shape = useShape()
  return (
    <Menu
      onOpenChange={(open, details) => {
        if (open) {
          const node = details.event?.target
          trigger.current =
            node instanceof Element
              ? node.closest<HTMLElement>(
                  "[data-composite-id],button,a[href],input,textarea,[tabindex]"
                )
              : null
          target.current = trigger.current?.dataset.compositeId ?? ""
        }
        onOpenChange?.(open, target.current)
      }}
    >
      <ContextMenuTrigger
        render={<div className="contents" />}
        onKeyDown={(event) => {
          if (
            event.defaultPrevented ||
            event.repeat ||
            !(event.target instanceof HTMLElement)
          )
            return
          if (
            event.key !== "ContextMenu" &&
            !(event.key === "F10" && event.shiftKey)
          )
            return
          event.preventDefault()
          event.stopPropagation()
          const rect = event.target.getBoundingClientRect()
          // Use the same menu and targeting path as a pointer context click.
          event.target.dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              cancelable: true,
              button: 2,
              clientX: rect.left + rect.width / 2,
              clientY: rect.bottom,
            })
          )
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent
        data-composite-shape={shape}
        data-motion={speed}
        finalFocus={trigger}
      >
        {actions.map((action) => (
          <ContextMenuItem
            key={action.label}
            disabled={action.disabled}
            variant={action.destructive ? "destructive" : "default"}
            onClick={() => action.onPress(target.current)}
          >
            {action.icon}
            {action.label}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </Menu>
  )
}
