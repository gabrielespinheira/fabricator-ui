// The Data Table's rules, free of React and the DOM: what each column type
// filters, formats, sorts, edits and calculates, the same query a server can
// run, and the arithmetic behind pagination, infinite scroll and selection.

export type DataTableColumnType =
  | "text"
  | "number"
  | "currency"
  | "percent"
  | "date"
  | "status"
  | "tags"
  | "person"
  | "link"
  | "email"
  | "boolean"
  | "progress"

export type DataTableFilterKind =
  "text" | "number" | "date" | "option" | "multi" | "boolean"

export type DataTableOperator =
  | "contains"
  | "notContains"
  | "is"
  | "isNot"
  | "startsWith"
  | "endsWith"
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  | "within"
  | "on"
  | "before"
  | "after"
  | "onOrBefore"
  | "onOrAfter"
  | "anyOf"
  | "noneOf"
  | "hasAny"
  | "hasAll"
  | "hasNone"
  | "checked"
  | "unchecked"
  | "empty"
  | "notEmpty"

export type DataTableDatePreset =
  | "today"
  | "yesterday"
  | "pastWeek"
  | "pastMonth"
  | "pastYear"
  | "thisMonth"
  | "thisYear"
  | "nextWeek"
  | "nextMonth"

/**
 * A column filter: a condition and what it compares with. `value` is text
 * for text columns, a number (or a day, in ms) for numbers and dates, and a
 * list of option values for statuses, people and tags. `to` closes a
 * `between`; `preset` is the range of `within`.
 *
 * A date filter also names its days, `day` and `toDay` (`2026-12-29`), which
 * win over the milliseconds: a server in another time zone reads the same day.
 */
export type DataTableFilter = {
  operator: DataTableOperator
  value?: string | number | string[]
  to?: number
  day?: string
  toDay?: string
  preset?: DataTableDatePreset
}

/** Which end empty values sort to, whichever way the column is sorted. */
export type DataTableEmptyValues = "first" | "last"

export type DataTableAlign = "start" | "center" | "end"

export type DataTableAggregate =
  | "count"
  | "filled"
  | "empty"
  | "unique"
  | "sum"
  | "average"
  | "median"
  | "min"
  | "max"
  | "checked"
  | "unchecked"

/** Colours a status, person or tag, as Badge's status variants do. */
export type DataTableTone =
  "neutral" | "info" | "success" | "warning" | "destructive"

export type DataTableOption = {
  value: string
  label: string
  tone?: DataTableTone
  /** A color by its palette name, or any CSS color. Wins over `tone`. */
  color?: string
  /** A person's picture. */
  image?: string
}

export type DataTableFormatOptions = {
  /** BCP 47 locale for every number and date. Fixed so the server and the browser agree. */
  locale?: string
  /** ISO 4217 code for currency columns. */
  currency?: string
  /** Short forms: 1.3M, 12K. */
  compact?: boolean
  /** Most digits after the point. */
  fractionDigits?: number
  /** Dates as "3 days ago" instead of "Nov 9, 2026". */
  relative?: boolean
  /** The time relative dates count from, in milliseconds. */
  now?: number
}

export const DATA_TABLE_LOCALE = "en-US"

type Option<T> = { value: T; label: string }

const OPERATORS: Record<
  DataTableFilterKind,
  [Option<DataTableOperator>, ...Option<DataTableOperator>[]]
> = {
  text: [
    { value: "contains", label: "Contains" },
    { value: "notContains", label: "Does not contain" },
    { value: "is", label: "Is" },
    { value: "isNot", label: "Is not" },
    { value: "startsWith", label: "Starts with" },
    { value: "endsWith", label: "Ends with" },
    { value: "empty", label: "Is empty" },
    { value: "notEmpty", label: "Is not empty" },
  ],
  number: [
    { value: "eq", label: "=" },
    { value: "neq", label: "≠" },
    { value: "gt", label: ">" },
    { value: "gte", label: "≥" },
    { value: "lt", label: "<" },
    { value: "lte", label: "≤" },
    { value: "between", label: "Is between" },
    { value: "empty", label: "Is empty" },
    { value: "notEmpty", label: "Is not empty" },
  ],
  date: [
    { value: "within", label: "Is within" },
    { value: "on", label: "Is" },
    { value: "before", label: "Is before" },
    { value: "after", label: "Is after" },
    { value: "onOrBefore", label: "Is on or before" },
    { value: "onOrAfter", label: "Is on or after" },
    { value: "between", label: "Is between" },
    { value: "empty", label: "Is empty" },
    { value: "notEmpty", label: "Is not empty" },
  ],
  option: [
    { value: "anyOf", label: "Is any of" },
    { value: "noneOf", label: "Is none of" },
    { value: "empty", label: "Is empty" },
    { value: "notEmpty", label: "Is not empty" },
  ],
  multi: [
    { value: "hasAny", label: "Has any of" },
    { value: "hasAll", label: "Has all of" },
    { value: "hasNone", label: "Has none of" },
    { value: "empty", label: "Is empty" },
    { value: "notEmpty", label: "Is not empty" },
  ],
  boolean: [
    { value: "checked", label: "Is checked" },
    { value: "unchecked", label: "Is not checked" },
  ],
}

export const DATA_TABLE_DATE_PRESETS: Option<DataTableDatePreset>[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "pastWeek", label: "Past week" },
  { value: "pastMonth", label: "Past month" },
  { value: "pastYear", label: "Past year" },
  { value: "thisMonth", label: "This month" },
  { value: "thisYear", label: "This year" },
  { value: "nextWeek", label: "Next week" },
  { value: "nextMonth", label: "Next month" },
]

export const DATA_TABLE_AGGREGATE_LABELS: Record<DataTableAggregate, string> = {
  count: "Count",
  filled: "Filled",
  empty: "Empty",
  unique: "Unique",
  sum: "Sum",
  average: "Average",
  median: "Median",
  min: "Min",
  max: "Max",
  checked: "Checked",
  unchecked: "Unchecked",
}

const FILTER_KINDS: Record<DataTableColumnType, DataTableFilterKind> = {
  text: "text",
  email: "text",
  link: "text",
  number: "number",
  currency: "number",
  percent: "number",
  progress: "number",
  date: "date",
  status: "option",
  person: "option",
  tags: "multi",
  boolean: "boolean",
}

