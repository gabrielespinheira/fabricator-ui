"use client"

import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import { createAutoScroll } from "@/registry/bases/__base__/lib/composite-auto-scroll"
import {
  announce,
  released,
  useMessages,
  warnOnce,
} from "@/registry/bases/__base__/lib/composite-context"
import {
  activeItem,
  createTracking,
  type DragItem,
  getSlots,
  isSameSlot,
  type Slot,
} from "@/registry/bases/__base__/lib/composite-destinations"
import {
  getCenter,
  getName,
  getParentBox,
  getScale,
  getTranslate,
  isElement,
  isRtl,
  toTranslate,
} from "@/registry/bases/__base__/lib/composite-dom"
import {
  type ElementProps,
  getSetProps,
  useTraitCorner,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  land,
  lift,
  liftable,
  type Lifted,
  lower,
  pieces,
} from "@/registry/bases/__base__/lib/composite-lift"
import {
  type Axis,
  type Point,
  resizeWithin,
  snapPoint,
  toHundredths,
  ZERO,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  CONTROLS,
  Live,
  ownTouch,
  type PointerMove,
  usePointer,
  useStillPage,
} from "@/registry/bases/__base__/lib/composite-pointer"
import {
  createSpeedometer,
  glide,
  stopGlide,
} from "@/registry/bases/__base__/lib/composite-spring"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

type Bounds =
  "parent" | "none" | HTMLElement | React.RefObject<HTMLElement | null>

type DragStatus = {
  dragging: boolean
  /** The offset right now: from the resting place, or from where a transfer began. */
  point: Point
}

type DragState = DragStatus & {
  /** Spread on the part that starts a drag when handle is set. */
  handleProps: React.HTMLAttributes<HTMLElement>
}

type PieceProps = ElementProps<"id" | "defaultValue"> & {
  /** Move along one axis only. */
  axis?: Axis
  /** Names the piece for assistive technology. Defaults to its text. */
  label?: string
  disabled?: boolean
  /** Only the part given handleProps starts a drag, and it takes the focus. */
  handle?: boolean
  className?: string
  draggingClassName?: string
  draggingStyle?: React.CSSProperties
  render?: React.ReactElement
  children: React.ReactNode | ((state: DragState) => React.ReactNode)
}

type FreeDragProps = PieceProps & {
  id?: undefined
  /** The controlled offset from the resting position. */
  value?: Point
  defaultValue?: Point
  /** The offset it comes to rest at, after a release or a key press. */
  onValueChange?: (point: Point) => void
  /** The offset on every frame of a drag. */
  onDrag?: (point: Point) => void
  bounds?: Bounds
  /** Pixels per arrow key press. */
  step?: number
  /** Snap the resting offset to a grid, one size or [x, y]. */
  grid?: number | readonly [number, number]
}

type TransferDragProps = PieceProps & {
  /** Transfer this ID to a Drop. */
  id: string
  /** A kind a Drop can accept, such as "card". */
  type?: string
}

export type DragProps = FreeDragProps | TransferDragProps

/** Moves a piece freely, or with an id hands it to a Drop. */
export function Drag(props: DragProps) {
  return props.id === undefined ? (
    <FreeDrag {...props} />
  ) : (
    <TransferDrag {...props} />
  )
}

const HANDLE = "[data-composite-drag-handle]"

/** Whether a key is for the piece itself, or for the part that stands in for it. */
function isOwnKey(event: React.KeyboardEvent, hasHandle = false) {
  const { target, currentTarget: piece } = event
  if (event.defaultPrevented) return false
  if (!hasHandle) return target === piece
  return (
    isElement(target) &&
    target.matches(HANDLE) &&
    target.closest('[data-slot="composite-drag"]') === piece
  )
}

