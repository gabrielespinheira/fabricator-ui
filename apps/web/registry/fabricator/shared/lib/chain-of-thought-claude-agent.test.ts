// Documented-shape fixture: the `SDKMessage`s `query()` yields for one turn
// with partial messages on, written from the SDK's types rather than
// recorded.
import { describe, expect, it } from "vitest"

import subagentEdit from "./__fixtures__/chain-of-thought/claude-agent/subagent-edit.json"
import {
  applyClaudeAgentMessage,
  applyClaudeAgentPermission,
  type ClaudeAgentMessage,
} from "./chain-of-thought-claude-agent"
import {
  createChainRun,
  findStep,
  getChainHeader,
  type ChainRun,
  type ChainToolStep,
} from "./chain-of-thought-model"

function replay(messages: readonly unknown[]) {
  const runs: ChainRun[] = []
  let run: ChainRun = createChainRun()
  messages.forEach((message, index) => {
    run = applyClaudeAgentMessage(
      run,
      message as ClaudeAgentMessage,
      index * 1_000
    )
    runs.push(run)
  })
  return runs
}

const step = (run: ChainRun, id: string) => findStep(run.steps, id)

describe("Claude Agent SDK", () => {
  const runs = replay(subagentEdit.messages)

  it("streams thinking, then confirms it with the assistant message", () => {
    expect(runs[3]!.steps).toEqual([
      expect.objectContaining({
        id: "msg_1:0",
        type: "reasoning",
        text: "**Planning the fix**\n\nThe draft",
        status: "running",
      }),
    ])
    expect(getChainHeader(runs[3]!).title).toBe("Planning the fix")
    expect(runs[5]!.steps[0]).toMatchObject({
      status: "success",
      startedAt: 2_000,
      endedAt: 5_000,
    })
    expect(runs[6]!.steps).toHaveLength(1)
  })

  it("turns TodoWrite into the plan", () => {
    expect(runs[7]!.steps).toHaveLength(1)
    expect(runs[8]!.steps[1]).toMatchObject({
      id: "plan",
      type: "plan",
      entries: [
        {
          content: "Find where the draft clears",
          status: "in_progress",
          activeForm: "Finding where the draft clears",
        },
        { content: "Keep the draft on failure", status: "pending" },
      ],
    })
  })

  it("nests a sub-agent's work under its Task call", () => {
    const task = step(runs[12]!, "toolu_task") as ChainToolStep
    expect(task).toMatchObject({ kind: "agent", status: "running" })
    expect(task.steps?.[0]).toMatchObject({
      id: "toolu_grep",
      kind: "search",
      status: "running",
      progress: { elapsedSeconds: 2 },
    })
    expect(runs[12]!.steps.some((item) => item.id === "toolu_grep")).toBe(false)

    const done = step(runs[15]!, "toolu_task") as ChainToolStep
    expect(done.status).toBe("success")
    expect(done.steps?.map((item) => item.type)).toEqual(["tool", "message"])
  })

  it("shows one retry with its countdown", () => {
    const retrying = runs[17]!
    const notices = retrying.steps.filter((item) => item.type === "notice")
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({
      code: "retry",
      retryAt: 17_000 + 20_000,
      message: "The API didn't answer; retry 2 of 10",
    })
    expect(getChainHeader(retrying, 17_000).title).toBe("Retrying in 20s")
  })

  it("reads an edit's diff and the result", () => {
    const last = runs.at(-1)!
    expect(step(last, "toolu_edit")).toMatchObject({
      kind: "edit",
      status: "success",
      locations: ["/repo/src/chat-input.tsx"],
      diffs: [
        {
          path: "/repo/src/chat-input.tsx",
          oldText: 'setDraft("")',
          newText: 'if (ok) setDraft("")',
        },
      ],
    })
    expect(last).toMatchObject({
      status: "success",
      stopReason: "end_turn",
      usage: {
        inputTokens: 1200,
        outputTokens: 340,
        cachedInputTokens: 18000,
        contextWindow: 1_000_000,
      },
    })
    expect(last.steps.at(-1)).toMatchObject({
      type: "message",
      text: "The draft now stays when sending fails.",
    })
  })

  it("asks for permission and settles a denial", () => {
    let run: ChainRun = applyClaudeAgentPermission(
      createChainRun(),
      {
        toolName: "Bash",
        input: { command: "rm -rf dist" },
        toolUseID: "toolu_rm",
      },
      0
    )
    expect(step(run, "toolu_rm")).toMatchObject({
      kind: "terminal",
      approval: "requested",
      status: "pending",
    })
    expect(run.status).toBe("awaiting")
    run = applyClaudeAgentMessage(
      run,
      {
        type: "system",
        subtype: "permission_denied",
        tool_name: "Bash",
        tool_use_id: "toolu_rm",
        decision_reason: "Declined",
      },
      1
    )
    expect(step(run, "toolu_rm")).toMatchObject({
      approval: "denied",
      status: "cancelled",
    })
    expect(run.status).toBe("running")
  })

  it("asks the person a question", () => {
    const run = applyClaudeAgentMessage(
      createChainRun(),
      {
        type: "assistant",
        parent_tool_use_id: null,
        message: {
          id: "m",
          content: [
            {
              type: "tool_use",
              id: "toolu_q",
              name: "AskUserQuestion",
              input: {
                questions: [
                  {
                    question: "Which store?",
                    options: [{ label: "Convex" }, { label: "SQLite" }],
                  },
                ],
              },
            },
          ],
        },
      },
      0
    )
    expect(step(run, "toolu_q")).toMatchObject({
      status: "pending",
      question: {
        prompt: "Which store?",
        options: [
          { id: "Convex", label: "Convex" },
          { id: "SQLite", label: "SQLite" },
        ],
      },
    })
    expect(getChainHeader(run).title).toBe("Waiting for your answer")
  })

  it("fails with the result's reason", () => {
    const run = applyClaudeAgentMessage(
      createChainRun({ status: "running", startedAt: 0 }),
      {
        type: "result",
        subtype: "error_max_turns",
        is_error: true,
        stop_reason: null,
        errors: [],
      },
      9_000
    )
    expect(run).toMatchObject({
      status: "error",
      error: {
        message: "The agent reached its limit of turns",
        code: "error_max_turns",
      },
    })
    expect(getChainHeader(run).title).toBe("Failed after 9s")
  })

  it("marks a refusal without a fallback", () => {
    const run = applyClaudeAgentMessage(
      createChainRun(),
      {
        type: "system",
        subtype: "model_refusal_no_fallback",
        content: "This request can't be completed.",
      },
      0
    )
    expect(run.stopReason).toBe("refusal")
    expect(run.steps[0]).toMatchObject({
      type: "notice",
      severity: "error",
      code: "refusal",
    })
  })
})
