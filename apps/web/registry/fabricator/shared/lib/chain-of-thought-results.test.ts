// What an agent asks for and gets back, from each adapter: every question, the
// plan, scopes, exit codes and results in parts.
import { describe, expect, it } from "vitest"

import { applyAcpPermission, applyAcpUpdate } from "./chain-of-thought-acp"
import { fromAiSdkMessage } from "./chain-of-thought-ai-sdk"
import {
  applyClaudeAgentMessage,
  applyClaudeAgentPermission,
} from "./chain-of-thought-claude-agent"
import { applyCodexEvent } from "./chain-of-thought-codex"
import {
  type ChainRun,
  type ChainToolStep,
  createChainRun,
} from "./chain-of-thought-model"

const only = (run: ChainRun) => run.steps[0] as ChainToolStep
const png = { type: "image", data: "AAA", mimeType: "image/png" }
const image = {
  type: "image",
  url: "data:image/png;base64,AAA",
  mediaType: "image/png",
}

const claudeCall = (name: string, input: unknown) =>
  applyClaudeAgentMessage(
    createChainRun({ status: "running" }),
    {
      type: "assistant",
      message: {
        id: "m",
        content: [{ type: "tool_use", id: "t", name, input }],
      },
    },
    0
  )
const claudeResult = (run: ChainRun, block: object, extra: object = {}) =>
  only(
    applyClaudeAgentMessage(
      run,
      {
        type: "user",
        message: {
          content: [{ type: "tool_result", tool_use_id: "t", ...block }],
        },
        ...extra,
      },
      1
    )
  )

describe("Claude Agent", () => {
  it("asks every question", () => {
    const step = only(
      claudeCall("AskUserQuestion", {
        questions: [
          {
            question: "Which layout?",
            header: "Layout",
            options: [
              {
                label: "Grid",
                description: "Cards",
                preview: "https://a.b/grid.png",
              },
              { label: "List", preview: "<b>list</b>" },
            ],
          },
          {
            question: "Which regions?",
            multiSelect: true,
            options: [{ label: "EU" }, { label: "US" }],
          },
        ],
      })
    )
    expect(step.questions).toEqual([
      {
        prompt: "Which layout?",
        header: "Layout",
        options: [
          {
            id: "Grid",
            label: "Grid",
            description: "Cards",
            preview: { src: "https://a.b/grid.png", alt: "Grid" },
          },
          { id: "List", label: "List" },
        ],
      },
      {
        prompt: "Which regions?",
        multiple: true,
        options: [
          { id: "EU", label: "EU" },
          { id: "US", label: "US" },
        ],
      },
    ])
  })

  it("holds a plan, and the reason and scopes of a request", () => {
    const run = applyClaudeAgentPermission(
      claudeCall("ExitPlanMode", { plan: "# Plan" }),
      {
        toolName: "ExitPlanMode",
        input: { plan: "# Plan" },
        toolUseID: "t",
        decisionReason: "Leaves plan mode",
        suggestions: [
          { type: "setMode", destination: "session" },
          { type: "addRules", destination: "session" },
        ],
      },
      1
    )
    expect(only(run)).toMatchObject({
      approval: "requested",
      request: {
        plan: "# Plan",
        reason: "Leaves plan mode",
        scopes: [{ id: "session", label: "In this session" }],
      },
    })
  })

  it("reads an exit code, an MCP picture and its data", () => {
    expect(
      claudeResult(claudeCall("Bash", { command: "bun test" }), {
        is_error: true,
        content: "Exit code 1\n1 failed",
      })
    ).toMatchObject({ status: "error", exitCode: 1, output: "1 failed" })
    expect(
      claudeResult(
        claudeCall("mcp__linear__get_issue", { id: 1 }),
        { content: [{ type: "text", text: "One" }, png] },
        { tool_use_result: { structuredContent: { id: 1 } } }
      )
    ).toMatchObject({
      output: "One",
      content: [{ type: "text", text: "One" }, image],
      data: { id: 1 },
    })
  })
})

describe("Codex", () => {
  const item = (value: object) =>
    only(
      applyCodexEvent(
        createChainRun({ status: "running" }),
        { type: "item.completed", item: { id: "t", ...value } },
        0
      )
    )

  it("keeps the exit code and an MCP result's parts", () => {
    expect(
      item({ type: "command_execution", command: "x", exit_code: 3 })
    ).toMatchObject({ status: "error", exitCode: 3 })
    expect(
      item({
        type: "mcp_tool_call",
        server: "linear",
        tool: "list",
        result: { content: [png], structured_content: { issues: [] } },
      })
    ).toMatchObject({ content: [image], data: { issues: [] } })
  })
})

describe("ACP", () => {
  it("offers the agent's own scopes, and takes no note", () => {
    const run = applyAcpPermission(
      createChainRun({ status: "running" }),
      {
        toolCall: {
          toolCallId: "t",
          title: "Ready to code?",
          kind: "switch_mode",
          rawInput: { plan: "# Plan" },
        },
        options: [
          { optionId: "auto", name: "Accept edits", kind: "allow_always" },
          { optionId: "yes", name: "Yes", kind: "allow_once" },
          { optionId: "no", name: "No", kind: "reject_once" },
        ],
      },
      0
    )
    expect(only(run).request).toEqual({
      plan: "# Plan",
      takesNote: false,
      scopes: [{ id: "auto", label: "Accept edits" }],
    })
  })

  it("keeps pictures and the exit code", () => {
    const run = applyAcpUpdate(
      createChainRun({ status: "running" }),
      {
        sessionUpdate: "tool_call",
        toolCallId: "t",
        title: "Shot",
        status: "completed",
        rawOutput: { exit_code: 1 },
        content: [{ type: "content", content: png }],
      },
      0
    )
    expect(only(run)).toMatchObject({ exitCode: 1, content: [image] })
  })
})

describe("AI SDK", () => {
  const part = (value: object) =>
    only(
      fromAiSdkMessage({
        id: "m",
        role: "assistant",
        parts: [{ type: "dynamic-tool", toolCallId: "t", ...value }],
      })
    )

  it("reads an MCP client's result, and a request's reason", () => {
    expect(
      part({
        toolName: "list_issues",
        state: "output-available",
        output: { content: [png], structuredContent: { total: 1 } },
      })
    ).toMatchObject({ content: [image], data: { total: 1 } })
    expect(
      part({
        toolName: "bash",
        state: "output-available",
        output: { stdout: "", exitCode: 2 },
      }).exitCode
    ).toBe(2)
    expect(
      part({
        toolName: "bash",
        state: "approval-requested",
        input: {},
        approval: { id: "a", requestReason: "Writes outside the project" },
      }).request
    ).toEqual({ reason: "Writes outside the project" })
  })
})
