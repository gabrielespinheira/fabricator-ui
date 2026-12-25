import { readUIMessageStream } from "ai"
import { describe, expect, it, vi } from "vitest"

import claudeEditAllow from "./__fixtures__/agent/claude-edit-allow.json"
import type { AgentRecording } from "./__fixtures__/agent/replay"
import {
  type AgentUIMessage,
  createAgentTransport,
  createReplayTransport,
} from "./agent-client"

const user: AgentUIMessage = {
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "Add removeNote" }],
}

describe("createReplayTransport", () => {
  it("plays each recorded request in turn", async () => {
    const recording = claudeEditAllow as AgentRecording
    const transport = createReplayTransport(recording.requests, { maxGap: 0 })
    const send = () =>
      transport.sendMessages({
        chatId: "c1",
        messages: [user],
        trigger: "submit-message",
        messageId: undefined,
        abortSignal: undefined,
      })
    let first: AgentUIMessage | undefined
    for await (const message of readUIMessageStream<AgentUIMessage>({
      stream: await send(),
    })) {
      first = message
    }
    expect(
      first?.parts.some(
        (part) => "state" in part && part.state === "approval-requested"
      )
    ).toBe(true)
    const second = await send()
    const reader = second.getReader()
    const { value } = await reader.read()
    expect(value?.type).toBe("start")
    await reader.cancel()
    expect(await transport.reconnectToStream({ chatId: "c1" })).toBeNull()
  })

  it("plays the ending recorded for the person's answer", async () => {
    const chunk = (id: string) => ({
      t: 0,
      chunk: { type: "start" as const, messageId: id },
    })
    const transport = createReplayTransport([
      { chunks: [chunk("asks")] },
      { approved: true, chunks: [chunk("allowed")] },
      { approved: false, chunks: [chunk("denied")] },
    ])
    const answered = (approved: boolean): AgentUIMessage => ({
      id: "a1",
      role: "assistant",
      parts: [
        {
          type: "dynamic-tool",
          toolName: "Edit",
          toolCallId: "c1",
          state: "approval-responded",
          input: {},
          approval: { id: "p1", approved },
        },
      ],
    })
    const play = async (messages: AgentUIMessage[]) => {
      const stream = await transport.sendMessages({
        chatId: "c1",
        messages,
        trigger: "submit-message",
        messageId: undefined,
        abortSignal: undefined,
      })
      const { value } = await stream.getReader().read()
      return value?.type === "start" ? value.messageId : undefined
    }
    expect(await play([user])).toBe("asks")
    expect(await play([user, answered(false)])).toBe("denied")
    expect(await play([user])).toBe("asks")
    expect(await play([user, answered(true)])).toBe("allowed")
    // A new message skips the other ending and starts over.
    expect(await play([user])).toBe("asks")
  })

  it("ends as a stopped turn when the request is aborted", async () => {
    const transport = createReplayTransport(
      (claudeEditAllow as AgentRecording).requests,
      { maxGap: 50 }
    )
    const controller = new AbortController()
    const stream = await transport.sendMessages({
      chatId: "c1",
      messages: [user],
      trigger: "submit-message",
      messageId: undefined,
      abortSignal: controller.signal,
    })
    controller.abort()
    const chunks = []
    const reader = stream.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
    }
    expect(chunks.at(-1)).toEqual({ type: "abort" })
  })
})

describe("createAgentTransport", () => {
  it("sends the chat with its agent and mode, and stops the turn on abort", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) =>
      (input instanceof Request ? input.url : input.toString()).endsWith(
        "/stop"
      )
        ? new Response(null, { status: 204 })
        : new Response(new ReadableStream({ start: () => undefined }), {
            headers: { "content-type": "text/event-stream" },
          })
    )
    const transport = createAgentTransport({
      url: "http://127.0.0.1:4111/",
      fetch: fetch as unknown as typeof globalThis.fetch,
      getSettings: () => ({ agent: "codex", mode: "edit" }),
    })
    const controller = new AbortController()
    await transport.sendMessages({
      chatId: "c1",
      messages: [user],
      trigger: "submit-message",
      messageId: undefined,
      abortSignal: controller.signal,
    })
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("http://127.0.0.1:4111/chat")
    expect(JSON.parse(init.body as string)).toMatchObject({
      id: "c1",
      agent: "codex",
      mode: "edit",
      messages: [user],
    })
    controller.abort()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(fetch).toHaveBeenLastCalledWith(
      "http://127.0.0.1:4111/chat/c1/stop",
      { method: "POST" }
    )
  })
})
