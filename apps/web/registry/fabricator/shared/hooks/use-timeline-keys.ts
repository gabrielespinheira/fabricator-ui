"use client"

// The Resource Timeline's keyboard: one tab stop whose cursor walks rows and
// slots, bars that can be picked up and moved with the arrows, and what each
// step says aloud. The grid passes it keys and draws what it returns.
import * as React from "react"

import { type ResourceTimelineController } from "@/registry/bases/__base__/hooks/use-resource-timeline"
import {
  type CalendarEvent,
  createEventDraft,
  formatEventDay,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  getCursorTime,
  moveTimelineCursor,
  nudgeTimelineEvent,
  type TimelineCursor,
  type TimelineItem,
} from "@/registry/bases/__base__/lib/resource-timeline-model"
import { getAxisTime } from "@/registry/bases/__base__/lib/timeline-axis-model"

type TimelineGrab<TData> = {
  /** As it was, and the row it was on. */
  event: CalendarEvent<TData>
  from: string | null
  /** As it is now. */
  preview: CalendarEvent<TData>
  resourceId: string | null
}

const MOVE_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "ArrowLeft",
  "ArrowRight",
  "PageDown",
  "PageUp",
  "Home",
  "End",
])

function getItemsAt<TData>(
  items: readonly TimelineItem<TData>[],
  slot: number
) {
  return items.filter((item) => item.from < slot + 1 && item.to > slot)
}

