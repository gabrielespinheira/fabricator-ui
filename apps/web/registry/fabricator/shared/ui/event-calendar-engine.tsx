"use client"

// The Event Calendar's adapter to FullCalendar 7, the only file that imports
// it. It hands FullCalendar the events of the visible range, keeps every
// option and callback stable (FullCalendar treats a new array or function as
// a change), styles every element through the style map's placeholders, and
// turns FullCalendar's drops, resizes, selections and clicks into calls on
// the controller. FullCalendar's own state never wins: a drop reverts there
// and lands through the controller's optimistic layer.
import * as React from "react"
import {
  Calendar as FullCalendar,
  type CalendarApi,
  type CalendarOptions,
  type CalendarRef,
  type DateSelectInfo,
  type DayCellInfo,
  type DayHeaderInfo,
  type DayLaneInfo,
  type EventApi,
  type EventClickInfo,
  type EventDisplayInfo,
  type EventDropInfo,
  type EventInput,
  type EventResizeDoneInfo,
  joinClassNames,
  type MoreLinkInfo,
  type MountInfo,
  type SlotHeaderInfo,
  type SlotLaneInfo,
} from "@fullcalendar/react"
import dayGridPlugin from "@fullcalendar/react/daygrid"
import interactionPlugin from "@fullcalendar/react/interaction"
import timeGridPlugin from "@fullcalendar/react/timegrid"
import { cn } from "cn"
import "@fullcalendar/react/skeleton.css"

import { type EventCalendarController } from "@/registry/bases/__base__/hooks/use-event-calendar"
import { type EventDragItem } from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  type EventDropPlace,
  type EventDropPoint,
  useEventDropTarget,
} from "@/registry/bases/__base__/hooks/use-event-drop"
import { createItemDraft } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type CalendarEvent,
  createEventDraft,
  type EventCalendarColor,
  type EventCalendarRange,
  type EventCalendarView,
  formatEventTime,
  formatEventTimeRange,
  getContinuityBuffer,
  getContinuousWindow,
  getEventTimes,
  isEventCalendarView,
  isTimeGridView,
  overlapsRange,
  parseEventDate,
  resolveEventColor,
  setEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import { useDensity } from "@/registry/bases/__base__/ui/density"
