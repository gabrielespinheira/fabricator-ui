// A horizontal time axis as pure functions: the days or hours a timeline
// shows, where an instant sits on it, and which instant a position is. No
// React, no DOM and no pixels: positions count slots, so a renderer
// multiplies them by one slot width and zooming changes nothing here.
//
// Slots are real time. A day that loses an hour to daylight saving has 23 of
// them, and in day slots every day is one slot whatever its length. Hidden
// hours and weekends are cut out, so the axis is a list of segments.

import { addDays, format, getWeek, startOfDay, startOfMonth } from "date-fns"

import {
  type EventCalendarBusinessHours,
  type EventCalendarHourCycle,
  type EventCalendarWeekday,
  fromWallParts,
  getViewRange,
  toZoned,
} from "./event-calendar-model"

const HOUR = 3_600_000
const MINUTE = 60_000

type TimelineView = "day" | "week" | "month"
type TimelineUnit = "hour" | "day"

/** A stretch of time shown without a cut: a day, or its visible hours. */
type TimelineSegment = {
  start: number
  end: number
  offset: number
  size: number
}

type TimelineTick = {
  key: string
  start: number
  offset: number
  size: number
  /** An hour, or a day's number. */
  label: string
  /** Before a day's number: "Thu", and "T" where that doesn't fit. */
  weekday?: { short: string; narrow: string }
  isWeekend: boolean
}

/** The header's upper tier: a day over its hours, or a month over its days. */
type TimelineGroup = {
  key: string
  start: number
  offset: number
  size: number
  label: string
  /** The ISO-like week number, by the first day of the week. */
  week: number
}

type TimelineAxis = {
  view: TimelineView
  unit: TimelineUnit
  timeZone?: string
  start: number
  end: number
  /** How many slots wide it is; a day that loses half an hour ends in half. */
  size: number
  segments: TimelineSegment[]
  ticks: TimelineTick[]
  groups: TimelineGroup[]
  /** The weeks over a day axis; none over hours, whose days carry theirs. */
  weeks: TimelineGroup[]
}

type TimelineAxisOptions = {
  view: TimelineView
  date: Date
  /** Week only: hours, or a slot a day. Day has hours and Month has days. */
  unit?: TimelineUnit
  timeZone?: string
  locale: string
  hourCycle: EventCalendarHourCycle
  weekStartsOn: EventCalendarWeekday
  showWeekends: boolean
  /** The hours of the day to show, in hour slots. */
  visibleHours?: { start: number; end: number }
}

type TimelineSpan = {
  from: number
  to: number
  /** It starts before what the axis shows. */
  startsBefore: boolean
  endsAfter: boolean
}

class TimelineAxisError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TimelineAxisError"
  }
}

const isWeekend = (day: Date) => day.getDay() === 0 || day.getDay() === 6

function getUnit(view: TimelineView, unit: TimelineUnit | undefined) {
  if (view === "day") return "hour"
  if (view === "month") return "day"
  return unit ?? "hour"
}

/** A week zoomed out, or on a phone, gives each day one slot. */
function getWeekUnit(zoom: number, isCompact: boolean): TimelineUnit {
  return zoom < (isCompact ? 1.5 : 1) ? "day" : "hour"
}

function getDays({
  view,
  date,
  timeZone,
  weekStartsOn,
  showWeekends,
}: TimelineAxisOptions) {
  const range = getViewRange(view, date, { days: 1, weekStartsOn, timeZone })
  const days: Date[] = []
  if (view === "month") {
    const first = startOfMonth(startOfDay(toZoned(date, timeZone)))
    for (
      let day = first;
      day.getMonth() === first.getMonth();
      day = addDays(day, 1)
    ) {
      days.push(day)
    }
  } else {
    for (
      let day = toZoned(range.start, timeZone);
      +day < +range.end;
      day = addDays(day, 1)
    ) {
      days.push(day)
    }
  }
  // A single day is shown even at the weekend: someone asked for that day.
  if (showWeekends || view === "day") return days
  return days.filter((day) => !isWeekend(day))
}

