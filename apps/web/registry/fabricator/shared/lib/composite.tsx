"use client"
import * as React from "react"
import { cn } from "cn"

import { MotionSpeed } from "@/registry/bases/__base__/lib/composite-layers"
import {
  getSortTarget,
  moveItem,
  type SortAxis,
} from "@/registry/bases/__base__/lib/composite-model"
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
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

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

type SortState = {
  id: string
  index: number
  dragging: boolean
  axis: SortAxis
}
type SortProps = {
  items: readonly string[]
  axis?: SortAxis
  columns?: number
  bounds?: "parent" | "none"
  lockAxis?: boolean
  handle?: "inside" | "outside"
  trigger?: "handle" | "item"
  renderHandle?: (state: SortState) => React.ReactNode
  className?: string
  handleClassName?: string
  fixed?: readonly string[]
  getLabel?: (id: string) => string
  onMove: (order: string[]) => void
  children: (id: string, state: SortState) => React.ReactNode
}

function SortIcon({ axis }: { axis: SortAxis }) {
  if (axis === "grid")
    return (
      <IconPlaceholder
        lucide="LayoutGridIcon"
        tabler="IconLayoutGrid"
        hugeicons="GridIcon"
        phosphor="GridFourIcon"
        remixicon="RiGridLine"
      />
    )
  if (axis === "x")
    return (
      <IconPlaceholder
        lucide="ArrowLeftRightIcon"
        tabler="IconArrowsLeftRight"
        hugeicons="ArrowDataTransferHorizontalIcon"
        phosphor="ArrowsLeftRightIcon"
        remixicon="RiArrowLeftRightLine"
      />
    )
  return (
    <IconPlaceholder
      lucide="ArrowUpDownIcon"
      tabler="IconArrowsSort"
      hugeicons="ArrowUpDownIcon"
      phosphor="ArrowsDownUpIcon"
      remixicon="RiArrowUpDownLine"
    />
  )
}

function SortItem({
  id,
  label,
  index,
  segment,
  axis,
  columns,
  count,
  disabled,
  move,
  handle,
  handleClassName,
  trigger,
  renderHandle,
  children,
}: Pick<
  SortProps,
  "handle" | "handleClassName" | "trigger" | "renderHandle" | "children"
> & {
  id: string
  label: string
  index: number
  segment: number
  axis: SortAxis
  columns: number
  count: number
  disabled: boolean
  move: (id: string, to: number) => void
}) {
  const binding = useSortableItem({
    id,
    index: index - segment,
    group: String(segment),
    disabled,
  })
  const state = { id, index, axis, dragging: binding.isDragging }
  const whole = trigger === "item" && !disabled
  return (
    <div
      ref={binding.attach}
      data-sort-item={id}
      data-dragging={binding.isDragging ? "" : undefined}
      className={cn(
        "relative flex min-w-0 shrink-0 items-center gap-1",
        whole && "cursor-grab active:cursor-grabbing",
        binding.isDragging && "z-10"
      )}
    >
      {children(id, state)}
      {!disabled && (
        <button
          type="button"
          ref={whole ? undefined : binding.attachHandle}
          aria-label={"Move " + label}
          aria-keyshortcuts={
            axis === "grid"
              ? "ArrowLeft ArrowRight ArrowUp ArrowDown"
              : axis === "x"
                ? "ArrowLeft ArrowRight"
                : "ArrowUp ArrowDown"
          }
          title="Drag or use arrow keys"
          onTouchStart={(event) => event.stopPropagation()}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          className={cn(
            "grid size-(--density-28) shrink-0 cursor-grab touch-none place-items-center rounded-(--radius-control) text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:size-11 [&>svg]:size-(--density-icon-16) [&>svg]:[stroke-width:var(--density-icon-stroke-16)]",
            handle === "inside" && "absolute end-1",
            binding.isDragging && "bg-hover text-foreground",
            handleClassName
          )}
          onKeyDown={(event) => {
            const to = getSortTarget(
              event.key,
              index,
              count,
              axis,
              columns,
              getComputedStyle(event.currentTarget).direction === "rtl"
            )
            if (to !== undefined) {
              event.preventDefault()
              event.stopPropagation()
              move(id, to)
            }
          }}
        >
          {renderHandle ? renderHandle(state) : <SortIcon axis={axis} />}
        </button>
      )}
    </div>
  )
}
export function Sort({
  items,
  axis = "y",
  columns = 3,
  bounds = "none",
  lockAxis = true,
  fixed = [],
  getLabel = (id) => id,
  onMove,
  className,
  ...itemProps
}: SortProps) {
  const [announcement, setAnnouncement] = React.useState("")
  const list = React.useRef<HTMLDivElement>(null)
  const width = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 3
  function move(id: string, to: number) {
    const next = moveItem(items, id, to, fixed)
    if (next.indexOf(id) === items.indexOf(id)) return
    onMove(next)
    setAnnouncement(
      getLabel(id) + " moved to position " + (to + 1) + " of " + next.length
    )
  }
  // Give each run between pinned items its own collision group. This also
  // prevents a temporary reorder across a boundary before the drop commits.
  const pinned = new Set(fixed)
  const rows = []
  let segment = 0
  for (const [index, id] of items.entries()) {
    const disabled = pinned.has(id)
    if (disabled) segment = index + 1
    rows.push(
      <SortItem
        {...itemProps}
        key={id}
        id={id}
        label={getLabel(id)}
        index={index}
        segment={disabled ? index : segment}
        count={items.length}
        axis={axis}
        columns={width}
        disabled={disabled}
        move={move}
      />
    )
  }
  return (
    <SortableProvider
      axis={axis === "grid" || !lockAxis ? undefined : axis}
      boundsRef={bounds === "parent" ? list : undefined}
      onMove={({ id, fromIndex, toIndex }) =>
        move(id, items.indexOf(id) + toIndex - fromIndex)
      }
    >
      <div
        ref={list}
        data-composite-sort={axis}
        style={
          axis === "grid"
            ? { gridTemplateColumns: "repeat(" + width + ", minmax(0, 1fr))" }
            : undefined
        }
        className={cn(
          "gap-1",
          axis === "grid" ? "grid" : "flex",
          axis === "y" && "flex-col",
          axis === "x" && "w-max",
          className
        )}
      >
        {rows}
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
