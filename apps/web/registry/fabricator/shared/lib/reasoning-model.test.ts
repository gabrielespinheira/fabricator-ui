import { describe, expect, it } from "vitest"

import {
  getReasoningDuration,
  getReasoningLabel,
  getReasoningSummaryTitle,
  hasReasoningBody,
  REASONING_HIDDEN_TEXT,
} from "./reasoning-model"

describe("getReasoningSummaryTitle", () => {
  it("reads the newest bold title line", () => {
    const text = [
      "**Reading the composer**",
      "",
      "The textarea owns its mentions.",
      "",
      "**Planning the fix**",
      "",
      "Move the chip into the tray.",
    ].join("\n")
    expect(getReasoningSummaryTitle(text)).toBe("Planning the fix")
  })

  it("ignores bold words inside prose", () => {
    expect(
      getReasoningSummaryTitle("The **chip** moves into the tray.")
    ).toBeUndefined()
    expect(getReasoningSummaryTitle("")).toBeUndefined()
    expect(getReasoningSummaryTitle(undefined)).toBeUndefined()
  })

  it("reads a title that is still the last line of a stream", () => {
    expect(getReasoningSummaryTitle("Intro\n\n**Checking tests**")).toBe(
      "Checking tests"
    )
  })
})

describe("getReasoningLabel", () => {
  it("says Thinking while it streams, or the newest summary title", () => {
    expect(getReasoningLabel({ status: "running" })).toBe("Thinking")
    expect(getReasoningLabel({ status: "pending" })).toBe("Thinking")
    expect(
      getReasoningLabel({ status: "running", summaryTitle: "Planning the fix" })
    ).toBe("Planning the fix")
    expect(getReasoningLabel({ status: "running", visibility: "hidden" })).toBe(
      "Thinking"
    )
  })

  it("says how long it thought, in whole seconds", () => {
    expect(
      getReasoningLabel({ status: "success", startedAt: 0, endedAt: 8_200 })
    ).toBe("Thought for 8s")
    expect(
      getReasoningLabel({ status: "success", startedAt: 0, endedAt: 300 })
    ).toBe("Thought for 1s")
    expect(
      getReasoningLabel({ status: "success", startedAt: 0, endedAt: 134_000 })
    ).toBe("Thought for 2m 14s")
  })

  it("prefers a stored duration over the times", () => {
    expect(
      getReasoningLabel({
        status: "success",
        startedAt: 0,
        endedAt: 1_000,
        duration: 12_000,
      })
    ).toBe("Thought for 12s")
  })

  it("says Thought with no time kept, or the hidden sentence", () => {
    expect(getReasoningLabel({ status: "success" })).toBe("Thought")
    expect(getReasoningLabel({ status: "success", visibility: "hidden" })).toBe(
      REASONING_HIDDEN_TEXT
    )
    expect(
      getReasoningLabel({
        status: "success",
        visibility: "hidden",
        duration: 4_000,
      })
    ).toBe("Thought for 4s")
  })

  it("names a stopped or failed block", () => {
    expect(getReasoningLabel({ status: "cancelled" })).toBe("Stopped thinking")
    expect(getReasoningLabel({ status: "error" })).toBe("Thinking stopped")
  })
})

describe("getReasoningDuration", () => {
  it("never goes negative and needs both times", () => {
    expect(getReasoningDuration({ startedAt: 10, endedAt: 5 })).toBe(0)
    expect(getReasoningDuration({ startedAt: 10 })).toBeUndefined()
    expect(getReasoningDuration({ duration: -4 })).toBe(0)
  })
})

describe("hasReasoningBody", () => {
  it("has a body only with text to read", () => {
    expect(hasReasoningBody("Plan")).toBe(true)
    expect(hasReasoningBody("  \n")).toBe(false)
    expect(hasReasoningBody(undefined)).toBe(false)
  })
})