/** What both kinds render: the wrapper, or its handle, and the live content. */
function usePiece(
  {
    axis,
    label,
    disabled = false,
    handle = false,
    className,
    style,
    draggingClassName,
    draggingStyle,
    render,
    children,
    ref,
    ...props
  }: PieceProps,
  {
    node,
    store,
    point,
    instructions,
    look,
    translate,
    onPointerDown,
    ...keys
  }: {
    node: React.Ref<HTMLElement>
    store: TrackedStore<DragStatus>
    /** The offset at rest. */
    point: Point
    instructions: string
    look: string
    translate?: string
    onPointerDown: React.PointerEventHandler<HTMLElement>
    onKeyDown: React.KeyboardEventHandler<HTMLElement>
    onBlur?: React.FocusEventHandler<HTMLElement>
  }
) {
  const messages = useMessages()
  const id = React.useId()
  const isDragging = useTrackedSelector(store, ({ dragging }) => dragging)
  const corner = useTraitCorner(render)
  const ring = "outline-none focus-visible:ring-1 focus-visible:ring-ring"
  const control = disabled
    ? { "aria-disabled": true }
    : {
        tabIndex: 0,
        "aria-description": instructions,
        ...ownTouch(axis),
      }
  const handleProps = {
    "data-composite-drag-handle": "",
    role: "button",
    ...(label !== undefined && { "aria-label": messages.move(label) }),
    ...control,
    className: cn(
      ring,
      !disabled && "cursor-grab touch-none select-none active:cursor-grabbing"
    ),
  }
  if (handle && typeof children !== "function")
    warnOnce(
      "drag-handle",
      "Drag with a handle needs a function child that spreads handleProps on the part that starts the drag."
    )
  const own = {
    "data-slot": "composite-drag",
    "data-dragging": isDragging ? "" : undefined,
    // On the piece and not on its handle, so that an app's own are first.
    onPointerDown,
    ...(!disabled && keys),
    ...(!handle && {
      "aria-roledescription": messages.draggable,
      // An element of yours, such as a list item, keeps its own role. The
      // default one is named by its text unless the app names it better.
      ...(!render && { role: "group" }),
      ...(label === undefined
        ? !render && { id, "aria-labelledby": id }
        : { "aria-label": label }),
      ...control,
    }),
    className: cn(
      "relative transition-[rotate,scale,opacity] duration-move ease-enter select-none data-dragging:z-20",
      corner?.className,
      ring,
      !disabled && !handle && "cursor-grab active:cursor-grabbing",
      look,
      // Any transition adds to the cost of each frame, so a held piece has
      // one only when there is a look to ease into.
      draggingClassName || draggingStyle
        ? "data-dragging:transition-[rotate,scale,opacity]"
        : "data-dragging:transition-none",
      className,
      isDragging && draggingClassName
    ),
    style: {
      ...corner?.style,
      ...style,
      ...(isDragging && draggingStyle),
      translate,
    },
    children:
      typeof children === "function" ? (
        <Live store={store}>
          {(status) =>
            children({
              // Read on demand, so content that only asks whether it is
              // held renders twice a drag and not on every frame.
              get dragging() {
                return status.dragging
              },
              get point() {
                return status.dragging ? status.point : point
              },
              handleProps,
            })
          }
        </Live>
      ) : (
        children
      ),
  }
  return useRender({
    render,
    defaultTagName: "div",
    ref: [node, ref ?? null],
    props: mergeProps<"div">(own, getSetProps(props)),
  })
}

type Range = { min: Point; max: Point }

/** The offsets that keep a piece inside its boundary's padding box. */
function getRange(piece: HTMLElement, bounds: Bounds): Range | undefined {
  const parent = getParentBox(piece)
  const boundary =
    bounds === "parent"
      ? parent
      : bounds === "none"
        ? null
        : "current" in bounds
          ? bounds.current
          : bounds
  if (!boundary) return
  const at = getTranslate(piece)
  const box = piece.getBoundingClientRect()
  const outer = boundary.getBoundingClientRect()
  const scale = getScale(parent)
  const drawn = boundary === parent ? scale : getScale(boundary)
  const left = outer.left + boundary.clientLeft * drawn.x
  const top = outer.top + boundary.clientTop * drawn.y
  const x = [left - box.left, left + boundary.clientWidth * drawn.x - box.right]
  const y = [top - box.top, top + boundary.clientHeight * drawn.y - box.bottom]
  // A piece larger than its boundary pans across it: the two ends swap.
  return {
    min: {
      x: toHundredths(at.x + Math.min(...x) / scale.x),
      y: toHundredths(at.y + Math.min(...y) / scale.y),
    },
    max: {
      x: toHundredths(at.x + Math.max(...x) / scale.x),
      y: toHundredths(at.y + Math.max(...y) / scale.y),
    },
  }
}

function moveWithin(from: Point, by: Point, axis?: Axis, range?: Range): Point {
  const move = (key: Axis) =>
    axis && axis !== key
      ? from[key]
      : resizeWithin(
          from[key] + by[key],
          range?.min[key] ?? -Infinity,
          range?.max[key] ?? Infinity
        )
  return { x: move("x"), y: move("y") }
}