import {
  findEventElement,
  isEventControl,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import {
  EventCalendarEvent,
  type EventCalendarEventVariant,
} from "@/registry/bases/__base__/ui/event-calendar-event"

/** What a chip is drawn from: all `EventCalendarEvent` needs to be the default. */
type EventCalendarRenderEventProps<TData = unknown> = {
  event: CalendarEvent<TData>
  /** The event's own colour, or its calendar's. */
  color: EventCalendarColor
  variant: EventCalendarEventVariant
  timeText: string
  isShort: boolean
  isPast: boolean
  isPending: boolean
  isSelected: boolean
  isDragging: boolean
  isDraft: boolean
  /** Its calendar's name, which a screen reader reads last. */
  calendarName?: string
}

/** What goes over a day's column. */
type EventCalendarDayHeaderProps = {
  /** The day's start in the calendar's time zone. */
  date: Date
  view: EventCalendarView
  isToday: boolean
  /** "Thu", in the calendar's language. */
  weekday: string
  /** The day of the month; none in a month, whose cells number their days. */
  dayNumber?: string
}

/** What goes beside an hour. */
type EventCalendarTimeLabelProps = {
  /** Minutes from midnight. */
  minutes: number
  /** "9 AM", in the calendar's language. */
  text: string
}

type EventCalendarEngineProps<TData = unknown> = {
  calendar: EventCalendarController<TData>
  /** Replaces the chip; `EventCalendarEvent` is there to reuse. */
  renderEvent?: (props: EventCalendarRenderEventProps<TData>) => React.ReactNode
  /** Replaces what's over a day's column: its weekday and number. */
  renderDayHeader?: (props: EventCalendarDayHeaderProps) => React.ReactNode
  /** Replaces the hour beside the grid. */
  renderTimeLabel?: (props: EventCalendarTimeLabelProps) => React.ReactNode
  /** An event shown while it's created, before it's saved. */
  draft?: CalendarEvent<TData>
  /** An event shown where the keyboard is moving it, before it's dropped. */
  preview?: CalendarEvent<TData>
  /** Where a panel opened from the grid should point. */
  onAnchor?: (element: HTMLElement | null) => void
  /** Right-click or long press on an event. */
  onEventMenu?: (
    event: CalendarEvent<TData>,
    point: { x: number; y: number }
  ) => void
  /** FullCalendar options merged last: plugins, a licence key, any hook. */
  fullCalendar?: CalendarOptions
  /** FullCalendar's API, once it mounts. */
  onEngine?: (api: CalendarApi | undefined) => void
  className?: string
}

const plugins = [dayGridPlugin, timeGridPlugin, interactionPlugin]
const CalendarGrid = React.memo(FullCalendar)

// --- Classes -----------------------------------------------------------------
// FullCalendar takes classes as strings or functions, not JSX. The build
// compiles placeholders outside JSX only in a `className: cn(…)` property, so
// each class is read from one; the functions below only pick between them.

const rootClass = { className: cn("cn-event-calendar-grid") }.className
const viewClass = { className: cn("cn-event-calendar-view") }.className
const tableHeaderClass = { className: cn("cn-event-calendar-table-header") }
  .className
const tableBodyClass = { className: cn("cn-event-calendar-table-body") }
  .className
const fillerClass = { className: cn("cn-event-calendar-filler") }.className
const dayHeaderRowClass = { className: cn("cn-event-calendar-day-header-row") }
  .className
const dayRowClass = { className: cn("cn-event-calendar-day-row") }.className

const dayHeaderClass = { className: cn("cn-event-calendar-day-header") }
  .className
const dayHeaderInnerClass = {
  className: cn("cn-event-calendar-day-header-inner"),
}.className
const dayHeaderTodayClass = {
  className: cn("cn-event-calendar-day-header-today"),
}.className
const dayHeaderDividerClass = {
  className: cn("cn-event-calendar-day-header-divider"),
}.className

const dayCellClass = { className: cn("cn-event-calendar-day-cell") }.className
const dayCellTodayClass = { className: cn("cn-event-calendar-day-cell-today") }
  .className
const dayCellOtherClass = { className: cn("cn-event-calendar-day-cell-other") }
  .className
const dayCellDisabledClass = {
  className: cn("cn-event-calendar-day-cell-disabled"),
}.className
const dayCellTopClass = { className: cn("cn-event-calendar-day-cell-top") }
  .className
const dayCellNumberClass = {
  className: cn("cn-event-calendar-day-cell-number"),
}.className
const dayCellNumberTodayClass = {
  className: cn("cn-event-calendar-day-cell-number-today"),
}.className
const dayCellInnerClass = { className: cn("cn-event-calendar-day-cell-inner") }
  .className
const dayCellBottomShortClass = {
  className: cn("cn-event-calendar-day-cell-bottom-short"),
}.className
const dayCellBottomTallClass = {
  className: cn("cn-event-calendar-day-cell-bottom-tall"),
}.className

const dayLaneClass = { className: cn("cn-event-calendar-day-lane") }.className
const dayLaneTodayClass = { className: cn("cn-event-calendar-day-lane-today") }
  .className
const dayLaneInnerClass = { className: cn("cn-event-calendar-day-lane-inner") }
  .className
const slotLaneClass = { className: cn("cn-event-calendar-slot-lane") }.className
const slotLaneMinorClass = {
  className: cn("cn-event-calendar-slot-lane-minor"),
}.className
const slotHeaderClass = { className: cn("cn-event-calendar-slot-header") }
  .className
const slotHeaderInnerClass = {
  className: cn("cn-event-calendar-slot-header-inner"),
}.className
const slotHeaderFirstClass = {
  className: cn("cn-event-calendar-slot-header-first"),
}.className
const slotHeaderDividerClass = {
  className: cn("cn-event-calendar-slot-header-divider"),
}.className
const allDayHeaderClass = { className: cn("cn-event-calendar-all-day-header") }
  .className
const allDayHeaderInnerClass = {
  className: cn("cn-event-calendar-all-day-header-inner"),
}.className
const allDayDividerClass = {
  className: cn("cn-event-calendar-all-day-divider"),
}.className

const eventClass = { className: cn("cn-event-calendar-fc-event") }.className
const eventInnerClass = { className: cn("cn-event-calendar-fc-event-inner") }
  .className
const columnEventClass = { className: cn("cn-event-calendar-fc-column-event") }
  .className
const rowEventClass = { className: cn("cn-event-calendar-fc-row-event") }
  .className
const listItemEventClass = {
  className: cn("cn-event-calendar-fc-list-item-event"),
}.className
const resizerStartClass = {
  className: cn("cn-event-calendar-fc-resizer-start"),
}.className
const resizerEndClass = { className: cn("cn-event-calendar-fc-resizer-end") }
  .className
const columnResizerStartClass = {
  className: cn("cn-event-calendar-fc-column-resizer-start"),
}.className
const columnResizerEndClass = {
  className: cn("cn-event-calendar-fc-column-resizer-end"),
}.className

const moreLinkClass = { className: cn("cn-event-calendar-more-link") }.className
const moreLinkInnerClass = {
  className: cn("cn-event-calendar-more-link-inner"),
}.className
const columnMoreLinkClass = {
  className: cn("cn-event-calendar-column-more-link"),
}.className
const columnMoreLinkInnerClass = {
  className: cn("cn-event-calendar-column-more-link-inner"),
}.className
const popoverClass = { className: cn("cn-event-calendar-popover") }.className
const popoverCloseClass = { className: cn("cn-event-calendar-popover-close") }
  .className
const nowLineClass = { className: cn("cn-event-calendar-now-line") }.className
const nowDotClass = { className: cn("cn-event-calendar-now-dot") }.className
const highlightClass = { className: cn("cn-event-calendar-highlight") }
  .className
const nonBusinessClass = { className: cn("cn-event-calendar-non-business") }
  .className
const navLinkClass = { className: cn("cn-event-calendar-nav-link") }.className
const weekNumberClass = { className: cn("cn-event-calendar-week-number") }
  .className
const weekNumberHeaderClass = {
  className: cn("cn-event-calendar-week-number-header"),
}.className
const weekNumberHeaderInnerClass = {
  className: cn("cn-event-calendar-week-number-header-inner"),
}.className

const pick = (...classes: (string | false | undefined)[]) =>
  joinClassNames(...classes.filter((value): value is string => Boolean(value)))

// --- Views -------------------------------------------------------------------

// Slot heights per density, in pixels per half hour: the --density-36 step,
// mirrored here because FullCalendar takes a number (68, 72 and 76 an hour).
// React Native draws the same hour from the token.
const SLOT_HEIGHTS = { compact: 34, default: 36, spacious: 38 } as const

// A continuous grid is one time grid over every column it draws: those in
// view and the ones either side it scrolls into.
const CONTINUOUS_VIEW = "continuous"

function getViews(
  days: number,
  continuousDays: number
): CalendarOptions["views"] {
  return {
    [CONTINUOUS_VIEW]: {
      type: "timeGrid",
      duration: { days: Math.max(continuousDays, 1) },
    },
    day: { type: "timeGrid", duration: { days: 1 } },
    days: { type: "timeGrid", duration: { days } },
    week: { type: "timeGrid", duration: { weeks: 1 } },
    month: { type: "dayGrid", duration: { months: 1 }, fixedWeekCount: false },
    timeGrid: {
      dayHeaderFormat: { weekday: "short", day: "numeric" },
      dayCellBottomClass: dayCellBottomTallClass,
    },
    dayGrid: {
      dayHeaderFormat: { weekday: "short" },
      dayCellBottomClass: dayCellBottomShortClass,
    },
  }
}

function getDayCellClass(info: DayCellInfo) {
  return pick(
    dayCellClass,
    info.isToday && dayCellTodayClass,
    info.isOther && dayCellOtherClass,
    info.isDisabled && dayCellDisabledClass
  )
}

function getVariant(info: EventDisplayInfo): EventCalendarEventVariant {
  if (info.event.allDay) return "row"
  const type = info.view.type
  if (type === "month") {
    const event = readEvent(info.event)
    const times = event ? getEventTimes(event) : undefined
    const isMultiDay =
      times !== undefined && +times.end - +times.start >= 24 * 60 * 60 * 1000
    return isMultiDay ? "row" : "dot"
  }
  return "block"
}

type EventExtras<TData> = {
  event: CalendarEvent<TData>
  isDraft?: boolean
}

function readEvent<TData>(event: EventApi) {
  // FullCalendar types extendedProps loosely; they hold what toInput put.
  const extras: Partial<EventExtras<TData>> = event.extendedProps
  return extras.event
}

// --- Context for chips -------------------------------------------------------

// Only what a chip shows, so a change elsewhere in the controller doesn't
// redraw every event.
type ChipContextValue<TData> = Pick<
  EventCalendarController<TData>,
  "calendars" | "isEventSelected" | "locale" | "pendingIds" | "timeZone"
> & {
  hourCycle: EventCalendarController<TData>["settings"]["hourCycle"]
  /** The time text of an all-day event. */
  allDayText: string
  renderEvent?: EventCalendarEngineProps<TData>["renderEvent"]
}

const ChipContext = React.createContext<ChipContextValue<unknown> | null>(null)

// FullCalendar stacks overlapping events by an inline z-index on each one's
// wrapper. A selected event comes to the front while it's selected.
function liftHarness(chip: HTMLElement | null) {
  let harness = chip?.parentElement
  while (harness && !harness.style.zIndex) harness = harness.parentElement
  if (!harness) return
  const element = harness
  const previous = element.style.zIndex
  element.style.setProperty("z-index", "30", "important")
  return () => {
    element.style.zIndex = previous
  }
}

/** FullCalendar opens an event on Space and Enter, wherever the focus is in it. */
function keepControlKeys(keyboard: React.KeyboardEvent) {
  if (keyboard.key !== " " && keyboard.key !== "Enter") return
  if (isEventControl(keyboard.target)) keyboard.stopPropagation()
}

function EventContent<TData>({ info }: { info: EventDisplayInfo }) {
  const context = React.useContext(
    ChipContext
  ) as ChipContextValue<TData> | null
  const extras: Partial<EventExtras<TData>> = info.event.extendedProps
  const event = extras.event
  if (!context || !event) return null
  const { renderEvent } = context
  const variant = getVariant(info)
  const times = getEventTimes(event, context.timeZone)
  const formatOptions = {
    locale: context.locale,
    timeZone: context.timeZone,
    hourCycle: context.hourCycle,
    allDayText: context.allDayText,
  }
  const timeText =
    variant === "row"
      ? ""
      : variant === "dot"
        ? formatEventTime(times.start, formatOptions)
        : formatEventTimeRange(times, formatOptions)
  const props: EventCalendarRenderEventProps<TData> = {
    event,
    color: resolveEventColor(event, context.calendars),
    calendarName: context.calendars.find((item) => item.id === event.calendarId)
      ?.name,
    variant,
    timeText,
    isShort: info.isShort,
    // A draft, or an event in hand, reads as current wherever it sits.
    isPast:
      info.isPast &&
      !extras.isDraft &&
      !info.isSelected &&
      !info.isDragging &&
      !info.isMirror,
    isPending: context.pendingIds.has(event.id),
    isSelected:
      info.isSelected || (!extras.isDraft && context.isEventSelected(event)),
    isDragging: info.isDragging || info.isMirror,
    isDraft: extras.isDraft ?? false,
  }
  if (renderEvent) {
    // The menu, the keys and the panels find an app's own chip by this.
    return (
      <span
        data-slot="event-calendar-event-content"
        data-event-id={event.id}
        ref={props.isSelected ? liftHarness : undefined}
        className="contents *:data-[slot=event-calendar-event]:size-full"
        onKeyDown={keepControlKeys}
      >
        {renderEvent(props)}
      </span>
    )
  }
  return (
    <EventCalendarEvent
      {...props}
      ref={props.isSelected ? liftHarness : undefined}
      className="size-full"
    />
  )
}

function renderEventContent(info: EventDisplayInfo) {
  return <EventContent info={info} />
}

type WeekdayFormats = {
  short: Intl.DateTimeFormat
  narrow: Intl.DateTimeFormat
  monthAndYear: Intl.DateTimeFormat
}

// The weekday, short and narrow, with the date beside it; a header narrower
// than both (a week on a phone) stacks them, and narrower still shows the
// narrow weekday. Container queries read the header's real width, which a
// continuous grid's FullCalendar can't: it counts every column it draws.
// FullCalendar hands over the day as UTC wall time.
function renderDayHeader(info: DayHeaderInfo, formats: WeekdayFormats) {
  const isTimeGrid = info.view.type !== "month"
  return (
    <span
      data-slot="event-calendar-day-header-content"
      className="cn-event-calendar-day-header-content flex"
    >
      <span
        data-slot="event-calendar-day-header-weekday"
        className="cn-event-calendar-day-header-weekday"
      >
        <span className="@max-[3rem]:hidden">
          {formats.short.format(info.date)}
        </span>
        <span aria-hidden className="hidden @max-[3rem]:inline">
          {formats.narrow.format(info.date)}
        </span>
      </span>
      {isTimeGrid && info.dayNumberText ? (
        <span
          data-slot="event-calendar-day-header-number"
          data-today={info.isToday || undefined}
          className="cn-event-calendar-day-header-number"
        >
          {info.dayNumberText}
        </span>
      ) : null}
      {isTimeGrid && info.hasNavLink ? (
        <span className="sr-only">
          {formats.monthAndYear.format(info.date)}
        </span>
      ) : null}
    </span>
  )
}

// A time grid has no room for "3 more" beside its events.
function isMoreLinkShort(info: MoreLinkInfo) {
  const type = info.view.type
  return (
    info.isNarrow ||
    type === CONTINUOUS_VIEW ||
    (isEventCalendarView(type) && isTimeGridView(type))
  )
}

/** The day FullCalendar hands over as UTC wall time: "YYYY-MM-DD". */
const toDayKey = (date: Date) => date.toISOString().slice(0, 10)

// --- The engine --------------------------------------------------------------

// Events keep their input objects while unchanged, so FullCalendar and the
// memoized chips skip them. Keyed by the event object, so an edit (a new
// object) makes a new input and the old one is collected.
const eventInputs = new WeakMap<object, EventInput>()

const DAY = 24 * 60 * 60 * 1000

// --- Continuity ----------------------------------------------------------------
//
// FullCalendar's own sideways scrolling (dayMinWidth) needs its paid
// scrollgrid plugin, so a continuous grid slides its columns itself. The
// grid draws a buffer of days either side; the three rows of columns (day
// headers, the all-day row, the lanes) are widened to one column per day and
// translated together, while the time gutter, opaque and
// above them, stays put. FullCalendar finds hits from the elements' real
// rectangles, so dragging and selecting still land on the right day.

// FullCalendar's structure sizes these rows with !important flex rules, so
// the widths here are important too; inline, they win.
const COLUMN_ROW_STYLE = [
  ["flex-grow", "0"],
  ["flex-shrink", "0"],
  [
    "flex-basis",
    "calc(var(--event-calendar-column) * var(--event-calendar-total))",
  ],
  ["width", "calc(var(--event-calendar-column) * var(--event-calendar-total))"],
  [
    "transform",
    "translateX(calc(var(--event-calendar-column) * var(--event-calendar-first) * -1))",
  ],
  // A moved row is a stacking context of its own: lifted, so the events in
  // it stay above the hour lines and take the pointer.
  ["position", "relative"],
  ["z-index", "1"],
] as const

type ColumnRow = "header" | "all-day" | "lanes"

/** Widens and moves a row of columns; once per row element. */
function holdColumns(row: HTMLElement, kind: ColumnRow) {
  if (row.dataset.columns) return
  row.dataset.columns = kind
  for (const [property, value] of COLUMN_ROW_STYLE) {
    row.style.setProperty(property, value, "important")
  }
  // The gutter and divider before the columns keep their width beside them,
  // and cover the columns that slide under them.
  for (
    let before = row.previousElementSibling;
    before instanceof HTMLElement;
    before = before.previousElementSibling
  ) {
    before.style.setProperty("flex-shrink", "0", "important")
    before.style.setProperty("position", "relative")
    before.style.setProperty("z-index", "2")
    before.style.setProperty(
      "background-color",
      "var(--event-calendar-surface)"
    )
  }
}

/** FullCalendar mounts extra headers so they can slide into view. */
function setHeaderInert(
  header: HTMLElement,
  range: EventCalendarRange,
  timeZone?: string
) {
  const date = header.dataset.date
  if (!date) return
  const start = parseEventDate(date, timeZone)
  header.inert = start < range.start || start >= range.end
}

// A scroll that stops for this long settles on the nearest day.
const WHEEL_SETTLE = 120
const SNAP_MS = 260
// A touch drag counts as sideways past this many pixels.
const PAN_SLOP = 8

const easeOut = (t: number) => 1 - (1 - t) ** 3

type ContinuityOptions = {
  engineRef: React.RefObject<HTMLDivElement | null>
  isEnabled: boolean
  columns: number
  buffer: number
  /** Moves the grid's start by a number of columns once a scroll settles. */
  onMove: (columns: number) => void
}

/**
 * Sideways scrolling for a continuous grid: a trackpad, Shift and the wheel,
 * or a touch drag move the columns live, and on release they glide to the
 * nearest day. Only the three rows get a transform update; the grid re-renders only
 * when it settles on a new start, or when a long scroll nears the buffer's
 * edge.
 */
function useContinuity({
  engineRef,
  isEnabled,
  columns,
  buffer,
  onMove,
}: ContinuityOptions) {
  const state = React.useRef<{
    offset: number
    column: number
    frame: number
    idle: number
    // The offset to show once the grid redraws on its new start.
    pending: number | undefined
  }>({ offset: 0, column: 0, frame: 0, idle: 0, pending: undefined })
  const rows = React.useRef<Partial<Record<ColumnRow, HTMLElement>>>({})

  const onMoveRef = React.useRef(onMove)
  React.useLayoutEffect(() => {
    onMoveRef.current = onMove
  })

  const setOffset = React.useCallback((offset: number) => {
    if (state.current.offset === offset) return
    state.current.offset = offset
    // An inherited variable invalidates the style of every event on every
    // frame, even though only the three column rows need the new offset.
    const translate = offset === 0 ? "" : `${offset}px`
    for (const row of Object.values(rows.current)) {
      row.style.translate = translate
    }
  }, [])

  const registerColumns = React.useCallback(
    (row: HTMLElement | null, kind: ColumnRow) => {
      if (!row || rows.current[kind] === row) return
      rows.current[kind] = row
      holdColumns(row, kind)
      if (state.current.offset !== 0)
        row.style.translate = `${state.current.offset}px`
    },
    []
  )

  /** Columns moved by an offset: positive is later days. */
  const toColumns = (offset: number) =>
    state.current.column > 0 ? Math.round(-offset / state.current.column) : 0

  const commit = React.useCallback((moved: number) => {
    if (moved === 0) return
    state.current.pending = state.current.offset + moved * state.current.column
    onMoveRef.current(moved)
  }, [])

  const glide = React.useCallback(
    (target: number) => {
      const current = state.current
      cancelAnimationFrame(current.frame)
      const from = current.offset
      if (isMotionReduced() || Math.abs(target - from) < 1) {
        setOffset(target)
        commit(toColumns(target))
        return
      }
      const started = performance.now()
      const tick = (now: number) => {
        const progress = Math.min((now - started) / SNAP_MS, 1)
        setOffset(from + (target - from) * easeOut(progress))
        if (progress < 1) {
          current.frame = requestAnimationFrame(tick)
          return
        }
        commit(toColumns(target))
      }
      current.frame = requestAnimationFrame(tick)
    },
    [commit, setOffset]
  )

  const settle = React.useCallback(
    (velocity = 0) => {
      const { offset, column } = state.current
      if (column <= 0) return
      // A fling carries on for a moment before it snaps.
      const projected = offset + velocity * 180
      const limit = buffer * column
      const target = Math.max(
        -limit,
        Math.min(limit, Math.round(projected / column) * column)
      )
      glide(target)
    },
    [buffer, glide]
  )

  /** Follows a scroll, and moves the start once it nears the buffer's edge. */
  const scrollBy = React.useCallback(
    (delta: number) => {
      const { column } = state.current
      if (column <= 0 || state.current.pending !== undefined) return
      cancelAnimationFrame(state.current.frame)
      const limit = buffer * column
      const offset = Math.max(
        -limit,
        Math.min(limit, state.current.offset - delta)
      )
      setOffset(offset)
      if (Math.abs(offset) > limit - column) commit(toColumns(offset))
    },
    [buffer, commit, setOffset]
  )

  // The column width follows the grid's.
  const measure = React.useCallback(() => {
    const engine = engineRef.current
    const lanes = rows.current.lanes
    const row = lanes?.parentElement
    if (!engine || !lanes || !row) return
    const column = (row.clientWidth - lanes.offsetLeft) / columns
    if (column <= 0 || column === state.current.column) return
    state.current.column = column
    engine.style.setProperty("--event-calendar-column", `${column}px`)
  }, [columns, engineRef])

  React.useLayoutEffect(() => {
    const engine = engineRef.current
    if (!engine || !isEnabled) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(engine)
    return () => observer.disconnect()
  }, [engineRef, isEnabled, measure])

  // Trackpads and Shift with the wheel.
  React.useEffect(() => {
    const engine = engineRef.current
    if (!engine || !isEnabled) return
    const current = state.current
    const handleWheel = (wheel: WheelEvent) => {
      const isSideways =
        wheel.shiftKey || Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)
      if (!isSideways) return
      const delta =
        (wheel.deltaX || (wheel.shiftKey ? wheel.deltaY : 0)) *
        (wheel.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1)
      if (delta === 0) return
      // Holds the browser's swipe back and forward through history.
      wheel.preventDefault()
      scrollBy(delta)
      window.clearTimeout(current.idle)
      current.idle = window.setTimeout(() => settle(), WHEEL_SETTLE)
    }
    engine.addEventListener("wheel", handleWheel, { passive: false })
    return () => {
      engine.removeEventListener("wheel", handleWheel)
      window.clearTimeout(current.idle)
      cancelAnimationFrame(current.frame)
    }
  }, [engineRef, isEnabled, scrollBy, settle])

  // Touch: a sideways drag pans; up and down stays the browser's scroll.
  React.useEffect(() => {
    const engine = engineRef.current
    if (!engine || !isEnabled) return
    let pan:
      | {
          id: number
          x: number
          y: number
          isPanning: boolean
          at: number
          velocity: number
        }
      | undefined
    const handleDown = (pointer: PointerEvent) => {
      if (pointer.pointerType === "mouse") return
      pan = {
        id: pointer.pointerId,
        x: pointer.clientX,
        y: pointer.clientY,
        isPanning: false,
        at: pointer.timeStamp,
        velocity: 0,
      }
    }
    const handleMove = (pointer: PointerEvent) => {
      if (!pan || pointer.pointerId !== pan.id) return
      const dx = pointer.clientX - pan.x
      const dy = pointer.clientY - pan.y
      if (!pan.isPanning) {
        if (Math.abs(dx) < PAN_SLOP || Math.abs(dx) < Math.abs(dy)) return
        pan.isPanning = true
      }
      const elapsed = Math.max(pointer.timeStamp - pan.at, 1)
      pan.velocity = dx / elapsed
      pan.x = pointer.clientX
      pan.y = pointer.clientY
      pan.at = pointer.timeStamp
      scrollBy(-dx)
    }
    const handleUp = (pointer: PointerEvent) => {
      if (!pan || pointer.pointerId !== pan.id) return
      if (pan.isPanning) settle(pan.velocity)
      pan = undefined
    }
    engine.addEventListener("pointerdown", handleDown)
    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", handleUp)
    window.addEventListener("pointercancel", handleUp)
    return () => {
      engine.removeEventListener("pointerdown", handleDown)
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", handleUp)
      window.removeEventListener("pointercancel", handleUp)
    }
  }, [engineRef, isEnabled, scrollBy, settle])

  /**
   * FullCalendar mounts the new start's columns in its commit, before the
   * frame is painted: the moment to swap the scroll offset for the new
   * start, so the days on screen stay where they were.
   */
  const handleColumnsMount = React.useCallback(() => {
    const { pending } = state.current
    if (pending === undefined) return
    state.current.pending = undefined
    setOffset(pending)
    measure()
  }, [measure, setOffset])

  // Leaving continuity, or a new start from elsewhere, drops any offset.
  React.useLayoutEffect(() => {
    if (isEnabled) return
    state.current.pending = undefined
    setOffset(0)
    rows.current = {}
  }, [isEnabled, setOffset])

  return { handleColumnsMount, registerColumns }
}

