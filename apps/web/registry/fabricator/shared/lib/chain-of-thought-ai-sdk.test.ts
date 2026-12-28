// Documented-shape fixtures: `UIMessage` snapshots as `useChat` holds them
// while a turn streams (AI SDK 7), written from the SDK's part types rather
// than recorded. Each file holds the chat status and the assistant message
// at each step; the test replays them through `withChainTiming` on a clock.
import { readUIMessageStream } from "ai"
import { describe, expect, it } from "vitest"

import claudeEditDeny from "./__fixtures__/agent/claude-edit-deny.json"
import codexPlan from "./__fixtures__/agent/codex-plan.json"
import cursorPlain from "./__fixtures__/agent/cursor-plain.json"
import {
  type AgentRecording,
  toHarnessResult,
} from "./__fixtures__/agent/replay"
import claudeTools from "./__fixtures__/chain-of-thought/ai-sdk/claude-tools.json"
import hidden from "./__fixtures__/chain-of-thought/ai-sdk/hidden.json"
import openaiSummary from "./__fixtures__/chain-of-thought/ai-sdk/openai-summary.json"
import preliminary from "./__fixtures__/chain-of-thought/ai-sdk/preliminary.json"
import { toAgentUIMessageStream } from "./agent-stream"
import {
  type AiSdkChatStatus,
  type AiSdkMessage,
  fromAiSdkMessage,
} from "./chain-of-thought-ai-sdk"
import {
  type ChainRun,
  type ChainToolStep,
  getChainHeader,
  splitChainTurn,
  withChainTiming,
} from "./chain-of-thought-model"

type Fixture = { status: string[]; snapshots: unknown[] }

function replay(fixture: Fixture, step = 1_000) {
  const runs: ChainRun[] = []
  let previous: ChainRun | undefined
  fixture.snapshots.forEach((snapshot, index) => {
    const next = withChainTiming(
      previous,
      fromAiSdkMessage(snapshot as AiSdkMessage, {
        status: fixture.status[index] as AiSdkChatStatus,
      }),
      index * step
    )
    runs.push(next)
    previous = next
  })
  return runs
}

