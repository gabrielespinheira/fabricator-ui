"use client"

// The root's language for the components that write dates with date-fns. A
// date-fns `Locale` is a file per language an app has to import; this makes
// one from the browser's own `Intl`, so a BCP 47 tag is enough. A component's
// own `locale` prop still wins.
import * as React from "react"
import { type Locale } from "date-fns"
import { enUS } from "date-fns/locale/en-US"

import { DEFAULT_LOCALE, getWeekStart, useLocale } from "./locale"

/** What a date names, as in the Date Picker. */
type DateUnit = "day" | "month" | "year"

// The pickers count in Gregorian days and write the digits a person types.
const CALENDAR: Intl.DateTimeFormatOptions = {
  calendar: "gregory",
  numberingSystem: "latn",
  timeZone: "UTC",
}

// Names and patterns are read from whole texts, not from `formatToParts`:
// Hermes calls a weekday alone a literal, and loses count after a quoted word.

/** `length` values, one per month or weekday, each written alone. */
function getNames(
  tag: string,
  dates: Date[],
  options: Intl.DateTimeFormatOptions
) {
  const format = new Intl.DateTimeFormat(tag, { ...CALENDAR, ...options })
  return dates.map((date) => format.format(date).trim())
}

const getSharedStart = (a: string, b: string) => {
  let length = 0
  while (length < a.length && a[length] === b[length]) length += 1
  return length
}

/**
 * Month names as written beside a day, where some languages decline them:
 * "29 grudnia", but "grudzień" alone.
 */
function getMonthsInDates(
  tag: string,
  width: "long" | "short",
  alone: string[]
) {
  const texts = getNames(tag, MONTHS, { day: "numeric", month: width })
  return texts.map((text, month) => {
    const name = alone[month] ?? ""
    const lower = name.toLocaleLowerCase(tag)
    // "3月", "tháng 3": a name with a number in it is never declined.
    if (/\d/.test(name)) {
      const at = text.toLocaleLowerCase(tag).indexOf(lower)
      return at < 0 ? name : text.slice(at, at + name.length)
    }
    const [found] = (text.match(/[\p{L}\p{M}]+\.?/gu) ?? [])
      .map((word) => ({
        word,
        shared: getSharedStart(word.toLocaleLowerCase(tag), lower),
      }))
      .sort((a, b) => b.shared - a.shared || b.word.length - a.word.length)
    return found?.word ?? name
  })
}

const MONTHS = Array.from(
  { length: 12 },
  (_, month) => new Date(Date.UTC(2026, month, 15))
)
// 4 January 2026 is a Sunday, date-fns' day 0.
const WEEKDAYS = Array.from(
  { length: 7 },
  (_, day) => new Date(Date.UTC(2026, 0, 4 + day))
)

const withoutDot = (name: string) => name.replace(/\.$/, "")