/** The first instant of the period a date falls in. */
function getPeriodStart(
  view: TimelineView,
  date: Date,
  {
    weekStartsOn,
    timeZone,
  }: Pick<TimelineAxisOptions, "weekStartsOn" | "timeZone">
) {
  if (view === "month") {
    return +startOfMonth(startOfDay(toZoned(date, timeZone)))
  }
  return +getViewRange(view, date, { days: 1, weekStartsOn, timeZone }).start
}

function toWallInstant(day: Date, hours: number, timeZone?: string) {
  if (hours >= 24) return +addDays(day, 1)
  const minutes = Math.round((hours % 1) * 60)
  return +fromWallParts(
    {
      year: day.getFullYear(),
      month: day.getMonth() + 1,
      day: day.getDate(),
      time: `${Math.floor(hours)}:${minutes}`,
    },
    timeZone
  )
}

function createTimelineAxis(options: TimelineAxisOptions): TimelineAxis {
  const { view, timeZone, locale, hourCycle, weekStartsOn } = options
  const unit = getUnit(view, options.unit)
  const hours = options.visibleHours ?? { start: 0, end: 24 }
  if (hours.start < 0 || hours.end > 24 || hours.end <= hours.start) {
    throw new TimelineAxisError(
      `visibleHours must run forward inside 0 to 24, not ${hours.start} to ${hours.end}`
    )
  }
  const formatHour = new Intl.DateTimeFormat(locale, {
    timeZone,
    hourCycle,
    ...(hourCycle === "h23"
      ? { hour: "2-digit", minute: "2-digit" }
      : { hour: "numeric" }),
  })
  const formatDay = new Intl.DateTimeFormat(locale, {
    timeZone,
    day: "numeric",
  })
  const formatShort = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "short",
  })
  const formatNarrow = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "narrow",
  })
  const formatGroup = new Intl.DateTimeFormat(locale, {
    timeZone,
    ...(unit === "hour"
      ? { weekday: "long", month: "long", day: "numeric" }
      : { month: "long", year: "numeric" }),
  })

  const segments: TimelineSegment[] = []
  const ticks: TimelineTick[] = []
  const groups: TimelineGroup[] = []
  const weeks: TimelineGroup[] = []
  let offset = 0
  for (const day of getDays(options)) {
    const weekend = isWeekend(day)
    const key = format(day, "yyyy-MM-dd")
    const start =
      unit === "day" ? +day : toWallInstant(day, hours.start, timeZone)
    const end =
      unit === "day"
        ? +addDays(day, 1)
        : toWallInstant(day, hours.end, timeZone)
    const size = unit === "day" ? 1 : (end - start) / HOUR
    segments.push({ start, end, offset, size })
    if (unit === "day") {
      ticks.push({
        key,
        start,
        offset,
        size,
        label: formatDay.format(start),
        weekday: {
          short: formatShort.format(start),
          narrow: formatNarrow.format(start),
        },
        isWeekend: weekend,
      })
    } else {
      for (let time = start; time < end; time += HOUR) {
        ticks.push({
          key: `${key}/${time}`,
          start: time,
          offset: offset + (time - start) / HOUR,
          size: Math.min(HOUR, end - time) / HOUR,
          label: formatHour.format(time),
          isWeekend: weekend,
        })
      }
    }
    const label = formatGroup.format(start)
    const week = getWeek(day, {
      weekStartsOn,
      firstWeekContainsDate: weekStartsOn === 1 ? 4 : 1,
    })
    const last = groups[groups.length - 1]
    if (unit === "day" && last?.label === label) last.size += size
    else groups.push({ key, start, offset, size, label, week })
    if (unit === "day") {
      const lastWeek = weeks[weeks.length - 1]
      if (lastWeek?.week === week) lastWeek.size += size
      else {
        weeks.push({ key, start, offset, size, label: `Week ${week}`, week })
      }
    }
    offset += size
  }
  const first = segments[0]
  const last = segments[segments.length - 1]
  if (!first || !last) throw new TimelineAxisError("The axis shows no days")
  return {
    view,
    unit,
    timeZone,
    start: first.start,
    end: last.end,
    size: offset,
    segments,
    ticks,
    groups,
    weeks,
  }
}

// --- Positions ---------------------------------------------------------------

