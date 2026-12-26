"use client"

import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import { createAutoScroll } from "@/registry/bases/__base__/lib/composite-auto-scroll"
import {
  announce,
  useMessages,
} from "@/registry/bases/__base__/lib/composite-context"
import {
  activeItem,
  createTracking,
  type DragItem,
} from "@/registry/bases/__base__/lib/composite-destinations"
import {
  getCenter,
  getScale,
  isElement,
  isRtl,
} from "@/registry/bases/__base__/lib/composite-dom"
import {
  type ElementProps,
  getSetProps,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  isRaised,
  land,
  lift,
  type Lifted,
  lower,
  pieces,
} from "@/registry/bases/__base__/lib/composite-lift"
import {
  type Axis,
  type Cell,
  getMoveBlocker,
  getMoveDetail,
  getSortSlot,
  getSortTarget,
  moveItem,
  type Point,
  resizeWithin,
  restoreOrder,
  type SortAxis,
} from "@/registry/bases/__base__/lib/composite-model"
import { Changes } from "@/registry/bases/__base__/lib/composite-motion-change"
import {
  FIELDS,
  ownTouch,
  type PointerMove,
  usePointer,
  useStillPage,
} from "@/registry/bases/__base__/lib/composite-pointer"
import {
  followList,
  rearrange,
} from "@/registry/bases/__base__/lib/composite-rearrange"
import { createSpeedometer } from "@/registry/bases/__base__/lib/composite-spring"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import { mergeProps } from "@/registry/bases/__base__/lib/use-render"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type SortState = {
  id: string
  index: number
  dragging: boolean
  /** Picked up with the keyboard and moving with the arrow keys. */
  grabbed: boolean
  axis: SortAxis
  /** The grip button, for handle="custom". Place it anywhere in the item. */
  handle: React.ReactNode
}

type RowProps<Id extends string = string> = {
  /** Where the grip goes. "custom" hands it to children, "none" leaves Alt+Shift+arrows. */
  handle?: "inside" | "outside" | "custom" | "none"
  trigger?: "handle" | "item"
  renderHandle?: (state: Omit<SortState, "handle">) => React.ReactNode
  handleClassName?: string
  children: (id: Id, state: SortState) => React.ReactNode
}

export type SortProps<Id extends string = string> = ElementProps &
  RowProps<Id> & {
    items: readonly Id[]
    axis?: SortAxis
    columns?: number
    bounds?: "parent" | "none"
    lockAxis?: boolean
    className?: string
    fixed?: readonly string[]
    disabled?: boolean
    /** A kind Drop targets can accept, with transfer. */
    type?: string
    /** Let an item leave the list for a Drop target, such as another lane. */
    transfer?: boolean
    getLabel?: (id: Id) => string
    onMove: (order: Id[], detail: ReturnType<typeof getMoveDetail>) => void
  }

/** The item someone has hold of. */
type Held = { id: string; by: "pointer" | "keyboard" }

const HANDLE = '[data-slot="composite-sort-handle"]'
const ROW = '[data-slot="composite-sort-item"]'
const ITEM = ROW + ":not([data-fixed])"

const shortcuts = {
  x: "ArrowLeft ArrowRight",
  y: "ArrowUp ArrowDown",
  grid: "ArrowLeft ArrowRight ArrowUp ArrowDown",
}

