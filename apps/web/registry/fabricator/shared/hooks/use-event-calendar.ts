"use client"

// The Event Calendar's controller: the view, the date, the settings, the
// events (a local list, a controlled list or a range loader), the optimistic
// layer for changes in flight, undo and redo, and the scope question a
// recurring event asks. It knows nothing about FullCalendar or the DOM, so
// every part, on any platform, reads and drives the same object.
import * as React from "react"

import {
  createNextDraft,
  type EventCommands,
  type EventDragItem,
  useEventCommands,
} from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  createItemDraft,
  type EventCalendarChangeEvent,
  type EventCalendarNotice,
  type EventCalendarPanel,
  type EventCalendarScopePrompt,
  type EventEditingOptions,
  type EventNotice,
  type EventStore,
  getLocaleSettings,
  type SaveResult,
  useControllable,
  useEventEditing,
  useEventSettings,
  useEventStore,
  type UseEventStoreOptions,
  useLatest,
  useStoreEvents,
} from "@/registry/bases/__base__/hooks/use-event-store"
import {
  EVENT_CALENDAR_LABELS,
  type EventCalendarLabels,
} from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarBusinessHours,
  type EventCalendarRange,
  type EventCalendarSettings,
  type EventCalendarView,
  formatViewTitle,
  getColumnCount,
  getContinuityBuffer,
  getContinuousRange,
  getContinuousWindow,
  getViewRange,
  isTimeGridView,
  resolveBusinessHours,
  shiftViewDate,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"

type UseEventCalendarOptions<TData = unknown> = UseEventStoreOptions<TData> &
  EventEditingOptions<TData> & {
    /**
     * Events shared with another view, from `useEventStore`. It replaces the
     * list, loader, calendars, change handler and time zone given here.
     */
    store?: EventStore<TData>
    /**
     * What people can do. By id: `false` turns a command off, an object changes
     * part of it, and a new id adds one. A function gets the whole list.
     */
    commands?: EventCommands<TData>
    /** Return `false` to handle opening an event yourself. */
    onEventOpen?: (event: CalendarEvent<TData>) => boolean | void
    onRangeChange?: (details: {
      start: Date
      end: Date
      view: EventCalendarView
    }) => void
    view?: EventCalendarView
    defaultView?: EventCalendarView
    onViewChange?: (view: EventCalendarView) => void
    views?: EventCalendarView[]
    /** Columns in the N-day view: 4, or 3 on a narrow calendar. */
    days?: number
    date?: Date
    defaultDate?: Date
    onDateChange?: (date: Date) => void
    settings?: Partial<EventCalendarSettings>
    defaultSettings?: Partial<EventCalendarSettings>
    onSettingsChange?: (settings: EventCalendarSettings) => void
    /** A BCP 47 tag; the root's when unset, or "en-US". */
    locale?: string
    /** Shades time outside working hours: `true` for Monday to Friday, 9 to 5. */
    businessHours?: EventCalendarBusinessHours | boolean
    /**
     * Day, N days and Week scroll sideways by day, and start on whichever day
     * the scroll stops at. On by default.
     */
    continuous?: boolean
  }

const ALL_VIEWS: EventCalendarView[] = [
  "day",
  "days",
  "week",
  "month",
  "agenda",
]

/** The view a calendar starts in: days when it's narrow, or the week. */
function getFirstView(
  views: readonly EventCalendarView[],
  isCompact: boolean
): EventCalendarView {
  const wanted: EventCalendarView[] = isCompact ? ["days", "day"] : ["week"]
  return wanted.find((view) => views.includes(view)) ?? views[0] ?? "week"
}

