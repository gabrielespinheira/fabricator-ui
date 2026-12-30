"use client"

// The Resource Timeline's keyboard: one tab stop whose cursor walks rows and
// slots, bars that can be picked up and moved with the arrows, and what each
// step says aloud. The grid passes it keys and draws what it returns.
import * as React from "react"

import { type ResourceTimelineController } from "@/registry/bases/__base__/hooks/use-resource-timeline"
import { type KeyPress } from "@/registry/bases/__base__/lib/command-set"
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
    onAnchor,
    focusBar,
    focusGrid,
  }: {
    /** Where a panel opened from a bar should point. */
    onAnchor: (id: string, resourceId: string | null) => void
    focusBar: (id: string, resourceId: string | null) => void
    focusGrid: () => void
  }
) {
  const { axis, grabbed, labels, layouts, rows } = timeline
  const [stored, setCursor] = React.useState<TimelineCursor>()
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
    allDayText: labels.allDay,
  }
  const describe = (event: CalendarEvent<TData>, resourceId: string | null) => {
    const times = getEventTimes(event, timeline.timeZone)
    const place =
      resourceId === null
        ? labels.unassigned
        : timeline.tree.byId.get(resourceId)?.resource.title
    return [
      place,
      formatEventDay(times.start, format),
      formatEventTimeRange(times, format),
    ]
      .filter(Boolean)
      .join(", ")
  }

  // Whoever put it in the hand, a key, a menu or an app's own button, the
  // first thing said is how to move it, and then where it is.
  const [told, setTold] = React.useState(grabbed)
  if (told !== grabbed) {
    setTold(grabbed)
    if (grabbed && !grabbed.isPointer) {
      const { event, kind, preview, resourceId = null } = grabbed
      if (resourceId !== null) {
        setCursor({ key: resourceId, offset: cursor?.offset ?? null })
      }
      const say = kind === "place" ? labels.placingOnRow : labels.pickedUpOnRow
      setAnnouncement(
        preview === event
          ? say(event.title, timeline.resourceLabel)
          : [
              describe(preview, resourceId),
              timeline.getConflict(
                preview,
                kind === "place" ? undefined : event
              ),
            ]
              .filter(Boolean)
              .join(". ")
      )
    }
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
    const events = taken.map((item) => item.event.title || labels.noTitle)
    return `${row?.title}, ${time}, ${events.length > 0 ? events.join(", ") : labels.free}`
  }

  const createAtCursor = (slot: number) => {
    if (!row || row.kind === "group") return
    const details = {
      resourceId: row.kind === "resource" ? row.key : null,
      source: "key",
      surface: "grid",
    } as const
    if (!timeline.canRunCommand("create", details)) return
    if (row.resource?.editable === false) {
      timeline.refuse(labels.readOnly(row.title))
      return
    }
    const isDay = axis.unit === "day"
    const start = getCursorTime(axis, slot)
    timeline.runCommand("create", {
      ...details,
      next: {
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
      },
    })
  }

  /** Takes a key while an event is in the hand. */
  const handleGrab = (key: string, shiftKey: boolean) => {
    if (!grabbed) return false
    const { event, item, kind, preview, resourceId = null, from } = grabbed
    const isPlacing = kind === "place"
    const details = { source: "key", surface: "grid" } as const
    if (key === "Escape") {
      timeline.cancelGrab()
      setAnnouncement(labels.moveCancelled)
      if (!isPlacing) focusBar(event.id, from ?? null)
      return true
    }
    if (key === "Enter" || key === " ") {
      const isChanged = isPlacing || preview !== event
      const conflict = isChanged
        ? timeline.getConflict(preview, isPlacing ? undefined : event)
        : undefined
      if (conflict) {
        // It stays in the hand, to be put somewhere that takes it.
        timeline.refuse(conflict)
        return true
      }
      timeline.cancelGrab()
      focusBar(event.id, resourceId)
      if (isPlacing) {
        timeline.runCommand("place", {
          ...details,
          item,
          next: preview,
          resourceId,
        })
      } else if (isChanged) {
        const isResize =
          resourceId === from &&
          preview.start === event.start &&
          preview.end !== event.end
        timeline.runCommand(isResize ? "resize" : "move", {
          ...details,
          event,
          next: preview,
          resourceId,
        })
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
    const isResize = shiftKey && (key === "ArrowLeft" || key === "ArrowRight")
    if (
      isPlacing ||
      timeline.canRunCommand(isResize ? "resize" : "move", {
        ...details,
        event,
      })
    ) {
      timeline.setGrabbed({
        ...grabbed,
        preview: next.event,
        resourceId: next.resourceId,
      })
    }
    return true
  }

  /** Takes a key on a bar. */
  const handleBar = (
    press: KeyPress,
    id: string,
    resourceId: string | null
  ) => {
    const position = items.findIndex((item) => item.event.id === id)
    const event = items[position]?.event
    if (!event) return false
    const hasModifier = press.metaKey || press.ctrlKey || press.altKey
    switch (hasModifier ? undefined : press.key) {
      case "ArrowLeft":
      case "ArrowRight": {
        const next = [...items].sort(
          (a, b) => a.from - b.from || a.lane - b.lane
        )
        const at = next.findIndex((item) => item.event.id === id)
        const target = next[at + (press.key === "ArrowLeft" ? -1 : 1)]
        if (target) focusBar(target.event.id, resourceId)
        return true
      }
      case "Escape":
        focusGrid()
        return true
    }
    if (press.key === " " && !hasModifier && !timeline.canEdit(event)) {
      timeline.refuse(labels.eventReadOnly)
      return true
    }
    const command = timeline.runShortcut(press, {
      event,
      resourceId,
      source: "key",
      surface: "grid",
    })
    if (command === undefined) return false
    // The bar it was on is gone or in the hand, and the grid has the keys.
    if (command === "pick-up" || command === "delete") focusGrid()
    else onAnchor(id, resourceId)
    return true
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
    setCursor,
    handleKey: (
      press: KeyPress,
      bar: { id: string; resourceId: string | null } | undefined
    ) => {
      const { key, shiftKey } = press
      const hasModifier = press.metaKey || press.ctrlKey || press.altKey
      if (!grabbed && bar && handleBar(press, bar.id, bar.resourceId))
        return true
      if (hasModifier) return false
      if (grabbed) return handleGrab(key, shiftKey)
      if (!bar) return handleGrid(key)
      if (!MOVE_KEYS.has(key)) return false
      focusGrid()
      return handleGrid(key)
    },
  }
}

export { useTimelineKeys }