function isSameOrder(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/** The items on the page, without the stand-in of one that is held. */
function getRows(list: HTMLElement) {
  return ([...list.children] as HTMLElement[]).filter(
    (child) => child.dataset.compositeId !== undefined
  )
}

/** Its place in the list's own layout, where a row that still glides has arrived. */
function getCell(row: HTMLElement): Cell {
  const { offsetLeft: left, offsetTop: top } = row
  return { left, top, width: row.offsetWidth, height: row.offsetHeight }
}

/** A list, a strip or a grid people rearrange by hand or from the keyboard. */
export function Sort<Id extends string>(props: SortProps<Id>) {
  return <List {...(props as unknown as SortProps)} />
}

function List({
  items,
  axis = "y",
  columns = 3,
  bounds = "none",
  lockAxis = true,
  fixed = [],
  disabled = false,
  type,
  transfer = false,
  getLabel = (id) => id,
  onMove,
  className,
  handle,
  trigger,
  renderHandle,
  handleClassName,
  children,
  ref,
  style,
  ...props
}: SortProps) {
  const messages = useMessages()
  const list = React.useRef<HTMLDivElement>(null)
  const merged = useMergedRef<HTMLElement>(list, ref)
  const [held] = React.useState(() =>
    createTrackedStore<Held | undefined>(undefined)
  )
  const original = React.useRef(items)

  function move(id: string, to: number) {
    const blocker = getMoveBlocker(items, id, to, fixed)
    if (blocker !== undefined)
      return announce(messages.blocked(getLabel(id), getLabel(blocker)))
    const next = moveItem(items, id, to, fixed)
    if (isSameOrder(next, items)) return
    onMove(next, getMoveDetail(items, next, id))
    announce(messages.moved(getLabel(id), to + 1, next.length))
  }

  // While it makes a change itself, it takes the rows along itself too.
  const isMoving = React.useRef(false)
  /** Has the app's change on the page at once. */
  function render(change: () => void) {
    isMoving.current = true
    flushSync(change)
    isMoving.current = false
  }
  /** Glides the rows to where the app's change puts them. */
  function glide(change: () => void) {
    if (list.current)
      rearrange(list.current, getRows(list.current), () => render(change))
  }

  /** Moves for an arrow key along the list. */
  function step(id: string, event: React.KeyboardEvent<HTMLElement>) {
    const { key, currentTarget: root } = event
    if (!shortcuts[axis].split(" ").includes(key)) return
    event.preventDefault()
    event.stopPropagation()
    const rows = getRows(root)
    const to = getSortTarget(
      key,
      items.indexOf(id),
      items.length,
      (index) => getCell(rows[index]!),
      { axis, rtl: isRtl(root) }
    )
    if (to !== undefined) glide(() => move(id, to))
  }

  function grab(id: string) {
    held.set({ id, by: "keyboard" })
    original.current = items
    announce(messages.pickedUp(getLabel(id)))
  }
  function release(id: string, isKept: boolean) {
    held.set(undefined)
    if (isKept) return announce(messages.dropped(getLabel(id)))
    // Escape restores the order from before the pick-up.
    const before = restoreOrder(items, original.current)
    if (!isSameOrder(before, items))
      glide(() => onMove(before, getMoveDetail(items, before, id)))
    announce(messages.cancelled(getLabel(id)))
  }
  // On the list and not on each grip, so that an app's own handler is first.
  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    const { key, altKey, target, currentTarget: root } = event
    if (event.defaultPrevented || !isElement(target)) return
    const row = getRows(root).find((other) => other.contains(target))
    const id = row?.dataset.compositeId
    if (id === undefined || disabled || fixed.includes(id)) return
    const isGrip = target.closest(HANDLE)?.closest(ROW) === row
    const { id: heldId, by } = held.get() ?? {}
    const isGrabbed = heldId === id && by === "keyboard"
    if (isGrip && (key === " " || key === "Enter")) {
      event.preventDefault()
      // A key held down picks the item up once, and doesn't drop it.
      if (event.repeat) return
      if (isGrabbed) release(id, true)
      else grab(id)
    } else if (isGrabbed && key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      release(id, false)
    } else if (!event.ctrlKey && !event.metaKey && altKey === event.shiftKey) {
      // With both, it moves from any control in the item, for lists without a
      // grip. A field keeps the keys that move its caret.
      const field = target.closest(FIELDS)
      const isCaretKey = !field?.matches("input") || /Left|Right/.test(key)
      if (isGrip || (altKey && !(field && isCaretKey))) step(id, event)
    }
  }
  React.useEffect(() => {
    // One that can't move any more isn't held either.
    const { id, by } = held.get() ?? {}
    if (id === undefined || by === "pointer") return
    if (disabled || fixed.includes(id) || !items.includes(id))
      held.set(undefined)
  })

  const isWhole = trigger === "item"
  const onPointerDown = useSortDrag({
    list,
    held,
    axis,
    isWhole,
    disabled,
    isPinned: fixed.length > 0,
    isBound: bounds === "parent" && !transfer,
    lock: axis === "grid" || !lockAxis || transfer ? undefined : axis,
    getItem: transfer ? (id) => ({ id, type, label: getLabel(id) }) : undefined,
    render,
    onMove: move,
  })

  const pinned = new Set(fixed)
  const width = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 3
  return (
    <div
      data-slot="composite-sort"
      // A name needs a role to belong to.
      role={
        props["aria-label"] || props["aria-labelledby"] ? "group" : undefined
      }
      {...mergeProps<"div">({ onPointerDown, onKeyDown }, getSetProps(props))}
      ref={merged}
      data-axis={axis}
      data-disabled={disabled ? "" : undefined}
      style={{ "--composite-columns": width, ...style } as React.CSSProperties}
      className={cn(
        "gap-(--density-4)",
        axis === "grid" &&
          "grid grid-cols-[repeat(var(--composite-columns),minmax(0,1fr))]",
        axis === "y" && "flex flex-col",
        axis === "x" && "flex w-max",
        className
      )}
    >
      <Changes
        of={items.join("\n")}
        // Someone else added, removed or sorted them, or another list did.
        follow={() => {
          const root = list.current
          if (!root || isMoving.current) return
          return followList(root, () =>
            getRows(root).filter((row) => !isRaised(row))
          )
        }}
      >
        {items.map((id, index) => (
          <SortItem
            key={id}
            handle={handle}
            trigger={trigger}
            renderHandle={renderHandle}
            handleClassName={handleClassName}
            id={id}
            label={getLabel(id)}
            index={index}
            axis={axis}
            isPinned={pinned.has(id)}
            isLocked={disabled || pinned.has(id)}
            isPiece={transfer}
            held={held}
            onLeave={() => release(id, true)}
          >
            {children}
          </SortItem>
        ))}
      </Changes>
    </div>
  )
}