function useEventCalendar<TData = unknown>(
  options: UseEventCalendarOptions<TData> = {}
) {
  const { onEventOpen, onRangeChange, views = ALL_VIEWS } = options
  const locale = useLocale(options.locale)
  const labels = useLabels(EVENT_CALENDAR_LABELS, options.labels)
  const ownStore = useEventStore<TData>(options.store ? undefined : options)
  const store = options.store ?? ownStore
  const { timeZone } = store

  // --- Layout ---------------------------------------------------------------

  // Narrow calendars (phones) get three columns and the N-day view by default.
  const [isCompact, setCompact] = React.useState(false)
  const days = options.days ?? (isCompact ? 3 : 4)
  const businessHours = React.useMemo(
    () => resolveBusinessHours(options.businessHours),
    [options.businessHours]
  )

  // --- View and date --------------------------------------------------------

  // Until someone picks a view, a narrow calendar shows N days and a wide
  // one the week.
  const [hasChosenView, setChosenView] = React.useState(
    options.view !== undefined || options.defaultView !== undefined
  )
  const [chosenView, setViewState] = useControllable<EventCalendarView>(
    options.view,
    options.defaultView ?? "week",
    options.onViewChange
  )
  const view = hasChosenView ? chosenView : getFirstView(views, isCompact)
  const setView = React.useCallback(
    (next: EventCalendarView) => {
      setChosenView(true)
      setFreeStart(false)
      setViewState(next)
    },
    [setViewState]
  )

  const [date, setDate] = useControllable<Date>(
    options.date,
    () => options.defaultDate ?? new Date(),
    options.onDateChange
  )

  // --- Settings -------------------------------------------------------------

  const [settings, setSettings] = useEventSettings({
    locale,
    settings: options.settings,
    defaultSettings: options.defaultSettings,
    onSettingsChange: options.onSettingsChange,
  })

  // --- Continuity -----------------------------------------------------------

  // A continuous time grid scrolls by day. A scroll starts it on whichever
  // day it stops at; Today, a picked date or another view line a week up
  // with its first day again.
  const isContinuous = (options.continuous ?? true) && isTimeGridView(view)
  const columns = getColumnCount(view, days, settings.showWeekends)
  const [hasFreeStart, setFreeStart] = React.useState(false)
  const isFree = isContinuous && hasFreeStart
  const continuity = React.useMemo(
    () => ({ showWeekends: settings.showWeekends, timeZone }),
    [settings.showWeekends, timeZone]
  )

  // The range keeps its identity while its days stay the same, so moving
  // the date inside a week reloads and redraws nothing.
  const aligned = getViewRange(view, date, {
    days,
    weekStartsOn: settings.weekStartsOn,
    timeZone,
  })
  const computed = isContinuous
    ? getContinuousRange(isFree ? date : aligned.start, columns, continuity)
    : aligned
  const rangeStart = +computed.start
  const rangeEnd = +computed.end
  const range = React.useMemo<EventCalendarRange>(
    () => ({ start: new Date(rangeStart), end: new Date(rangeEnd) }),
    [rangeEnd, rangeStart]
  )
  const title = React.useMemo(
    () => formatViewTitle(view, range, { locale, timeZone, isCompact }),
    [isCompact, locale, range, timeZone, view]
  )

  const onRangeChangeRef = useLatest(onRangeChange)
  React.useEffect(() => {
    onRangeChangeRef.current?.({ start: range.start, end: range.end, view })
  }, [onRangeChangeRef, range, view])

  // From a free start, a step moves by the columns in view and stays free.
  const step = React.useCallback(
    (direction: 1 | -1) => {
      if (!isFree) {
        setDate(shiftViewDate(view, date, direction, { days, timeZone }))
        return
      }
      const window = getContinuousWindow(date, columns, {
        buffer: columns,
        ...continuity,
      })
      // The window buffers a full step on each side, so the target is in it.
      const target = window.dates[window.first + direction * columns]
      if (!target) throw new RangeError("The step left the continuous window")
      setDate(target)
    },
    [columns, continuity, date, days, isFree, setDate, timeZone, view]
  )
  const next = React.useCallback(() => step(1), [step])
  const previous = React.useCallback(() => step(-1), [step])
  const goTo = React.useCallback(
    (next: Date) => {
      setFreeStart(false)
      setDate(next)
    },
    [setDate]
  )
  const today = React.useCallback(() => goTo(new Date()), [goTo])
  /** Starts a continuous grid on a day, as a sideways scroll does. */
  const setStartDate = React.useCallback(
    (start: Date) => {
      setFreeStart(true)
      setDate(start)
    },
    [setDate]
  )

  // --- Events ---------------------------------------------------------------

  // A period either side is expanded too, so a page swiped in (native) or
  // reached by a quick next already has its events, and a continuous grid
  // has the columns it scrolls into.
  const eventRange = React.useMemo<EventCalendarRange>(() => {
    const length = +range.end - +range.start
    const around = {
      start: new Date(+range.start - length),
      end: new Date(+range.end + length),
    }
    if (!isContinuous) return around
    const window = getContinuousWindow(range.start, columns, {
      buffer: getContinuityBuffer(columns),
      ...continuity,
    })
    return {
      start: window.start < around.start ? window.start : around.start,
      end: window.end > around.end ? window.end : around.end,
    }
  }, [columns, continuity, isContinuous, range])

  const { visibleEvents, isLoading, hasLoadError } = useStoreEvents(store, {
    range,
    eventRange,
  })
  const editing = useEventEditing(store, onEventOpen, options)
  const { setGrabbed } = editing

  /** Picks up something from outside, to place with keys or a tap. */
  const placeItem = (item: EventDragItem<TData>) => {
    if (!store.isEditable) return
    const { start } = createNextDraft(controller)
    const event = createItemDraft(item, {
      start: new Date(start),
      // A month and an agenda have no hours to land on.
      allDay: item.allDay ?? (!isTimeGridView(view) && !item.minutes),
      calendar: controller,
    })
    setGrabbed({ kind: "place", event, preview: event, item })
  }

  const base = {
    // Configuration
    store,
    calendars: store.calendars,
    views,
    days,
    timeZone,
    locale,
    labels,
    settings,
    businessHours,
    isEditable: store.isEditable,
    isCompact,
    createId: store.createId,
    // View
    view,
    date,
    range,
    title,
    /** Whether the time grid scrolls sideways by day (`continuous`). */
    isContinuous,
    /** The day columns a time grid shows. */
    columns,
    setView,
    goTo,
    setStartDate,
    next,
    previous,
    today,
    setCompact,
    setSettings,
    toggleCalendar: store.toggleCalendar,
    // Events
    events: store.events,
    visibleEvents,
    isLoading,
    hasLoadError,
    refetch: store.refetch,
    retry: store.retry,
    pendingIds: store.pendingIds,
    canEdit: store.canEdit,
    // Changes
    createEvent: store.createEvent,
    duplicateEvent: store.duplicateEvent,
    undo: store.undo,
    redo: store.redo,
    canUndo: store.canUndo,
    canRedo: store.canRedo,
    notice: store.notice,
    notices: store.notices,
    dismissNotice: store.dismissNotice,
    claimNotice: store.claimNotice,
    /** One key per event, the same before and after the server names it. */
    getEventKey: store.getEventKey,
    // Panels
    ...editing,
    placeItem,
  }
  const controller = useEventCommands<TData, typeof base>(base, {
    labels,
    commands: options.commands,
  })
  return controller
}

type EventCalendarController<TData = unknown> = ReturnType<
  typeof useEventCalendar<TData>
>

export {
  getLocaleSettings,
  useEventCalendar,
  useEventStore,
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarController,
  type EventCalendarLabels,
  type EventCalendarNotice,
  type EventCalendarPanel,
  type EventCalendarRange,
  type EventCalendarScopePrompt,
  type EventCommands,
  type EventDragItem,
  type EventNotice,
  type EventStore,
  type SaveResult,
  type UseEventStoreOptions,
  type UseEventCalendarOptions,
}