function useTimelineKeys<TData, TResource>(
  timeline: ResourceTimelineController<TData, TResource>,
  {
    onOpen,
    onEdit,
    focusBar,
    focusGrid,
  }: {
    onOpen: (event: CalendarEvent<TData>, resourceId: string | null) => void
    onEdit: (event: CalendarEvent<TData>) => void
    focusBar: (id: string, resourceId: string | null) => void
    focusGrid: () => void
  }
) {
  const { axis, layouts, rows } = timeline
  const [stored, setCursor] = React.useState<TimelineCursor>()
  const [grabbed, setGrabbed] = React.useState<TimelineGrab<TData>>()
  const [announcement, setAnnouncement] = React.useState("")
  // The first row until a key moves it, and again when its row goes away.
  const storedIndex = stored
    ? rows.findIndex((row) => row.key === stored.key)
    : -1
  const index = Math.max(0, storedIndex)
  const row = rows[index]
  const cursor: TimelineCursor | undefined = row
    ? {
        key: row.key,
        offset:
          stored && storedIndex !== -1 && stored.offset !== null
            ? Math.min(stored.offset, Math.ceil(axis.size) - 1)
            : null,
      }
    : undefined

  const format = {
    locale: timeline.locale,
    timeZone: timeline.timeZone,
    hourCycle: timeline.settings.hourCycle,
  }
  const describe = (event: CalendarEvent<TData>, resourceId: string | null) => {
    const times = getEventTimes(event, timeline.timeZone)
    const place =
      resourceId === null
        ? "Unassigned"
        : timeline.tree.byId.get(resourceId)?.resource.title
    return [
      place,
      formatEventDay(times.start, format),
      formatEventTimeRange(times, format),
    ]
      .filter(Boolean)
      .join(", ")
  }

  const items = layouts[index]?.items ?? []
  const describeCursor = () => {
    if (!cursor || cursor.offset === null) return undefined
    const start = getCursorTime(axis, cursor.offset)
    const taken = getItemsAt(items, cursor.offset)
    const time =
      axis.unit === "day"
        ? formatEventDay(start, format)
        : new Intl.DateTimeFormat(timeline.locale, {
            timeZone: timeline.timeZone,
            hourCycle: timeline.settings.hourCycle,
            ...(axis.view === "week" ? { weekday: "long" } : {}),
            hour: "numeric",
            minute: "2-digit",
          }).format(start)
    const events = taken.map((item) => item.event.title || "(No title)")
    return `${row?.title}, ${time}, ${events.length > 0 ? events.join(", ") : "free"}`
  }

  const createAtCursor = (slot: number) => {
    if (!timeline.isEditable || !row || row.kind === "group") return
    if (row.resource?.editable === false) {
      timeline.refuse(`${row.title} is read-only`)
      return
    }
    const isDay = axis.unit === "day"
    const start = getCursorTime(axis, slot)
    timeline.startCreate({
      ...createEventDraft<TData>({
        id: timeline.createId(),
        start,
        end: isDay
          ? new Date(getAxisTime(axis, slot + 1, "end"))
          : new Date(+start + timeline.settings.eventMinutes * 60_000),
        allDay: isDay,
        calendarId: timeline.calendars.find(
          (item) => item.visible !== false && item.editable !== false
        )?.id,
        timeZone: timeline.timeZone,
      }),
      resourceIds: row.kind === "resource" ? [row.key] : [],
    })
  }

  /** Takes a key while an event is in the hand. */
  const handleGrab = (key: string, shiftKey: boolean) => {
    if (!grabbed) return false
    const { event, preview, resourceId, from } = grabbed
    if (key === "Escape") {
      setGrabbed(undefined)
      setAnnouncement("Move cancelled")
      focusBar(event.id, from)
      return true
    }
    if (key === "Enter" || key === " ") {
      const conflict =
        preview === event ? undefined : timeline.getConflict(preview, event)
      if (conflict) {
        // It stays in the hand, to be put somewhere that takes it.
        timeline.refuse(conflict)
        return true
      }
      setGrabbed(undefined)
      focusBar(event.id, resourceId)
      if (preview !== event) {
        timeline.updateEvent(event, preview, { reason: "move" })
      }
      return true
    }
    const next = nudgeTimelineEvent(
      { event: preview, resourceId },
      key,
      { shiftKey },
      { rows, axis, snapMinutes: timeline.settings.slotMinutes }
    )
    if (!next) return false
    setGrabbed({ ...grabbed, preview: next.event, resourceId: next.resourceId })
    if (next.resourceId !== null) {
      setCursor({ key: next.resourceId, offset: cursor?.offset ?? null })
    }
    const conflict = timeline.getConflict(next.event, event)
    setAnnouncement(
      [describe(next.event, next.resourceId), conflict]
        .filter(Boolean)
        .join(". ")
    )
    return true
  }

  /** Takes a key on a bar. */
  const handleBar = (key: string, id: string, resourceId: string | null) => {
    const position = items.findIndex((item) => item.event.id === id)
    const event = items[position]?.event
    if (!event) return false
    switch (key) {
      case "ArrowLeft":
      case "ArrowRight": {
        const next = [...items].sort(
          (a, b) => a.from - b.from || a.lane - b.lane
        )
        const at = next.findIndex((item) => item.event.id === id)
        const target = next[at + (key === "ArrowLeft" ? -1 : 1)]
        if (target) focusBar(target.event.id, resourceId)
        return true
      }
      case "Escape":
        focusGrid()
        return true
      case "Enter":
        onOpen(event, resourceId)
        return true
      case " ":
        if (!timeline.canEdit(event)) {
          timeline.refuse("This event is read-only")
          return true
        }
        setGrabbed({ event, preview: event, from: resourceId, resourceId })
        setAnnouncement(
          `Picked up ${event.title || "event"}. Left and right change its time, up and down its ${timeline.resourceLabel.toLowerCase()}, Shift with left or right its length. Enter drops it, Escape cancels.`
        )
        focusGrid()
        return true
      case "Delete":
      case "Backspace":
        if (!timeline.canEdit(event)) return false
        timeline.deleteEvent(event)
        focusGrid()
        return true
      case "e":
        if (!timeline.canEdit(event)) return false
        onEdit(event)
        return true
      default:
        return false
    }
  }

  /** Takes a key on the grid; true when it did something. */
  const handleGrid = (key: string) => {
    if (!cursor || !row) return false
    if (MOVE_KEYS.has(key)) {
      const next = moveTimelineCursor(cursor, key, { rows, axis })
      if (next.toggle !== undefined) timeline.toggleRow(next.toggle)
      setCursor(next.cursor)
      return true
    }
    if (key !== "Enter" && key !== " ") return false
    if (cursor.offset === null) {
      if (row.hasChildren) timeline.toggleRow(row.key)
      return row.hasChildren
    }
    const [item] = getItemsAt(items, cursor.offset)
    if (item) {
      focusBar(item.event.id, row.kind === "resource" ? row.key : null)
    } else createAtCursor(cursor.offset)
    return true
  }

  return {
    announcement,
    cursor,
    cursorIndex: row ? index : -1,
    cursorLabel: describeCursor(),
    grabbed,
    setCursor,
    cancelGrab: () => setGrabbed(undefined),
    handleKey: (
      key: string,
      shiftKey: boolean,
      bar: { id: string; resourceId: string | null } | undefined
    ) =>
      grabbed
        ? handleGrab(key, shiftKey)
        : bar
          ? handleBar(key, bar.id, bar.resourceId) ||
            (MOVE_KEYS.has(key) && (focusGrid(), handleGrid(key)))
          : handleGrid(key),
  }
}

export { useTimelineKeys, type TimelineGrab }