/** The last segment whose `key` is at or before a value, or -1. */
function findSegment(
  segments: TimelineSegment[],
  value: number,
  key: "start" | "offset"
) {
  let low = 0
  let high = segments.length - 1
  let found = -1
  while (low <= high) {
    const middle = (low + high) >> 1
    if ((segments[middle]?.[key] ?? 0) <= value) {
      found = middle
      low = middle + 1
    } else high = middle - 1
  }
  return found
}

/** Where an instant sits, in slots. Hidden time sits at the cut. */
function getAxisOffset(axis: TimelineAxis, time: number) {
  const segment = axis.segments[findSegment(axis.segments, time, "start")]
  if (!segment) return 0
  const share = Math.min(
    (time - segment.start) / (segment.end - segment.start),
    1
  )
  return segment.offset + share * segment.size
}

/**
 * The instant at a position. A cut is two instants: the next segment's
 * start, or the end of the one before for the end of a range.
 */
function getAxisTime(
  axis: TimelineAxis,
  offset: number,
  edge: "start" | "end" = "start"
) {
  const at = Math.max(0, Math.min(axis.size, offset))
  let index = Math.max(0, findSegment(axis.segments, at, "offset"))
  if (edge === "end" && index > 0 && axis.segments[index]?.offset === at)
    index -= 1
  const segment = axis.segments[index]
  if (!segment) return axis.start
  const share = Math.min((at - segment.offset) / segment.size, 1)
  return segment.start + share * (segment.end - segment.start)
}

/** What of a range the axis shows, or nothing. Day slots fill whole days. */
function getAxisSpan(
  axis: TimelineAxis,
  start: number,
  end: number
): TimelineSpan | undefined {
  if (start >= axis.end || end < axis.start) return undefined
  if (end === axis.start && start !== end) return undefined
  let from = getAxisOffset(axis, start)
  let to = getAxisOffset(axis, end)
  if (axis.unit === "day") {
    const first = Math.floor(from)
    to = Math.ceil(to)
    // A moment inside a day still takes the day.
    if (to === first && start === end) to = first + 1
    from = first
  }
  if (to < from || (to === from && start !== end)) return undefined
  const firstShown = getAxisTime(axis, from)
  const lastShown = getAxisTime(axis, to, "end")
  return {
    from,
    to,
    startsBefore: start < firstShown,
    endsAfter: end > lastShown,
  }
}

// --- Snapping ----------------------------------------------------------------

/** The snap in slots: part of an hour, or a day. */
function getSnapUnits(axis: Pick<TimelineAxis, "unit">, snapMinutes: number) {
  return axis.unit === "day" ? 1 : snapMinutes / 60
}

/** The instant a position snaps to, counted from its segment's start. */
function snapAxisTime(
  axis: TimelineAxis,
  offset: number,
  snapMinutes: number,
  mode: "floor" | "round" = "floor",
  edge: "start" | "end" = "start"
) {
  const snap = getSnapUnits(axis, snapMinutes)
  const at = Math.max(0, Math.min(axis.size, offset))
  const segment =
    axis.segments[Math.max(0, findSegment(axis.segments, at, "offset"))]
  if (!segment) return axis.start
  // A hair under a line is on it: 0.1 + 0.2 slots isn't 0.3.
  const steps = (at - segment.offset) / snap
  const step = mode === "round" ? Math.round(steps) : Math.floor(steps + 1e-6)
  return getAxisTime(axis, segment.offset + step * snap, edge)
}

/**
 * A time moved by snaps: minutes in hour slots, days in day slots, where it
 * keeps its wall time across a clock change.
 */
function moveAxisTime(
  axis: Pick<TimelineAxis, "unit" | "timeZone">,
  time: number,
  steps: number,
  snapMinutes: number
) {
  if (axis.unit === "hour") return time + steps * snapMinutes * MINUTE
  return +addDays(toZoned(time, axis.timeZone), steps)
}

/** How many snaps lie between two positions, hidden time included. */
function getSnapSteps(
  axis: TimelineAxis,
  from: number,
  to: number,
  snapMinutes: number
) {
  const start = getAxisTime(axis, from)
  const end = getAxisTime(axis, to)
  if (axis.unit === "hour")
    return Math.round((end - start) / (snapMinutes * MINUTE))
  const day = (time: number) => +startOfDay(toZoned(time, axis.timeZone))
  // Days are 23 to 25 hours long, so their count is a rounding away.
  return Math.round((day(end) - day(start)) / (24 * HOUR))
}

