// A time axis: rows placed by their date instead of evenly, and labels on the
// round times a reader expects (hours, days, weeks, months, years). A date
// with no time is a calendar day: it is laid out in UTC, so no viewer's time
// zone can move it. A value with a time is a moment, shown in local time.
//
// Ours rather than d3-scale's time scale, which writes only English, can't be
// told when the week starts, and costs three times as much.

import { type ChartDatum, estimateTextWidth } from "./chart-model"

export type ChartTimes = {
  /** Each row's moment, in milliseconds, earliest first. */
  values: number[]
  /** Every row is a calendar day, so `values` are UTC midnights. */
  isCalendar: boolean
}

export type TimeRows<TDatum> = {
  /** The rows with a date that can be read, earliest first. */
  data: readonly TDatum[]
  /** Each one's place in the data given, or null when nothing moved. */
  order: number[] | null
  time: ChartTimes
}

export type TimeTick = { at: number; label: string }

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// --- Reading ------------------------------------------------------------------

// A date, or a date and a time, with its offset or without. Read here because
// engines differ on everything past the shortest forms.
const ISO_DATE =
  /^(\d{4})(?:-(\d\d)(?:-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d{1,9}))?)?(Z|[+-]\d\d(?::?\d\d)?)?)?)?)?$/i

/** Minutes east of UTC. */
function readOffset(text: string) {
  if (text === "Z" || text === "z") return 0
  const minutes = text.length > 3 ? Number(text.slice(-2)) : 0
  const size = Number(text.slice(1, 3)) * 60 + minutes
  return text.startsWith("-") ? -size : size
}

type ReadTime = { at: number; isDay: boolean }

function readText(text: string): ReadTime | null {
  const match = ISO_DATE.exec(text)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2] ?? 1) - 1
  const day = Number(match[3] ?? 1)
  const midnight = Date.UTC(year, month, day)
  // The 30th of February would land in March.
  if (new Date(midnight).getUTCDate() !== day || month < 0 || month > 11) {
    return null
  }
  if (match[4] === undefined) return { at: midnight, isDay: true }
  const clock = [
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? 0),
    Math.floor(Number(`0.${match[7] ?? 0}`) * 1000),
  ] as const
  if (clock[0] > 24 || clock[1] > 59 || clock[2] > 60) return null
  return {
    at:
      match[8] === undefined
        ? new Date(year, month, day, ...clock).getTime()
        : Date.UTC(year, month, day, ...clock) - readOffset(match[8]) * MINUTE,
    isDay: false,
  }
}

/** A value as a moment: a Date, an ISO 8601 string or epoch milliseconds. */
function readTime(value: unknown): ReadTime | null {
  if (typeof value === "string") return readText(value)
  const at =
    value instanceof Date
      ? value.getTime()
      : typeof value === "number"
        ? new Date(value).getTime()
        : Number.NaN
  return Number.isNaN(at) ? null : { at, isDay: false }
}

/** A calendar day's UTC midnight as the viewer's own midnight. */
function toLocalMidnight(at: number) {
  const day = new Date(at)
  return new Date(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate()
  ).getTime()
}

/**
 * A value on a chart's time axis, or null when it can't be read. Between
 * calendar days a moment stands for its own local day.
 */
export function getTimeOn(value: unknown, { isCalendar }: ChartTimes) {
  const time = readTime(value)
  if (!time) return null
  if (time.isDay) return isCalendar ? time.at : toLocalMidnight(time.at)
  if (!isCalendar) return time.at
  const local = new Date(time.at)
  return Date.UTC(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
    local.getHours(),
    local.getMinutes()
  )
}

/**
 * The rows a time axis draws: those with a date, earliest first. Rows that
 * are already in order come back as they are.
 */