/** Less than this is how a browser measures, not a move. */
function isSamePoint(a: Point, b: Point) {
  return Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05
}

const arrows: Record<string, Point | undefined> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

function FreeDrag({
  value,
  defaultValue = ZERO,
  onValueChange,
  onDrag,
  bounds = "parent",
  step = 10,
  grid,
  ...piece
}: FreeDragProps) {
  const { axis, disabled, handle } = piece
  const messages = useMessages()
  const node = React.useRef<HTMLElement>(null)
  const [local, setLocal] = React.useState(defaultValue)
  const point = value ?? local
  const [store] = React.useState(() =>
    createTrackedStore<DragStatus>({ dragging: false, point })
  )
  const held = React.useRef<{
    /** The committed offset, and where a glide towards it had come. */
    from: Point
    base: Point
    range?: Range
    at: Point
    getSpeed: ReturnType<typeof createSpeedometer>
  }>(undefined)
  /** The offset it rests at, or is on its way to. */
  const rest = React.useRef(point)
  React.useLayoutEffect(() => {
    // Whatever renders the piece while it is held leaves it under the pointer.
    if (held.current && node.current)
      node.current.style.translate = toTranslate(held.current.at)
    else if (!isSamePoint(point, rest.current)) send(point)
  })

  /** Has the piece glide to an offset, from where it is on the page. */
  function send(to: Point, from = rest.current, velocity?: Point) {
    const element = node.current
    rest.current = to
    if (!element) return
    const last = stopGlide(element)
    // React may have nothing to write: a cancelled drag ends where it began.
    element.style.translate = toTranslate(to)
    const start = last?.point ?? from
    if (!isSamePoint(start, to))
      glide(element, { from: start, to, velocity: velocity ?? last?.velocity })
  }

  function commit(next: Point, from: Point) {
    if (isSamePoint(next, from)) return
    if (value === undefined) setLocal(next)
    onValueChange?.(next)
  }
  function snap(next: Point, range?: Range) {
    const cell = snapPoint(next, grid)
    const by = { x: cell.x - next.x, y: cell.y - next.y }
    return moveWithin(next, by, axis, range)
  }
  function release(next: Point, from: Point, velocity?: Point) {
    held.current = undefined
    store.set({ dragging: false, point: next })
    send(value ?? next, from, velocity)
  }

  const onPointerDown = usePointer({
    axis,
    disabled,
    handle: handle ? HANDLE : undefined,
    ignore: CONTROLS,
    threshold: 4,
    onStart() {
      const element = node.current
      if (!element) return
      // On its way somewhere, it is caught where it is.
      const glide = stopGlide(element)?.point ?? point
      const base = {
        x: axis === "y" ? point.x : glide.x,
        y: axis === "x" ? point.y : glide.y,
      }
      element.style.translate = toTranslate(base)
      const range = getRange(element, bounds)
      const getSpeed = createSpeedometer(base)
      held.current = { from: point, base, range, at: base, getSpeed }
      store.set({ dragging: true, point: base })
    },
    onMove({ delta }) {
      const current = held.current
      if (!current) return
      const next = moveWithin(current.base, delta, axis, current.range)
      current.at = next
      current.getSpeed(next)
      if (node.current) node.current.style.translate = toTranslate(next)
      store.set({ dragging: true, point: next })
      onDrag?.(next)
    },
    onEnd({ delta }) {
      if (!held.current) return
      const { from, base, range, getSpeed } = held.current
      const at = moveWithin(base, delta, axis, range)
      const next = snap(at, range)
      release(next, at, getSpeed(at))
      commit(next, from)
    },
    onCancel() {
      if (!held.current) return
      const { from, at } = held.current
      release(from, at)
      // An offset the app followed frame by frame goes back too.
      onDrag?.(from)
    },
  })

  return usePiece(piece, {
    node,
    store,
    point,
    instructions: messages.moveInstructions,
    translate: toTranslate(point) || undefined,
    look: cn(
      "w-fit",
      !disabled &&
        !handle &&
        (axis === "x"
          ? "touch-pan-y"
          : axis === "y"
            ? "touch-pan-x"
            : "touch-none")
    ),
    onPointerDown,
    onKeyDown(event) {
      const element = node.current
      const arrow = arrows[event.key]
      const isLocked = arrow && axis && arrow[axis] === 0
      if (
        !element ||
        held.current ||
        !isOwnKey(event, handle) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        !(event.key === "Home" || (arrow && !isLocked))
      )
        return
      event.preventDefault()
      const [width, height] =
        typeof grid === "number" ? [grid, grid] : (grid ?? [step, step])
      const range = getRange(element, bounds)
      const next = arrow
        ? snap(
            moveWithin(
              point,
              { x: arrow.x * width, y: arrow.y * height },
              axis,
              range
            ),
            range
          )
        : defaultValue
      commit(next, point)
      announce(messages.movedTo(Math.round(next.x), Math.round(next.y)))
    },
  })
}