type SortDrag = {
  id: string
  row: HTMLElement
  lifted: Lifted
  /** Its middle where it was picked up, and now. */
  from: Point
  center: Point
  getSpeed: ReturnType<typeof createSpeedometer>
  velocity?: Point
  /** How much larger than its layout the list is drawn. */
  scale: Point
  gap: number
  rtl: boolean
  /** Where in the list it last changed places. */
  changed?: Point
}

// A hand that rests on the line between two places holds still this much.
const STEADY = 6

/**
 * Carries a row over the page while the others make room. The row stays where
 * React has it: only the stand-in that keeps its place moves through the list.
 */
function useSortDrag({
  list,
  held,
  axis,
  isWhole,
  disabled,
  isPinned,
  isBound,
  lock,
  getItem,
  render,
  onMove,
}: {
  list: React.RefObject<HTMLElement | null>
  held: TrackedStore<Held | undefined>
  axis: SortAxis
  /** Whether any part of a row picks it up. */
  isWhole: boolean
  disabled: boolean
  /** Whether some rows can't be passed. */
  isPinned: boolean
  /** Whether a row stays inside the list. */
  isBound: boolean
  /** The one way a row moves, if it can't leave its line. */
  lock?: Axis
  /** What Drop targets are offered, for a list whose rows can leave. */
  getItem?: (id: string) => DragItem
  render: (change: () => void) => void
  onMove: (id: string, to: number) => void
}) {
  const [tracking] = React.useState(createTracking)
  const [autoScroll] = React.useState(createAutoScroll)
  const drag = React.useRef<SortDrag>(undefined)

  /** What takes up room in the list: every other row, and the stand-in. */
  function getCells(root: HTMLElement, { row }: SortDrag) {
    return ([...root.children] as HTMLElement[]).filter(
      (child) => child !== row
    )
  }

  /** The way the row may go: up to the nearest pinned one on either side. */
  function getRange(cells: HTMLElement[], index: number) {
    let [first, last] = [0, cells.length - 1]
    if (isPinned) {
      const isFixed = (cell: HTMLElement) => cell.dataset.fixed !== undefined
      first = cells.findLastIndex((cell, at) => at < index && isFixed(cell)) + 1
      const next = cells.findIndex((cell, at) => at > index && isFixed(cell))
      if (next !== -1) last = next - 1
    }
    return [first, last] as const
  }

  /** Measures where the row is now. Returns what draws it there. */
  function follow(root: HTMLElement, { origin, point }: PointerMove) {
    const current = drag.current
    if (!current) return
    const { from, scale, lifted, gap, rtl } = current
    const { standIn } = lifted
    const place = standIn.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    const half = { x: place.width / 2, y: place.height / 2 }
    const center = {
      x: lock === "y" ? place.left + half.x : from.x + point.x - origin.x,
      y: lock === "x" ? place.top + half.y : from.y + point.y - origin.y,
    }
    if (isBound) {
      center.x = resizeWithin(center.x, box.left + half.x, box.right - half.x)
      center.y = resizeWithin(center.y, box.top + half.y, box.bottom - half.y)
    }
    current.center = center
    current.velocity = current.getSpeed(center)

    const item = getItem?.(current.id)
    let under: Element | undefined = root
    let isAway = false
    if (item) {
      const found = tracking.track(point, root, item)
      const isBeside = (
        start: number,
        end: number,
        at: number,
        reach: number
      ) => at + reach < start || at - reach > end
      isAway =
        tracking.isOver() ||
        (axis === "x"
          ? isBeside(box.top, box.bottom, center.y, half.y)
          : isBeside(box.left, box.right, center.x, half.x))
      if (isAway) under = found
    }

    const cells = getCells(root, current)
    const index = cells.indexOf(standIn)
    const at = {
      x: standIn.offsetLeft + (center.x - place.left) / scale.x,
      y: standIn.offsetTop + (center.y - place.top) / scale.y,
    }
    const { changed } = current
    const isSteady =
      changed && Math.hypot(at.x - changed.x, at.y - changed.y) < STEADY
    const slot =
      isAway || isSteady
        ? index
        : getSortSlot(
            at,
            index,
            getRange(cells, index),
            (cell) => getCell(cells[cell]!),
            { axis, gap, rtl }
          )
    return {
      draw() {
        lifted.center(center)
        const neighbour = cells[slot]
        if (slot === index || !neighbour) return
        current.changed = at
        const isForward = slot > index
        const passed = isForward
          ? cells.slice(index + 1, slot + 1)
          : cells.slice(slot, index)
        rearrange(
          root,
          // In a column, no other row makes room.
          axis === "y" ? passed : cells.filter((cell) => cell !== standIn),
          () => {
            if (isForward) neighbour.after(standIn)
            else neighbour.before(standIn)
          }
        )
      },
      scroll: () => autoScroll.step(point, under),
    }
  }

  /** Lets go of the row, and leaves it up for the caller to put down. */
  function stop(root: HTMLElement) {
    drag.current = undefined
    autoScroll.stop()
    root.style.overflowAnchor = ""
    held.set(undefined)
    if (getItem) activeItem.set(null)
  }

  const next = React.useRef<ReturnType<typeof follow>>(undefined)
  const onPointerDown = usePointer({
    disabled,
    handle: isWhole ? HANDLE + ", " + ITEM : HANDLE,
    ignore: FIELDS,
    threshold: 4,
    hold: 250,
    onStart(move, target) {
      const root = list.current
      if (!root) return
      const rows = getRows(root)
      const row = rows.find((candidate) => candidate.contains(target))
      const id = row?.dataset.compositeId
      if (!row || id === undefined) return
      // Rows still on their way from the last drag take their places first.
      const late = rows.filter((other) => other !== row && isRaised(other))
      rearrange(root, late, () => late.forEach(lower))
      // This one may be on its way too, and is caught where it is.
      const from = getCenter(row)
      const lifted = lift(row)
      lifted.center(from)
      drag.current = {
        id,
        row,
        lifted,
        from,
        center: from,
        getSpeed: createSpeedometer(from),
        scale: getScale(root),
        gap: parseFloat(getComputedStyle(root).rowGap) || 0,
        rtl: isRtl(root),
      }
      // The browser would scroll after the rows that make room.
      root.style.overflowAnchor = "none"
      held.set({ id, by: "pointer" })
      if (getItem) activeItem.set(getItem(id))
    },
    onRead(move) {
      next.current = list.current ? follow(list.current, move) : undefined
    },
    onMove() {
      next.current?.draw()
      next.current?.scroll()
    },
    onEnd(move) {
      const root = list.current
      const current = drag.current
      if (!root || !current) return
      follow(root, move)?.draw()
      const { id, row, lifted, center, velocity } = current
      const cells = getCells(root, current)
      const item = getItem && tracking.isOver() ? getItem(id) : undefined
      const to = cells.indexOf(lifted.standIn)
      rearrange(
        root,
        cells.filter((cell) => cell !== lifted.standIn),
        () => {
          lifted.lower()
          // The app's change renders now, so the row lands where it put it.
          render(() => {
            stop(root)
            if (item) tracking.drop(item)
            else onMove(id, to)
          })
        }
      )
      const landed = row.isConnected
        ? row
        : (pieces.get(id) ??
          getRows(root).find((other) => other.dataset.compositeId === id))
      land(landed, center, velocity)
    },
    onCancel() {
      const root = list.current
      const current = drag.current
      if (!root || !current) return
      const { row, lifted, center } = current
      const cells = getCells(root, current)
      tracking.leave()
      stop(root)
      rearrange(
        root,
        cells.filter((cell) => cell !== lifted.standIn),
        () => row.before(lifted.standIn)
      )
      lifted.settle(center)
    },
  })
  useStillPage(list, drag, isWhole && !disabled)
  React.useLayoutEffect(() => {
    const current = drag.current
    if (!current || !list.current) return
    // Whatever changed the list meanwhile, a held row stays up. Unless the app
    // took it away.
    if (current.row.isConnected) return current.lifted.center(current.center)
    tracking.leave()
    stop(list.current)
    current.lifted.lower()
  })
  return onPointerDown
}

