import { describe, expect, it } from "vitest"

import {
  createDay,
  formatUntil,
  getDayPosition,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-home-data"

describe("saas-01 home day", () => {
  it("places a time across the day and keeps it inside", () => {
    expect(getDayPosition("06:00")).toBe(0)
    expect(getDayPosition("12:00")).toBe(0.5)
    expect(getDayPosition("18:00")).toBe(1)
    expect(getDayPosition("04:30")).toBe(0)
    expect(getDayPosition("22:00")).toBe(1)
  })

  it("says how far off a time is", () => {
    expect(formatUntil("11:00", "09:45")).toBe("in 1 h 15 min")
    expect(formatUntil("10:00", "09:45")).toBe("in 15 min")
    expect(formatUntil("11:00", "09:00")).toBe("in 2 h")
    expect(formatUntil("09:30", "09:45")).toBe("now")
  })

  it("compares today with the same hours of a usual day", () => {
    const { points, total, change } = createDay("09:45")
    const past = points.filter(({ today }) => today !== undefined)
    const usual = past.reduce((sum, point) => sum + point.usual, 0)
    expect(points).toHaveLength(49)
    expect(past.at(-1)?.time).toBe("9:45 AM")
    expect(change).toBeCloseTo((total / usual - 1) * 100)
  })
})