// --- Working hours -----------------------------------------------------------

type AxisStretch = { from: number; to: number }

/** The stretches outside working hours, joined where they meet. */
function getNonWorkingSpans(
  axis: TimelineAxis,
  hours: EventCalendarBusinessHours
): AxisStretch[] {
  const spans: AxisStretch[] = []
  const add = (from: number, to: number) => {
    if (to <= from) return
    const last = spans[spans.length - 1]
    if (last && last.to >= from) last.to = Math.max(last.to, to)
    else spans.push({ from, to })
  }
  const toHours = (time: string) => {
    const [hour = 0, minute = 0] = time.split(":").map(Number)
    return hour + minute / 60
  }
  for (const segment of axis.segments) {
    const { offset, size } = segment
    const day = startOfDay(toZoned(segment.start, axis.timeZone))
    if (!hours.days.some((weekday) => weekday === day.getDay())) {
      add(offset, offset + size)
      continue
    }
    if (axis.unit === "day") continue
    const clamp = (time: number) =>
      offset +
      (Math.max(segment.start, Math.min(segment.end, time)) - segment.start) /
        HOUR
    add(offset, clamp(toWallInstant(day, toHours(hours.start), axis.timeZone)))
    add(
      clamp(toWallInstant(day, toHours(hours.end), axis.timeZone)),
      offset + size
    )
  }
  return spans
}

// --- Opening and header -----------------------------------------------------

const OPENING_HOUR = 8

/**
 * Where the grid opens: now, or the start of the working day when now is
 * outside it. Today always goes to now.
 */
function getOpeningOffset(
  axis: TimelineAxis,
  hours: EventCalendarBusinessHours | undefined,
  isNowAsked: boolean
): { offset: number; isNow: boolean } {
  const now = Date.now()
  if (now >= axis.start && now < axis.end) {
    const offset = getAxisOffset(axis, now)
    const isClosed =
      axis.view === "day" &&
      hours !== undefined &&
      getNonWorkingSpans(axis, hours).some(
        (span) => offset >= span.from && offset < span.to
      )
    if (isNowAsked || !isClosed) return { offset, isNow: true }
  }
  if (axis.unit === "day") return { offset: 0, isNow: false }
  if (hours) {
    const [closed] = getNonWorkingSpans(axis, hours)
    return { offset: closed?.from === 0 ? closed.to : 0, isNow: false }
  }
  const tick = axis.ticks.find(
    (item) => toZoned(item.start, axis.timeZone).getHours() >= OPENING_HOUR
  )
  return { offset: tick?.offset ?? 0, isNow: false }
}

/** The header's upper tier, where it says more than the title already does. */
function getHeaderGroups(
  axis: TimelineAxis,
  showWeekNumbers: boolean,
  toWeekLabel = (week: number) => `Week ${week}`
) {
  if (axis.unit === "day" && showWeekNumbers) {
    return axis.weeks.map((week) => ({
      ...week,
      label: toWeekLabel(week.week),
    }))
  }
  // One day or one month is already the title over the grid.
  if (axis.groups.length < 2) return []
  if (!showWeekNumbers) return axis.groups
  return axis.groups.map((group) => ({
    ...group,
    label: `${group.label} · ${toWeekLabel(group.week)}`,
  }))
}

export {
  createTimelineAxis,
  getAxisOffset,
  getAxisSpan,
  getAxisTime,
  getHeaderGroups,
  getNonWorkingSpans,
  getOpeningOffset,
  getPeriodStart,
  getSnapSteps,
  getSnapUnits,
  getWeekUnit,
  moveAxisTime,
  snapAxisTime,
  TimelineAxisError,
  type AxisStretch,
  type TimelineAxis,
  type TimelineAxisOptions,
  type TimelineGroup,
  type TimelineSegment,
  type TimelineSpan,
  type TimelineTick,
  type TimelineUnit,
  type TimelineView,
}
