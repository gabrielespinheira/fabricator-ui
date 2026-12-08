import { describe, expect, it } from "vitest"

import {
  getToolCallGroupStatus,
  getToolCallStatus,
  getToolOutputTail,
} from "./tool-call-model"

describe("getToolCallStatus", () => {
  it("reads the AI SDK tool part states", () => {
    expect(getToolCallStatus("input-streaming")).toBe("pending")
    expect(getToolCallStatus("input-available")).toBe("running")
    expect(getToolCallStatus("approval-requested")).toBe("pending")
    expect(getToolCallStatus("output-available")).toBe("success")
    expect(getToolCallStatus("output-error")).toBe("error")
    expect(getToolCallStatus("output-denied")).toBe("cancelled")
  })

  it("passes the shared names through", () => {
    expect(getToolCallStatus("running")).toBe("running")
    expect(getToolCallStatus("completed")).toBe("success")
  })
})

describe("getToolOutputTail", () => {
  const output = ["one", "two", "three", "four", "five"].join("\n")

  it("keeps everything that fits", () => {
    expect(getToolOutputTail(output, 10)).toEqual({
      text: output,
      hiddenLines: 0,
      totalLines: 5,
    })
  })

  it("keeps the last lines, where errors are", () => {
    expect(getToolOutputTail(output, 2)).toEqual({
      text: "four\nfive",
      hiddenLines: 3,
      totalLines: 5,
    })
  })

  it("ignores a trailing newline", () => {
    expect(getToolOutputTail("one\ntwo\n", 1)).toEqual({
      text: "two",
      hiddenLines: 1,
      totalLines: 2,
    })
  })

  it("keeps everything without a limit", () => {
    expect(getToolOutputTail(output).hiddenLines).toBe(0)
  })
})

describe("getToolCallGroupStatus", () => {
  it("is running while any call runs", () => {
    expect(getToolCallGroupStatus(["success", "running", "pending"])).toBe(
      "running"
    )
  })

  it("is an error once any call failed and none run", () => {
    expect(getToolCallGroupStatus(["success", "error", "cancelled"])).toBe(
      "error"
    )
  })

  it("warns when a call warned", () => {
    expect(getToolCallGroupStatus(["success", "warning"])).toBe("warning")
  })

  it("is a success when every call finished", () => {
    expect(getToolCallGroupStatus(["success", "skipped"])).toBe("success")
  })

  it("is pending when nothing has started", () => {
    expect(getToolCallGroupStatus(["pending", "pending"])).toBe("pending")
    expect(getToolCallGroupStatus([])).toBe("pending")
  })
})
