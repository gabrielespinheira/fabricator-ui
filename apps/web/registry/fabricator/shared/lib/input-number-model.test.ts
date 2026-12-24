import { describe, expect, it } from "vitest"

import {
  canDecrement,
  canIncrement,
  clampValue,
  commitNumberText,
  formatNumberValue,
  formatUnitValue,
  getNumberInputPageKey,
  getScrubSteps,
  NUMBER_INPUT_REPEAT,
  parseNumberText,
  readNumberInputLimit,
  readNumberInputStep,
  readNumberInputValue,
  stepValue,
} from "@/registry/fabricator/shared/lib/input-number-model"

describe("getNumberInputPageKey", () => {
  it("steps by the large step on PageUp and PageDown", () => {
    expect(getNumberInputPageKey({ key: "PageUp" })).toBe("ArrowUp")
    expect(getNumberInputPageKey({ key: "PageDown" })).toBe("ArrowDown")
  })

  it("leaves every other key to the field", () => {
    for (const key of ["ArrowUp", "Home", "End", "1", "Enter", "Tab"]) {
      expect(getNumberInputPageKey({ key })).toBeNull()
    }
  })

  it("leaves a modified page key to the browser, which uses it for tabs", () => {
    expect(getNumberInputPageKey({ key: "PageUp", ctrlKey: true })).toBeNull()
    expect(getNumberInputPageKey({ key: "PageDown", metaKey: true })).toBeNull()
    expect(getNumberInputPageKey({ key: "PageDown", altKey: true })).toBeNull()
  })

  it("waits while an input method is composing", () => {
    expect(
      getNumberInputPageKey({ key: "PageUp", isComposing: true })
    ).toBeNull()
    expect(getNumberInputPageKey({ key: "PageUp", keyCode: 229 })).toBeNull()
  })
})

describe("getScrubSteps", () => {
  it("takes one step for each sensitivity's worth of travel", () => {
    expect(getScrubSteps(0, 10, 2)).toEqual({ steps: 5, remainder: 0 })
    expect(getScrubSteps(0, -6, 2)).toEqual({ steps: -3, remainder: 0 })
  })

  it("carries what is left over into the next move", () => {
    expect(getScrubSteps(0, 5, 2)).toEqual({ steps: 2, remainder: 1 })
    expect(getScrubSteps(1, 1, 2)).toEqual({ steps: 1, remainder: 0 })
    expect(getScrubSteps(0, -3, 2)).toEqual({ steps: -1, remainder: -1 })
  })

  it("never takes a step for a move shorter than the sensitivity", () => {
    expect(getScrubSteps(0, 1.5, 2)).toEqual({ steps: 0, remainder: 1.5 })
  })

  it("treats a sensitivity below one as one", () => {
    expect(getScrubSteps(0, 4, 0)).toEqual({ steps: 4, remainder: 0 })
  })
})

describe("NUMBER_INPUT_REPEAT", () => {
  it("repeats a held stepper as Base UI does", () => {
    expect(NUMBER_INPUT_REPEAT).toEqual({ delay: 400, interval: 60 })
  })
})

describe("readNumberInputValue", () => {
  it("keeps a number and an empty null", () => {
    expect(readNumberInputValue(4.5)).toBe(4.5)
    expect(readNumberInputValue(null)).toBeNull()
  })

  it("leaves an absent value absent, so the field stays uncontrolled", () => {
    expect(readNumberInputValue(undefined)).toBeUndefined()
  })

  it("reads text the way a number input's value attribute is written", () => {
    expect(readNumberInputValue("3")).toBe(3)
    expect(readNumberInputValue(" -2.5 ")).toBe(-2.5)
    expect(readNumberInputValue("")).toBeNull()
    expect(readNumberInputValue("abc")).toBeNull()
  })

  it("reads anything else as empty", () => {
    expect(readNumberInputValue(Number.NaN)).toBeNull()
    expect(readNumberInputValue(Number.POSITIVE_INFINITY)).toBeNull()
    expect(readNumberInputValue(["1"])).toBeNull()
  })
})

describe("readNumberInputLimit", () => {
  it("reads min and max written as numbers or text", () => {
    expect(readNumberInputLimit(0)).toBe(0)
    expect(readNumberInputLimit("10")).toBe(10)
    expect(readNumberInputLimit(undefined)).toBeUndefined()
    expect(readNumberInputLimit("")).toBeUndefined()
  })
})

describe("readNumberInputStep", () => {
  it("reads a step, keeping any", () => {
    expect(readNumberInputStep(0.5)).toBe(0.5)
    expect(readNumberInputStep("2")).toBe(2)
    expect(readNumberInputStep("any")).toBe("any")
    expect(readNumberInputStep(undefined)).toBeUndefined()
  })

  it("ignores a step that is not positive", () => {
    expect(readNumberInputStep(0)).toBeUndefined()
    expect(readNumberInputStep("-1")).toBeUndefined()
  })
})

describe("clampValue", () => {
  it("keeps a value inside min and max", () => {
    expect(clampValue(12, { min: 0, max: 10 })).toBe(10)
    expect(clampValue(-3, { min: 0, max: 10 })).toBe(0)
    expect(clampValue(4, { min: 0, max: 10 })).toBe(4)
  })

  it("leaves an open side alone", () => {
    expect(clampValue(1000, { min: 0 })).toBe(1000)
    expect(clampValue(-1000, { max: 10 })).toBe(-1000)
  })
})