describe("fromAiSdkMessage", () => {
  it("replays a Claude turn with tools, sources and an approval", () => {
    const runs = replay(claudeTools)
    expect(runs).toMatchSnapshot()

    expect(runs[0]).toMatchObject({ status: "running", steps: [] })
    expect(getChainHeader(runs[0]).title).toBe("Thinking")

    const reading = runs[2]
    expect(getChainHeader(reading).title).toBe("Reading chat-input.tsx")
    expect(splitChainTurn(reading).work.map((step) => step.type)).toEqual([
      "reasoning",
      "message",
      "tool",
    ])

    const asking = runs[3]
    expect(asking.status).toBe("awaiting")
    expect(getChainHeader(asking).title).toBe("Waiting for your approval")
    const sources = asking.steps.find((step) => step.type === "sources")
    expect(sources?.type === "sources" && sources.sources).toHaveLength(2)

    const answering = runs[5]
    const turn = splitChainTurn(answering)
    expect(turn.answer).toBe("The composer now keeps the draft")
    expect(turn.answering).toBe(true)
    // An unknown part type is skipped; an unknown data part is a data step.
    expect(answering.steps.some((step) => step.type === "data")).toBe(true)

    const done = runs[6]
    expect(done.status).toBe("success")
    expect(getChainHeader(done)).toMatchObject({
      title: "Worked for 6s",
      description:
        "read 1 file, searched the web, edited 1 file, found 2 sources",
    })
  })

  it("keeps a step's start across snapshots", () => {
    const runs = replay(claudeTools)
    const read = (run: ChainRun) =>
      run.steps.find((step) => step.id === "call_1") as ChainToolStep
    expect(read(runs[2]).startedAt).toBe(2_000)
    expect(read(runs[3])).toMatchObject({ startedAt: 2_000, endedAt: 3_000 })
    expect(read(runs[6])).toMatchObject({ startedAt: 2_000, endedAt: 3_000 })
  })

  it("reads OpenAI summaries and follows the newest title", () => {
    const runs = replay(openaiSummary)
    expect(runs[0].steps[0]).toMatchObject({
      visibility: "summary",
      status: "running",
    })
    expect(getChainHeader(runs[0]).title).toBe("Planning the fix")
    expect(runs).toMatchSnapshot()
  })

  it("marks redacted and encrypted reasoning hidden", () => {
    const [run] = replay(hidden)
    expect(
      run.steps
        .filter((step) => step.type === "reasoning")
        .map((step) => step.type === "reasoning" && step.visibility)
    ).toEqual(["hidden", "hidden", "hidden"])
  })

  it("turns preliminary outputs into progress", () => {
    const runs = replay(preliminary)
    const film = (run: ChainRun) => run.steps[0] as ChainToolStep
    expect(film(runs[1])).toMatchObject({
      status: "running",
      progress: { progress: 0.3 },
      preliminary: true,
    })
    expect(film(runs[2])).toMatchObject({
      status: "running",
      progress: { progress: 0.7 },
    })
    expect(film(runs[2]).output).toBeUndefined()
    expect(film(runs[3])).toMatchObject({
      status: "success",
      output: { progress: 1, url: "/media/film.mp4" },
    })
    expect(film(runs[3]).preliminary).toBeUndefined()
  })

  it("hands a client tool left without output to the app", () => {
    const run = fromAiSdkMessage(
      {
        id: "m",
        role: "assistant",
        parts: [
          {
            type: "tool-askUser",
            toolCallId: "ask",
            state: "input-available",
            input: { question: "Which format?" },
          },
        ],
      },
      { status: "ready" }
    )
    expect(run.status).toBe("awaiting")
    expect(run.steps[0]).toMatchObject({ status: "pending", awaiting: true })
    expect(getChainHeader(run).title).toBe("Waiting for your answer")
  })

  it("fails with the chat's error and cancels what was running", () => {
    const run = fromAiSdkMessage(
      {
        id: "m",
        role: "assistant",
        parts: [
          {
            type: "tool-Bash",
            toolCallId: "b",
            state: "input-available",
            input: { command: "bun test" },
          },
        ],
      },
      { status: "error", error: { message: "Overloaded" } }
    )
    expect(run).toMatchObject({
      status: "error",
      error: { message: "Overloaded" },
    })
    expect(run.steps[0]).toMatchObject({
      status: "cancelled",
      kind: "terminal",
    })
  })

  it("uses the app's kinds and reads MCP servers", () => {
    const run = fromAiSdkMessage(
      {
        id: "m",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "d",
            state: "output-available",
            input: {},
            output: {},
          },
          {
            type: "dynamic-tool",
            toolName: "mcp__github__create_issue",
            toolCallId: "g",
            state: "output-error",
            input: {},
            errorText: "Forbidden",
          },
        ],
      },
      { kinds: { deploy: "terminal" } }
    )
    expect(run.steps[0]).toMatchObject({ kind: "terminal" })
    expect(run.steps[1]).toMatchObject({
      kind: "mcp",
      server: "github",
      status: "error",
      error: "Forbidden",
    })
  })
})

