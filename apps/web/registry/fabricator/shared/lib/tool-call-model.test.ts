import { describe, expect, it } from "vitest"

import {
  getToolCallApproval,
  getToolCallArguments,
  getToolCallGroupStatus,
  getToolCallGroupSummary,
  getToolCallGroupWindow,
  getToolCallMark,
  getToolCallStatus,
  getToolCallTarget,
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

describe("getToolCallStatus with approvals", () => {
  it("reads Relay-style approval names", () => {
    expect(getToolCallStatus("pending_approval")).toBe("pending")
    expect(getToolCallStatus("declined")).toBe("cancelled")
  })
})

describe("getToolCallApproval", () => {
  it("reads where an approval stands from the part state", () => {
    expect(getToolCallApproval("approval-requested")).toBe("requested")
    expect(getToolCallApproval("pending_approval")).toBe("requested")
    expect(getToolCallApproval("approval-responded")).toBe("approved")
    expect(getToolCallApproval("output-denied")).toBe("denied")
    expect(getToolCallApproval("declined")).toBe("denied")
  })

  it("is nothing for a call that never asked", () => {
    expect(getToolCallApproval("input-available")).toBeUndefined()
    expect(getToolCallApproval("output-available")).toBeUndefined()
  })
})

describe("getToolCallMark", () => {
  it("shows the state while it matters", () => {
    expect(getToolCallMark("running")).toBe("running")
    expect(getToolCallMark("pending")).toBe("pending")
    expect(getToolCallMark("error")).toBe("error")
    expect(getToolCallMark("warning")).toBe("warning")
  })

  it("goes back to the tool's own icon once it settles quietly", () => {
    expect(getToolCallMark("success")).toBe("kind")
    expect(getToolCallMark("cancelled")).toBe("kind")
    expect(getToolCallMark("skipped")).toBe("kind")
  })

  it("asks for approval over any status", () => {
    expect(getToolCallMark("pending", "requested")).toBe("approval")
    expect(getToolCallMark("running", "approved")).toBe("running")
    expect(getToolCallMark("cancelled", "denied")).toBe("kind")
  })
})

describe("getToolCallTarget", () => {
  it("splits a file into its name and folder", () => {
    expect(getToolCallTarget("file", "apps/web/ui/button.tsx")).toEqual({
      primary: "button.tsx",
      secondary: "apps/web/ui/",
    })
    expect(getToolCallTarget("file", "README.md")).toEqual({
      primary: "README.md",
      secondary: "",
    })
  })

  it("splits a command into its program and arguments", () => {
    expect(getToolCallTarget("code", "bun test --watch")).toEqual({
      primary: "bun",
      secondary: "test --watch",
    })
  })

  it("splits a URL into its host and the rest", () => {
    expect(
      getToolCallTarget("url", "https://www.example.com/docs?page=2")
    ).toEqual({ primary: "example.com", secondary: "/docs?page=2" })
    expect(getToolCallTarget("url", "https://example.com/")).toEqual({
      primary: "example.com",
      secondary: "",
    })
    expect(getToolCallTarget("url", "not a url")).toEqual({
      primary: "not a url",
      secondary: "",
    })
  })

  it("quotes a search", () => {
    expect(getToolCallTarget("quote", "ContextMeter")).toEqual({
      primary: "\u201cContextMeter\u201d",
      secondary: "",
    })
  })
})

describe("getToolCallArguments", () => {
  it("lists each argument with a readable label", () => {
    expect(
      getToolCallArguments({ file_path: "a.ts", limit: 20, all: true })
    ).toEqual([
      { key: "file_path", label: "file path", value: "a.ts", isText: true },
      { key: "limit", label: "limit", value: "20", isText: false },
      { key: "all", label: "all", value: "true", isText: false },
    ])
  })

  it("prints nested values as JSON and skips missing ones", () => {
    expect(
      getToolCallArguments({ filter: { state: "open" }, page: undefined })
    ).toEqual([
      {
        key: "filter",
        label: "filter",
        value: '{"state":"open"}',
        isText: false,
      },
    ])
  })

  it("is empty for anything that isn't an object", () => {
    expect(getToolCallArguments("ls")).toEqual([])
    expect(getToolCallArguments(null)).toEqual([])
  })
})

describe("getToolCallGroupSummary", () => {
  it("says what the calls did, by kind, in the order they came", () => {
    expect(
      getToolCallGroupSummary([
        { kind: "read", status: "success" },
        { kind: "read", status: "success" },
        { kind: "terminal", status: "success" },
        { kind: "search", status: "success" },
        { kind: "read", status: "success" },
      ]).title
    ).toBe("Read 3 files, ran 1 command, ran 1 search")
  })

  it("counts calls it has no words for as tools", () => {
    expect(
      getToolCallGroupSummary([
        { status: "success" },
        { kind: "custom", status: "success" },
      ]).title
    ).toBe("Used 2 tools")
  })

  it("says it runs while any call runs", () => {
    const summary = getToolCallGroupSummary([
      { kind: "read", status: "success" },
      { kind: "terminal", status: "running" },
    ])
    expect(summary.title).toBe("Running 2 tools")
    expect(summary.status).toBe("running")
  })

  it("picks the most common kind for the icon", () => {
    expect(
      getToolCallGroupSummary([
        { kind: "terminal", status: "success" },
        { kind: "read", status: "success" },
        { kind: "read", status: "success" },
      ]).kind
    ).toBe("read")
    expect(getToolCallGroupSummary([]).kind).toBe("custom")
  })

  it("counts failures and calls waiting for approval", () => {
    const summary = getToolCallGroupSummary([
      { kind: "terminal", status: "error" },
      { kind: "terminal", status: "pending", approval: "requested" },
      { kind: "read", status: "success" },
    ])
    expect(summary.failed).toBe(1)
    expect(summary.waiting).toBe(1)
    expect(summary.approval).toBe("requested")
  })

  it("spans the calls' times once each has both ends", () => {
    expect(
      getToolCallGroupSummary([
        { status: "success", startedAt: 1000, endedAt: 1400 },
        { status: "success", startedAt: 1500, endedAt: 4000 },
      ])
    ).toMatchObject({ startedAt: 1000, endedAt: 4000 })
  })

  it("keeps the span live while a call has no end", () => {
    expect(
      getToolCallGroupSummary([
        { status: "success", startedAt: 1000, endedAt: 1400 },
        { status: "running", startedAt: 1500 },
      ])
    ).toMatchObject({ startedAt: 1000, endedAt: undefined })
  })

  it("has no span when a call has no start", () => {
    expect(
      getToolCallGroupSummary([{ status: "success" }]).startedAt
    ).toBeUndefined()
  })
})

describe("getToolCallGroupWindow", () => {
  it("keeps only the newest calls while the group runs", () => {
    expect(
      getToolCallGroupWindow({
        total: 7,
        liveEdge: 3,
        isRunning: true,
        isExpanded: false,
      })
    ).toEqual({ hidden: 4 })
  })

  it("shows everything once expanded, settled or short", () => {
    const base = { total: 7, liveEdge: 3, isRunning: true, isExpanded: false }
    expect(getToolCallGroupWindow({ ...base, isExpanded: true }).hidden).toBe(0)
    expect(getToolCallGroupWindow({ ...base, isRunning: false }).hidden).toBe(0)
    expect(getToolCallGroupWindow({ ...base, total: 2 }).hidden).toBe(0)
    expect(
      getToolCallGroupWindow({ ...base, liveEdge: undefined }).hidden
    ).toBe(0)
  })
})