describe("stepValue", () => {
  it("adds or subtracts one step", () => {
    expect(stepValue(2, 1, { step: 1 })).toBe(3)
    expect(stepValue(2, -1, { step: 1 })).toBe(1)
  })

  it("stops at min and max", () => {
    expect(stepValue(10, 1, { min: 0, max: 10, step: 1 })).toBe(10)
    expect(stepValue(0, -1, { min: 0, max: 10, step: 1 })).toBe(0)
    expect(stepValue(9.5, 1, { max: 10, step: 2 })).toBe(10)
  })

  it("keeps fractional steps free of float noise", () => {
    expect(stepValue(0.1, 1, { step: 0.2 })).toBe(0.3)
    expect(stepValue(0.15, 1, { step: 0.05 })).toBe(0.2)
    expect(stepValue(4.5, -1, { step: 0.1 })).toBe(4.4)
  })

  it("starts an empty field from min, or from zero", () => {
    expect(stepValue(null, 1, { min: 5, step: 1 })).toBe(5)
    expect(stepValue(null, 1, { step: 1 })).toBe(1)
    expect(stepValue(null, -1, { step: 1 })).toBe(-1)
  })

  it("steps by 1 when the step is any", () => {
    expect(stepValue(2, 1, { step: "any" })).toBe(3)
  })

  it("takes a custom amount", () => {
    expect(stepValue(2, 1, { step: 1 }, 10)).toBe(12)
  })
})

describe("parseNumberText", () => {
  it("reads an empty or unfinished entry as no value", () => {
    expect(parseNumberText("")).toBeNull()
    expect(parseNumberText("   ")).toBeNull()
    expect(parseNumberText("-")).toBeNull()
    expect(parseNumberText(".")).toBeNull()
  })

  it("reads grouping and decimals in English", () => {
    expect(parseNumberText("1,234.5")).toBe(1234.5)
    expect(parseNumberText("-42")).toBe(-42)
  })

  it("reads the locale's separators", () => {
    expect(parseNumberText("1.234,5", { locale: "de-DE" })).toBe(1234.5)
  })

  it("ignores currency signs and units", () => {
    expect(
      parseNumberText("$49.50", {
        format: { style: "currency", currency: "USD" },
      })
    ).toBe(49.5)
    expect(
      parseNumberText("5 km", { format: { style: "unit", unit: "kilometer" } })
    ).toBe(5)
  })

  it("reads a percent as a fraction", () => {
    expect(parseNumberText("15%", { format: { style: "percent" } })).toBe(0.15)
    expect(parseNumberText("15", { format: { style: "percent" } })).toBe(0.15)
    expect(parseNumberText("12.5%", { format: { style: "percent" } })).toBe(
      0.125
    )
  })
})

describe("formatUnitValue", () => {
  // The fallback for engines without unit support matches what browsers write.
  it.each([
    [2.5, { unit: "kilogram", unitDisplay: "short" }],
    [1, { unit: "kilogram", unitDisplay: "long" }],
    [12, { unit: "kilogram", unitDisplay: "long" }],
    [0, { unit: "degree", unitDisplay: "narrow" }],
    [-45, { unit: "degree", unitDisplay: "narrow" }],
    [3, { unit: "hour", unitDisplay: "short" }],
    [1200, { unit: "megabyte", unitDisplay: "short" }],
    [60, { unit: "kilometer-per-hour", unitDisplay: "short" }],
    [21.5, { unit: "celsius", unitDisplay: "short" }],
  ] as const)("writes %s with %o as Intl does", (value, options) => {
    const format = { style: "unit", ...options } as Intl.NumberFormatOptions
    expect(formatUnitValue(value, "en-US", format)).toBe(
      new Intl.NumberFormat("en-US", format).format(value)
    )
  })
})

describe("formatNumberValue", () => {
  it("formats with the options", () => {
    expect(
      formatNumberValue(49, {
        locale: "en-US",
        format: { style: "currency", currency: "USD" },
      })
    ).toBe("$49.00")
    expect(
      formatNumberValue(0.15, {
        locale: "en-US",
        format: { style: "percent" },
      })
    ).toBe("15%")
    expect(formatNumberValue(1234.5, { locale: "en-US" })).toBe("1,234.5")
  })

  it("shows nothing for no value", () => {
    expect(formatNumberValue(null, { locale: "en-US" })).toBe("")
  })
})

describe("commitNumberText", () => {
  it("parses and clamps", () => {
    expect(commitNumberText("12", { min: 0, max: 10 })).toBe(10)
    expect(commitNumberText("-4", { min: 0, max: 10 })).toBe(0)
    expect(commitNumberText("7", { min: 0, max: 10 })).toBe(7)
  })

  it("commits an empty entry as no value", () => {
    expect(commitNumberText("", { min: 0, max: 10 })).toBeNull()
  })

  it("parses with the format", () => {
    expect(
      commitNumberText("150%", {
        min: 0,
        max: 1,
        format: { style: "percent" },
      })
    ).toBe(1)
  })
})

describe("canDecrement and canIncrement", () => {
  it("turn off at the limits", () => {
    expect(canDecrement(0, { min: 0 })).toBe(false)
    expect(canDecrement(1, { min: 0 })).toBe(true)
    expect(canIncrement(10, { max: 10 })).toBe(false)
    expect(canIncrement(9, { max: 10 })).toBe(true)
  })

  it("stay on with no limit or no value", () => {
    expect(canDecrement(-100, {})).toBe(true)
    expect(canIncrement(null, { max: 10 })).toBe(true)
  })

  it("turn off when the field is disabled or read-only", () => {
    expect(canIncrement(1, { disabled: true })).toBe(false)
    expect(canDecrement(1, { readOnly: true })).toBe(false)
  })
})
