"use client"

// The Resource Timeline's pointer adapter: it turns a mouse, pen or finger on
// the grid into a drag, and asks the model what the drag means. While the
// pointer moves nothing renders in React: one preview, always mounted, moves
// by transform, and only when the event it stands for changes. The change
// reaches the controller on the drop.
import * as React from "react"
import { cn } from "cn"

import { type ResourceTimelineController } from "@/registry/bases/__base__/hooks/use-resource-timeline"
import {
  type CalendarEvent,
  createEventDraft,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  type Frame,
  startFrames,
} from "@/registry/bases/__base__/lib/frame-scheduler"
import {
  findRowAt,
  getDragResult,
  getSlotDraft,
  type TimelineDrag,
} from "@/registry/bases/__base__/lib/resource-timeline-model"
import { getAxisSpan } from "@/registry/bases/__base__/lib/timeline-axis-model"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"

/** The grid's measures, read by the adapter at each step. */
type TimelineGeometry = {
  /** Pixels per slot. */
  slot: number
  /** The width of the columns beside the time. */
  area: number
  header: number
  lane: number
  padding: number
  offsets: Float64Array
  /** -1 where time runs right to left. */
  direction: 1 | -1
}

type TimelineDragOptions<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  geometry: TimelineGeometry
  scrollerRef: React.RefObject<HTMLDivElement | null>
  /** The rows' own box: the pointer is measured against it. */
  bodyRef: React.RefObject<HTMLDivElement | null>
  previewRef: React.RefObject<HTMLDivElement | null>
  /** The bar in the hand, by row and event, so it dims and stays mounted. */
  onLift: (lifted: { key: string; id: string } | undefined) => void
  onAnchor: (element: HTMLElement | null) => void
}

type ActiveDrag<TData> = TimelineDrag<TData> & {
  pointerType: string
  startX: number
  startY: number
  x: number
  y: number
  /** The body's place at the last scroll, so a move reads no layout. */
  edge: number
  top: number
  rowIndex: number
  lane: number
  /** A finger holds before it lifts; a mouse lifts by moving. */
  isArmed: boolean
  hasMoved: boolean
  isCopy: boolean
  isTimeLocked: boolean
  next: CalendarEvent<TData>
  conflict?: string
  drawn: string
  stopScroll: () => void
  holdTimer?: ReturnType<typeof setTimeout>
  expandTimer?: ReturnType<typeof setTimeout>
  expandKey?: string
}

const CLICK_SLOP = 4
const TOUCH_SLOP = 10
const HOLD_MS = 250
const EXPAND_MS = 600
const FRAME_MS = 1000 / 60
const SCROLL_EDGE = 40
const SCROLL_SPEED = 14

function getScrollStep(position: number, start: number, end: number) {
  if (position < start + SCROLL_EDGE) {
    return (
      -SCROLL_SPEED *
      Math.min(1, (start + SCROLL_EDGE - position) / SCROLL_EDGE)
    )
  }
  if (position > end - SCROLL_EDGE) {
    return (
      SCROLL_SPEED * Math.min(1, (position - end + SCROLL_EDGE) / SCROLL_EDGE)
    )
  }
  return 0
}

