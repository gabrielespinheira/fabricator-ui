import { describe, expect, it } from "vitest"

import { DAY, RAIN_UNTIL } from "./detour-data"
import { formatTime, planDay } from "./detour-model"

const plan = (options: Parameters<typeof planDay>[1]) =>
  planDay(DAY, options).map(
    ({ id, startsAt }) =>
      `${id} ${startsAt === null ? "tomorrow" : formatTime(startsAt)}`
  )

describe("planDay", () => {
  it("follows the order of the day when nothing goes wrong", () => {
    expect(plan({ leavesAt: 9 * 60 })).toEqual([
      "cafe 09:00",
      "beach 10:15",
      "market 13:45",
      "tiles 15:15",
      "sunset 19:30",
      "dinner 20:30",
    ])
  })

  it("puts the tiles before the beach while it rains", () => {
    expect(plan({ leavesAt: 9 * 60, rainUntil: RAIN_UNTIL })).toEqual([
      "cafe 09:00",
      "tiles 10:15",
      "market 12:45",
      "beach 14:15",
      "sunset 19:30",
      "dinner 20:30",
    ])
  })

  it("keeps the bookings and moves what no longer fits to tomorrow", () => {
    expect(plan({ leavesAt: 11 * 60 + 30 })).toEqual([
      "cafe 11:30",
      "market 12:45",
      "beach 14:15",
      "sunset 19:30",
      "dinner 20:30",
      "tiles tomorrow",
    ])
  })
})