export function getTimeRows<TDatum extends ChartDatum>(
  data: readonly TDatum[],
  index: string
): TimeRows<TDatum> {
  const order: number[] = []
  const read: ReadTime[] = []
  data.forEach((datum, position) => {
    const time = readTime(datum[index])
    if (!time) return
    order.push(position)
    read.push(time)
  })
  const isCalendar = read.every((time) => time.isDay)
  const values = read.map((time) =>
    time.isDay && !isCalendar ? toLocalMidnight(time.at) : time.at
  )
  const isSorted = values.every(
    (at, position) => position === 0 || at >= (values[position - 1] ?? at)
  )
  if (isSorted && values.length === data.length) {
    return { data, order: null, time: { values, isCalendar } }
  }
  const rows = values
    .map((at, position) => ({ at, from: order[position] ?? 0 }))
    .sort((a, b) => a.at - b.at || a.from - b.from)
  return {
    data: rows.flatMap(({ from }) => {
      const datum = data[from]
      return datum === undefined ? [] : [datum]
    }),
    order: rows.map(({ from }) => from),
    time: { values: rows.map(({ at }) => at), isCalendar },
  }
}

// --- Writing ------------------------------------------------------------------

type TimeFormat =
  | "year"
  | "month"
  | "day"
  | "minute"
  | "second"
  | "date"
  | "dateTime"
  | "dateSecond"

const DATE = { year: "numeric", month: "short", day: "numeric" } as const
const CLOCK = { hour: "numeric", minute: "2-digit" } as const

const FORMATS: Record<TimeFormat, Intl.DateTimeFormatOptions> = {
  year: { year: "numeric" },
  month: { month: "short" },
  day: { month: "short", day: "numeric" },
  minute: CLOCK,
  second: { ...CLOCK, second: "2-digit" },
  date: DATE,
  dateTime: { ...DATE, ...CLOCK },
  dateSecond: { ...DATE, ...CLOCK, second: "2-digit" },
}

