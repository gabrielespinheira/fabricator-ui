import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { estimateTextWidth } from "./chart-model"
import { getTimeRows, getTimeTicks, getTimeTitle } from "./chart-time-model"

const ZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/New_York",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Pacific/Kiritimati",
  "Pacific/Pago_Pago",
]
const zone = process.env.TZ

function useZone(name: string) {
  process.env.TZ = name
}

beforeEach(() => useZone("America/New_York"))
afterEach(() => {
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
})

const read = (days: unknown[]) =>
  getTimeRows(
    days.map((day) => ({ day })),
    "day"
  )

function getTicks(
  from: string,
  to: string,
  { width = 600, locale = "en-US", weekStart = 0 } = {}
) {
  const { time } = read([from, to])
  return getTimeTicks({
    start: time.values[0] ?? 0,
    end: time.values[1] ?? 0,
    width,
    fontSize: 12,
    isCalendar: time.isCalendar,
    locale,
    weekStart,
  })
}

const labels = (...range: Parameters<typeof getTicks>) =>
  getTicks(...range).map((tick) => tick.label)

describe("getTimeRows", () => {
  it("places calendar days the same in every time zone", () => {
    const placed = ZONES.map((name) => {
      useZone(name)
      const rows = read(["2026-01-01", "2026-01-02", "2026-12-31"])
      return [
        rows.time.values,
        rows.time.values.map((at) => getTimeTitle(at, rows.time, "en-US")),
      ]
    })
    expect(new Set(placed.map((value) => JSON.stringify(value))).size).toBe(1)
    expect(placed[0]?.[1]).toEqual([
      "Jan 1, 2026",
      "Jan 2, 2026",
      "Dec 31, 2026",
    ])
  })

  it("keeps a day one day wide across a clock change", () => {
    const { time } = read(["2026-03-07", "2026-03-08", "2026-03-09"])
    const [first = 0, second = 0, third = 0] = time.values
    expect(third - second).toBe(second - first)
  })

  it("reads a Date, an ISO string and epoch milliseconds as the same moment", () => {
    const at = Date.UTC(2026, 2, 3, 14, 30)
    const { time } = read([
      new Date(at),
      "2026-03-03T14:30:00.000Z",
      at,
      "2026-03-03T16:30+02:00",
      "2026-03-03 14:30:00+00",
      "2026-03-03T09:30",
    ])
    expect(time.values).toEqual([at, at, at, at, at, at])
    // Engines join the date and the time differently.
    expect(getTimeTitle(at, time, "en-US")).toMatch(
      /^Mar 3, 2026(,| at) 9:30\sAM$/
    )
  })

  it("puts a calendar day among timestamps at its local midnight", () => {
    const { time } = read(["2026-03-03", "2026-03-03T09:30"])
    expect(time.isCalendar).toBe(false)
    expect(time.values[0]).toBe(new Date(2026, 2, 3).getTime())
  })

  it("sorts unsorted rows and remembers where each came from", () => {
    const rows = read(["2026-03-01", "2026-01-01", "2026-02-01"])
    expect(rows.data.map((row) => row.day)).toEqual([
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ])
    expect(rows.order).toEqual([1, 2, 0])
  })

  it("leaves out rows whose date can't be read", () => {
    const rows = read([
      "2026-01-01",
      "soon",
      null,
      undefined,
      new Date("nope"),
      Number.NaN,
      "2026-02-30",
      "2026-13-01",
      "2026-01-02",
    ])
    expect(rows.data).toHaveLength(2)
    expect(rows.order).toEqual([0, 8])
  })

  it("gives the same rows back when there is nothing to change", () => {
    const data = [{ day: "2026-01-01" }, { day: "2026-01-02" }]
    const rows = getTimeRows(data, "day")
    expect(rows.data).toBe(data)
    expect(rows.order).toBeNull()
  })

  it("reads months and years as their first day", () => {
    expect(read(["2026", "2026-02"]).time.values).toEqual([
      Date.UTC(2026, 0, 1),
      Date.UTC(2026, 1, 1),
    ])
  })
})