/** Reads the longest of `names` a text starts with, with or without its dot. */
function matchName(names: string[][], text: string) {
  const lower = text.toLocaleLowerCase()
  const found = names
    .flatMap((list) => list.map((name, value) => ({ name, value })))
    .flatMap(({ name, value }) => [
      { name, value },
      { name: withoutDot(name), value },
    ])
    .filter(({ name }) => name && lower.startsWith(name.toLocaleLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0]
  if (!found) return null
  return { value: found.value, rest: text.slice(found.name.length) }
}

type NameWidth = "wide" | "abbreviated"

function createDateLocale(tag: string): Locale {
  const alone = {
    wide: getNames(tag, MONTHS, { month: "long" }),
    abbreviated: getNames(tag, MONTHS, { month: "short" }),
  }
  const months = {
    formatting: {
      wide: getMonthsInDates(tag, "long", alone.wide),
      abbreviated: getMonthsInDates(tag, "short", alone.abbreviated),
    },
    standalone: alone,
  }
  const weekdays = {
    wide: getNames(tag, WEEKDAYS, { weekday: "long" }),
    abbreviated: getNames(tag, WEEKDAYS, { weekday: "short" }),
    narrow: getNames(tag, WEEKDAYS, { weekday: "narrow" }),
  }
  const toWidth = (width: string | undefined): NameWidth =>
    width === "wide" || width === undefined ? "wide" : "abbreviated"
  return {
    ...enUS,
    code: tag,
    localize: {
      ...enUS.localize,
      month: (month, { width, context = "formatting" } = {}) =>
        months[context][toWidth(width)][month] ?? "",
      day: (day, { width } = {}) => {
        if (width === "narrow") return weekdays.narrow[day] ?? ""
        const name = weekdays[toWidth(width)][day] ?? ""
        return width === "short" ? withoutDot(name) : name
      },
    },
    match: {
      ...enUS.match,
      month: (text, options) =>
        // date-fns gives months as its own union of 0 to 11.
        (matchName(
          [
            months.formatting.wide,
            months.formatting.abbreviated,
            months.standalone.wide,
            months.standalone.abbreviated,
          ],
          text
        ) ?? enUS.match.month(text, options)) as ReturnType<
          Locale["match"]["month"]
        >,
    },
    options: { ...enUS.options, weekStartsOn: getWeekStart(tag) },
  }
}

const locales = new Map<string, Locale>()

/** A date-fns locale for a BCP 47 tag: its names, its week and its code. */
function getDateLocale(tag: string): Locale {
  let locale = locales.get(tag)
  if (!locale) {
    locale = createDateLocale(tag)
    locales.set(tag, locale)
  }
  return locale
}

const PATTERN_OPTIONS: Record<DateUnit, Intl.DateTimeFormatOptions> = {
  day: { dateStyle: "medium" },
  month: { month: "short", year: "numeric" },
  year: { year: "numeric" },
}

/**
 * How a language writes a day, a month or a year, as a date-fns pattern, so
 * what a field shows is also what it reads: `d 'de' MMM 'de' yyyy`.
 */
function getLocaleDateFormat(
  tag: string,
  shape: DateUnit | Intl.DateTimeFormatOptions
) {
  const options = typeof shape === "string" ? PATTERN_OPTIONS[shape] : shape
  const isLong = options.month === "long" || options.dateStyle === "long"
  // The 5th of March 2026: three numbers that can't be mistaken for each
  // other, and a zero in front shows.
  const text = new Intl.DateTimeFormat(tag, {
    ...CALENDAR,
    ...options,
  }).format(new Date(Date.UTC(2026, 2, 5)))
  const { localize } = getDateLocale(tag)
  const names = (["wide", "abbreviated"] as const)
    .flatMap((width) =>
      (["formatting", "standalone"] as const).map((context) =>
        localize.month(2, { width, context })
      )
    )
    .filter((name) => name && !/\d/.test(name))
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/\./g, "\\."))
  return text
    .split(new RegExp(`(${["2026", ...names, "0?5", "0?3"].join("|")})`))
    .map((piece, at) => {
      if (at % 2 === 0) {
        return /\p{L}|'/u.test(piece)
          ? piece.replace(/[^\s]+/g, (word) => `'${word.replace(/'/g, "''")}'`)
          : piece
      }
      if (piece === "2026") return "yyyy"
      if (piece.endsWith("5")) return piece.length === 2 ? "dd" : "d"
      if (piece.endsWith("3")) return piece.length === 2 ? "MM" : "M"
      return isLong ? "MMMM" : "MMM"
    })
    .join("")
    .trim()
}

/** A component's own date-fns locale, else the root's language, else English. */
function useDateLocale(own?: Locale): Locale | undefined {
  const tag = useLocale()
  return React.useMemo(
    () => own ?? (tag === DEFAULT_LOCALE ? undefined : getDateLocale(tag)),
    [own, tag]
  )
}

export { getDateLocale, getLocaleDateFormat, useDateLocale }