// --- Drag to create ------------------------------------------------------------
//
// In a time grid the engine draws the event being dragged out itself, on one
// element that stays in the page: a drag only moves it and changes its text.
// FullCalendar's own selection adds and removes its highlight on every move,
// and in a page with many :has() rules each of those restyles the document.
// The all-day row, month cells and touch (a long press) keep FullCalendar's.

const AUTO_SCROLL_EDGE = 32
const AUTO_SCROLL_SPEED = 12
// A press that moves less than this is a click: an event of the default length.
const CLICK_SLOP = 4

type CreatePreviewState = {
  /** Where the event sits in the engine, in pixels. */
  x: number
  y: number
  width: number
  height: number
  /** The part outside the time grid's scroll area, cut off. */
  clipTop: number
  clipBottom: number
  event: CalendarEvent
}

type CreatePreviewHandle = {
  show: (state: CreatePreviewState | undefined) => void
}

const HIDDEN_PREVIEW: CalendarEvent = {
  id: "event-calendar-create-preview",
  title: "",
  start: "2000-01-01T00:00:00",
  end: "2000-01-01T00:30:00",
}

/**
 * The event being dragged out, drawn as its draft will be. Always mounted,
 * hidden between drags, so a drag never adds or removes elements.
 */
function CreatePreview({
  handleRef,
}: {
  handleRef: React.RefObject<CreatePreviewHandle | null>
}) {
  const [state, setState] = React.useState<CreatePreviewState>()
  React.useImperativeHandle(handleRef, () => ({ show: setState }), [])
  const context = React.useContext(ChipContext)
  const event = state?.event ?? HIDDEN_PREVIEW
  const timeText = context
    ? formatEventTimeRange(getEventTimes(event, context.timeZone), {
        locale: context.locale,
        timeZone: context.timeZone,
        hourCycle: context.hourCycle,
        allDayText: context.allDayText,
      })
    : ""
  return (
    <div
      data-slot="event-calendar-create-preview"
      aria-hidden
      className="cn-event-calendar-create-preview pointer-events-none absolute top-0 left-0"
      style={{
        display: state ? undefined : "none",
        width: state?.width,
        height: state?.height,
        transform: state ? `translate(${state.x}px, ${state.y}px)` : undefined,
        clipPath: state
          ? `inset(${state.clipTop}px 0 ${state.clipBottom}px 0)`
          : undefined,
      }}
    >
      <EventCalendarEvent
        event={event}
        color={context ? resolveEventColor(event, context.calendars) : "blue"}
        variant="block"
        timeText={timeText}
        isShort={(state?.height ?? 0) < 36}
        isDraft
        // Not an event on the grid: nothing that looks for events finds it.
        data-slot={undefined}
        data-event-id={undefined}
        className="size-full"
      />
    </div>
  )
}