function useTimelineDrag<TData, TResource>(
  options: TimelineDragOptions<TData, TResource>
) {
  const latest = React.useRef(options)
  React.useLayoutEffect(() => {
    latest.current = options
  })
  const drag = React.useRef<ActiveDrag<TData>>(undefined)
  // A drop waits at its place until the grid draws it there.
  const isHeld = React.useRef(false)
  const suppressClick = React.useRef(false)

  const release = React.useCallback(() => {
    isHeld.current = false
    const preview = latest.current.previewRef.current
    if (preview) preview.hidden = true
    latest.current.onLift(undefined)
  }, [])

  const { layouts } = options.timeline
  React.useLayoutEffect(() => {
    if (isHeld.current) release()
  }, [layouts, release])

  const [handlers] = React.useState(() => {
    const getPoint = (current: ActiveDrag<TData>) => {
      const { slot, area, direction } = latest.current.geometry
      return {
        offset: ((current.x - current.edge) * direction - area) / slot,
        top: current.y - current.top,
      }
    }

    /** Where the row's names begin: the left, or the right in RTL. */
    const getStartEdge = (rect: DOMRect) =>
      latest.current.geometry.direction === 1 ? rect.left : rect.right

    const measure = (current: ActiveDrag<TData>) => {
      const rect = latest.current.bodyRef.current?.getBoundingClientRect()
      if (!rect) return
      current.edge = getStartEdge(rect)
      current.top = rect.top
    }

    const draw = (current: ActiveDrag<TData>) => {
      const { timeline, geometry, previewRef } = latest.current
      const preview = previewRef.current
      if (!preview) return
      const { next } = current
      const times = getEventTimes(next, timeline.timeZone)
      const span = getAxisSpan(timeline.axis, +times.start, +times.end)
      if (!span) return
      const { slot, area, lane, padding, offsets, direction } = geometry
      const top =
        (offsets[current.rowIndex] ?? 0) + padding / 2 + current.lane * lane
      preview.hidden = false
      preview.style.transform = `translate(${(area + span.from * slot) * direction}px, ${top}px)`
      preview.style.width = `${(span.to - span.from) * slot - 2}px`
      preview.toggleAttribute("data-blocked", current.conflict !== undefined)
      const title = preview.querySelector("[data-preview=title]")
      const time = preview.querySelector("[data-preview=time]")
      if (title) title.textContent = next.title || timeline.labels.newEvent
      if (time) {
        time.textContent =
          current.conflict ??
          formatEventTimeRange(times, {
            locale: timeline.locale,
            timeZone: timeline.timeZone,
            hourCycle: timeline.settings.hourCycle,
            allDayText: timeline.labels.allDay,
          })
      }
    }

    const update = (current: ActiveDrag<TData>) => {
      const { timeline, geometry } = latest.current
      const point = getPoint(current)
      if (current.kind === "move") {
        const index = findRowAt(geometry.offsets, point.top)
        const row = timeline.rows[index]
        // A header holds no events, so the bar stays on the last row it had.
        if (row && row.kind !== "group") {
          current.rowIndex = index
          if (row.key !== current.resourceId) current.lane = 0
        }
        watchClosedRow(
          current,
          row?.hasChildren && !row.isExpanded ? row.key : undefined
        )
      }
      const row = timeline.rows[current.rowIndex]
      const next = getDragResult({
        axis: timeline.axis,
        drag: current,
        offset: point.offset,
        resourceId: row?.kind === "resource" ? row.key : null,
        snapMinutes: timeline.settings.slotMinutes,
        isTimeLocked: current.isTimeLocked,
      })
      const key = `${next.start}|${next.end}|${current.rowIndex}`
      if (key === current.drawn) return
      current.drawn = key
      current.next = next
      const isBack =
        next === current.event && current.kind !== "create" && !current.isCopy
      current.conflict = isBack
        ? undefined
        : timeline.getConflict(
            next,
            current.isCopy || current.kind === "create"
              ? undefined
              : current.event
          )
      draw(current)
    }

    // Holding a bar over a closed row opens it, to drop on what it hides.
    const watchClosedRow = (
      current: ActiveDrag<TData>,
      key: string | undefined
    ) => {
      if (current.expandKey === key) return
      clearTimeout(current.expandTimer)
      current.expandKey = key
      if (key === undefined) return
      current.expandTimer = setTimeout(
        () => latest.current.timeline.toggleRow(key),
        EXPAND_MS
      )
    }

    const autoScroll = ({ delta }: Frame) => {
      const current = drag.current
      const scroller = latest.current.scrollerRef.current
      if (!current || !scroller) return
      const { area, header, direction } = latest.current.geometry
      const view = scroller.getBoundingClientRect()
      // A bar picked up at the edge scrolls once the pointer heads that way.
      const heads = (step: number, moved: number) =>
        Math.sign(step) * moved > CLICK_SLOP ? step : 0
      const x = heads(
        direction === 1
          ? getScrollStep(current.x, view.left + area, view.right)
          : getScrollStep(current.x, view.left, view.right - area),
        current.x - current.startX
      )
      const y =
        current.kind === "move"
          ? heads(
              getScrollStep(current.y, view.top + header, view.bottom),
              current.y - current.startY
            )
          : 0
      if (x !== 0 || y !== 0) {
        // The same speed on a 60Hz screen and a 120Hz one.
        const pace = Math.min(delta, 50) / FRAME_MS
        scroller.scrollBy({
          left: x * pace,
          top: y * pace,
          behavior: "instant",
        })
        measure(current)
        update(current)
      }
    }

    const lift = (current: ActiveDrag<TData>) => {
      current.hasMoved = true
      const { timeline, previewRef, onLift } = latest.current
      const preview = previewRef.current
      if (preview) {
        const resource = timeline.rows[current.rowIndex]?.resource
        const colors = getChipColorStyle(
          timeline.getColor(current.event, resource)
        )
        for (const [name, value] of Object.entries(colors)) {
          preview.style.setProperty(name, String(value))
        }
      }
      const key = timeline.rows[current.rowIndex]?.key
      if (key !== undefined && current.kind !== "create" && !current.isCopy) {
        onLift({ key, id: current.event.id })
      }
      document.documentElement.dataset.timelineDrag = current.kind
      current.stopScroll = startFrames({ write: autoScroll })
    }

    const stop = () => {
      const current = drag.current
      if (!current) return undefined
      current.stopScroll()
      clearTimeout(current.holdTimer)
      clearTimeout(current.expandTimer)
      drag.current = undefined
      delete document.documentElement.dataset.timelineDrag
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", handleUp)
      window.removeEventListener("pointercancel", cancel)
      window.removeEventListener("blur", cancel)
      window.removeEventListener("keydown", handleKey, true)
      window.removeEventListener("keyup", handleKey, true)
      return current
    }

    const cancel = () => {
      if (stop()?.hasMoved) release()
    }

    const handleKey = (key: KeyboardEvent) => {
      const current = drag.current
      if (!current) return
      if (key.key === "Escape" && key.type === "keydown") {
        key.preventDefault()
        key.stopPropagation()
        suppressClick.current = true
        cancel()
        return
      }
      if (key.key === "Shift" && current.kind === "move") {
        current.isTimeLocked = key.type === "keydown"
        if (current.hasMoved) update(current)
      }
    }

    const handleMove = (pointer: PointerEvent) => {
      const current = drag.current
      if (!current) return
      current.x = pointer.clientX
      current.y = pointer.clientY
      const distance = Math.hypot(
        pointer.clientX - current.startX,
        pointer.clientY - current.startY
      )
      if (!current.isArmed) {
        // Moving before the hold is a scroll, and the browser has it.
        if (distance > TOUCH_SLOP) cancel()
        return
      }
      if (!current.hasMoved) {
        if (distance < CLICK_SLOP) return
        lift(current)
      }
      update(current)
    }

    const getDetails = (next: CalendarEvent<TData>) =>
      ({
        next,
        resourceId: next.resourceIds?.[0] ?? null,
        source: "pointer",
        surface: "grid",
      }) as const

    const createAt = (next: CalendarEvent<TData>) => {
      const { timeline, scrollerRef, onAnchor } = latest.current
      onAnchor(scrollerRef.current)
      timeline.runCommand("create", getDetails(next))
    }

    const drop = (current: ActiveDrag<TData>) => {
      const { timeline } = latest.current
      const { event, next, conflict, kind } = current
      if (conflict !== undefined) {
        release()
        timeline.refuse(conflict)
        return
      }
      if (kind === "create") {
        release()
        createAt(next)
        return
      }
      if (next === event && !current.isCopy) {
        release()
        return
      }
      // It waits where it was dropped until the change draws it there, or
      // until the command turns out to have done something else.
      isHeld.current = true
      timeline.runCommand(
        current.isCopy ? "duplicate" : kind === "move" ? "move" : "resize",
        { ...getDetails(next), event, revert: release }
      )
    }

    const handleUp = () => {
      const current = stop()
      if (!current) return
      if (current.hasMoved) {
        suppressClick.current = true
        // The click that follows a drag lands in this task or never.
        setTimeout(() => {
          suppressClick.current = false
        })
        drop(current)
        return
      }
      if (current.kind === "create") createAtClick(current)
    }

    const createAtClick = (current: ActiveDrag<TData>) => {
      const { timeline } = latest.current
      const draft = getSlotDraft({
        axis: timeline.axis,
        event: current.event,
        offset: current.grab,
        settings: timeline.settings,
      })
      const conflict = timeline.getConflict(draft)
      if (conflict) {
        timeline.refuse(conflict)
        return
      }
      createAt(draft)
    }

    const handleDown = (pointer: React.PointerEvent<HTMLDivElement>) => {
      if (pointer.button !== 0 || drag.current || isHeld.current) return
      const target = pointer.target
      if (!(target instanceof Element)) return
      const { timeline, geometry, bodyRef } = latest.current
      if (!bodyRef.current?.contains(target)) return
      if (target.closest("[data-timeline-area], button, a, input")) return
      const rect = bodyRef.current.getBoundingClientRect()
      const edge = getStartEdge(rect)
      const offset =
        ((pointer.clientX - edge) * geometry.direction - geometry.area) /
        geometry.slot
      const rowIndex = findRowAt(geometry.offsets, pointer.clientY - rect.top)
      const row = timeline.rows[rowIndex]
      if (!row) return
      const bar = target.closest<HTMLElement>("[data-event-id]")
      const isTouch = pointer.pointerType === "touch"
      let isCopy = false

      let start: Pick<
        ActiveDrag<TData>,
        "kind" | "event" | "resourceId" | "lane"
      >
      if (bar) {
        const layout = timeline.layouts[rowIndex]
        const item = layout?.items.find(
          (candidate) => candidate.event.id === bar.dataset.eventId
        )
        if (!item || !bar.hasAttribute("data-editable")) return
        const handle = target.closest<HTMLElement>("[data-edge]")?.dataset.edge
        const details = {
          event: item.event,
          source: "pointer",
          surface: "grid",
        } as const
        isCopy =
          pointer.altKey &&
          handle === undefined &&
          timeline.canRunCommand("duplicate", details)
        if (
          handle === undefined &&
          !isCopy &&
          !timeline.canRunCommand("move", details)
        ) {
          return
        }
        start = {
          kind:
            handle === "start"
              ? "resize-start"
              : handle === "end"
                ? "resize-end"
                : "move",
          event: item.event,
          resourceId: row.kind === "resource" ? row.key : null,
          lane: item.lane,
        }
      } else {
        if (
          !timeline.canRunCommand("create", {
            resourceId: row.kind === "resource" ? row.key : null,
            source: "pointer",
            surface: "grid",
          }) ||
          // A press puts what's in the hand there, as a click.
          timeline.grabbed !== undefined ||
          // The press that closes an open draft doesn't start another.
          timeline.panel !== undefined ||
          row.kind === "group" ||
          row.resource?.editable === false
        ) {
          return
        }
        const draft = createEventDraft<TData>({
          id: timeline.createId(),
          start: new Date(timeline.axis.start),
          end: new Date(timeline.axis.end),
          allDay: false,
          calendarId: timeline.calendars.find(
            (item) => item.visible !== false && item.editable !== false
          )?.id,
          timeZone: timeline.timeZone,
        })
        start = {
          kind: "create",
          event:
            row.kind === "resource"
              ? { ...draft, resourceIds: [row.key] }
              : { ...draft, resourceIds: [] },
          resourceId: row.kind === "resource" ? row.key : null,
          lane: 0,
        }
      }

      const isHandle = start.kind.startsWith("resize")
      const current: ActiveDrag<TData> = {
        ...start,
        grab: offset,
        pointerType: pointer.pointerType,
        startX: pointer.clientX,
        startY: pointer.clientY,
        x: pointer.clientX,
        y: pointer.clientY,
        edge,
        top: rect.top,
        rowIndex,
        isArmed: !isTouch || isHandle,
        hasMoved: false,
        isCopy,
        isTimeLocked: pointer.shiftKey && start.kind === "move",
        next: start.event,
        drawn: "",
        stopScroll: () => {},
      }
      drag.current = current
      if (!current.isArmed) {
        current.holdTimer = setTimeout(() => {
          current.isArmed = true
          lift(current)
          update(current)
        }, HOLD_MS)
      }
      window.addEventListener("pointermove", handleMove)
      window.addEventListener("pointerup", handleUp)
      window.addEventListener("pointercancel", cancel)
      window.addEventListener("blur", cancel)
      window.addEventListener("keydown", handleKey, true)
      window.addEventListener("keyup", handleKey, true)
    }

    return { cancel, handleDown, measure, update }
  })

  // The browser starts no scroll under a lifted bar. The listener can't be
  // passive to say so, and a scroll already under way never waits for it.
  const { isEditable } = options.timeline
  const { scrollerRef } = options
  React.useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !isEditable) return
    const hold = (touch: TouchEvent) => {
      if (drag.current?.isArmed && touch.cancelable) touch.preventDefault()
    }
    scroller.addEventListener("touchmove", hold, { passive: false })
    return () => scroller.removeEventListener("touchmove", hold)
  }, [isEditable, scrollerRef])
  React.useEffect(() => () => handlers.cancel(), [handlers])

  return {
    onPointerDown: handlers.handleDown,
    /** Whether a click is the end of a drag, and opens nothing. */
    isClickSuppressed: React.useCallback(() => suppressClick.current, []),
    /** Ends a drag that hasn't moved, so a long press can open the menu. */
    yieldToMenu: React.useCallback(() => {
      const current = drag.current
      if (!current) return true
      const distance = Math.hypot(
        current.x - current.startX,
        current.y - current.startY
      )
      if (distance > CLICK_SLOP) return false
      handlers.cancel()
      return true
    }, [handlers]),
  }
}

function ResourceTimelineDragPreview({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      hidden
      data-slot="resource-timeline-drag-preview"
      data-solid
      className={cn(
        "cn-resource-timeline-event cn-resource-timeline-drag-preview pointer-events-none absolute start-0 top-0 flex items-center overflow-clip [&[hidden]]:hidden",
        className
      )}
      {...props}
    >
      <span className="cn-resource-timeline-event-content flex min-w-0 items-center">
        <span className="cn-resource-timeline-event-label flex flex-wrap">
          <span
            data-preview="title"
            className="cn-resource-timeline-event-title truncate"
          />
          <span
            data-preview="time"
            className="cn-resource-timeline-event-time"
          />
        </span>
      </span>
    </div>
  )
}

export { ResourceTimelineDragPreview, useTimelineDrag, type TimelineGeometry }
