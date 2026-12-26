import { describe, expect, it } from "vitest"

import { formatCents, getSavings, getTransfer, pay } from "./alder-model"

const coffee = { id: "1", name: "Coffee", cents: 340 }

describe("pay", () => {
  it("takes the amount and puts the payment on top", () => {
    const account = pay({ cents: 1000, entries: [] }, coffee, false)
    expect(account.cents).toBe(660)
    expect(account.entries[0]).toMatchObject({ id: "1", isDeclined: false })
  })

  it("declines on a frozen card or an empty account, and keeps the balance", () => {
    expect(pay({ cents: 1000, entries: [] }, coffee, true)).toMatchObject({
      cents: 1000,
      entries: [{ isDeclined: true }],
    })
    expect(pay({ cents: 100, entries: [] }, coffee, false).cents).toBe(100)
  })
})

describe("getTransfer", () => {
  it("takes the fee before it converts", () => {
    expect(getTransfer(1000, { rate: 2, feeRate: 0.004 })).toEqual({
      fee: 4,
      arrives: 1992,
    })
    expect(getTransfer(0, { rate: 2, feeRate: 0.004 }).arrives).toBe(0)
  })
})

describe("getSavings", () => {
  it("adds each month's deposit and its interest", () => {
    expect(getSavings(100, 0, 3)).toEqual([100, 200, 300])
    expect(getSavings(100, 0.12, 2)).toEqual([101, 203])
  })
})

describe("formatCents", () => {
  it("always shows the cents", () => {
    expect(formatCents(421_860)).toBe("€4,218.60")
  })
})
