"use client"

// Something outside a calendar that can go into it: a task, a job, a contact.
// Drag it onto any Event Calendar or Resource Timeline on the page, or press
// it (or Enter) to pick it up and place it with the arrows or another press.
// The calendar's `place` command decides what the drop does.
import * as React from "react"
import { cn } from "cn"
import { createPortal } from "react-dom"

import { type EventDragItem } from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  type EventDropTarget,
  findDropTarget,
  getFirstDropTarget,
} from "@/registry/bases/__base__/hooks/use-event-drop"
import {
  type EventViewController,
  useLatest,
} from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type Frame,
  startFrames,
} from "@/registry/bases/__base__/lib/frame-scheduler"
import {
  getPortalNode,
  usePortalContainer,
} from "@/registry/bases/__base__/lib/portal-scope"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"

/** A div's props, whose handlers can also stop ours: `event.preventBaseUIHandler()`. */
type SourceElementProps = ReturnType<typeof mergeProps<"div">> &
  Pick<useRender.ComponentProps<"div">, "render">

type EventDragSourceProps<TData = unknown> = SourceElementProps & {
  /** What it becomes: its title, how long it takes, and more of the event. */
  item: EventDragItem<TData>
  /** Where a press or Enter puts it; the first calendar on the page when unset. */
  calendar?: EventViewController<TData>
  disabled?: boolean
}

type SourceDrag = {
  startX: number
  startY: number
  x: number
  y: number
  /** A finger holds before it lifts; a mouse lifts by moving. */
  isArmed: boolean
  hasMoved: boolean
  target?: EventDropTarget
  holdTimer?: ReturnType<typeof setTimeout>
  stopScroll: () => void
}

const CLICK_SLOP = 4
const TOUCH_SLOP = 10
const HOLD_MS = 250
const FRAME_MS = 1000 / 60
const SCROLL_EDGE = 40
const SCROLL_SPEED = 14
/** The picture under the pointer sits beside it, so the grid stays in sight. */
const GHOST_OFFSET = 12

function getScrollStep(position: number, start: number, end: number) {
  if (position < start + SCROLL_EDGE) return -SCROLL_SPEED
  return position > end - SCROLL_EDGE ? SCROLL_SPEED : 0
}

const canScroll = (overflow: string) =>
  overflow === "auto" || overflow === "scroll"

/** What scrolls under a point, inside a grid. */
function findScroller(root: HTMLElement, x: number, y: number) {
  let element = document.elementFromPoint(x, y)
  while (element && root.contains(element)) {
    if (element instanceof HTMLElement) {
      const style = getComputedStyle(element)
      const isTaller = element.scrollHeight > element.clientHeight + 1
      const isWider = element.scrollWidth > element.clientWidth + 1
      if (
        (isTaller && canScroll(style.overflowY)) ||
        (isWider && canScroll(style.overflowX))
      )
        return element
    }
    element = element.parentElement
  }
  return undefined
}