export function getFilterKind(type: DataTableColumnType): DataTableFilterKind {
  return FILTER_KINDS[type]
}

/** The conditions a kind of filter offers, its default first. */
export function getOperators(kind: DataTableFilterKind) {
  return OPERATORS[kind]
}

export function getDefaultOperator(kind: DataTableFilterKind) {
  return OPERATORS[kind][0].value
}

const VALUELESS: ReadonlySet<DataTableOperator> = new Set([
  "empty",
  "notEmpty",
  "checked",
  "unchecked",
])

/** Whether a condition compares with a value (empty, checked… don't). */
export function needsFilterValue(operator: DataTableOperator) {
  return !VALUELESS.has(operator)
}

// MARK: Column defaults

type ColumnTypeDefaults = {
  size: number
  minSize: number
  align: DataTableAlign
  sortDescFirst: boolean
}

const COLUMN_DEFAULTS: Record<DataTableColumnType, ColumnTypeDefaults> = {
  text: { size: 220, minSize: 120, align: "start", sortDescFirst: false },
  email: { size: 240, minSize: 140, align: "start", sortDescFirst: false },
  link: { size: 200, minSize: 120, align: "start", sortDescFirst: false },
  number: { size: 130, minSize: 90, align: "end", sortDescFirst: true },
  currency: { size: 160, minSize: 110, align: "end", sortDescFirst: true },
  percent: { size: 130, minSize: 90, align: "end", sortDescFirst: true },
  progress: { size: 170, minSize: 120, align: "start", sortDescFirst: true },
  date: { size: 170, minSize: 120, align: "start", sortDescFirst: true },
  status: { size: 150, minSize: 110, align: "start", sortDescFirst: false },
  person: { size: 190, minSize: 130, align: "start", sortDescFirst: false },
  tags: { size: 240, minSize: 140, align: "start", sortDescFirst: false },
  boolean: { size: 124, minSize: 80, align: "center", sortDescFirst: false },
}

/** Types whose text has no usual length, so they take more of the room. */
const OPEN_ENDED_TYPES: ReadonlySet<DataTableColumnType> = new Set([
  "text",
  "email",
  "link",
  "tags",
])

/**
 * How the room left over in the table is shared between its columns: the
 * fraction each one adds to its own size. A column grows by its size, three
 * times as fast when its text is open-ended; one that is `fixed` (a checkbox
 * column, or a width someone chose) stays as it is.
 */
export function getColumnShares(
  columns: readonly {
    size: number
    type?: DataTableColumnType
    fixed: boolean
  }[]
): number[] {
  const weights = columns.map(({ size, type = "text", fixed }) =>
    fixed ? 0 : size * (OPEN_ENDED_TYPES.has(type) ? 3 : 1)
  )
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => (total > 0 ? weight / total : 0))
}

/** Width, minimum width, alignment and first sort direction for a type. */
export function getColumnTypeDefaults(
  type: DataTableColumnType
): ColumnTypeDefaults {
  return COLUMN_DEFAULTS[type]
}

// MARK: Reading values

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** A date without a time (`2026-12-29`) as that day's local midnight, or null. */
function parseDay(value: unknown): Date | null {
  const match =
    typeof value === "string" ? DAY_PATTERN.exec(value.trim()) : null
  if (!match) return null
  const month = Number(match[2]) - 1
  const date = new Date(Number(match[1]), month, Number(match[3]))
  // February 30 would roll over into March.
  return date.getMonth() === month ? date : null
}

