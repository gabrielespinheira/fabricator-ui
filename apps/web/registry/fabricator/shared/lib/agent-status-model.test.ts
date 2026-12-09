import { describe, expect, it } from "vitest"

import {
  formatAgentDuration,
  isAgentStatusSettled,
  shouldFoldOnSettle,
  toAgentStatus,
  UnknownAgentStatusError,
} from "./agent-status-model"

describe("toAgentStatus", () => {
  it("keeps the shared names", () => {
    expect(toAgentStatus("running")).toBe("running")
    expect(toAgentStatus("cancelled")).toBe("cancelled")
  })

  it("maps the names SDKs and runners use", () => {
    expect(toAgentStatus("in_progress")).toBe("running")
    expect(toAgentStatus("completed")).toBe("success")
    expect(toAgentStatus("passed")).toBe("success")
    expect(toAgentStatus("failed")).toBe("error")
    expect(toAgentStatus("denied")).toBe("cancelled")
    expect(toAgentStatus("idle")).toBe("pending")
  })

  it("throws on a name it doesn't know", () => {
    expect(() => toAgentStatus("exploded")).toThrow(UnknownAgentStatusError)
  })
})

describe("isAgentStatusSettled", () => {
  it("is false while work is waiting or running", () => {
    expect(isAgentStatusSettled("pending")).toBe(false)
    expect(isAgentStatusSettled("running")).toBe(false)
  })

  it("is true once work has an outcome", () => {
    expect(isAgentStatusSettled("success")).toBe(true)
    expect(isAgentStatusSettled("error")).toBe(true)
    expect(isAgentStatusSettled("skipped")).toBe(true)
  })
})

describe("formatAgentDuration", () => {
  it("writes milliseconds under a second", () => {
    expect(formatAgentDuration(0)).toBe("0ms")
    expect(formatAgentDuration(412)).toBe("412ms")
  })

  it("writes one decimal under ten seconds", () => {
    expect(formatAgentDuration(1240)).toBe("1.2s")
    expect(formatAgentDuration(9960)).toBe("10s")
  })

  it("writes whole seconds under a minute", () => {
    expect(formatAgentDuration(42_400)).toBe("42s")
  })

  it("writes minutes and seconds, then hours and minutes", () => {
    expect(formatAgentDuration(192_000)).toBe("3m 12s")
    expect(formatAgentDuration(180_000)).toBe("3m")
    expect(formatAgentDuration(3_780_000)).toBe("1h 3m")
  })
})

describe("shouldFoldOnSettle", () => {
  it("folds when running work settles", () => {
    expect(
      shouldFoldOnSettle({
        previous: "running",
        next: "success",
        collapseOnComplete: true,
        isOpenedByHand: false,
      })
    ).toBe(true)
  })

  it("keeps a part open that the person opened", () => {
    expect(
      shouldFoldOnSettle({
        previous: "running",
        next: "success",
        collapseOnComplete: true,
        isOpenedByHand: true,
      })
    ).toBe(false)
  })

  it("keeps failures open so the error stays in view", () => {
    expect(
      shouldFoldOnSettle({
        previous: "running",
        next: "error",
        collapseOnComplete: true,
        isOpenedByHand: false,
      })
    ).toBe(false)
  })

  it("does nothing without the option or a change", () => {
    expect(
      shouldFoldOnSettle({
        previous: "running",
        next: "success",
        collapseOnComplete: false,
        isOpenedByHand: false,
      })
    ).toBe(false)
    expect(
      shouldFoldOnSettle({
        previous: "success",
        next: "success",
        collapseOnComplete: true,
        isOpenedByHand: false,
      })
    ).toBe(false)
  })
})