function EventDragSource<TData = unknown>({
  item,
  calendar,
  disabled = false,
  render,
  className,
  ...props
}: EventDragSourceProps<TData>) {
  const latest = useLatest({ item, calendar })
  const ghostRef = React.useRef<HTMLDivElement>(null)
  const [isDragging, setDragging] = React.useState(false)
  const suppressClick = React.useRef(false)

  const pickUp = () => {
    if (disabled) return
    if (calendar) calendar.placeItem(item)
    // The page's list of targets doesn't know what each one's events hold.
    else getFirstDropTarget()?.pickUp(item as EventDragItem)
  }

  const [handlers] = React.useState(() => {
    let drag: SourceDrag | undefined

    const draw = (current: SourceDrag) => {
      const target = findDropTarget(current)
      if (target !== current.target) current.target?.leave()
      current.target = target
      const isShown =
        target?.moveTo(latest.current.item as EventDragItem, current) ?? false
      const ghost = ghostRef.current
      if (!ghost) return
      // Over a grid the event draws itself there.
      ghost.hidden = isShown
      ghost.style.transform = `translate(${current.x + GHOST_OFFSET}px, ${current.y + GHOST_OFFSET}px)`
    }

    const autoScroll = ({ delta }: Frame) => {
      if (!drag?.target) return
      const scroller = findScroller(drag.target.root, drag.x, drag.y)
      if (!scroller) return
      const view = scroller.getBoundingClientRect()
      const left = getScrollStep(drag.x, view.left, view.right)
      const top = getScrollStep(drag.y, view.top, view.bottom)
      if (left === 0 && top === 0) return
      // The same speed on a 60Hz screen and a 120Hz one.
      const pace = Math.min(delta, 50) / FRAME_MS
      scroller.scrollBy({
        left: left * pace,
        top: top * pace,
        behavior: "instant",
      })
      draw(drag)
    }

    const lift = (current: SourceDrag) => {
      current.hasMoved = true
      setDragging(true)
      document.documentElement.dataset.timelineDrag = "move"
      current.stopScroll = startFrames({ write: autoScroll })
    }

    const stop = () => {
      const current = drag
      if (!current) return undefined
      drag = undefined
      clearTimeout(current.holdTimer)
      current.stopScroll()
      delete document.documentElement.dataset.timelineDrag
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", handleUp)
      window.removeEventListener("pointercancel", cancel)
      window.removeEventListener("blur", cancel)
      window.removeEventListener("keydown", handleKey, true)
      window.removeEventListener("touchmove", holdScroll)
      if (current.hasMoved) setDragging(false)
      return current
    }

    const cancel = () => stop()?.target?.leave()

    const handleKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return
      key.preventDefault()
      key.stopPropagation()
      suppressClick.current = true
      cancel()
    }

    // The browser starts no scroll under a lifted item.
    const holdScroll = (touch: TouchEvent) => {
      if (drag?.isArmed && touch.cancelable) touch.preventDefault()
    }

    const handleMove = (pointer: PointerEvent) => {
      if (!drag) return
      drag.x = pointer.clientX
      drag.y = pointer.clientY
      const distance = Math.hypot(drag.x - drag.startX, drag.y - drag.startY)
      if (!drag.isArmed) {
        // Moving before the hold is a scroll, and the browser has it.
        if (distance > TOUCH_SLOP) cancel()
        return
      }
      if (!drag.hasMoved) {
        if (distance < CLICK_SLOP) return
        lift(drag)
      }
      draw(drag)
    }

    const handleUp = () => {
      const current = stop()
      if (!current?.hasMoved) return
      // The click that follows a drag lands in this task or never.
      suppressClick.current = true
      setTimeout(() => {
        suppressClick.current = false
      })
      current.target?.drop(latest.current.item as EventDragItem)
    }

    const handleDown = (pointer: React.PointerEvent) => {
      if (pointer.button !== 0 || drag) return
      suppressClick.current = false
      const isTouch = pointer.pointerType === "touch"
      const current: SourceDrag = {
        startX: pointer.clientX,
        startY: pointer.clientY,
        x: pointer.clientX,
        y: pointer.clientY,
        isArmed: !isTouch,
        hasMoved: false,
        stopScroll: () => {},
      }
      drag = current
      if (isTouch) {
        current.holdTimer = setTimeout(() => {
          current.isArmed = true
          lift(current)
          draw(current)
        }, HOLD_MS)
      }
      window.addEventListener("pointermove", handleMove)
      window.addEventListener("pointerup", handleUp)
      window.addEventListener("pointercancel", cancel)
      window.addEventListener("blur", cancel)
      window.addEventListener("keydown", handleKey, true)
      window.addEventListener("touchmove", holdScroll, { passive: false })
    }

    return { cancel, handleDown }
  })
  React.useEffect(() => () => handlers.cancel(), [handlers])
  const container = usePortalContainer()

  const element = useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        role: "button",
        tabIndex: disabled ? -1 : 0,
        "aria-disabled": disabled || undefined,
        className: cn(
          "cn-event-drag-source select-none",
          disabled ? undefined : "cursor-grab",
          className
        ),
        onPointerDown: disabled ? undefined : handlers.handleDown,
        // A link or a picture inside would start a drag of its own.
        onDragStart: (native) => native.preventDefault(),
        onClick: () => {
          if (!suppressClick.current) pickUp()
        },
        onKeyDown: (keyboard) => {
          if (keyboard.target !== keyboard.currentTarget) return
          if (keyboard.key !== "Enter" && keyboard.key !== " ") return
          keyboard.preventDefault()
          keyboard.stopPropagation()
          if (!keyboard.repeat) pickUp()
        },
      },
      props
    ),
    state: { slot: "event-drag-source", dragging: isDragging },
  })

  return (
    <>
      {element}
      {isDragging
        ? createPortal(
            <div
              ref={ghostRef}
              aria-hidden
              hidden
              data-slot="event-drag-ghost"
              data-variant="row"
              data-solid
              data-dragging
              style={getChipColorStyle(item.event?.color ?? "blue")}
              className="cn-event-calendar-event cn-event-drag-ghost pointer-events-none fixed start-0 top-0 z-50 flex max-w-64 items-center [&[hidden]]:hidden"
            >
              <span className="cn-event-calendar-event-title truncate">
                {item.title}
              </span>
            </div>,
            getPortalNode(container)
          )
        : null}
    </>
  )
}

export { EventDragSource, type EventDragSourceProps }