describe("fromAiSdkMessage with a recorded agent turn", () => {
  async function play(
    recording: AgentRecording,
    request: number,
    message?: AiSdkMessage
  ) {
    let last: AiSdkMessage | undefined = message
    for await (const snapshot of readUIMessageStream({
      ...(message ? { message: message as never } : {}),
      stream: toAgentUIMessageStream(toHarnessResult(recording, request), {
        agent: recording.agent,
        agentName: "Cursor",
        signIn: "cursor-agent login",
        // The runtime passes the chat, so a continuation keeps the message.
        ...(message ? { originalMessages: [message as never] } : {}),
      }),
    })) {
      last = snapshot as AiSdkMessage
    }
    return last!
  }

  it("asks before an edit, shows its diff and the file it changes", async () => {
    const recording = claudeEditDeny as AgentRecording
    const run = fromAiSdkMessage(await play(recording, 0), { status: "ready" })
    expect(run.status).toBe("awaiting")
    const tools = run.steps.filter((step) => step.type === "tool")
    expect(tools.map((step) => step.name)).toEqual(["Read", "Edit"])
    const edit = tools[1] as ChainToolStep
    expect(edit.approval).toBe("requested")
    expect(edit.locations).toEqual(["src/notes.js"])
    expect(edit.diffs?.[0]).toMatchObject({ path: "src/notes.js" })
    expect(edit.diffs?.[0].newText).toContain("removeNote")
  })

  it("keeps a denial and its reason when the agent goes on", async () => {
    const recording = claudeEditDeny as AgentRecording
    const asked = await play(recording, 0)
    const answered = {
      ...asked,
      parts: asked.parts.map((part) =>
        part.state === "approval-requested"
          ? {
              ...part,
              state: "approval-responded",
              approval: {
                ...(part.approval as object),
                approved: false,
                reason: "Not now, read only please.",
              },
            }
          : part
      ),
    }
    const run = fromAiSdkMessage(await play(recording, 1, answered), {
      status: "ready",
    })
    const edit = run.steps.find(
      (step) => step.type === "tool" && step.name === "Edit"
    ) as ChainToolStep
    expect(edit).toMatchObject({
      approval: "denied",
      status: "cancelled",
      approvalReason: "Not now, read only please.",
    })
    expect(edit.error).toBeUndefined()
    expect(run.status).toBe("success")
    expect(run.stopReason).toBe("stop")
  })

  it("puts the agent's usage and context on the run", async () => {
    const run = fromAiSdkMessage(await play(codexPlan as AgentRecording, 0), {
      status: "ready",
    })
    expect(run.usage).toMatchObject({
      inputTokens: 1200,
      outputTokens: 80,
      contextUsed: 21579,
      contextWindow: 258400,
    })
  })

  it("shows a sign-in notice for an agent with no login", async () => {
    const run = fromAiSdkMessage(await play(cursorPlain as AgentRecording, 0), {
      status: "error",
      error: { message: "Authentication required" },
    })
    expect(run.status).toBe("error")
    expect(run.steps).toContainEqual(
      expect.objectContaining({
        type: "notice",
        severity: "error",
        code: "sign-in",
        message: expect.stringContaining("`cursor-agent login`"),
      })
    )
  })

  it("reads a plan part as a plan step", () => {
    const run = fromAiSdkMessage(
      {
        id: "m1",
        role: "assistant",
        parts: [
          {
            type: "data-agent-plan",
            id: "plan",
            data: {
              entries: [
                { content: "Read notes.js", status: "completed" },
                { content: "Add removeNote", status: "in_progress" },
              ],
            },
          },
        ],
      },
      { status: "streaming" }
    )
    expect(run.steps[0]).toMatchObject({
      type: "plan",
      entries: [
        { content: "Read notes.js", status: "completed" },
        { content: "Add removeNote", status: "in_progress" },
      ],
    })
  })

  it("stops an agent's own call cut off by a stop instead of handing it over", () => {
    const run = fromAiSdkMessage(
      {
        id: "m1",
        role: "assistant",
        parts: [
          {
            type: "dynamic-tool",
            toolName: "Bash",
            toolCallId: "t1",
            state: "input-available",
            input: { command: "bun test" },
            providerExecuted: true,
          },
        ],
      },
      { status: "ready" }
    )
    expect(run.steps[0]).toMatchObject({ status: "cancelled" })
    expect(run.status).toBe("success")
  })

  it("shows a turn the agent runtime stopped as stopped, not failed", () => {
    const run = fromAiSdkMessage(
      {
        id: "m1",
        role: "assistant",
        metadata: { agent: "claude-code", finishReason: "abort" },
        parts: [
          {
            type: "dynamic-tool",
            toolName: "Read",
            toolCallId: "t0",
            state: "output-error",
            input: { file_path: "missing.txt" },
            errorText: "No such file.",
            providerExecuted: true,
          },
          {
            type: "dynamic-tool",
            toolName: "Bash",
            toolCallId: "t1",
            state: "output-error",
            input: { command: "sleep 30" },
            errorText: "This call was stopped while running.",
            providerExecuted: true,
          },
        ],
      },
      { status: "ready" }
    )
    expect(run.status).toBe("cancelled")
    expect(run.stopReason).toBeUndefined()
    // The call the stop cut off; an earlier failure stays a failure.
    expect(run.steps[0]).toMatchObject({ status: "error" })
    expect(run.steps[1]).toMatchObject({ status: "cancelled" })
    expect(run.steps[1]).not.toHaveProperty("error")
  })
})
