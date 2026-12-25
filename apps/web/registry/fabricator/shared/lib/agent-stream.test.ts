// Replays turns recorded from real agents through @ai-sdk/harness-acp.
import { readUIMessageStream, type UIMessageChunk } from "ai"
import { describe, expect, it } from "vitest"

import claudeEditAllow from "./__fixtures__/agent/claude-edit-allow.json"
import claudePlanStop from "./__fixtures__/agent/claude-plan-stop.json"
import codexCommand from "./__fixtures__/agent/codex-command.json"
import codexPlan from "./__fixtures__/agent/codex-plan.json"
import cursorPlain from "./__fixtures__/agent/cursor-plain.json"
import {
  type AgentRecording,
  collect,
  toHarnessResult,
} from "./__fixtures__/agent/replay"
import {
  type AgentUIMessage,
  toAgentUIMessageStream,
  toPlanEntries,
  toSessionData,
} from "./agent-stream"
import type { AgentSessionData } from "./agent-ui-message"

async function lastMessage(stream: ReadableStream<UIMessageChunk>) {
  let message: AgentUIMessage | undefined
  for await (const snapshot of readUIMessageStream<AgentUIMessage>({
    stream,
  })) {
    message = snapshot
  }
  return message
}

describe("toAgentUIMessageStream", () => {
  it("shows the agent's own tools as tool calls, not unknown-tool errors", async () => {
    const recording = claudeEditAllow as AgentRecording
    const message = await lastMessage(
      toAgentUIMessageStream(toHarnessResult(recording), {
        agent: "claude-code",
        now: () => 1,
      })
    )
    const tools = message?.parts.filter((part) => part.type === "dynamic-tool")
    expect(tools?.map((part) => part.toolName)).toEqual([
      "Read",
      "Edit",
      "fileChange",
      "Edit",
      "fileChange",
    ])
    expect(
      tools?.some(
        (part) =>
          part.state === "output-error" &&
          String(part.errorText).includes("NoSuchToolError")
      )
    ).toBe(false)
    // The edit that asks for permission waits for the person.
    expect(tools?.[3]).toMatchObject({ state: "approval-requested" })
    expect(message?.metadata).toMatchObject({
      agent: "claude-code",
      finishReason: "tool-calls",
      usage: { inputTokens: 1200, outputTokens: 80 },
    })
  })

  it("marks a stopped turn in its metadata", async () => {
    const message = await lastMessage(
      toAgentUIMessageStream(
        toHarnessResult(claudePlanStop as AgentRecording),
        { agent: "claude-code", now: () => 7 }
      )
    )
    expect(message?.metadata).toMatchObject({
      agent: "claude-code",
      finishReason: "abort",
      endedAt: 7,
    })
  })

  it("drops a command's output that only points at the agent's terminal", async () => {
    const message = await lastMessage(
      toAgentUIMessageStream(toHarnessResult(codexCommand as AgentRecording))
    )
    const command = message?.parts.find(
      (part) =>
        part.type === "tool-exec_command" ||
        ("toolName" in part && part.toolName === "exec_command")
    )
    expect(command).toMatchObject({ state: "output-available" })
    expect(
      command && "output" in command ? command.output : null
    ).toBeUndefined()
  })

  it("shows a command whose input came late as a call that ran, not an error", async () => {
    // Codex sent `exec_command` before its input, so the harness found `{}`
    // invalid; the command still ran and exited with 0.
    const message = await lastMessage(
      toAgentUIMessageStream(toHarnessResult(codexPlan as AgentRecording), {
        agent: "codex",
      })
    )
    const command = message?.parts.find(
      (part) => part.type === "tool-exec_command"
    )
    expect(command).toMatchObject({
      state: "output-available",
      output: { exit_code: 0 },
    })
    expect(command && "errorText" in command ? command.errorText : null).toBe(
      undefined
    )
    const chunks = await collect(
      toAgentUIMessageStream(toHarnessResult(codexPlan as AgentRecording))
    )
    expect(chunks.some((chunk) => chunk.type === "tool-input-error")).toBe(
      false
    )
  })

  it("keeps an invalid call to a tool the agent didn't run as an error", async () => {
    const error = {
      type: "tool-input-error",
      toolCallId: "call-1",
      toolName: "search",
      input: {},
      errorText: "Invalid input for tool search: Type validation failed",
    } satisfies UIMessageChunk
    const chunks = await collect(
      toAgentUIMessageStream({
        fullStream: (async function* () {})(),
        toUIMessageStream: () =>
          new ReadableStream<UIMessageChunk>({
            start(controller) {
              controller.enqueue({ type: "start" })
              controller.enqueue(error)
              controller.close()
            },
          }),
      })
    )
    expect(chunks).toContainEqual(error)
  })

  it("turns ACP session updates into the session part and context usage", async () => {
    const recording = codexPlan as AgentRecording
    const chunks = await collect(
      toAgentUIMessageStream(toHarnessResult(recording), { agent: "codex" })
    )
    const session = chunks.flatMap((chunk) =>
      chunk.type === "data-agent-session"
        ? [chunk.data as AgentSessionData]
        : []
    )
    expect(session[0]).toEqual({ state: "running" })
    expect(session.at(-1)).toEqual({ state: "idle" })
    expect(
      session.find((data) => data.commands)?.commands?.map((c) => c.name)
    ).toContain("review")
    expect(session.find((data) => data.title)?.title).toBe(
      "Plan removeNote in notes.js"
    )
    expect(
      chunks.every((chunk) => !("transient" in chunk) || chunk.transient)
    ).toBe(true)
    const message = await lastMessage(
      toAgentUIMessageStream(toHarnessResult(recording), { agent: "codex" })
    )
    expect(message?.metadata?.usage).toMatchObject({
      contextUsed: 21579,
      contextWindow: 258400,
    })
    // Transient parts don't stay in the message.
    expect(
      message?.parts.some((part) => part.type === "data-agent-session")
    ).toBe(false)
  })

  it("explains an agent with no login and keeps the error", async () => {
    const recording = cursorPlain as AgentRecording
    const chunks = await collect(
      toAgentUIMessageStream(toHarnessResult(recording), {
        agent: "cursor",
        agentName: "Cursor",
        signIn: "cursor-agent login",
      })
    )
    const notice = chunks.find((chunk) => chunk.type === "data-agent-notice")
    expect(notice).toMatchObject({
      data: {
        severity: "error",
        code: "sign-in",
        command: "cursor-agent login",
      },
    })
    expect(chunks.some((chunk) => chunk.type === "error")).toBe(true)
  })

  it("reads an ACP error object, so a missing login still gets its notice", async () => {
    // The harness hands ACP's JSON-RPC error to onError as a plain object.
    const chunks = await collect(
      toAgentUIMessageStream(
        {
          fullStream: (async function* () {})(),
          toUIMessageStream: (options) =>
            new ReadableStream<UIMessageChunk>({
              start(controller) {
                controller.enqueue({ type: "start" })
                controller.enqueue({
                  type: "error",
                  errorText:
                    options?.onError?.({
                      code: -32000,
                      message: "Authentication required",
                    }) ?? "",
                })
                controller.close()
              },
            }),
        },
        { agent: "cursor", agentName: "Cursor", signIn: "cursor-agent login" }
      )
    )
    expect(chunks).toContainEqual({
      type: "error",
      errorText: "Authentication required",
    })
    expect(
      chunks.find((chunk) => chunk.type === "data-agent-notice")
    ).toMatchObject({
      data: { code: "sign-in", command: "cursor-agent login" },
    })
  })
})

describe("ACP updates", () => {
  it("reads a plan", () => {
    expect(
      toPlanEntries({
        sessionUpdate: "plan",
        entries: [
          { content: "Read notes.js", status: "completed", priority: "high" },
          { content: "Add removeNote", status: "in_progress" },
          { content: "", status: "pending" },
        ],
      })
    ).toEqual([
      { content: "Read notes.js", status: "completed", priority: "high" },
      { content: "Add removeNote", status: "in_progress" },
    ])
  })

  it("reads models and modes from config options, flat or grouped", () => {
    expect(
      toSessionData({
        sessionUpdate: "config_option_update",
        configOptions: [
          {
            id: "model",
            currentValue: "opus",
            options: [
              { group: "Claude", options: [{ value: "opus", name: "Opus" }] },
              { value: "sonnet", name: "Sonnet" },
            ],
          },
          {
            id: "mode",
            currentValue: "default",
            options: [{ value: "default", name: "Ask" }],
          },
        ],
      })
    ).toEqual({
      model: "opus",
      models: [
        { id: "opus", name: "Opus" },
        { id: "sonnet", name: "Sonnet" },
      ],
      mode: "default",
      modes: [{ id: "default", name: "Ask" }],
    })
  })
})