// Making a formatter costs far more than using one.
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatTime(
  at: number,
  format: TimeFormat,
  locale: string,
  isCalendar: boolean
) {
  const key = `${locale} ${format} ${isCalendar}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      ...FORMATS[format],
      ...(isCalendar && { timeZone: "UTC" }),
    })
    formatters.set(key, formatter)
  }
  return formatter.format(at)
}

function isLocalMidnight(at: number) {
  const date = new Date(at)
  return date.getHours() === 0 && date.getMinutes() === 0
}

/**
 * A row's date in full, for the tooltip's title and the hidden table: the
 * day, with the time when rows have one, and its seconds when they are less
 * than a minute apart.
 */
export function getTimeTitle(at: number, time: ChartTimes, locale: string) {
  return formatTime(at, getTitleFormat(time), locale, time.isCalendar)
}

const titleFormats = new WeakMap<ChartTimes, TimeFormat>()

function getTitleFormat(time: ChartTimes): TimeFormat {
  const known = titleFormats.get(time)
  if (known) return known
  const { values, isCalendar } = time
  const span = (values.at(-1) ?? 0) - (values[0] ?? 0)
  const format =
    isCalendar || values.every(isLocalMidnight)
      ? "date"
      : span > 0 && span / (values.length - 1) < MINUTE
        ? "dateSecond"
        : "dateTime"
  titleFormats.set(time, format)
  return format
}

// --- Ticks --------------------------------------------------------------------

/** What a step counts, as its place in a date's fields. */
const FIELDS = { year: 0, month: 1, day: 2, hour: 3, minute: 4, second: 5 }

type TimeStep = {
  unit: keyof typeof FIELDS
  step: number
  /** About how long it lasts, in milliseconds. */
  length: number
}

const STEPS: TimeStep[] = [
  ...[1, 5, 15, 30].map((step) => toStep("second", step, SECOND)),
  ...[1, 5, 15, 30].map((step) => toStep("minute", step, MINUTE)),
  ...[1, 3, 6, 12].map((step) => toStep("hour", step, HOUR)),
  ...[1, 2, 7, 14].map((step) => toStep("day", step, DAY)),
  ...[1, 3, 6].map((step) => toStep("month", step, 30.4 * DAY)),
  ...[1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].map((step) =>
    toStep("year", step, 365.25 * DAY)
  ),
]

function toStep(unit: TimeStep["unit"], step: number, size: number): TimeStep {
  return { unit, step, length: step * size }
}

/** A day's number counted from 1 January 1970. */
function getDayNumber(year: number, month: number, day: number) {
  return Math.round(Date.UTC(year, month, day) / DAY)
}

function readFields(at: number, isCalendar: boolean) {
  const date = new Date(at)
  return isCalendar
    ? [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0]
    : [
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
        date.getSeconds(),
      ]
}

function writeFields(fields: readonly number[], isCalendar: boolean) {
  const [year = 1970, month = 0, day = 1, hour = 0, minute = 0, second = 0] =
    fields
  return isCalendar
    ? Date.UTC(year, month, day)
    : new Date(year, month, day, hour, minute, second).getTime()
}

/** The first round time at or before `at`, as its fields. */
function getFloor(
  at: number,
  { unit, step }: TimeStep,
  isCalendar: boolean,
  weekStart: number
) {
  const fields = readFields(at, isCalendar)
  const place = FIELDS[unit]
  const [year = 1970, month = 0, day = 1] = fields
  const floored = fields.map((value, field) =>
    field <= place ? value : field === FIELDS.day ? 1 : 0
  )
  if (unit === "day") {
    // Weeks start on the locale's first day; 1 January 1970 was a Thursday.
    const number = getDayNumber(year, month, day)
    const from = step >= 7 ? number + 4 - weekStart : number
    floored[place] = day - (((from % step) + step) % step)
  } else {
    const value = fields[place] ?? 0
    floored[place] = value - (value % step)
  }
  return floored
}

function getStepTicks(
  start: number,
  end: number,
  step: TimeStep,
  { isCalendar, locale, weekStart }: TickOptions
) {
  const ticks: TimeTick[] = []
  const fields = getFloor(start, step, isCalendar, weekStart)
  const place = FIELDS[step.unit]
  for (let at = writeFields(fields, isCalendar); at <= end;) {
    if (at >= start) {
      ticks.push({
        at,
        label: formatTime(
          at,
          getTickFormat(at, step.unit, isCalendar),
          locale,
          isCalendar
        ),
      })
    }
    fields[place] = (fields[place] ?? 0) + step.step
    const next = writeFields(fields, isCalendar)
    // An hour the clocks skip lands on the next one: count it once.
    if (next > at) at = next
  }
  return ticks
}

/** A tick says what changed: midnight its day, January its year. */
function getTickFormat(
  at: number,
  unit: TimeStep["unit"],
  isCalendar: boolean
): TimeFormat {
  const [, month, , hour, minute, second] = readFields(at, isCalendar)
  if (unit === "year" || (unit === "month" && month === 0)) return "year"
  if (unit === "month" || unit === "day") return unit
  if (hour === 0 && minute === 0 && second === 0) return "day"
  return unit === "second" ? "second" : "minute"
}

type TickOptions = {
  isCalendar: boolean
  locale: string
  /** The day a week starts on, 0 for Sunday. */
  weekStart: number
}

/** The least air between two labels. */
const TICK_GAP = 20

/**
 * The labels under a time axis: the finest round step whose labels fit beside
 * each other. A span too short to hold one is labelled by its first moment.
 */
export function getTimeTicks({
  start,
  end,
  width,
  fontSize,
  ...options
}: TickOptions & {
  start: number
  end: number
  width: number
  fontSize: number
}): TimeTick[] {
  const span = end - start
  const isRoomy = (ticks: readonly TimeTick[]) =>
    ticks.every((tick, position) => {
      const next = ticks[position + 1]
      if (!next) return true
      const room =
        (estimateTextWidth(tick.label, fontSize) +
          estimateTextWidth(next.label, fontSize)) /
        2
      return ((next.at - tick.at) / span) * width >= room + TICK_GAP
    })
  if (span > 0) {
    for (const step of STEPS) {
      if (options.isCalendar && step.length < DAY) continue
      // No label is under two characters wide, so skip what can't fit.
      if ((step.length / span) * width < fontSize + TICK_GAP) continue
      const ticks = getStepTicks(start, end, step, options)
      if (ticks.length > 0 && isRoomy(ticks)) return ticks
      if (ticks.length === 0) break
    }
  }
  const format = options.isCalendar
    ? "date"
    : span > 0 && span < MINUTE
      ? "dateSecond"
      : "dateTime"
  return [
    {
      at: start,
      label: formatTime(start, format, options.locale, options.isCalendar),
    },
  ]
}