type CreateDrag = {
  lane: HTMLElement
  day: string
  scroller: HTMLElement | null
  anchor: number
  current: number
  pointerY: number
  startX: number
  startY: number
  hasMoved: boolean
  frame: number
}

/** The calendar day after a "YYYY-MM-DD". */
function nextDay(day: string) {
  const next = new Date(`${day}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

/** A wall time on a day: "YYYY-MM-DDTHH:mm:ss", midnight after as the next day. */
function wallTimeOn(day: string, minutes: number) {
  return minutes >= 1440
    ? `${nextDay(day)}T00:00:00`
    : `${day}T${toClock(minutes)}`
}

const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`

function findScroller(element: HTMLElement) {
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    if (parent.scrollHeight > parent.clientHeight + 1) {
      const overflow = getComputedStyle(parent).overflowY
      if (overflow === "auto" || overflow === "scroll") return parent
    }
  }
  return null
}

// Frames FullCalendar gets to settle before the grid shows as it is.
const SETTLE_FRAMES = 10
// Room left around an event the grid scrolls to.
const SIGHT_MARGIN = 8

/** Keeps what the keys carry in sight: it may start, or go, past the fold. */
function useHeldInSight(
  engineRef: React.RefObject<HTMLDivElement | null>,
  held: CalendarEvent | undefined
) {
  React.useEffect(() => {
    if (!held) return
    let count = 0
    let frame = requestAnimationFrame(function show() {
      const chip = findEventElement(engineRef.current, held.id)
      const box = chip?.getBoundingClientRect()
      count += 1
      // FullCalendar gives a new event its place a few frames later.
      if (
        !chip ||
        !box?.height ||
        getComputedStyle(chip).visibility === "hidden"
      ) {
        if (count < SETTLE_FRAMES) frame = requestAnimationFrame(show)
        return
      }
      const scroller = findScroller(chip)
      if (!scroller) return
      const view = scroller.getBoundingClientRect()
      const above = view.top + SIGHT_MARGIN - box.top
      const below = box.bottom - (view.bottom - SIGHT_MARGIN)
      if (above > 0) scroller.scrollTop -= above
      // A long event shows its start.
      else if (below > 0) scroller.scrollTop += Math.min(below, -above)
    })
    return () => cancelAnimationFrame(frame)
  }, [engineRef, held])
}

/**
 * FullCalendar lays itself out over its first frames: the hours from midnight
 * under an empty all-day row, then the scroll to the working day and the row at
 * its events' height. The grid stays out of sight until two frames agree, so it
 * opens in place instead of jumping there.
 */
function useSettledGrid(engineRef: React.RefObject<HTMLDivElement | null>) {
  React.useLayoutEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    let frame = 0
    let count = 0
    let previous: string | undefined
    const settle = () => {
      const lane = engine.querySelector<HTMLElement>(
        "[data-event-calendar-day]"
      )
      const scroller = lane && findScroller(lane)
      // FullCalendar hides an event until it has a place for it.
      const unplaced = engine.querySelectorAll(
        '[role="listitem"][style*="visibility: hidden"]'
      ).length
      const layout = `${unplaced} ${scroller?.clientHeight} ${scroller?.scrollTop}`
      count += 1
      if (layout === previous || count === SETTLE_FRAMES) {
        engine.style.visibility = ""
        return
      }
      previous = layout
      frame = requestAnimationFrame(settle)
    }
    engine.style.visibility = "hidden"
    frame = requestAnimationFrame(settle)
    return () => {
      cancelAnimationFrame(frame)
      engine.style.visibility = ""
    }
  }, [engineRef])
}