const idle: DragStatus = { dragging: false, point: ZERO }

function focusPiece(piece: HTMLElement) {
  const target = piece.querySelector<HTMLElement>(HANDLE) ?? piece
  target.focus({ preventScroll: true })
}

// A keyboard drop usually mounts the piece again in its new place, some apps
// only once a server agrees. Until focus goes elsewhere, it is waiting for it.
let awaited: string | undefined
function awaitFocus(id: string, page: Document) {
  awaited = id
  page.addEventListener("focusin", () => (awaited = undefined), {
    once: true,
  })
}

function TransferDrag({ id, type, ...piece }: TransferDragProps) {
  const { axis, label, disabled, handle } = piece
  const messages = useMessages()
  const node = React.useRef<HTMLElement>(null)
  const [store] = React.useState(() => createTrackedStore(idle))
  const [tracking] = React.useState(createTracking)
  const [autoScroll] = React.useState(createAutoScroll)
  const held = React.useRef<{
    item: DragItem
    from: Point
    /** Its middle now. */
    center: Point
    getSpeed: ReturnType<typeof createSpeedometer>
    lifted: Lifted
    under?: Element
  }>(undefined)
  const picked = React.useRef<{
    item: DragItem
    /** Where it would go now, and its place among the others. */
    slot: Slot
    index: number
  }>(undefined)

  function getItem(element: Element): DragItem {
    return { id, type, label: label ?? (getName(element) || id) }
  }
  function start(item: DragItem) {
    activeItem.set(item)
    store.set({ dragging: true, point: ZERO })
  }
  function stop() {
    activeItem.set(null)
    store.set(idle)
  }
  /** Draws the held piece under the pointer. Returns how far it has come. */
  function follow({ origin, point }: PointerMove) {
    const current = held.current
    if (!current) return ZERO
    const { from, lifted } = current
    const by = { x: point.x - origin.x, y: point.y - origin.y }
    const offset = moveWithin(ZERO, by, axis)
    current.center = { x: from.x + offset.x, y: from.y + offset.y }
    lifted.center(current.center)
    return offset
  }

  /**
   * Has the app answer a drop, and lands the piece where that puts it. A Motion
   * may still show it leave its old place.
   */
  function putAt(
    element: HTMLElement,
    from: Point,
    velocity: Point | undefined,
    answer: () => void
  ) {
    let isLeaving = false
    let bringBack: (() => void) | undefined
    released.leave = (part) => {
      if (!part.contains(element)) return
      isLeaving = true
      return () => bringBack?.()
    }
    try {
      // It renders now, so nothing is seen in between.
      flushSync(answer)
    } finally {
      released.leave = undefined
    }
    const isThere = element.isConnected && !isLeaving
    const landed = isThere ? element : pieces.get(id)
    if (landed !== element) {
      element.style.visibility = "hidden"
      bringBack = () => (element.style.visibility = "")
    } else if (isLeaving) {
      // It is nowhere else, so it leaves from here.
      const lifted = lift(element)
      lifted.center(from)
      element.dataset.leaving = ""
      bringBack = () => {
        delete element.dataset.leaving
        lifted.settle(from)
      }
      return
    }
    land(landed, from, velocity)
  }

  const onPointerDown = usePointer({
    axis,
    disabled,
    handle: handle ? HANDLE : undefined,
    ignore: CONTROLS,
    threshold: 4,
    hold: 250,
    onStart() {
      const element = node.current
      if (!element) return
      if (picked.current) putBack()
      const item = getItem(element)
      // On its way back from the last drag, it is caught where it is.
      const from = getCenter(element)
      const lifted = lift(element)
      lifted.center(from)
      const getSpeed = createSpeedometer(from)
      held.current = { item, from, center: from, getSpeed, lifted }
      start(item)
    },
    onRead({ point }) {
      const current = held.current
      if (current && node.current)
        current.under = tracking.track(point, node.current, current.item)
    },
    onMove(move) {
      const current = held.current
      if (!current) return
      autoScroll.step(move.point, current.under)
      const point = follow(move)
      current.getSpeed(current.center)
      store.set({ dragging: true, point })
    },
    onEnd(move) {
      const current = held.current
      const element = node.current
      if (!current || !element) return
      follow(move)
      held.current = undefined
      autoScroll.stop()
      tracking.track(move.point, element, current.item)
      const { center, getSpeed } = current
      const velocity = getSpeed(center)
      current.lifted.lower()
      putAt(element, center, velocity, () => {
        stop()
        tracking.drop(current.item)
      })
    },
    onCancel() {
      const current = held.current
      if (!current) return
      held.current = undefined
      autoScroll.stop()
      tracking.leave()
      stop()
      current.lifted.settle(current.center)
    },
  })

  React.useLayoutEffect(() => {
    // Whatever renders around a held piece, it stays up and under the pointer.
    held.current?.lifted.center(held.current.center)
  })
  React.useLayoutEffect(() => {
    const element = node.current
    if (!element) return
    pieces.set(id, element)
    if (awaited === id) focusPiece(element)
    return () => {
      if (pieces.get(id) === element) pieces.delete(id)
      lower(element)
    }
  }, [id])
  useStillPage(node, held, !handle)
  React.useEffect(
    () => () => {
      if (!picked.current) return
      picked.current.slot.target.hover()
      picked.current = undefined
      activeItem.set(null)
    },
    []
  )
  React.useEffect(() => {
    if (disabled) putBack()
  })

  // The keyboard steps through every place that takes the item.
  function show(slot: Slot, index: number) {
    const current = picked.current
    if (!current) return
    if (current.slot.target !== slot.target) current.slot.target.hover()
    picked.current = { ...current, slot, index }
    slot.show()
    const say = {
      inside: messages.over,
      before: messages.before,
      after: messages.after,
    }
    announce(say[slot.position](slot.label))
  }
  function pickUp(element: HTMLElement) {
    const item = getItem(element)
    const [slot] = getSlots(element, item)
    if (!slot) return announce(messages.noTarget)
    announce(messages.pickedUp(item.label))
    picked.current = { item, slot, index: 0 }
    start(item)
    show(slot, 0)
  }
  function step(element: HTMLElement, by: 1 | -1) {
    if (!picked.current) return
    const { item, slot, index } = picked.current
    // Places come and go meanwhile. The next is where one that went was.
    const slots = getSlots(element, item)
    const at = slots.findIndex((other) => isSameSlot(other, slot))
    const to = at < 0 ? Math.min(index, index + by) : at + by
    const next = slots.at(to % slots.length)
    if (next) show(next, slots.indexOf(next))
    else putBack()
  }
  function putBack() {
    if (!picked.current) return
    const { item, slot } = picked.current
    picked.current = undefined
    slot.target.hover()
    stop()
    announce(messages.cancelled(item.label))
  }
  function putDown(element: HTMLElement) {
    if (!picked.current) return
    const { item, slot } = picked.current
    if (!getSlots(element, item).some((other) => isSameSlot(other, slot)))
      return putBack()
    picked.current = undefined
    const from = getCenter(element)
    let isAccepted = false
    awaitFocus(id, element.ownerDocument)
    putAt(element, from, undefined, () => {
      stop()
      isAccepted = slot.receive()
    })
    if (isAccepted) announce(messages.dropped(item.label))
  }

  return usePiece(piece, {
    node,
    store,
    point: ZERO,
    instructions: messages.dragInstructions,
    look: cn(
      liftable,
      "data-leaving:opacity-0 data-leaving:duration-popup-exit data-leaving:ease-exit",
      // A finger that holds still picks the piece up, not its text or image.
      !disabled && !handle && "touch-manipulation [-webkit-touch-callout:none]"
    ),
    onPointerDown,
    onBlur: putBack,
    onKeyDown(event) {
      const element = node.current
      if (!element || held.current || !isOwnKey(event, handle)) return
      const current = picked.current
      const isPress = event.key === " " || event.key === "Enter"
      if (isPress) {
        event.preventDefault()
        // A key held down picks the piece up once, and doesn't drop it.
        if (event.repeat) return
        if (current) putDown(element)
        else pickUp(element)
      } else if (current && event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        putBack()
      } else if (current && event.key.startsWith("Arrow")) {
        event.preventDefault()
        const isForward =
          event.key === "ArrowDown" ||
          event.key === (isRtl(element) ? "ArrowLeft" : "ArrowRight")
        step(element, isForward ? 1 : -1)
      }
    },
  })
}
