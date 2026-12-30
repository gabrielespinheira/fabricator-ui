"use client"

// The Event Calendar's agenda (Google Calendar's "Schedule"): the days that
// have events, each with its events in order. Plain markup, so it also
// stands alone in a dashboard card. Days are virtualized: a busy month draws
// the days in view, not thousands of rows.
import * as React from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { cn } from "cn"

import {
  type EventGrab,
  type EventViewController,
} from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type CalendarEvent,
  formatEventDate,
  formatEventTimeRange,
  getEventTimes,
  groupEventsByDay,
  resolveEventColor,
  toZoned,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  EventPanelsContext,
  useCalendarPart,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"

// A first guess at a day's height before it's measured: a row per event,
// and the date's two lines at least.
const ROW_ESTIMATE = 34
const DAY_ESTIMATE = 16

type EventCalendarAgendaProps<TData> = Omit<
  React.ComponentProps<"div">,
  "children"
> & {
  /** A controller from `useEventCalendar`; the one around it when unset. */
  calendar?: EventViewController<TData>
  /**
   * Called with the row's element, to anchor the details. Inside a calendar an
   * event opens by itself.
   */
  onEventSelect?: (event: CalendarEvent<TData>, element: HTMLElement) => void
  /** Right-click or long press on an event. */
  onEventMenu?: (event: CalendarEvent<TData>) => void
  /** Shown when the range has no events. */
  empty?: React.ReactNode
}

/** The events with the one in the hand where it would land. */
function withPreview<TData>(
  events: readonly CalendarEvent<TData>[],
  grabbed: EventGrab<TData> | undefined
) {
  if (!grabbed) return events
  const { event, kind, preview } = grabbed
  return kind === "place"
    ? [...events, preview]
    : events.map((item) => (item.id === event.id ? preview : item))
}

function EventCalendarAgenda<TData = unknown>({
  calendar: calendarProp,
  onEventSelect,
  onEventMenu,
  empty,
  className,
  ...props
}: EventCalendarAgendaProps<TData>) {
  const calendar = useCalendarPart("EventCalendarAgenda", calendarProp)
  const panels = React.useContext(EventPanelsContext)
  const selectEvent = (event: CalendarEvent<TData>, element: HTMLElement) => {
    if (onEventSelect) {
      onEventSelect(event, element)
      return
    }
    if (panels?.calendar !== calendar) return
    panels.setAnchor(element)
    calendar.runCommand("open", { event, source: "pointer", surface: "grid" })
  }
  const {
    calendars,
    grabbed,
    labels,
    locale,
    range,
    settings,
    timeZone,
    visibleEvents,
  } = calendar
  const days = React.useMemo(
    () =>
      groupEventsByDay(withPreview(visibleEvents, grabbed), range, timeZone),
    [grabbed, range, timeZone, visibleEvents]
  )
  const today = formatEventDate(new Date(), "date", timeZone)
  const formats = React.useMemo(
    () => ({
      weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone }),
      monthDay: new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        timeZone,
      }),
      full: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone }),
    }),
    [locale, timeZone]
  )

  // Stable callbacks: a new one makes the virtualizer measure every day again.
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const getItemKey = React.useCallback(
    (index: number) => days[index]?.key ?? index,
    [days]
  )
  const estimateSize = React.useCallback(
    (index: number) =>
      DAY_ESTIMATE +
      Math.max(days[index]?.events.length ?? 1, 2) * ROW_ESTIMATE,
    [days]
  )
  const virtualizer = useVirtualizer({
    count: days.length,
    getScrollElement: () => scrollRef.current,
    estimateSize,
    getItemKey,
    overscan: 2,
  })
  // A new period starts at its first day.
  React.useEffect(() => {
    if (!virtualizer.scrollOffset) return
    virtualizer.scrollToOffset(0)
  }, [virtualizer, range])

  const items = virtualizer.getVirtualItems()
  const paddingTop = items[0]?.start ?? 0
  const paddingBottom =
    items.length > 0 ? virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0) : 0

  return (
    <div
      data-slot="event-calendar-agenda"
      className={cn(
        "cn-event-calendar-agenda flex min-h-0 flex-col",
        className
      )}
      {...props}
    >
      {days.length === 0 && !calendar.isLoading ? empty : null}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {/* The spacing for days not drawn sits inside the scroller: on the
            scroller itself it would set its height. */}
        <div style={{ paddingTop, paddingBottom }}>
          {items.map(({ index }) => {
            const day = days[index]
            if (!day) return null
            return (
              <section
                key={day.key}
                ref={virtualizer.measureElement}
                data-index={index}
                aria-label={formats.full.format(day.date)}
                data-slot="event-calendar-agenda-day"
                data-today={day.key === today || undefined}
                className="cn-event-calendar-agenda-day flex"
              >
                <div
                  data-slot="event-calendar-agenda-date"
                  className="cn-event-calendar-agenda-date flex shrink-0 flex-col"
                >
                  <span className="cn-event-calendar-agenda-date-number">
                    {toZoned(day.date, timeZone).getDate()}
                  </span>
                  <span className="cn-event-calendar-agenda-date-label">
                    {`${formats.weekday.format(day.date)}, ${formats.monthDay.format(day.date)}`}
                  </span>
                </div>
                <ul className="cn-event-calendar-agenda-events flex min-w-0 flex-1 flex-col">
                  {day.events.map((event) => {
                    const times = getEventTimes(event, timeZone)
                    return (
                      <li key={calendar.getEventKey(event)} className="flex">
                        <button
                          type="button"
                          data-slot="event-calendar-agenda-event"
                          data-event-id={event.id}
                          data-pending={
                            calendar.pendingIds.has(event.id) || undefined
                          }
                          data-selected={
                            calendar.isEventSelected(event) || undefined
                          }
                          data-grabbed={
                            event.id === grabbed?.event.id || undefined
                          }
                          style={getChipColorStyle(
                            resolveEventColor(event, calendars)
                          )}
                          className="cn-event-calendar-agenda-event flex min-w-0 flex-1 items-center text-start"
                          onClick={(pointer) =>
                            selectEvent(event, pointer.currentTarget)
                          }
                          onContextMenu={() => onEventMenu?.(event)}
                        >
                          <span
                            aria-hidden
                            className="cn-event-calendar-agenda-event-dot shrink-0"
                          />
                          <span className="cn-event-calendar-agenda-event-time shrink-0">
                            {formatEventTimeRange(times, {
                              locale,
                              timeZone,
                              hourCycle: settings.hourCycle,
                              allDayText: labels.allDay,
                            })}
                          </span>
                          <span className="cn-event-calendar-agenda-event-title min-w-0 truncate">
                            {event.title || labels.noTitle}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export { EventCalendarAgenda, type EventCalendarAgendaProps }