type DragCreateOptions = {
  engineRef: React.RefObject<HTMLDivElement | null>
  previewRef: React.RefObject<CreatePreviewHandle | null>
  isEnabled: boolean
  snapMinutes: number
  eventMinutes: number
  timeZone?: string
  calendarId?: string
  onCreate: (start: Date, end: Date) => void
}

function useDragCreate({
  engineRef,
  previewRef,
  isEnabled,
  snapMinutes,
  eventMinutes,
  timeZone,
  calendarId,
  onCreate,
}: DragCreateOptions) {
  const latest = React.useRef({
    snapMinutes,
    eventMinutes,
    timeZone,
    calendarId,
    onCreate,
  })
  React.useLayoutEffect(() => {
    latest.current = {
      snapMinutes,
      eventMinutes,
      timeZone,
      calendarId,
      onCreate,
    }
  })

  React.useEffect(() => {
    const engine = engineRef.current
    if (!engine || !isEnabled) return
    let drag: CreateDrag | undefined

    // Minutes into the day at a point, clamped to the day.
    const minutesAt = (lane: HTMLElement, clientY: number) => {
      const rect = lane.getBoundingClientRect()
      return Math.max(
        0,
        Math.min(1439, ((clientY - rect.top) / rect.height) * 1440)
      )
    }

    const rangeOf = (current: CreateDrag) => {
      const snap = latest.current.snapMinutes
      const from = Math.floor(Math.min(current.anchor, current.current) / snap)
      const to = Math.floor(Math.max(current.anchor, current.current) / snap)
      return { start: from * snap, end: Math.min((to + 1) * snap, 1440) }
    }

    const draw = (current: CreateDrag) => {
      const { start, end } = rangeOf(current)
      const engineRect = engine.getBoundingClientRect()
      const laneRect = current.lane.getBoundingClientRect()
      const top = laneRect.top + (start / 1440) * laneRect.height
      const height = ((end - start) / 1440) * laneRect.height
      const view = current.scroller?.getBoundingClientRect()
      const { calendarId: id } = latest.current
      previewRef.current?.show({
        x: laneRect.left - engineRect.left,
        y: top - engineRect.top,
        width: laneRect.width,
        height,
        clipTop: view ? Math.max(0, view.top - top) : 0,
        clipBottom: view ? Math.max(0, top + height - view.bottom) : 0,
        event: {
          id: HIDDEN_PREVIEW.id,
          title: "",
          start: wallTimeOn(current.day, start),
          end: wallTimeOn(current.day, end),
          calendarId: id,
        },
      })
    }

    // Near the top or bottom of the scroll area, the hours scroll under the
    // pointer, as FullCalendar's selection does.
    const autoScroll = () => {
      if (!drag?.scroller) return
      const view = drag.scroller.getBoundingClientRect()
      const step =
        drag.pointerY < view.top + AUTO_SCROLL_EDGE
          ? -AUTO_SCROLL_SPEED
          : drag.pointerY > view.bottom - AUTO_SCROLL_EDGE
            ? AUTO_SCROLL_SPEED
            : 0
      if (step === 0) {
        drag.frame = 0
        return
      }
      drag.scroller.scrollTop += step
      drag.current = minutesAt(drag.lane, drag.pointerY)
      draw(drag)
      drag.frame = requestAnimationFrame(autoScroll)
    }

    const end = () => {
      if (drag) cancelAnimationFrame(drag.frame)
      drag = undefined
      previewRef.current?.show(undefined)
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", handleUp)
      window.removeEventListener("keydown", handleKey, true)
    }

    const handleMove = (pointer: PointerEvent) => {
      if (!drag) return
      drag.pointerY = pointer.clientY
      if (
        !drag.hasMoved &&
        Math.hypot(
          pointer.clientX - drag.startX,
          pointer.clientY - drag.startY
        ) < CLICK_SLOP
      ) {
        return
      }
      drag.hasMoved = true
      const next = minutesAt(drag.lane, pointer.clientY)
      const before = rangeOf(drag)
      drag.current = next
      const after = rangeOf(drag)
      if (before.start !== after.start || before.end !== after.end) draw(drag)
      if (!drag.frame) drag.frame = requestAnimationFrame(autoScroll)
    }

    const handleUp = () => {
      const current = drag
      end()
      if (!current) return
      const { timeZone: zone, eventMinutes: length } = latest.current
      const range = rangeOf(current)
      const start = parseEventDate(wallTimeOn(current.day, range.start), zone)
      // A click gives the default length.
      const finish = current.hasMoved
        ? parseEventDate(wallTimeOn(current.day, range.end), zone)
        : new Date(+start + length * 60000)
      latest.current.onCreate(start, finish)
    }

    const handleKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return
      key.stopPropagation()
      end()
    }

    const handleDown = (pointer: PointerEvent) => {
      if (pointer.button !== 0 || pointer.pointerType === "touch") return
      const target = pointer.target
      if (!(target instanceof Element)) return
      // Events, their handles, links and buttons keep their own gestures.
      if (
        target.closest('[data-event-id], a, button, [role="button"], input')
      ) {
        return
      }
      const lane = [
        ...engine.querySelectorAll<HTMLElement>("[data-event-calendar-day]"),
      ].find((candidate) => {
        const rect = candidate.getBoundingClientRect()
        return (
          pointer.clientX >= rect.left &&
          pointer.clientX < rect.right &&
          pointer.clientY >= rect.top &&
          pointer.clientY < rect.bottom
        )
      })
      const day = lane?.dataset.eventCalendarDay
      if (!lane || !day) return
      const scroller = findScroller(lane)
      const view = scroller?.getBoundingClientRect()
      if (
        view &&
        (pointer.clientY < view.top || pointer.clientY >= view.bottom)
      ) {
        return
      }
      // The press is ours: FullCalendar doesn't start its selection.
      pointer.stopPropagation()
      pointer.preventDefault()
      const at = minutesAt(lane, pointer.clientY)
      drag = {
        lane,
        day,
        scroller,
        anchor: at,
        current: at,
        pointerY: pointer.clientY,
        startX: pointer.clientX,
        startY: pointer.clientY,
        hasMoved: false,
        frame: 0,
      }
      draw(drag)
      window.addEventListener("pointermove", handleMove)
      window.addEventListener("pointerup", handleUp)
      window.addEventListener("keydown", handleKey, true)
    }

    engine.addEventListener("pointerdown", handleDown, true)
    return () => {
      engine.removeEventListener("pointerdown", handleDown, true)
      end()
    }
  }, [engineRef, isEnabled, previewRef])
}

