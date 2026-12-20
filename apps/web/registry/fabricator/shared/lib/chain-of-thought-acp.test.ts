// Documented-shape fixture: the `session/update` notifications, permission
// request and prompt response an ACP agent sends for one turn, written from
// the protocol's schema rather than recorded.
import { describe, expect, it } from "vitest"

import geminiEdit from "./__fixtures__/chain-of-thought/acp/gemini-edit.json"
import {
  applyAcpPermission,
  applyAcpStopReason,
  applyAcpUpdate,
  type AcpPermissionRequest,
  type AcpUpdate,
} from "./chain-of-thought-acp"
import {
  createChainRun,
  getChainHeader,
  type ChainRun,
  type ChainToolStep,
} from "./chain-of-thought-model"

type FixtureEvent =
  | { kind: "update"; update: unknown }
  | { kind: "permission"; request: unknown }
  | { kind: "stop"; stopReason: string }

function replay(events: readonly FixtureEvent[]) {
  const runs: ChainRun[] = []
  let run = createChainRun()
  events.forEach((event, index) => {
    const now = index * 1_000
    if (event.kind === "update")
      run = applyAcpUpdate(run, event.update as AcpUpdate, now)
    else if (event.kind === "permission")
      run = applyAcpPermission(run, event.request as AcpPermissionRequest, now)
    else run = applyAcpStopReason(run, event.stopReason, now)
    runs.push(run)
  })
  return runs
}

const tool = (run: ChainRun, id: string) =>
  run.steps.find((step) => step.id === id) as ChainToolStep

describe("ACP", () => {
  const runs = replay(geminiEdit.events as FixtureEvent[])

  it("joins thought chunks into one reasoning step", () => {
    expect(runs[1]!.steps).toHaveLength(1)
    expect(runs[1]!.steps[0]).toMatchObject({
      type: "reasoning",
      text: "**Finding the retry logic**\n\nThe upload retries live in the client.",
      status: "running",
    })
    expect(getChainHeader(runs[1]!).title).toBe("Finding the retry logic")
  })

  it("keeps one plan, replaced by each update", () => {
    const plans = runs.at(-1)!.steps.filter((step) => step.type === "plan")
    expect(plans).toHaveLength(1)
    expect(plans[0]).toMatchObject({
      entries: [{ status: "completed" }, { status: "completed" }],
    })
  })

  it("moves a tool call through its statuses", () => {
    expect(tool(runs[3]!, "call_1")).toMatchObject({
      kind: "search",
      status: "pending",
    })
    expect(runs[3]!.steps[0]!.status).toBe("success")
    expect(tool(runs[4]!, "call_1").status).toBe("running")
    expect(tool(runs[5]!, "call_1")).toMatchObject({
      status: "success",
      output: "src/upload.ts:42",
      locations: ["src/upload.ts"],
    })
  })

  it("waits for permission, then resolves it when the call runs", () => {
    const asking = runs[7]!
    expect(tool(asking, "call_2")).toMatchObject({
      approval: "requested",
      status: "pending",
    })
    expect(asking.status).toBe("awaiting")
    expect(getChainHeader(asking).title).toBe("Waiting for your approval")
    expect(tool(runs[8]!, "call_2")).toMatchObject({
      approval: "approved",
      status: "running",
    })
    expect(tool(runs[9]!, "call_2").diffs).toEqual([
      {
        path: "src/upload.ts",
        oldText: "retry(3)",
        newText: "retry(3, { backoff: true })",
      },
    ])
  })

  it("reads the context meter and the answer", () => {
    const last = runs.at(-1)!
    expect(last.usage).toMatchObject({
      contextUsed: 41_000,
      contextWindow: 1_000_000,
    })
    expect(last.steps.at(-1)).toMatchObject({
      type: "message",
      text: "Uploads now retry with backoff.",
      status: "success",
    })
    expect(last).toMatchObject({ status: "success", stopReason: "end_turn" })
  })

  it("starts a call whose update arrives first", () => {
    const run = applyAcpUpdate(
      createChainRun(),
      {
        sessionUpdate: "tool_call_update",
        toolCallId: "x",
        title: "Run tests",
        kind: "execute",
        status: "in_progress",
      },
      0
    )
    expect(run.steps[0]).toMatchObject({
      id: "x",
      kind: "terminal",
      status: "running",
    })
  })

  it("marks a cancelled turn and a turn cut off by length", () => {
    const base = applyAcpUpdate(
      createChainRun(),
      {
        sessionUpdate: "agent_message_chunk",
        content: { type: "text", text: "Hal" },
      },
      0
    )
    expect(applyAcpStopReason(base, "cancelled", 1).status).toBe("cancelled")
    const cut = applyAcpStopReason(base, "max_tokens", 1)
    expect(cut.steps.at(-1)).toMatchObject({
      type: "notice",
      severity: "warning",
      code: "max_tokens",
    })
  })

  it("ignores updates it doesn't know", () => {
    const run = createChainRun()
    expect(
      applyAcpUpdate(run, { sessionUpdate: "available_commands_update" }, 0)
    ).toBe(run)
  })
})
