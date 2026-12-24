import { describe, expect, it } from "vitest"

import { formatArtifactValue } from "./assistant-artifact-model"

describe("formatArtifactValue", () => {
  it("writes money short, as the website's compact notation does", () => {
    expect(formatArtifactValue(348_000, "money")).toBe("$348K")
    expect(formatArtifactValue(91_600, "money")).toBe("$92K")
    expect(formatArtifactValue(1_497_600, "money")).toBe("$1.50M")
    expect(formatArtifactValue(1_617_000, "money")).toBe("$1.62M")
    expect(formatArtifactValue(950, "money")).toBe("$950")
    expect(formatArtifactValue(-141_200, "money")).toBe("-$141K")
  })

  it("matches Intl's compact notation where the runtime has it", () => {
    const compact = (value: number, digits: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value)
    for (const value of [348_000, 912_300, 91_600, 145_700, 12_500]) {
      expect(formatArtifactValue(value, "money")).toBe(compact(value, 0))
    }
    for (const value of [1_497_600, 1_617_000, 2_050_000]) {
      expect(formatArtifactValue(value, "money")).toBe(compact(value, 2))
    }
  })

  it("leaves the other formats to the shared model", () => {
    expect(formatArtifactValue(18.4, "change")).toBe("+18.4%")
    expect(formatArtifactValue("EMEA", "text")).toBe("EMEA")
    expect(formatArtifactValue(undefined, "money")).toBe("No data")
  })
})
