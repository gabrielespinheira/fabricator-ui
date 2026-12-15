import * as React from "react"
import type * as DayPickerModule from "react-day-picker"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import * as BaseCalendar from "@/registry/bases/base/ui/calendar"

// The site's icon placeholder reads its settings from the URL (nuqs); the CLI
// replaces it with the project's icon library at install time.
vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

const BASES = [["base", BaseCalendar]] as const

const month = new Date(2026, 10, 1)

const { calendarParts } = vi.hoisted(() => {
  const calendarParts: Record<string, unknown>[] = []
  return { calendarParts }
})

vi.mock("react-day-picker", async (importOriginal) => {
  const original = await importOriginal<typeof DayPickerModule>()
  return {
    ...original,
    DayPicker: (props: React.ComponentProps<typeof original.DayPicker>) => {
      calendarParts.push({ ...props.components })
      return <original.DayPicker {...props} />
    },
  }
})

describe.each(BASES)("%s calendar", (_, { Calendar }) => {
  it("keeps the root and day component types when selection changes", () => {
    calendarParts.length = 0
    renderToStaticMarkup(<Calendar mode="single" month={month} />)
    renderToStaticMarkup(
      <Calendar mode="single" month={month} selected={month} />
    )
    const [before, after] = calendarParts
    for (const part of ["Root", "Chevron", "Day", "DayButton", "WeekNumber"]) {
      expect(after[part], `${part} must keep its mounted subtree`).toBe(
        before[part]
      )
    }
  })

  it("picks the month and the year with the library's Select", () => {
    const html = renderToStaticMarkup(
      <Calendar
        mode="single"
        captionLayout="dropdown"
        defaultMonth={month}
        startMonth={new Date(2020, 0)}
        endMonth={new Date(2030, 11)}
      />
    )

    const triggers = html.match(/data-slot="select-trigger"/g) ?? []
    expect(triggers).toHaveLength(2)
    expect(html).toContain("Nov")
    expect(html).toContain("2026")
    const nativeSelects = html.match(/<select[^>]*>/g) ?? []
    // Only hidden ones: DayPicker's change handler, and Radix's form select.
    expect(nativeSelects.length).toBeGreaterThan(0)
    for (const tag of nativeSelects) {
      expect(tag).toMatch(/ hidden=""| aria-hidden="true"/)
    }
  })

  it("keeps the plain caption by default", () => {
    const html = renderToStaticMarkup(
      <Calendar mode="single" defaultMonth={month} />
    )

    expect(html).not.toContain('data-slot="select-trigger"')
    expect(html).toContain("November 2026")
  })

  // The range band is drawn on the day cells: each cell says where a run of
  // the band starts and ends, so its corners round there and only there.
  it("rounds the range band at the range ends and at each week's edges", () => {
    const html = renderToStaticMarkup(
      <Calendar
        mode="range"
        defaultMonth={new Date(2026, 0, 1)}
        selected={{ from: new Date(2026, 0, 12), to: new Date(2026, 0, 21) }}
      />
    )
    const band = (day: number) => {
      const cell = html.match(
        new RegExp(
          `<td[^>]*data-day="2026-01-${String(day).padStart(2, "0")}"[^>]*>`
        )
      )?.[0]
      return {
        start: cell?.includes('data-band-start="true"'),
        end: cell?.includes('data-band-end="true"'),
      }
    }

    expect(band(12)).toEqual({ start: true, end: false })
    expect(band(13)).toEqual({ start: false, end: false })
    // Saturday ends the week's run, Sunday starts the next.
    expect(band(17)).toEqual({ start: false, end: true })
    expect(band(18)).toEqual({ start: true, end: false })
    expect(band(21)).toEqual({ start: false, end: true })
    expect(band(22)).toEqual({ start: false, end: false })
  })

  it("ends the range band at the month's edge when outside days are hidden", () => {
    const html = renderToStaticMarkup(
      <Calendar
        mode="range"
        showOutsideDays={false}
        defaultMonth={new Date(2026, 10, 1)}
        selected={{ from: new Date(2026, 10, 20), to: new Date(2026, 11, 10) }}
      />
    )
    // 30 November 2026 is a Monday, the month's last day.
    const cell = html.match(/<td[^>]*data-day="2026-11-30"[^>]*>/)?.[0]
    expect(cell).toContain('data-band-end="true"')
    expect(cell).not.toContain('data-band-start="true"')
  })

  it("starts the week on the locale's day for the band's edges", () => {
    const html = renderToStaticMarkup(
      <Calendar
        mode="range"
        weekStartsOn={1}
        defaultMonth={new Date(2026, 0, 1)}
        selected={{ from: new Date(2026, 0, 12), to: new Date(2026, 0, 21) }}
      />
    )
    // With Monday first, Sunday the 18th ends a row and Monday the 19th starts one.
    expect(html.match(/<td[^>]*data-day="2026-01-18"[^>]*>/)?.[0]).toContain(
      'data-band-end="true"'
    )
    expect(html.match(/<td[^>]*data-day="2026-01-19"[^>]*>/)?.[0]).toContain(
      'data-band-start="true"'
    )
  })

  it("names each day with the number it shows, in the calendar's locale", () => {
    const html = renderToStaticMarkup(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 11, 1)}
        selected={new Date(2026, 11, 18)}
      />
    )
    const label = (day: string) =>
      html.match(
        new RegExp(`<button[^>]*data-day="${day}"[^>]*aria-label="([^"]*)"`)
      )?.[1] ??
      html.match(
        new RegExp(`<button[^>]*aria-label="([^"]*)"[^>]*data-day="${day}"`)
      )?.[1]
    // The visible "18" is a word of the name, so voice control finds it.
    expect(label("12/18/2026")).toBe("Friday, December 18, 2026, selected")
    expect(label("12/1/2026")).toBe("Tuesday, December 1, 2026")
  })

  it("keeps one hidden option per dropdown even for a century of years", () => {
    const html = renderToStaticMarkup(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={month}
        startMonth={new Date(1927, 0)}
        endMonth={new Date(2026, 11)}
      />
    )

    expect(html.match(/<option\b/g)).toHaveLength(2)
  })
})