describe("getTimeTicks", () => {
  it("ticks a year by month, naming the year in January", () => {
    expect(labels("2025-12-20", "2026-12-31")).toEqual([
      "2026",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ])
  })

  it("steps to quarters, then years, as the span grows", () => {
    expect(labels("2024-01-01", "2026-12-31", { width: 560 })).toEqual([
      "2024",
      "Apr",
      "Jul",
      "Oct",
      "2025",
      "Apr",
      "Jul",
      "Oct",
      "2026",
      "Apr",
      "Jul",
      "Oct",
    ])
    expect(labels("1990-06-01", "2026-06-01", { width: 480 })).toEqual([
      "1995",
      "2000",
      "2005",
      "2010",
      "2015",
      "2020",
      "2025",
    ])
  })

  it("starts weeks on the day the locale does", () => {
    const days = { width: 480 }
    expect(labels("2026-03-01", "2026-04-20", days)).toEqual([
      "Mar 1",
      "Mar 8",
      "Mar 15",
      "Mar 22",
      "Mar 29",
      "Apr 5",
      "Apr 12",
      "Apr 19",
    ])
    expect(
      labels("2026-03-01", "2026-04-20", { ...days, weekStart: 1 })[0]
    ).toBe("Mar 2")
  })

  it("never ticks finer than a day between calendar days", () => {
    expect(labels("2026-03-01", "2026-03-03", { width: 900 })).toEqual([
      "Mar 1",
      "Mar 2",
      "Mar 3",
    ])
  })

  it("ticks hours in local time and names the day at midnight", () => {
    const found = labels("2026-03-03T18:00", "2026-03-04T18:00", {
      width: 600,
    }).map((label) => label.replace(/\s/g, " "))
    expect(found).toEqual([
      "6:00 PM",
      "9:00 PM",
      "Mar 4",
      "3:00 AM",
      "6:00 AM",
      "9:00 AM",
      "12:00 PM",
      "3:00 PM",
      "6:00 PM",
    ])
  })

  it("keeps hours round through a clock change", () => {
    const found = getTicks("2026-03-08T00:00", "2026-03-09T00:00", {
      width: 900,
    })
    expect(found.map((tick) => new Date(tick.at).getHours())).toEqual([
      0, 3, 6, 9, 12, 15, 18, 21, 0,
    ])
  })

  it("writes labels in the locale", () => {
    expect(
      labels("2026-01-15", "2026-04-15", { locale: "pt-BR", width: 400 })
    ).toContain("fev.")
  })

  it("never lets two labels touch, at any span and width", () => {
    const spans: [string, string][] = [
      ["2026-03-03T10:00:00", "2026-03-03T10:00:20"],
      ["2026-03-03T10:00", "2026-03-03T10:12"],
      ["2026-03-03T10:00", "2026-03-03T19:00"],
      ["2026-03-01", "2026-03-09"],
      ["2026-01-01", "2026-12-31"],
      ["2019-05-01", "2026-12-31"],
      ["1900-01-01", "2026-12-31"],
    ]
    for (const [from, to] of spans) {
      for (const width of [90, 220, 340, 700, 1400]) {
        for (const locale of ["en-US", "de-DE", "pt-BR"]) {
          const ticks = getTicks(from, to, { width, locale })
          const start = read([from, to]).time.values
          const span = (start[1] ?? 0) - (start[0] ?? 0)
          expect(ticks.length, `${from} ${width}`).toBeGreaterThan(0)
          ticks.forEach((tick, index) => {
            const next = ticks[index + 1]
            if (!next) return
            const gap = ((next.at - tick.at) / span) * width
            const room =
              (estimateTextWidth(tick.label, 12) +
                estimateTextWidth(next.label, 12)) /
              2
            expect(gap, `${from} ${width} ${locale}`).toBeGreaterThan(room)
          })
        }
      }
    }
  })

  it("labels a single moment, and a span too short to divide", () => {
    expect(labels("2026-03-03", "2026-03-03")).toEqual(["Mar 3, 2026"])
    expect(
      getTicks("2026-03-03T10:00:00.100", "2026-03-03T10:00:00.900").length
    ).toBe(1)
  })
})

describe("getTimeTitle", () => {
  const title = (values: unknown[]) => {
    const { time } = read(values)
    return getTimeTitle(time.values[0] ?? 0, time, "en-US")
      .replace(/\s/g, " ")
      .replace(" at ", ", ")
  }

  it("says as much as tells two rows apart", () => {
    expect(title(["2026-03-03", "2026-03-04"])).toBe("Mar 3, 2026")
    expect(title([new Date(2026, 2, 3), new Date(2026, 2, 4)])).toBe(
      "Mar 3, 2026"
    )
    expect(title(["2026-03-03T10:00", "2026-03-03T11:00"])).toBe(
      "Mar 3, 2026, 10:00 AM"
    )
    expect(title(["2026-03-03T10:00:00", "2026-03-03T10:00:05"])).toBe(
      "Mar 3, 2026, 10:00:00 AM"
    )
  })
})