/** The local day a moment falls on, as `2026-12-29`. */
export function toDayText(date: Date) {
  const pad = (part: number, length: number) =>
    String(part).padStart(length, "0")
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`
}

/**
 * A date-like value as milliseconds, or null when it isn't one. A date
 * without a time is that day wherever it's read; anything else is a moment.
 */
export function toTimestamp(value: unknown): number | null {
  if (value instanceof Date) {
    const time = value.getTime()
    return Number.isNaN(time) ? null : time
  }
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value === "string" && value.trim() !== "") {
    if (DAY_PATTERN.test(value.trim()))
      return parseDay(value)?.getTime() ?? null
    const time = Date.parse(value)
    return Number.isNaN(time) ? null : time
  }
  return null
}

function toNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return ""
  if (Array.isArray(value)) return value.map(toText).join(" ")
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "string") return value
  if (
    typeof value === "number" ||
    typeof value === "bigint" ||
    typeof value === "boolean"
  ) {
    return String(value)
  }
  return ""
}

function toList(value: unknown): string[] {
  if (isBlank(value)) return []
  return Array.isArray(value) ? value.map(toText) : [toText(value)]
}

function isBlank(value: unknown) {
  if (value === null || value === undefined) return true
  if (typeof value === "string") return value.trim() === ""
  if (Array.isArray(value)) return value.length === 0
  return false
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isOperatorOf(
  kind: DataTableFilterKind,
  value: unknown
): value is DataTableOperator {
  return OPERATORS[kind].some((option) => option.value === value)
}

function isDatePreset(value: unknown): value is DataTableDatePreset {
  return DATA_TABLE_DATE_PRESETS.some((option) => option.value === value)
}

/** A column filter for a kind, or null when the value isn't one. */
export function readFilter(
  kind: DataTableFilterKind,
  value: unknown
): DataTableFilter | null {
  if (!isRecord(value) || !isOperatorOf(kind, value.operator)) return null
  const raw = value.value
  const list = Array.isArray(raw)
    ? raw.filter((item): item is string => typeof item === "string")
    : undefined
  const scalar =
    typeof raw === "string" || typeof raw === "number" ? raw : undefined
  const to = toNumber(value.to)
  const readDay = (day: unknown) =>
    kind === "date" && typeof day === "string" && parseDay(day)
      ? day.trim()
      : undefined
  const day = readDay(value.day)
  const toDay = readDay(value.toDay)
  return {
    operator: value.operator,
    ...(list ? { value: list } : scalar === undefined ? {} : { value: scalar }),
    ...(to === null ? {} : { to }),
    ...(day === undefined ? {} : { day }),
    ...(toDay === undefined ? {} : { toDay }),
    ...(isDatePreset(value.preset) ? { preset: value.preset } : {}),
  }
}

// MARK: Filters

/** Whether a filter narrows anything; incomplete ones leave the state. */
export function isFilterActive(kind: DataTableFilterKind, filter: unknown) {
  const read = readFilter(kind, filter)
  if (!read) return false
  const { operator, value, to, day, toDay, preset } = read
  if (!needsFilterValue(operator)) return true
  if (operator === "within") return preset !== undefined
  if (day !== undefined) return true
  if (operator === "between") {
    return typeof value === "number" || to !== undefined || toDay !== undefined
  }
  if (kind === "text") return typeof value === "string" && value.trim() !== ""
  if (kind === "option" || kind === "multi") {
    return Array.isArray(value) && value.length > 0
  }
  return typeof value === "number"
}

function matchesText(cell: unknown, { operator, value }: DataTableFilter) {
  const query = toText(value).trim().toLowerCase()
  const text = toText(cell).trim().toLowerCase()
  switch (operator) {
    case "notContains":
      return !text.includes(query)
    case "is":
      return text === query
    case "isNot":
      return text !== query
    case "startsWith":
      return text.startsWith(query)
    case "endsWith":
      return text.endsWith(query)
    default:
      return text.includes(query)
  }
}

function isWithin(value: number, from?: number, to?: number) {
  if (from !== undefined && value < from) return false
  if (to !== undefined && value > to) return false
  return true
}

function matchesNumber(
  cell: unknown,
  { operator, value, to }: DataTableFilter
) {
  const number = toNumber(cell)
  const target = toNumber(value)
  if (operator === "neq") return number === null || number !== target
  if (number === null) return false
  if (operator === "between") return isWithin(number, target ?? undefined, to)
  if (target === null) return true
  switch (operator) {
    case "gt":
      return number > target
    case "gte":
      return number >= target
    case "lt":
      return number < target
    case "lte":
      return number <= target
    default:
      return number === target
  }
}

function matchesDate(cell: unknown, filter: DataTableFilter, now: number) {
  const { operator, preset } = filter
  const time = toTimestamp(cell)
  if (time === null) return false
  if (operator === "within") {
    if (!preset) return true
    const range = getDatePresetRange(preset, now)
    return isWithin(time, range.from, range.to)
  }
  const { from: day, to } = getFilterDays(filter)
  if (operator === "between") {
    return isWithin(
      time,
      day === null ? undefined : startOfDay(day),
      to === null ? undefined : endOfDay(to)
    )
  }
  if (day === null) return true
  switch (operator) {
    case "before":
      return time < startOfDay(day)
    case "after":
      return time > endOfDay(day)
    case "onOrBefore":
      return time <= endOfDay(day)
    case "onOrAfter":
      return time >= startOfDay(day)
    default:
      return isWithin(time, startOfDay(day), endOfDay(day))
  }
}

function matchesList(cell: unknown, { operator, value }: DataTableFilter) {
  const items = toList(cell)
  const picked = Array.isArray(value) ? value : []
  switch (operator) {
    case "noneOf":
    case "hasNone":
      return !items.some((item) => picked.includes(item))
    case "hasAll":
      return picked.every((item) => items.includes(item))
    default:
      return items.some((item) => picked.includes(item))
  }
}

/**
 * Whether a cell's value passes its column's filter. `now` anchors relative
 * dates ("within the past week").
 */
export function matchesFilter(
  kind: DataTableFilterKind,
  cell: unknown,
  filter: unknown,
  now: number = Date.now()
): boolean {
  if (!isFilterActive(kind, filter)) return true
  const read = readFilter(kind, filter)
  if (!read) return true
  switch (read.operator) {
    case "empty":
      return isBlank(cell)
    case "notEmpty":
      return !isBlank(cell)
    case "checked":
      return cell === true
    case "unchecked":
      return cell !== true
    default:
      break
  }
  switch (kind) {
    case "text":
      return matchesText(cell, read)
    case "number":
      return matchesNumber(cell, read)
    case "date":
      return matchesDate(cell, read, now)
    default:
      return matchesList(cell, read)
  }
}

/** How many rows hold each option: lists count once per item. */
export function countOptionValues(values: readonly unknown[]) {
  const counts = new Map<string, number>()
  for (const value of values) {
    for (const key of toList(value)) {
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return counts
}

/** The global search: the query anywhere in the cell, ignoring case. */
export function matchesSearch(value: unknown, query: string) {
  const needle = query.trim().toLowerCase()
  if (needle === "") return true
  if (isBlank(value)) return false
  return toText(value).toLowerCase().includes(needle)
}

// MARK: Dates

function startOfDay(time: number) {
  const date = new Date(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function endOfDay(time: number) {
  const date = new Date(time)
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999
  ).getTime()
}

function shift(time: number, { days = 0, months = 0, years = 0 }) {
  const date = new Date(time)
  return new Date(
    date.getFullYear() + years,
    date.getMonth() + months,
    date.getDate() + days
  ).getTime()
}

/** The days a date filter compares with, as local midnights: `day` before `value`. */
export function getFilterDays({ value, to, day, toDay }: DataTableFilter) {
  return {
    from: parseDay(day)?.getTime() ?? toNumber(value),
    to: parseDay(toDay)?.getTime() ?? toNumber(to),
  }
}

/** A picked day as a date filter holds it: the day, and its milliseconds. */
export function toFilterDay(
  date: Date | undefined,
  end: "from" | "to" = "from"
) {
  const time = date?.getTime()
  const day = date && toDayText(date)
  return end === "from" ? { value: time, day } : { to: time, toDay: day }
}

/**
 * A date filter as days, for a request: "within the next week" becomes the
 * two days it covers here and now, so a server in another time zone, or one
 * that doesn't know the ranges, answers for the same days.
 */
export function resolveDateFilter<Filter extends DataTableFilter>(
  filter: Filter,
  now: number = Date.now()
): Filter {
  if (filter.operator === "within") {
    if (!filter.preset) return filter
    const range = getDatePresetRange(filter.preset, now)
    const { preset: _, value: _value, to: _to, ...rest } = filter
    return {
      ...(rest as Filter),
      operator: "between",
      day: toDayText(new Date(range.from)),
      toDay: toDayText(new Date(range.to)),
    }
  }
  const { from, to } = getFilterDays(filter)
  return {
    ...filter,
    ...(from === null ? {} : { day: toDayText(new Date(from)) }),
    ...(to === null ? {} : { toDay: toDayText(new Date(to)) }),
  }
}

/** The whole local days a relative range covers, as seen from `now`. */
export function getDatePresetRange(
  preset: DataTableDatePreset,
  now: number
): { from: number; to: number } {
  const today = new Date(now)
  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) }
    case "yesterday": {
      const yesterday = shift(now, { days: -1 })
      return { from: yesterday, to: endOfDay(yesterday) }
    }
    case "pastWeek":
      return { from: shift(now, { days: -6 }), to: endOfDay(now) }
    case "pastMonth":
      return { from: shift(now, { months: -1 }), to: endOfDay(now) }
    case "pastYear":
      return { from: shift(now, { years: -1 }), to: endOfDay(now) }
    case "thisMonth":
      return {
        from: new Date(today.getFullYear(), today.getMonth(), 1).getTime(),
        to: endOfDay(now),
      }
    case "thisYear":
      return {
        from: new Date(today.getFullYear(), 0, 1).getTime(),
        to: endOfDay(now),
      }
    case "nextWeek":
      return { from: startOfDay(now), to: endOfDay(shift(now, { days: 6 })) }
    case "nextMonth":
      return { from: startOfDay(now), to: endOfDay(shift(now, { months: 1 })) }
  }
}

// MARK: Formatting

const numberFormats = new Map<string, Intl.NumberFormat>()
const dateFormats = new Map<string, Intl.DateTimeFormat>()
const relativeFormats = new Map<string, RelativeFormat>()

function getNumberFormat(locale: string, options: Intl.NumberFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  const cached = numberFormats.get(key)
  if (cached) return cached
  const format = new Intl.NumberFormat(locale, options)
  numberFormats.set(key, format)
  return format
}

function getDateFormat(locale: string) {
  const cached = dateFormats.get(locale)
  if (cached) return cached
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  })
  dateFormats.set(locale, format)
  return format
}

// The formatter outlives a change of time zone, so it writes the local
// calendar day in UTC.
function formatDay(time: number, locale: string) {
  const date = new Date(time)
  return getDateFormat(locale).format(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  )
}

type RelativeFormat = {
  format: (value: number, unit: Intl.RelativeTimeFormatUnit) => string
}

const RELATIVE_WORDS: Partial<
  Record<Intl.RelativeTimeFormatUnit, [string, string, string]>
> = {
  day: ["yesterday", "today", "tomorrow"],
  week: ["last week", "this week", "next week"],
  month: ["last month", "this month", "next month"],
  year: ["last year", "this year", "next year"],
}

/**
 * English relative time with `numeric: "auto"`, as Intl.RelativeTimeFormat
 * says it, for runtimes without it (Hermes, on React Native).
 */
export const relativeTimeFallback: RelativeFormat = {
  format(value, unit) {
    if (unit === "second" && value === 0) return "now"
    const words = RELATIVE_WORDS[unit]
    const word = Math.abs(value) <= 1 ? words?.[Math.round(value) + 1] : null
    if (word) return word
    const count = Math.abs(value)
    const name = `${unit}${count === 1 ? "" : "s"}`
    return value < 0 ? `${count} ${name} ago` : `in ${count} ${name}`
  },
}

function getRelativeFormat(locale: string): RelativeFormat {
  const cached = relativeFormats.get(locale)
  if (cached) return cached
  const format =
    typeof Intl.RelativeTimeFormat === "function"
      ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
      : relativeTimeFallback
  relativeFormats.set(locale, format)
  return format
}

const MINUTE = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000

function formatRelativeDate(time: number, now: number, locale: string) {
  const format = getRelativeFormat(locale)
  // Within a day: "now", minutes, hours. Beyond: calendar days and up.
  const difference = time - now
  const sign = difference < 0 ? -1 : 1
  const distance = Math.abs(difference)
  if (distance < 45_000) return format.format(0, "second")
  if (distance < 45 * MINUTE) {
    return format.format(sign * Math.round(distance / MINUTE), "minute")
  }
  if (distance < 22 * HOUR) {
    return format.format(sign * Math.round(distance / HOUR), "hour")
  }
  return formatRelativeDays(time, now, format)
}

function formatRelativeDays(time: number, now: number, format: RelativeFormat) {
  const days = Math.round((startOfDay(time) - startOfDay(now)) / DAY)
  const elapsed = Math.abs(days)
  const sign = days < 0 ? -1 : 1
  if (elapsed < 7) return format.format(days, "day")
  if (elapsed < 30) return format.format(sign * Math.floor(elapsed / 7), "week")
  if (elapsed < 365) {
    return format.format(
      sign * Math.max(1, Math.floor(elapsed / 30.4375)),
      "month"
    )
  }
  return format.format(sign * Math.floor(elapsed / 365.25), "year")
}

function formatNumberLike(
  type: DataTableColumnType,
  value: number,
  options: DataTableFormatOptions
) {
  const locale = options.locale ?? DATA_TABLE_LOCALE
  const notation = options.compact ? "compact" : "standard"
  const digits =
    options.fractionDigits === undefined
      ? {}
      : {
          minimumFractionDigits: 0,
          maximumFractionDigits: options.fractionDigits,
        }
  if (type === "currency") {
    return getNumberFormat(locale, {
      style: "currency",
      currency: options.currency ?? "USD",
      notation,
      ...digits,
    }).format(value)
  }
  if (type === "percent") {
    return getNumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: options.fractionDigits ?? 0,
    }).format(value)
  }
  if (type === "progress") return `${Math.round(value)}%`
  return getNumberFormat(locale, {
    notation,
    maximumFractionDigits: options.fractionDigits ?? 2,
  }).format(value)
}

/** What `<time dateTime>` takes: the day itself, or the moment in ISO. */
export function getDateAttribute(value: unknown) {
  if (parseDay(value)) return String(value).trim()
  const time = toTimestamp(value)
  return time === null ? undefined : new Date(time).toISOString()
}

/** A cell's value as text, the way its column shows it. */
export function formatDataTableValue(
  type: DataTableColumnType,
  value: unknown,
  options: DataTableFormatOptions = {}
): string {
  if (value === null || value === undefined) return ""
  const locale = options.locale ?? DATA_TABLE_LOCALE
  switch (type) {
    case "number":
    case "currency":
    case "percent":
    case "progress": {
      const number = toNumber(value)
      return number === null ? "" : formatNumberLike(type, number, options)
    }
    case "date": {
      const time = toTimestamp(value)
      if (time === null) return ""
      if (options.relative) {
        const now = options.now ?? Date.now()
        // A day has no hours to count.
        return parseDay(value)
          ? formatRelativeDays(time, now, getRelativeFormat(locale))
          : formatRelativeDate(time, now, locale)
      }
      return formatDay(time, locale)
    }
    case "boolean":
      return value ? "Yes" : "No"
    case "tags":
      return Array.isArray(value) ? value.map(toText).join(", ") : toText(value)
    default:
      return toText(value)
  }
}

// MARK: Calculations

const COUNTS: DataTableAggregate[] = ["count", "filled", "empty", "unique"]
const NUMBERS: DataTableAggregate[] = [
  ...COUNTS,
  "sum",
  "average",
  "median",
  "min",
  "max",
]

/** The calculations a column's footer offers. */
export function getAggregateOptions(
  type: DataTableColumnType
): DataTableAggregate[] {
  switch (getFilterKind(type)) {
    case "number":
      return NUMBERS
    case "date":
      return ["count", "filled", "empty", "min", "max"]
    case "boolean":
      return ["count", "checked", "unchecked"]
    default:
      return COUNTS
  }
}

function readNumbers(values: readonly unknown[], dates: boolean) {
  const numbers: number[] = []
  for (const value of values) {
    const number =
      dates || value instanceof Date ? toTimestamp(value) : toNumber(value)
    if (number !== null) numbers.push(number)
  }
  return numbers
}

/** One footer calculation over the filtered rows' values. */
export function getAggregateValue(
  aggregate: DataTableAggregate,
  values: readonly unknown[],
  type?: DataTableColumnType
): number | null {
  switch (aggregate) {
    case "count":
      return values.length
    case "filled":
      return values.filter((value) => !isBlank(value)).length
    case "empty":
      return values.filter(isBlank).length
    case "unique": {
      const seen = new Set<string>()
      for (const value of values) {
        if (isBlank(value)) continue
        const items = Array.isArray(value) ? value : [value]
        for (const item of items) seen.add(toText(item))
      }
      return seen.size
    }
    case "checked":
      return values.filter((value) => value === true).length
    case "unchecked":
      return values.filter((value) => value !== true).length
    default:
      return getNumericAggregate(
        aggregate,
        readNumbers(values, type === "date")
      )
  }
}

function getNumericAggregate(
  aggregate: "sum" | "average" | "median" | "min" | "max",
  numbers: number[]
) {
  if (numbers.length === 0) return null
  switch (aggregate) {
    case "sum":
      return numbers.reduce((total, number) => total + number, 0)
    case "average":
      return (
        numbers.reduce((total, number) => total + number, 0) / numbers.length
      )
    case "median": {
      const sorted = [...numbers].sort((a, b) => a - b)
      const middle = Math.floor(sorted.length / 2)
      const upper = sorted[middle]
      const lower = sorted.length % 2 === 0 ? sorted[middle - 1] : upper
      if (upper === undefined || lower === undefined) return null
      return (lower + upper) / 2
    }
    case "min":
      return Math.min(...numbers)
    case "max":
      return Math.max(...numbers)
  }
}

const COUNTING: ReadonlySet<DataTableAggregate> = new Set([
  "count",
  "filled",
  "empty",
  "unique",
  "checked",
  "unchecked",
])

/** A calculation's result: counts as plain numbers, the rest in the column's format. */
export function formatDataTableAggregate(
  type: DataTableColumnType,
  aggregate: DataTableAggregate,
  value: number | string | null,
  options: DataTableFormatOptions = {}
) {
  if (value === null) return "–"
  if (COUNTING.has(aggregate))
    return formatDataTableValue("number", value, options)
  // A footer date is a point to read precisely, never "now".
  if (type === "date") {
    return formatDataTableValue("date", value, { ...options, relative: false })
  }
  return formatDataTableValue(type, value, options)
}

// MARK: Pagination, scrolling and selection

/** A CSS length in px or rem as pixels, or null for anything else. */
export function toPixels(value: string, rootFontSize: number) {
  const match = /^(-?[\d.]+)(px|rem)$/.exec(value.trim())
  if (!match) return null
  const number = Number(match[1])
  if (!Number.isFinite(number)) return null
  return match[2] === "rem" ? number * rootFontSize : number
}

export type DataTablePageItem = number | "start" | "end"

/**
 * Page buttons to show: the first and last page, the pages beside the
 * current one, and an ellipsis ("start" or "end") for each gap. Always the
 * same number of items once the pages don't fit, so the bar doesn't jump.
 */
export function getPageRange(
  pageIndex: number,
  pageCount: number,
  siblings = 1
): DataTablePageItem[] {
  const pages = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, index) => from + index)
  const slots = siblings * 2 + 5
  if (pageCount <= slots) return pages(0, pageCount)
  const left = Math.max(pageIndex - siblings, 1)
  const right = Math.min(pageIndex + siblings, pageCount - 2)
  const hasStartGap = left > 2
  const hasEndGap = right < pageCount - 3
  const edge = siblings * 2 + 3
  if (!hasStartGap) return [...pages(0, edge), "end", pageCount - 1]
  if (!hasEndGap) return [0, "start", ...pages(pageCount - edge, pageCount)]
  return [0, "start", ...pages(left, right + 1), "end", pageCount - 1]
}

/** The first and last row a page shows, counted from one. */
export function getPageRowRange(
  pageIndex: number,
  pageSize: number,
  rowCount: number
) {
  if (rowCount === 0) return { start: 0, end: 0 }
  const start = pageIndex * pageSize + 1
  return { start, end: Math.min(rowCount, start + pageSize - 1) }
}

/** One sorted column, as the table's sorting state holds it. */
export type DataTableSortEntry = { id: string; desc: boolean }

/**
 * What the table's status says after a sort: every sorted column in order,
 * so a multi-sort reads as one sentence.
 */
export function getSortAnnouncement(
  sorting: readonly DataTableSortEntry[],
  getLabel: (id: string) => string
) {
  if (sorting.length === 0) return "Not sorted"
  const parts = sorting.map(
    ({ id, desc }) => `${getLabel(id)}, ${desc ? "descending" : "ascending"}`
  )
  return `Sorted by ${parts.join(", then ")}`
}

/** Whether a scroll that shows up to `lastIndex` should load the next page. */
export function shouldLoadMore({
  lastIndex,
  rowCount,
  threshold,
  hasMore,
  loading,
}: {
  lastIndex: number
  rowCount: number
  threshold: number
  hasMore: boolean
  loading: boolean
}) {
  if (!hasMore || loading) return false
  return lastIndex >= rowCount - 1 - threshold
}

/** The rows a Shift-click selects: every row between the anchor and the target. */
export function getRangeSelection(
  ids: readonly string[],
  anchor: string,
  target: string
) {
  const from = ids.indexOf(anchor)
  const to = ids.indexOf(target)
  if (from === -1 || to === -1) return [target]
  return ids.slice(Math.min(from, to), Math.max(from, to) + 1)
}

// MARK: Column order

/**
 * `ids` with `id` moved to where `targetId` is: after it when moving
 * forward, before it when moving back. The same array when nothing moves.
 */
export function moveColumnId(
  ids: readonly string[],
  id: string,
  targetId: string
): readonly string[] {
  const from = ids.indexOf(id)
  const to = ids.indexOf(targetId)
  if (from === -1 || to === -1 || from === to) return ids
  const next = ids.filter((current) => current !== id)
  next.splice(to, 0, id)
  return next
}

export type DataTableColumnPinning = {
  start?: string[]
  end?: string[]
}

/**
 * The state that moves column `id` to `targetId`'s place. Pinned columns
 * reorder inside their side through the pinning; the others through the
 * column order, which lists every column in its place. A move across a
 * pinned edge is a pin, not a move: null.
 */
export function getMovedColumnLayout({
  order,
  pinning,
  id,
  targetId,
}: {
  order: readonly string[]
  pinning: DataTableColumnPinning
  id: string
  targetId: string
}):
  | { columnOrder: string[]; columnPinning?: never }
  | { columnPinning: Required<DataTableColumnPinning>; columnOrder?: never }
  | null {
  const start = pinning.start ?? []
  const end = pinning.end ?? []
  const sideOf = (column: string) =>
    start.includes(column) ? "start" : end.includes(column) ? "end" : "center"
  const side = sideOf(id)
  if (side !== sideOf(targetId)) return null
  if (side === "center") {
    return { columnOrder: [...moveColumnId(order, id, targetId)] }
  }
  const moved = [...moveColumnId(side === "start" ? start : end, id, targetId)]
  return {
    columnPinning:
      side === "start"
        ? { start: moved, end: [...end] }
        : { start: [...start], end: moved },
  }
}

/** A column's extent on the inline axis: left to right, or right to left. */
export type DataTableColumnBox = { id: string; start: number; end: number }

/**
 * Where a column dragged by its head lands: the gap between columns
 * nearest the pointer, as the column it moves to (`targetId`) and the gap's
 * position (`edge`). Null in the gaps on either side of the column itself,
 * where nothing would move. Boxes are in order, on one inline axis.
 * `canDrop` leaves out gaps, by the boxes on either side of one.
 */
export function getColumnDropSlot({
  boxes,
  sourceId,
  position,
  canDrop = () => true,
}: {
  boxes: readonly DataTableColumnBox[]
  sourceId: string
  position: number
  canDrop?: (before: string | undefined, after: string | undefined) => boolean
}): { targetId: string; edge: number } | null {
  const source = boxes.findIndex((box) => box.id === sourceId)
  const last = boxes.at(-1)
  if (source === -1 || !last) return null
  // Gap g opens before column g; the last gap after the last column.
  const gaps = [...boxes.map((box) => box.start), last.end]
  let gap = 0
  let edge = last.end
  let distance = Infinity
  for (const [index, at] of gaps.entries()) {
    if (Math.abs(at - position) >= distance) continue
    if (!canDrop(boxes[index - 1]?.id, boxes[index]?.id)) continue
    gap = index
    edge = at
    distance = Math.abs(at - position)
  }
  if (gap === source || gap === source + 1) return null
  const target = boxes[gap > source ? gap - 1 : gap]
  if (!target) return null
  return { targetId: target.id, edge }
}

/** How close to an edge, in pixels, a drag starts scrolling. */
const EDGE_SCROLL_ZONE = 48
/** Pixels a frame at the very edge and beyond. */
const EDGE_SCROLL_MAX = 18

/**
 * Pixels a frame to scroll while a drag holds the pointer near the start
 * (negative) or end (positive) of a scrolling area: faster the deeper in.
 */
export function getEdgeScrollSpeed(
  pointer: number,
  start: number,
  end: number
) {
  const depth =
    pointer < start + EDGE_SCROLL_ZONE
      ? -(start + EDGE_SCROLL_ZONE - pointer)
      : pointer > end - EDGE_SCROLL_ZONE
        ? pointer - (end - EDGE_SCROLL_ZONE)
        : 0
  const share = Math.min(Math.abs(depth) / EDGE_SCROLL_ZONE, 1.5)
  return Math.sign(depth) * Math.round(share * share * EDGE_SCROLL_MAX)
}

// MARK: Editing

/** The text an editor starts from: percentages as whole percents. */
export function getEditText(type: DataTableColumnType, value: unknown) {
  if (isBlank(value)) return ""
  if (type === "percent") {
    const number = toNumber(value)
    return number === null ? "" : String(Math.round(number * 10_000) / 100)
  }
  return toText(value)
}

const NUMERIC: ReadonlySet<DataTableColumnType> = new Set([
  "number",
  "currency",
  "percent",
  "progress",
])

const LOCAL_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/

/**
 * A picked day as its cell stores it: a day (`2026-12-29`), a Date, ms or an
 * ISO moment, whichever the cell had, with a moment keeping its time. An
 * empty cell takes the form of the first of `others` that has one, or a day.
 */
export function toDateCellValue(
  day: Date | undefined,
  previous: unknown,
  others: Iterable<unknown> = []
): string | number | Date | null {
  if (!day) return null
  let sample = previous
  const empty = toTimestamp(previous) === null
  if (empty) {
    for (const other of others) {
      if (toTimestamp(other) === null) continue
      sample = other
      break
    }
  }
  const time = toTimestamp(sample)
  if (time === null || parseDay(sample)) return toDayText(day)
  const local =
    typeof sample === "string" ? LOCAL_TIME_PATTERN.exec(sample.trim()) : null
  if (local) return `${toDayText(day)}${empty ? "T00:00" : local[1]}`
  const moment = new Date(day)
  if (!empty) {
    const before = new Date(time)
    moment.setHours(
      before.getHours(),
      before.getMinutes(),
      before.getSeconds(),
      before.getMilliseconds()
    )
  }
  if (sample instanceof Date) return moment
  return typeof sample === "number" ? moment.getTime() : moment.toISOString()
}

/**
 * What an editor's text means for its column: a number for numeric types
 * (symbols and separators dropped, percents back to fractions, progress
 * kept within 0 to 100), trimmed text otherwise, and null for nothing.
 */
export function parseEditText(type: DataTableColumnType, text: string) {
  const trimmed = text.trim()
  if (trimmed === "") return null
  if (!NUMERIC.has(type)) return trimmed
  const number = Number(trimmed.replace(/[^\d.-]/g, ""))
  if (!Number.isFinite(number) || !/\d/.test(trimmed)) return null
  if (type === "percent") return number / 100
  if (type === "progress") return Math.min(100, Math.max(0, number))
  return number
}

// MARK: Sorting and querying

type ColumnDescription = {
  type: DataTableColumnType
  options?: readonly Option<string>[]
}

/** A column of a query, which can also say where its empty values go. */
type QueryColumn = ColumnDescription & { emptyValues?: DataTableEmptyValues }

const collators = new Map<string, Intl.Collator>()

function getCollator(locale: string) {
  const cached = collators.get(locale)
  if (cached) return cached
  const collator = new Intl.Collator(locale, {
    numeric: true,
    sensitivity: "base",
  })
  collators.set(locale, collator)
  return collator
}

type OptionIndex = Map<string, { label: string; rank: number }>

function indexOptions(options: readonly Option<string>[]) {
  const index: OptionIndex = new Map()
  for (const [rank, { value, label }] of options.entries()) {
    // Match the first occurrence, as find and indexOf do.
    if (!index.has(value)) index.set(value, { label, rank })
  }
  return index
}

function toLabels(
  value: unknown,
  options?: readonly Option<string>[],
  index?: OptionIndex
) {
  const label = (item: unknown) => {
    if (index)
      return typeof item === "string"
        ? (index.get(item)?.label ?? item)
        : toText(item)
    return (
      options?.find((option) => option.value === item)?.label ?? toText(item)
    )
  }
  return Array.isArray(value) ? value.map(label).join(" ") : label(value)
}

/**
 * Orders two cells of a column: numbers and dates by value, statuses by
 * their options' order, the rest by their labels. Blanks come first, so
 * they sink to the end of a descending sort.
 */
export function compareCellValues(
  a: unknown,
  b: unknown,
  column: ColumnDescription,
  locale = DATA_TABLE_LOCALE
) {
  return compareValues(a, b, column, locale)
}

/**
 * How a sorted column orders empty cells: at the same end both ways, last
 * unless asked otherwise. Undefined when neither cell is empty.
 */
export function compareEmptyValues(
  a: unknown,
  b: unknown,
  emptyValues: DataTableEmptyValues = "last"
): number | undefined {
  const blankA = isBlank(a)
  const blankB = isBlank(b)
  if (!blankA && !blankB) return undefined
  const order = Number(blankA) - Number(blankB)
  return emptyValues === "last" ? order : -order
}

/** Reuse the column's option order and labels across all row comparisons. */
export function createCellComparator(
  column: ColumnDescription,
  locale = DATA_TABLE_LOCALE
) {
  let index: OptionIndex | undefined
  return (a: unknown, b: unknown) => {
    if (column.options) index ??= indexOptions(column.options)
    return compareValues(a, b, column, locale, index)
  }
}

function compareValues(
  a: unknown,
  b: unknown,
  { type, options }: ColumnDescription,
  locale: string,
  index?: OptionIndex
) {
  const blankA = isBlank(a)
  const blankB = isBlank(b)
  if (blankA || blankB) return Number(blankB) - Number(blankA)
  if (NUMERIC.has(type)) return Number(a) - Number(b)
  if (type === "boolean") return Number(Boolean(a)) - Number(Boolean(b))
  if (type === "date") return (toTimestamp(a) ?? 0) - (toTimestamp(b) ?? 0)
  if (type === "status" && options) {
    const rank = (value: string) =>
      index
        ? (index.get(value)?.rank ?? -1)
        : options.findIndex((option) => option.value === value)
    const indexA = rank(toText(a))
    const indexB = rank(toText(b))
    if (indexA !== -1 && indexB !== -1) return indexA - indexB
  }
  return getCollator(locale).compare(
    toLabels(a, options, index),
    toLabels(b, options, index)
  )
}

const SEARCHABLE: ReadonlySet<string> = new Set<DataTableColumnType>([
  "text",
  "email",
  "link",
  "status",
  "person",
  "tags",
])

/** Whether the search reads a column: text and the labels of options. */
export function isSearchable(type: string) {
  return SEARCHABLE.has(type)
}

/** The label-aware text the search matches a cell against. */
export function getSearchText(
  value: unknown,
  options?: readonly Option<string>[]
) {
  return toLabels(value, options)
}

/**
 * The text a search matches a cell against, lowercased, or "" for a blank
 * cell. Worth keeping per row: a search over 10,000 rows asks for it on
 * every keystroke.
 */
export function toSearchText(
  value: unknown,
  options?: readonly Option<string>[]
) {
  if (isBlank(value)) return ""
  return toLabels(value, options).toLowerCase()
}

export type DataTableRowQuery = {
  sorting?: readonly { id: string; desc: boolean }[]
  filters?: readonly { id: string; value: unknown }[]
  search?: string
  /** Where empty cells sort, both ways. A column's own `emptyValues` wins. Default last. */
  emptyValues?: DataTableEmptyValues
}

/**
 * The table's sorting, filters and search applied to plain rows, so a
 * server, a worker or a test answers a query exactly as the table would.
 */
export function queryRows<TRow>(
  rows: readonly TRow[],
  { sorting = [], filters = [], search = "", emptyValues }: DataTableRowQuery,
  columns: Readonly<Record<string, QueryColumn>>,
  read: (row: TRow, columnId: string) => unknown,
  now: number = Date.now()
): TRow[] {
  const searched = Object.entries(columns).filter(([, column]) =>
    isSearchable(column.type)
  )
  const result = rows.filter((row) => {
    for (const filter of filters) {
      const column = columns[filter.id]
      if (!column) continue
      const kind = getFilterKind(column.type)
      if (!matchesFilter(kind, read(row, filter.id), filter.value, now)) {
        return false
      }
    }
    if (search.trim() === "") return true
    return searched.some(([id, column]) =>
      matchesSearch(getSearchText(read(row, id), column.options), search)
    )
  })
  const sorts = sorting.flatMap((sort) => {
    const column = columns[sort.id]
    return column
      ? [
          {
            ...sort,
            compare: createCellComparator(column),
            emptyValues: column.emptyValues ?? emptyValues,
          },
        ]
      : []
  })
  if (sorts.length === 0) return result
  return result.sort((a, b) => {
    for (const sort of sorts) {
      const left = read(a, sort.id)
      const right = read(b, sort.id)
      const empty = compareEmptyValues(left, right, sort.emptyValues)
      if (empty) return empty
      if (empty === 0) continue
      const order = sort.compare(left, right)
      if (order !== 0) return sort.desc ? -order : order
    }
    return 0
  })
}

/**
 * Every calculation each column's footer offers, over the rows a query
 * matched: what a server sends as a page's `aggregates`, so the footer
 * covers every match and not just the rows loaded so far.
 */
export function summarizeRows<TRow>(
  rows: readonly TRow[],
  columns: Readonly<Record<string, ColumnDescription>>,
  read: (row: TRow, columnId: string) => unknown
): Record<string, Partial<Record<DataTableAggregate, number | string | null>>> {
  return Object.fromEntries(
    Object.entries(columns).map(([id, column]) => {
      const values = rows.map((row) => read(row, id))
      // Milliseconds would be the day before for a browser west of here.
      const inDays =
        column.type === "date" &&
        values.every((value) => isBlank(value) || parseDay(value) !== null)
      return [
        id,
        Object.fromEntries(
          getAggregateOptions(column.type).map((aggregate) => {
            const value = getAggregateValue(aggregate, values, column.type)
            return [
              aggregate,
              inDays && value !== null && !COUNTING.has(aggregate)
                ? toDayText(new Date(value))
                : value,
            ]
          })
        ),
      ]
    })
  )
}

// MARK: Windows

/**
 * Rows a loader returned a window at a time, laid out by position: the
 * table's rows in order, the row at a position (or nothing, for a window
 * not loaded yet) and each row's position.
 */
export function indexWindows<T>(
  windows: ReadonlyMap<number, readonly T[]>,
  size: number
) {
  const rows: T[] = []
  const positions: number[] = []
  const starts = new Map<number, { start: number; length: number }>()
  for (const [window, items] of [...windows].sort(([a], [b]) => a - b)) {
    starts.set(window, { start: rows.length, length: items.length })
    for (const [index, item] of items.entries()) {
      positions.push(window * size + index)
      rows.push(item)
    }
  }
  return {
    rows,
    rowIndexAt: (position: number) => {
      const window = Math.floor(position / size)
      const loaded = starts.get(window)
      const offset = position - window * size
      return loaded && offset < loaded.length
        ? loaded.start + offset
        : undefined
    },
    positionOf: (rowIndex: number) => positions[rowIndex] ?? rowIndex,
  }
}

/** TanStack consumes a dense array. A value edit keeps both position lookups. */
export function replaceIndexedRow<T>(
  index: ReturnType<typeof indexWindows<T>>,
  position: number,
  next: T
) {
  const offset = index.rowIndexAt(position)
  if (offset === undefined) return index
  const rows = index.rows.slice()
  rows[offset] = next
  return { ...index, rows }
}

/** Copy the edited page. Sparse positions remain stable as other pages arrive. */
export function replaceDataTableWindowRow<T>(
  windows: ReadonlyMap<number, T[]>,
  position: number,
  size: number,
  next: T,
  expected: T | undefined
) {
  const page = Math.floor(position / size)
  const rows = windows.get(page)
  const offset = position % size
  if (
    !rows ||
    offset >= rows.length ||
    !Object.is(rows[offset], expected) ||
    Object.is(rows[offset], next)
  )
    return windows
  const edited = rows.slice()
  edited[offset] = next
  return new Map(windows).set(page, edited)
}

export function retainDataTableWindows<T>(
  windows: ReadonlyMap<number, T[]>,
  first: number,
  last: number,
  limit: number
) {
  if (windows.size <= limit) return windows
  const distance = (page: number) => Math.max(first - page, page - last, 0)
  const removable = [...windows.keys()]
    .filter((page) => distance(page) > 0)
    .sort((a, b) => distance(b) - distance(a))
  if (!removable.length) return windows
  const retained = new Map(windows)
  for (const page of removable) {
    if (retained.size <= limit) break
    retained.delete(page)
  }
  return retained
}

/** The windows a range of positions needs that aren't loaded, out or failed. */
export function getWindowsToLoad({
  start,
  end,
  size,
  total,
  loaded,
  pending,
  failed,
}: {
  start: number
  end: number
  size: number
  total: number
  loaded: ReadonlySet<number>
  pending: ReadonlySet<number>
  failed: ReadonlySet<number>
}) {
  if (total <= 0) return []
  const first = Math.floor(Math.max(0, start) / size)
  const last = Math.floor(Math.min(end, total - 1) / size)
  const windows: number[] = []
  for (let window = first; window <= last; window++) {
    if (!loaded.has(window) && !pending.has(window) && !failed.has(window)) {
      windows.push(window)
    }
  }
  return windows
}

/** Requests out for windows the scroll has left, a window either side kept. */
export function getWindowsToCancel(
  pending: Iterable<number>,
  first: number,
  last: number
) {
  return [...pending].filter(
    (window) => window < first - 1 || window > last + 1
  )
}
