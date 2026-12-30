"use client"

// Dragging something into a calendar from outside it: a list of unscheduled
// work, a card, a contact. Every calendar and timeline on the page is a place
// it can land; the source asks them where the pointer is, and the one under
// it draws the event there.
import * as React from "react"

import { type EventDragItem } from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  createItemDraft,
  type EventViewController,
  useLatest,
} from "@/registry/bases/__base__/hooks/use-event-store"
import { type CalendarEvent } from "@/registry/bases/__base__/lib/event-calendar-model"

type EventDropPoint = { x: number; y: number }

/** Where a point is on a grid. */
type EventDropPlace = {
  start: Date
  allDay?: boolean
  resourceId?: string | null
}

type EventDropTarget = {
  root: HTMLElement
  /** Shows the item at a point; `false` where it can't land. */
  moveTo(item: EventDragItem, point: EventDropPoint): boolean
  /** Takes it off the grid again. */
  leave(): void
  /** Saves it where it was last shown. */
  drop(item: EventDragItem): void
  /** Puts it in the hand, to place with the keys or a press. */
  pickUp(item: EventDragItem): void
}

const targets = new Set<EventDropTarget>()

/** The calendar under a point, or none. */
function findDropTarget({ x, y }: EventDropPoint): EventDropTarget | undefined {
  return [...targets].find(({ root }) => {
    const rect = root.getBoundingClientRect()
    return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
  })
}

/** Where an item goes when no calendar is named: the first one on the page. */
function getFirstDropTarget(): EventDropTarget | undefined {
  return [...targets].find(({ root }) => root.isConnected)
}

/** Makes a grid a place things from outside can be dropped on. */
function useEventDropTarget<TData>(
  calendar: EventViewController<TData>,
  rootRef: React.RefObject<HTMLElement | null>,
  {
    getPlace,
    onPlace,
  }: {
    getPlace: (
      item: EventDragItem<TData>,
      point: EventDropPoint
    ) => EventDropPlace | undefined
    /** Saves the event a drop makes. */
    onPlace: (next: CalendarEvent<TData>, item: EventDragItem<TData>) => void
  }
) {
  const latest = useLatest({ calendar, getPlace, onPlace })
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let shown: { key: string; event: CalendarEvent<TData> } | undefined
    const target: EventDropTarget = {
      root,
      moveTo: (dragged, point) => {
        // The page's list of targets doesn't know what each one's events hold.
        const item = dragged as EventDragItem<TData>
        const { calendar, getPlace } = latest.current
        const place = getPlace(item, point)
        if (
          !place ||
          !calendar.canRunCommand("place", {
            item,
            resourceId: place.resourceId,
            source: "pointer",
            surface: "grid",
          })
        ) {
          target.leave()
          return false
        }
        const key = `${+place.start}/${place.allDay}/${place.resourceId}`
        if (shown?.key === key) return true
        const draft = createItemDraft(item, { ...place, calendar })
        // One id for the whole drag, so the grid moves one event.
        const event = shown ? { ...draft, id: shown.event.id } : draft
        shown = { key, event }
        calendar.setGrabbed({
          kind: "place",
          event,
          preview: event,
          item,
          resourceId: place.resourceId,
          isPointer: true,
        })
        return true
      },
      leave: () => {
        if (!shown) return
        shown = undefined
        latest.current.calendar.cancelGrab()
      },
      drop: (dragged) => {
        const event = shown?.event
        target.leave()
        if (event) {
          latest.current.onPlace(event, dragged as EventDragItem<TData>)
        }
      },
      pickUp: (dragged) =>
        latest.current.calendar.placeItem(dragged as EventDragItem<TData>),
    }
    targets.add(target)
    return () => {
      targets.delete(target)
    }
  }, [latest, rootRef])
}

export {
  findDropTarget,
  getFirstDropTarget,
  useEventDropTarget,
  type EventDropPlace,
  type EventDropPoint,
  type EventDropTarget,
}