function GripIcon() {
  return (
    <IconPlaceholder
      lucide="GripVerticalIcon"
      tabler="IconGripVertical"
      hugeicons="DragDropVerticalIcon"
      phosphor="DotsSixVerticalIcon"
      remixicon="RiDraggable"
    />
  )
}

function SortItem({
  id,
  label,
  index,
  axis,
  isPinned,
  isLocked,
  isPiece,
  held,
  onLeave,
  handle = "outside",
  handleClassName,
  trigger,
  renderHandle,
  children,
}: RowProps & {
  id: string
  label: string
  index: number
  axis: SortAxis
  /** Whether it keeps its place, and whether anyone can move it at all. */
  isPinned: boolean
  isLocked: boolean
  /** Whether it can leave the list. */
  isPiece: boolean
  held: TrackedStore<Held | undefined>
  /** The focus went elsewhere while the keyboard held it. */
  onLeave: () => void
}) {
  const messages = useMessages()
  const by = useTrackedSelector(held, (now) =>
    now?.id === id ? now.by : undefined
  )
  const isDragging = by === "pointer"
  const isGrabbed = by === "keyboard"
  const node = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const element = node.current
    if (!element || !isPiece) return
    pieces.set(id, element)
    return () => {
      if (pieces.get(id) === element) pieces.delete(id)
    }
  }, [id, isPiece])
  React.useEffect(() => {
    const element = node.current
    // A row carried along by the keyboard stays in view.
    if (element?.contains(element.ownerDocument.activeElement))
      element.scrollIntoView?.({ block: "nearest", inline: "nearest" })
  }, [index])

  const isWhole = trigger === "item" && !isLocked
  const state = {
    id,
    index,
    axis,
    dragging: isDragging,
    grabbed: isGrabbed,
  }
  const grip = isLocked ? null : (
    <button
      type="button"
      data-slot="composite-sort-handle"
      aria-label={messages.move(label)}
      // eslint-disable-next-line jsx-a11y/role-supports-aria-props -- ARIA 1.3 has it on every role
      aria-description={messages.sortInstructions}
      aria-pressed={isGrabbed}
      aria-keyshortcuts={shortcuts[axis]}
      // Holding the grip picks the item up, whatever menu is around it.
      onTouchStart={(event) => event.stopPropagation()}
      className={cn(
        "relative grid size-(--density-28) shrink-0 cursor-grab touch-none place-items-center rounded-(--radius-control) text-muted-foreground transition-colors duration-feedback outline-none after:absolute after:-inset-1.5 hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:size-11 [&>svg]:size-(--density-icon-16) [&>svg]:[stroke-width:var(--density-icon-stroke-16)]",
        handle === "inside" && "absolute end-1",
        (isDragging || isGrabbed) && "bg-active text-foreground",
        isGrabbed && "ring-1 ring-ring",
        handleClassName
      )}
      onBlur={isGrabbed ? onLeave : undefined}
    >
      {renderHandle ? renderHandle(state) : <GripIcon />}
    </button>
  )
  return (
    <div
      ref={node}
      data-slot="composite-sort-item"
      data-composite-id={id}
      data-fixed={isPinned ? "" : undefined}
      data-dragging={isDragging ? "" : undefined}
      data-grabbed={isGrabbed ? "" : undefined}
      {...(isWhole && ownTouch())}
      className={cn(
        "relative flex min-w-0 shrink-0 items-center gap-(--density-4)",
        // Rows fill the list, so their grips line up, and a long word breaks
        // before it pushes one out.
        axis !== "x" && "*:first:min-w-0 *:first:grow",
        isWhole &&
          "cursor-grab touch-manipulation select-none [-webkit-touch-callout:none] active:cursor-grabbing"
      )}
    >
      {children(id, { ...state, handle: handle === "custom" ? grip : null })}
      {handle !== "custom" && handle !== "none" && grip}
    </div>
  )
}