// Where the item of a timed drop on a month's cell starts: nine o'clock.
const MONTH_DROP_MINUTES = 9 * 60

/** The one day element of a set under a point. */
function findDayAt(
  engine: HTMLElement,
  selector: string,
  { x, y }: EventDropPoint
) {
  return [...engine.querySelectorAll<HTMLElement>(selector)].find((element) => {
    const rect = element.getBoundingClientRect()
    return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
  })
}

/** The day and time under a point of the grid, or nothing outside its days. */
function getDropPlace(
  engine: HTMLElement,
  item: EventDragItem,
  point: EventDropPoint,
  {
    range,
    settings,
    timeZone,
  }: Pick<EventCalendarController, "range" | "settings" | "timeZone">
): EventDropPlace | undefined {
  // Days beside the ones in view are drawn for scrolling, under the hours.
  const isInView = (day: string) => {
    const start = parseEventDate(day, timeZone)
    return start >= range.start && start < range.end
  }
  // The all-day row covers the hours scrolled under it, so it goes first.
  const cell = findDayAt(engine, "[data-event-calendar-date]", point)
  const cellDay = cell?.dataset.eventCalendarDate
  if (cell && cellDay) {
    const isMonth = cell.dataset.month !== undefined
    if (!isMonth && !isInView(cellDay)) return undefined
    const allDay = !isMonth || (item.allDay ?? !item.minutes)
    return {
      allDay,
      start: parseEventDate(
        allDay ? cellDay : wallTimeOn(cellDay, MONTH_DROP_MINUTES),
        timeZone
      ),
    }
  }
  const lane = findDayAt(engine, "[data-event-calendar-day]", point)
  const day = lane?.dataset.eventCalendarDay
  if (!lane || !day || !isInView(day)) return undefined
  const view = findScroller(lane)?.getBoundingClientRect()
  if (view && (point.y < view.top || point.y >= view.bottom)) return undefined
  const rect = lane.getBoundingClientRect()
  const minutes = ((point.y - rect.top) / rect.height) * 1440
  const snap = settings.slotMinutes
  return {
    allDay: false,
    start: parseEventDate(
      wallTimeOn(day, Math.max(0, Math.floor(minutes / snap) * snap)),
      timeZone
    ),
  }
}

/** The same array while it holds the same items: a new one redraws the grid. */
function createItemKeeper<Item>() {
  let kept: Item[] = []
  return (next: Item[]) => {
    const isSame =
      kept.length === next.length &&
      kept.every((item, index) => item === next[index])
    if (!isSame) kept = next
    return kept
  }
}

