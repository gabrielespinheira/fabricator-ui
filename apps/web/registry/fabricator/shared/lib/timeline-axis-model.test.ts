import { describe, expect, it } from "vitest"

import {
  formatEventDate,
  parseEventDate,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  createTimelineAxis,
  getAxisOffset,
  getAxisSpan,
  getAxisTime,
  getNonWorkingSpans,
  getSnapUnits,
  moveAxisTime,
  snapAxisTime,
  type TimelineAxisOptions,
} from "@/registry/fabricator/shared/lib/timeline-axis-model"

const LISBON = "Europe/Lisbon"

const at = (value: string, timeZone = LISBON) =>
  +parseEventDate(value, timeZone)
const read = (time: number, timeZone = LISBON) =>
  formatEventDate(new Date(time), "local", timeZone).slice(0, 16)

function axis(patch: Partial<TimelineAxisOptions> = {}) {
  return createTimelineAxis({
    view: "day",
    date: parseEventDate("2026-12-10", LISBON),
    timeZone: LISBON,
    locale: "en-US",
    hourCycle: "h12",
    weekStartsOn: 1,
    showWeekends: true,
    ...patch,
  })
}

describe("createTimelineAxis", () => {
  it("gives a day 24 hour slots", () => {
    const day = axis()
    expect(day.unit).toBe("hour")
    expect(day.size).toBe(24)
    expect(day.ticks).toHaveLength(24)
    expect(day.ticks[9]).toMatchObject({ offset: 9, size: 1, label: "9 AM" })
    expect(day.groups).toHaveLength(1)
  })

  it("cuts the day to the visible hours", () => {
    const day = axis({ visibleHours: { start: 8, end: 18 } })
    expect(day.size).toBe(10)
    expect(day.ticks[0]?.label).toBe("8 AM")
    expect(read(day.segments[0]!.start)).toBe("2026-12-10T08:00")
    expect(read(day.segments[0]!.end)).toBe("2026-12-10T18:00")
  })

  it("gives a week seven day groups of hours, or seven day slots", () => {
    const hours = axis({ view: "week", unit: "hour" })
    expect(hours.size).toBe(168)
    expect(hours.groups).toHaveLength(7)
    const days = axis({ view: "week", unit: "day" })
    expect(days.size).toBe(7)
    expect(days.ticks).toHaveLength(7)
    expect(read(days.segments[0]!.start)).toBe("2026-12-07T00:00")
  })

  it("leaves hidden weekends out", () => {
    const week = axis({ view: "week", unit: "day", showWeekends: false })
    expect(week.size).toBe(5)
    expect(getAxisOffset(week, at("2026-12-12T12:00"))).toBe(5)
  })

  it("shows a month's own days, in day slots", () => {
    const month = axis({ view: "month" })
    expect(month.unit).toBe("day")
    expect(month.size).toBe(31)
    expect(read(month.segments[0]!.start)).toBe("2026-12-01T00:00")
  })

  it("draws a daylight saving day with the hours it has", () => {
    const spring = axis({ date: parseEventDate("2026-03-29", LISBON) })
    expect(spring.size).toBe(23)
    expect(spring.ticks.map((tick) => tick.label).slice(0, 3)).toEqual([
      "12 AM",
      "2 AM",
      "3 AM",
    ])
    const autumn = axis({ date: parseEventDate("2026-10-25", LISBON) })
    expect(autumn.size).toBe(25)
    const lordHowe = "Australia/Lord_Howe"
    const half = axis({
      date: parseEventDate("2026-10-04", lordHowe),
      timeZone: lordHowe,
    })
    expect(half.size).toBe(23.5)
  })
})

describe("offsets", () => {
  it("places a time and reads it back", () => {
    const week = axis({ view: "week", unit: "hour" })
    const time = at("2026-12-09T13:30")
    expect(getAxisOffset(week, time)).toBe(61.5)
    expect(getAxisTime(week, 61.5)).toBe(time)
  })

  it("clamps outside the range and across hidden time", () => {
    const day = axis({ visibleHours: { start: 8, end: 18 } })
    expect(getAxisOffset(day, at("2026-12-10T06:00"))).toBe(0)
    expect(getAxisOffset(day, at("2026-12-10T22:00"))).toBe(10)
    expect(getAxisTime(day, -3)).toBe(at("2026-12-10T08:00"))
    expect(getAxisTime(day, 99)).toBe(at("2026-12-10T18:00"))
  })

  it("gives an event's span with the ends it runs past", () => {
    const day = axis()
    expect(
      getAxisSpan(day, at("2026-12-10T09:00"), at("2026-12-10T10:30"))
    ).toEqual({ from: 9, to: 10.5, startsBefore: false, endsAfter: false })
    expect(
      getAxisSpan(day, at("2026-12-09T20:00"), at("2026-12-11T10:00"))
    ).toEqual({ from: 0, to: 24, startsBefore: true, endsAfter: true })
  })

  it("gives nothing for an event in hidden time or outside", () => {
    const day = axis({ visibleHours: { start: 8, end: 18 } })
    expect(
      getAxisSpan(day, at("2026-12-10T05:00"), at("2026-12-10T07:00"))
    ).toBeUndefined()
    expect(
      getAxisSpan(day, at("2026-12-11T09:00"), at("2026-12-11T10:00"))
    ).toBeUndefined()
  })
})

describe("snapping", () => {
  it("snaps to the slot in hours and to the day in days", () => {
    const day = axis()
    expect(read(snapAxisTime(day, 9.6, 15))).toBe("2026-12-10T09:30")
    expect(read(snapAxisTime(day, 9.99, 15, "round"))).toBe("2026-12-10T10:00")
    const month = axis({ view: "month" })
    expect(read(snapAxisTime(month, 9.6, 15))).toBe("2026-12-10T00:00")
    expect(getSnapUnits(day, 15)).toBe(0.25)
    expect(getSnapUnits(month, 15)).toBe(1)
  })

  it("moves by wall time across a clock change", () => {
    const march = axis({
      view: "month",
      date: parseEventDate("2026-03-10", LISBON),
    })
    const time = at("2026-03-28T09:00")
    expect(read(moveAxisTime(march, time, 1, 15))).toBe("2026-03-29T09:00")
    expect(read(moveAxisTime(axis(), at("2026-12-10T09:00"), -2, 15))).toBe(
      "2026-12-10T08:30"
    )
  })
})

describe("getNonWorkingSpans", () => {
  const hours = { days: [1, 2, 3, 4, 5] as const, start: "09:00", end: "17:00" }
  const businessHours = { ...hours, days: [...hours.days] }

  it("shades outside working hours in hour slots", () => {
    expect(getNonWorkingSpans(axis(), businessHours)).toEqual([
      { from: 0, to: 9 },
      { from: 17, to: 24 },
    ])
  })

  it("joins a night to the next morning and shades whole days in day slots", () => {
    const week = axis({ view: "week", unit: "hour" })
    expect(getNonWorkingSpans(week, businessHours)[1]).toEqual({
      from: 17,
      to: 33,
    })
    expect(
      getNonWorkingSpans(axis({ view: "week", unit: "day" }), businessHours)
    ).toEqual([{ from: 5, to: 7 }])
  })
})
