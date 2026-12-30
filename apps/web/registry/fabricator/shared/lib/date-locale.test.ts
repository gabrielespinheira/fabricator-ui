import { afterEach, describe, expect, test } from "bun:test"

import { getDateLocale, getLocaleDateFormat } from "./date-locale"
import {
  formatDateValue,
  getDateGridOptions,
  parseDateText,
} from "./date-picker-model"
import { getWeekStart } from "./locale"

const TAGS = [
  "pt-BR",
  "de-DE",
  "fr-FR",
  "es-MX",
  "pl-PL",
  "ru-RU",
  "ja-JP",
  "ko-KR",
  "ar-EG",
  "sv-SE",
  "en-GB",
  "he-IL",
]
const referenceDate = new Date(2026, 11, 29)

describe("a date in the root's language", () => {
  test("is written the way the language writes it", () => {
    const day = new Date(2026, 11, 5)
    const write = (tag: string) =>
      formatDateValue(day, {
        locale: getDateLocale(tag),
        format: getLocaleDateFormat(tag, "day"),
      })
    expect(write("pt-BR")).toBe("5 de dez. de 2026")
    expect(write("de-DE")).toBe("05.12.2026")
    expect(write("pl-PL")).toBe("5 gru 2026")
    expect(write("en-GB")).toBe("5 Dec 2026")
  })

  test.each(TAGS)("%s: a field reads back what it shows", (tag) => {
    const locale = getDateLocale(tag)
    for (const granularity of ["day", "month"] as const) {
      const format = getLocaleDateFormat(tag, granularity)
      for (let month = 0; month < 12; month += 1) {
        const date = new Date(2026, month, granularity === "day" ? 9 : 1)
        const text = formatDateValue(date, { locale, format, granularity })
        const read = parseDateText(text, {
          locale,
          format,
          granularity,
          referenceDate,
        })
        expect(`${text}: ${read?.toDateString()}`).toBe(
          `${text}: ${date.toDateString()}`
        )
      }
    }
  })

  test("today and tomorrow are read in it, and still in English", () => {
    const read = (text: string) =>
      parseDateText(text, {
        locale: getDateLocale("pt-BR"),
        referenceDate,
      })?.getDate()
    expect(read("hoje")).toBe(29)
    expect(read("Amanhã")).toBe(30)
    expect(read("ontem")).toBe(28)
    expect(read("tomorrow")).toBe(30)
  })

  test("a grid of months has its names", () => {
    const [january] = getDateGridOptions(referenceDate, {
      granularity: "month",
      locale: getDateLocale("fr-FR"),
    })
    expect(january?.label).toBe("janv.")
    expect(january?.fullLabel).toBe("janvier 2026")
  })

  test("the week starts where the language starts it", () => {
    expect(getDateLocale("pt-BR").options?.weekStartsOn).toBe(0)
    expect(getDateLocale("de-DE").options?.weekStartsOn).toBe(1)
    expect(getDateLocale("ar-EG").options?.weekStartsOn).toBe(6)
  })
})

// React Native's engine has no Intl.Locale, and `formatToParts` calls a name
// written alone a literal, so neither may be needed.
describe("on Hermes", () => {
  const { Locale } = Intl
  const { formatToParts } = Intl.DateTimeFormat.prototype
  afterEach(() => {
    Object.defineProperty(Intl, "Locale", {
      configurable: true,
      value: Locale,
      writable: true,
    })
    Intl.DateTimeFormat.prototype.formatToParts = formatToParts
  })

  test("names, patterns and the week come out the same", () => {
    Reflect.deleteProperty(Intl, "Locale")
    Reflect.deleteProperty(Intl.DateTimeFormat.prototype, "formatToParts")
    // Tags no other test has made, as each is made once.
    expect(getDateLocale("en").localize.day(4, { width: "abbreviated" })).toBe(
      "Thu"
    )
    expect(getDateLocale("pl").localize.month(11)).toBe("grudnia")
    expect(
      getDateLocale("pl").localize.month(11, { context: "standalone" })
    ).toBe("grudzień")
    expect(getDateLocale("pt").localize.month(2)).toBe("março")
    expect(getDateLocale("ja").localize.month(2)).toBe("3月")
    expect(getLocaleDateFormat("pt", "day")).toBe("d 'de' MMM 'de' yyyy")
    expect(getLocaleDateFormat("de", "day")).toBe("dd.MM.yyyy")
    expect(["en", "pt-BR", "de", "ar", "ar-SA", "fr-CA"].map(getWeekStart))
      // Only Arabic as Egypt writes it starts on Saturday.
      .toEqual([0, 0, 1, 6, 0, 0])
  })

  test("the week starts where CLDR says, region by region", () => {
    const tags = TAGS.concat("en-US", "fr-CA", "ar-AE", "hi-IN", "nl-NL", "th")
    const native = tags.map(getWeekStart)
    Reflect.deleteProperty(Intl, "Locale")
    expect(tags.map(getWeekStart)).toEqual(native)
  })
})