function EventCalendarEngine<TData>({
  calendar,
  renderEvent,
  renderDayHeader: renderOwnDayHeader,
  renderTimeLabel,
  draft: newDraft,
  preview,
  onAnchor,
  onEventMenu,
  fullCalendar,
  onEngine,
  className,
}: EventCalendarEngineProps<TData>) {
  const ref = React.useRef<CalendarRef>(null)
  const density = useDensity()
  const latest = React.useRef({ calendar, onAnchor })
  React.useLayoutEffect(() => {
    latest.current = { calendar, onAnchor }
  })

  const {
    view,
    date,
    timeZone,
    settings,
    days,
    visibleEvents,
    calendars,
    getEventKey,
    grabbed,
    isEventSelected,
    labels,
    locale,
    pendingIds,
  } = calendar
  // Something on its way in from outside draws like a new event.
  const draft =
    newDraft ?? (grabbed?.kind === "place" ? grabbed.preview : undefined)
  const engineRef = React.useRef<HTMLDivElement>(null)
  useSettledGrid(engineRef)
  useHeldInSight(engineRef, grabbed?.isPointer ? undefined : grabbed?.preview)
  const { isContinuous, columns, range } = calendar
  const buffer = getContinuityBuffer(columns)
  const continuousWindow = React.useMemo(
    () =>
      isContinuous
        ? getContinuousWindow(range.start, columns, {
            buffer,
            showWeekends: settings.showWeekends,
            timeZone,
          })
        : undefined,
    [
      buffer,
      columns,
      isContinuous,
      range.start,
      settings.showWeekends,
      timeZone,
    ]
  )
  const continuousDays = continuousWindow
    ? Math.round((+continuousWindow.end - +continuousWindow.start) / DAY)
    : 0
  const fcView = continuousWindow
    ? CONTINUOUS_VIEW
    : view === "agenda"
      ? "week"
      : view
  const fcDate = continuousWindow ? continuousWindow.start : date
  // FullCalendar reads these at mount only; later changes go through the
  // layout effect below.
  const [initialView] = React.useState(fcView)
  const [initialDate] = React.useState(fcDate)

  // Drive FullCalendar from the controller: it has no controlled date or view.
  React.useLayoutEffect(() => {
    const api = ref.current?.getApi()
    if (!api) return
    if (api.view.type !== fcView) api.changeView(fcView, fcDate)
    else api.gotoDate(fcDate)
  }, [fcDate, fcView])

  const windowRef = React.useRef(continuousWindow)
  React.useLayoutEffect(() => {
    windowRef.current = continuousWindow
    const engine = engineRef.current
    if (!engine || !continuousWindow) return
    engine.style.setProperty(
      "--event-calendar-total",
      String(continuousWindow.dates.length)
    )
    engine.style.setProperty(
      "--event-calendar-first",
      String(continuousWindow.first)
    )
  }, [continuousWindow])

  const continuity = useContinuity({
    engineRef,
    isEnabled: isContinuous,
    columns,
    buffer,
    onMove: (moved) => {
      const current = windowRef.current
      const start = current?.dates[current.first + moved]
      if (start) latest.current.calendar.setStartDate(start)
    },
  })
  const { handleColumnsMount, registerColumns } = continuity
  const usesCalendarHeader =
    fullCalendar?.dayHeaderContent === undefined && !renderOwnDayHeader
  React.useLayoutEffect(() => {
    if (!isContinuous || !engineRef.current) return
    for (const header of engineRef.current.querySelectorAll<HTMLElement>(
      '[data-columns="header"] > [data-date]'
    )) {
      setHeaderInert(header, range, timeZone)
    }
  }, [isContinuous, range, timeZone])
  const handleDayHeaderMount = React.useCallback(
    (info: MountInfo<DayHeaderInfo>) => {
      if (usesCalendarHeader && info.view.type !== "month" && info.hasNavLink) {
        // Use the visible weekday and day number, with the month and year
        // appended by renderDayHeader. Voice control can match the short label.
        info.el.querySelector('[role="link"]')?.removeAttribute("aria-label")
      }
      if (info.view.type !== CONTINUOUS_VIEW || info.inPopover) return
      registerColumns(info.el.parentElement, "header")
      const { range, timeZone } = latest.current.calendar
      setHeaderInert(info.el, range, timeZone)
    },
    [registerColumns, usesCalendarHeader]
  )
  const handleDayCellMount = React.useCallback(
    (info: MountInfo<DayCellInfo>) => {
      if (info.inPopover) return
      info.el.dataset.eventCalendarDate = toDayKey(info.date)
      info.el.toggleAttribute("data-month", info.view.type === "month")
      if (info.view.type !== CONTINUOUS_VIEW) return
      registerColumns(info.el.parentElement, "all-day")
    },
    [registerColumns]
  )
  const handleDayLaneMount = React.useCallback(
    (info: MountInfo<DayLaneInfo>) => {
      info.el.dataset.eventCalendarDay = toDayKey(info.date)
      if (info.view.type !== CONTINUOUS_VIEW) return
      registerColumns(info.el.parentElement, "lanes")
      handleColumnsMount()
    },
    [handleColumnsMount, registerColumns]
  )

  React.useEffect(() => {
    onEngine?.(ref.current?.getApi())
    return () => onEngine?.(undefined)
  }, [onEngine])

  // A command can allow a move and not a resize, for one event and not the
  // next, so each one is asked about. What comes out keeps its identity.
  const [keepInputs] = React.useState(() => createItemKeeper<EventInput>())
  const events = React.useMemo(() => {
    const toInput = (event: CalendarEvent<TData>, isDraft = false) => {
      const details = { event, source: "pointer", surface: "grid" } as const
      const startEditable = isDraft || calendar.canRunCommand("move", details)
      const durationEditable =
        isDraft || calendar.canRunCommand("resize", details)
      // Buffered days are drawn for swiping, but their events are not in the
      // visible calendar's tab order.
      const interactive =
        !isDraft && (!isContinuous || overlapsRange(event, range, timeZone))
      const id = getEventKey(event)
      const cached = eventInputs.get(event)
      if (
        cached?.id === id &&
        cached.startEditable === startEditable &&
        cached.durationEditable === durationEditable &&
        cached.interactive === interactive
      ) {
        return cached
      }
      const input: EventInput = {
        id,
        title: event.title,
        start: event.start,
        end: event.end,
        allDay: event.allDay ?? event.start.length === 10,
        startEditable,
        durationEditable,
        interactive,
        extendedProps: { event, isDraft } satisfies EventExtras<TData>,
      }
      eventInputs.set(event, input)
      return input
    }
    const list = visibleEvents.map((event) =>
      toInput(preview && event.id === preview.id ? preview : event)
    )
    if (draft) list.push(toInput(draft, true))
    return keepInputs(list)
  }, [
    calendar,
    draft,
    getEventKey,
    isContinuous,
    keepInputs,
    preview,
    range,
    timeZone,
    visibleEvents,
  ])

  // A new event's draft, from FullCalendar's selection (the all-day row,
  // month cells, touch) or the engine's own drag in a time grid.
  const createAt = React.useCallback(
    (start: Date, selectedEnd: Date, allDay: boolean) => {
      const { calendar: current } = latest.current
      const inHand = current.grabbed
      // A press puts what's in the hand there.
      if (inHand?.kind === "place" && inHand.item) {
        current.cancelGrab()
        current.runCommand("place", {
          item: inHand.item,
          next: {
            ...createItemDraft(inHand.item, {
              start,
              allDay,
              calendar: current,
            }),
            id: inHand.event.id,
          },
          source: "pointer",
          surface: "grid",
        })
        return
      }
      let end = selectedEnd
      // A click selects one snap; give it the default length instead.
      if (!allDay && +end - +start <= current.settings.slotMinutes * 60000) {
        end = new Date(+start + current.settings.eventMinutes * 60000)
      }
      const calendarId = current.calendars.find(
        (item) => item.visible !== false && item.editable !== false
      )?.id
      current.runCommand("create", {
        next: createEventDraft<TData>({
          id: current.createId(),
          start,
          end,
          allDay,
          calendarId,
          timeZone: current.timeZone,
        }),
        source: "pointer",
        surface: "grid",
      })
    },
    []
  )

  const handleSelect = React.useCallback(
    (info: DateSelectInfo) => {
      const { calendar: current } = latest.current
      ref.current?.getApi().unselect()
      createAt(
        parseEventDate(info.startStr, current.timeZone),
        parseEventDate(info.endStr, current.timeZone),
        info.allDay
      )
    },
    [createAt]
  )

  const previewRef = React.useRef<CreatePreviewHandle>(null)
  const canCreate =
    calendar.canRunCommand("create", { source: "pointer", surface: "grid" }) ||
    grabbed?.kind === "place"
  useEventDropTarget(calendar, engineRef, {
    getPlace: (item, point) =>
      engineRef.current
        ? getDropPlace(engineRef.current, item, point, calendar)
        : undefined,
    onPlace: (next, item) =>
      calendar.runCommand("place", {
        item,
        next,
        source: "pointer",
        surface: "grid",
      }),
  })
  useDragCreate({
    engineRef,
    previewRef,
    isEnabled: canCreate && isTimeGridView(view),
    snapMinutes: settings.slotMinutes,
    eventMinutes: settings.eventMinutes,
    timeZone,
    calendarId: calendars.find(
      (item) => item.visible !== false && item.editable !== false
    )?.id,
    onCreate: (start, end) => createAt(start, end, false),
  })

  const handleChange = React.useCallback(
    (info: EventDropInfo | EventResizeDoneInfo, reason: "move" | "resize") => {
      const { calendar: current } = latest.current
      const extras: Partial<EventExtras<TData>> = info.event.extendedProps
      const original = extras.event
      // FullCalendar already shows the event where it was dropped, and the
      // change lands there optimistically: no revert, so it never jumps back
      // and forth. A failed save rolls the optimistic change back, and the
      // event with it.
      if (!original) {
        info.revert()
        return
      }
      const allDay = info.event.allDay
      const start = parseEventDate(info.event.startStr, current.timeZone)
      const end = info.event.endStr
        ? parseEventDate(info.event.endStr, current.timeZone)
        : new Date(
            +start + (allDay ? DAY : current.settings.eventMinutes * 60000)
          )
      const next = setEventTimes(
        original,
        { start, end, allDay },
        current.timeZone
      )
      if (extras.isDraft) {
        if (current.grabbed?.kind === "place") {
          current.setGrabbed({ ...current.grabbed, preview: next })
        } else {
          current.startCreate(next, { isFull: current.panel?.isFull })
        }
        return
      }
      const details = {
        event: original,
        next,
        revert: info.revert,
        source: "pointer",
        surface: "grid",
      } as const
      // A copy leaves the original where it was. The dropped event stays put
      // until the copy renders in its place and the original returns, so the
      // spot the pointer left never empties.
      const isCopy =
        reason === "move" &&
        "jsEvent" in info &&
        info.jsEvent.altKey &&
        current.canRunCommand("duplicate", details)
      current.runCommand(isCopy ? "duplicate" : reason, details)
    },
    []
  )
  const handleDrop = React.useCallback(
    (info: EventDropInfo) => handleChange(info, "move"),
    [handleChange]
  )
  const handleResize = React.useCallback(
    (info: EventResizeDoneInfo) => handleChange(info, "resize"),
    [handleChange]
  )

  const handleClick = React.useCallback((info: EventClickInfo) => {
    if (isEventControl(info.jsEvent.target)) return
    info.jsEvent.preventDefault()
    const { calendar: current, onAnchor: anchor } = latest.current
    const extras: Partial<EventExtras<TData>> = info.event.extendedProps
    if (!extras.event || extras.isDraft) return
    anchor?.(info.el)
    current.runCommand("open", {
      event: extras.event,
      source: "pointer",
      surface: "grid",
    })
  }, [])

  const handleNavLink = React.useCallback((navDate: Date) => {
    const { calendar: current } = latest.current
    if (current.runCommand("view-day", { source: "pointer" })) {
      current.goTo(navDate)
    }
  }, [])
  const canOpenDay = calendar.canRunCommand("view-day", { source: "pointer" })

  const weekdayFormats = React.useMemo(
    () => ({
      short: new Intl.DateTimeFormat(locale, {
        weekday: "short",
        timeZone: "UTC",
      }),
      narrow: new Intl.DateTimeFormat(locale, {
        weekday: "narrow",
        timeZone: "UTC",
      }),
      monthAndYear: new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    }),
    [locale]
  )
  const renderHeader = React.useCallback(
    (info: DayHeaderInfo) => {
      if (!renderOwnDayHeader) return renderDayHeader(info, weekdayFormats)
      const { calendar: current } = latest.current
      const isMonth = info.view.type === "month"
      return renderOwnDayHeader({
        date: parseEventDate(toDayKey(info.date), current.timeZone),
        view: current.view,
        isToday: info.isToday,
        weekday: weekdayFormats.short.format(info.date),
        dayNumber: isMonth ? undefined : info.dayNumberText,
      })
    },
    [renderOwnDayHeader, weekdayFormats]
  )
  const renderTime = React.useMemo(
    () =>
      renderTimeLabel &&
      ((info: SlotHeaderInfo) =>
        renderTimeLabel({
          minutes: info.date.getUTCHours() * 60 + info.date.getUTCMinutes(),
          text: info.text,
        })),
    [renderTimeLabel]
  )
  const { allDay: allDayText, moreEvents, timed: timedText } = labels
  const renderMoreLink = React.useCallback(
    (info: MoreLinkInfo) =>
      isMoreLinkShort(info) ? info.numericText : moreEvents(info.num),
    [moreEvents]
  )

  const views = React.useMemo(
    () => getViews(days, continuousDays),
    [continuousDays, days]
  )
  const slotHeight = SLOT_HEIGHTS[density ?? "default"]
  const hourCycle = settings.hourCycle

  const options = React.useMemo<CalendarOptions>(
    () => ({
      plugins,
      views,
      initialView,
      initialDate,
      timeZone: timeZone ?? "local",
      locale,
      firstDay: settings.weekStartsOn,
      weekends: settings.showWeekends,
      weekNumbers: settings.showWeekNumbers,
      headerToolbar: false,
      height: "100%",
      expandRows: false,
      nowIndicator: true,
      navLinks: canOpenDay,
      navLinkDayClick: handleNavLink,
      // Each event says whether it moves and whether it resizes.
      editable: true,
      selectable: canCreate,
      selectMirror: false,
      eventResizableFromStart: true,
      dayMaxEvents: true,
      eventMaxStack: 4,
      // Events at one time stand side by side, so none covers another's title.
      slotEventOverlap: false,
      eventLongPressDelay: 250,
      selectLongPressDelay: 250,
      longPressDelay: 250,
      slotDuration: "00:30:00",
      snapDuration: { minutes: settings.slotMinutes },
      slotMinHeight: slotHeight,
      // A block shorter than a slot and a quarter has one line: the title and
      // time side by side, centred; taller ones stack them below a top
      // margin as wide as the side's.
      eventShortHeight: Math.round(slotHeight * 1.25),
      scrollTime: "08:00:00",
      scrollTimeReset: false,
      allDayText,
      timedText,
      dayHeaderAlign: "center",
      slotHeaderFormat:
        hourCycle === "h23"
          ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
          : { hour: "numeric", hourCycle: "h12" },
      // Business hours shade the time grids only; a month keeps its
      // weekends. FullCalendar reads them per calendar, not per view.
      businessHours:
        calendar.businessHours && isTimeGridView(view)
          ? {
              daysOfWeek: calendar.businessHours.days,
              startTime: calendar.businessHours.start,
              endTime: calendar.businessHours.end,
            }
          : false,
      eventColor: "transparent",
      select: handleSelect,
      eventDrop: handleDrop,
      eventResize: handleResize,
      eventClick: handleClick,
      eventContent: renderEventContent,
      dayHeaderContent: renderHeader,
      ...(renderTime ? { slotHeaderContent: renderTime } : {}),
      dayHeaderDidMount: handleDayHeaderMount,
      dayCellDidMount: handleDayCellMount,
      dayLaneDidMount: handleDayLaneMount,
      moreLinkContent: renderMoreLink,
      // Classes
      className: rootClass,
      viewClass,
      tableHeaderClass,
      tableBodyClass,
      fillerClass,
      dayHeaderRowClass,
      dayRowClass,
      dayHeaderClass: (info: DayHeaderInfo) =>
        pick(dayHeaderClass, info.isToday && dayHeaderTodayClass),
      dayHeaderInnerClass,
      dayHeaderDividerClass,
      dayCellClass: getDayCellClass,
      dayCellTopClass,
      dayCellTopInnerClass: (info: DayCellInfo) =>
        pick(dayCellNumberClass, info.isToday && dayCellNumberTodayClass),
      dayCellInnerClass,
      dayLaneClass: (info: DayLaneInfo) =>
        pick(dayLaneClass, info.isToday && dayLaneTodayClass),
      dayLaneInnerClass,
      slotLaneClass: (info: SlotLaneInfo) =>
        pick(slotLaneClass, info.isMinor && slotLaneMinorClass),
      slotHeaderClass,
      slotHeaderInnerClass: (info: SlotHeaderInfo) =>
        pick(slotHeaderInnerClass, info.isFirst && slotHeaderFirstClass),
      slotHeaderDividerClass,
      allDayHeaderClass,
      allDayHeaderInnerClass,
      allDayDividerClass,
      eventClass,
      eventInnerClass,
      columnEventClass,
      rowEventClass,
      listItemEventClass,
      rowEventBeforeClass: (info: EventDisplayInfo) =>
        info.isStartResizable ? resizerStartClass : "",
      rowEventAfterClass: (info: EventDisplayInfo) =>
        info.isEndResizable ? resizerEndClass : "",
      columnEventBeforeClass: (info: EventDisplayInfo) =>
        info.isStartResizable ? columnResizerStartClass : "",
      columnEventAfterClass: (info: EventDisplayInfo) =>
        info.isEndResizable ? columnResizerEndClass : "",
      moreLinkClass,
      moreLinkInnerClass,
      columnMoreLinkClass,
      columnMoreLinkInnerClass,
      popoverClass,
      popoverCloseClass,
      popoverCloseContent: () => (
        <span aria-hidden className="cn-event-calendar-popover-close-icon">
          ×
        </span>
      ),
      nowIndicatorLineClass: nowLineClass,
      nowIndicatorDotClass: nowDotClass,
      highlightClass,
      nonBusinessHoursClass: nonBusinessClass,
      navLinkClass,
      inlineWeekNumberClass: weekNumberClass,
      weekNumberHeaderClass,
      weekNumberHeaderInnerClass,
      ...fullCalendar,
    }),
    [
      allDayText,
      calendar.businessHours,
      canCreate,
      canOpenDay,
      fullCalendar,
      handleClick,
      handleDayCellMount,
      handleDayHeaderMount,
      handleDayLaneMount,
      handleDrop,
      handleNavLink,
      handleResize,
      handleSelect,
      hourCycle,
      renderHeader,
      renderMoreLink,
      renderTime,
      initialDate,
      initialView,
      locale,
      settings.showWeekNumbers,
      settings.showWeekends,
      settings.slotMinutes,
      settings.weekStartsOn,
      slotHeight,
      timeZone,
      view,
      views,
      timedText,
    ]
  )

  const chipContext = React.useMemo(
    () =>
      ({
        calendars,
        locale,
        pendingIds,
        timeZone,
        hourCycle,
        allDayText,
        isEventSelected,
        renderEvent,
      }) as ChipContextValue<unknown>,
    [
      allDayText,
      calendars,
      hourCycle,
      isEventSelected,
      locale,
      pendingIds,
      renderEvent,
      timeZone,
    ]
  )

  const handleContextMenu = (pointer: React.MouseEvent) => {
    const { target } = pointer
    if (!onEventMenu || !(target instanceof Element)) return
    const id = target.closest<HTMLElement>("[data-event-id]")?.dataset.eventId
    const event = visibleEvents.find((item) => item.id === id)
    if (event) onEventMenu(event, { x: pointer.clientX, y: pointer.clientY })
  }

  return (
    <ChipContext.Provider value={chipContext}>
      <div
        ref={engineRef}
        onContextMenu={handleContextMenu}
        data-slot="event-calendar-engine"
        data-continuous={isContinuous || undefined}
        data-view={view}
        data-time-grid={isTimeGridView(view) || undefined}
        className={cn(
          "cn-event-calendar-engine relative min-h-0 flex-1",
          className
        )}
      >
        <CalendarGrid ref={ref} {...options} events={events} />
        <CreatePreview handleRef={previewRef} />
      </div>
    </ChipContext.Provider>
  )
}

export {
  EventCalendarEngine,
  type EventCalendarDayHeaderProps,
  type EventCalendarEngineProps,
  type EventCalendarRenderEventProps,
  type EventCalendarTimeLabelProps,
}
