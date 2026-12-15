import { describe, expect, it } from "vitest"

import {
  getStaggerDelay,
  getStaggerOrder,
  MENU_STAGGER_SPREAD,
} from "./menu-stagger-model"

describe("getStaggerOrder", () => {
  it("counts rows top to bottom across groups", () => {
    // Label, two rows | rule | three rows | rule | one row.
    const order = getStaggerOrder([
      "row",
      "row",
      "row",
      "rule",
      "row",
      "row",
      "row",
      "rule",
      "row",
    ])
    expect(order.indices).toEqual([0, 1, 2, 3, 3, 4, 5, 6, 6])
    expect(order.count).toBe(7)
  })

  it("lets a rule come in with the row after it", () => {
    expect(getStaggerOrder(["row", "rule", "row"]).indices).toEqual([0, 1, 1])
  })

  it("keeps a leading or trailing rule inside the sequence", () => {
    expect(getStaggerOrder(["rule", "row", "row", "rule"]).indices).toEqual([
      0, 0, 1, 1,
    ])
  })

  it("lets controls inside a row come in with it, without a place of their own", () => {
    // A theme row holding three radio buttons, then a rule and one row.
    const order = getStaggerOrder([
      "row",
      "row",
      "inner",
      "inner",
      "inner",
      "rule",
      "row",
    ])
    expect(order.indices).toEqual([0, 1, 1, 1, 1, 2, 2])
    expect(order.count).toBe(3)
  })

  it("handles an empty list", () => {
    expect(getStaggerOrder([])).toEqual({ indices: [], count: 0 })
  })
})

describe("getStaggerDelay", () => {
  it("steps a short menu by the full stagger", () => {
    expect([0, 1, 2].map((index) => getStaggerDelay(index, 3, 45))).toEqual([
      0, 45, 90,
    ])
  })

  it("fits a long menu into the same spread, all the way to its last row", () => {
    const count = 21
    const last = getStaggerDelay(count - 1, count, 45)
    expect(last).toBeCloseTo(45 * MENU_STAGGER_SPREAD)
    expect(getStaggerDelay(10, count, 45)).toBeCloseTo(last / 2)
  })

  it("never spreads past the cap", () => {
    for (const count of [2, 5, 8, 40]) {
      expect(getStaggerDelay(count - 1, count, 45)).toBeLessThanOrEqual(
        45 * MENU_STAGGER_SPREAD
      )
    }
  })

  it("is still when the stagger is zero", () => {
    expect(getStaggerDelay(5, 8, 0)).toBe(0)
  })
})
