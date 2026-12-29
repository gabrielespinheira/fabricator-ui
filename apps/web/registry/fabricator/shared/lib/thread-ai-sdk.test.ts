import { describe, expect, it, vi } from "vitest"

import type { AiSdkMessage } from "./chain-of-thought-ai-sdk"
import {
  type AiSdkChat,
  createAiSdkThread,
  getAiSdkSiblings,
  saveAiSdkVersion,
} from "./thread-ai-sdk"

const user = (id: string, text: string): AiSdkMessage => ({
  id,
  role: "user",
  parts: [{ type: "text", text }],
})

const reply = (
  id: string,
  text: string,
  extra: AiSdkMessage["parts"] = []
): AiSdkMessage => ({
  id,
  role: "assistant",
  parts: [...extra, { type: "text", text, state: "done" }],
})

/** A stand-in for useChat's Chat: one list, the SDK's own rules for each call. */
function createFakeChat(messages: AiSdkMessage[] = []) {
  let next = 0
  const chat = {
    messages,
    status: "ready" as AiSdkChat["status"],
    error: null as AiSdkChat["error"],
    sendMessage: vi.fn((message: { text: string }) => {
      chat.messages = [...chat.messages, user(`u${next++}`, message.text)]
      chat.status = "submitted"
    }),
    regenerate: vi.fn((options?: { messageId?: string }) => {
      const index = options?.messageId
        ? chat.messages.findIndex((entry) => entry.id === options.messageId)
        : chat.messages.length
      chat.messages = chat.messages.slice(0, index)
      chat.status = "submitted"
    }),
    stop: vi.fn(() => {
      chat.status = "ready"
    }),
    setMessages: vi.fn((list: AiSdkMessage[]) => {
      chat.messages = list
    }),
    addToolApprovalResponse: vi.fn(),
    addToolOutput: vi.fn(),
    resumeStream: vi.fn(),
    clearError: vi.fn(() => {
      chat.error = null
      chat.status = "ready"
    }),
    /** The model answers. */
    answer(id: string, text: string, extra?: AiSdkMessage["parts"]) {
      chat.messages = [...chat.messages, reply(id, text, extra)]
      chat.status = "ready"
    },
  }
  return chat
}

describe("versions", () => {
  it("keeps one version per path, the longest", () => {
    const a = [user("u1", "hi")]
    const b = [user("u1", "hi"), reply("a1", "hello")]
    expect(saveAiSdkVersion(saveAiSdkVersion([], a), b)).toEqual([b])
    expect(saveAiSdkVersion([b], a)).toEqual([b])
  })

  it("finds the versions of a message after the same start", () => {
    const first = [user("u1", "hi"), reply("a1", "hello")]
    const second = [user("u1", "hi"), reply("a2", "hey")]
    expect(getAiSdkSiblings([first], second, 1)).toEqual(["a1", "a2"])
    expect(getAiSdkSiblings([first], second, 0)).toEqual(["u1"])
  })
})

describe("createAiSdkThread", () => {
  it("maps messages: text, files, the reply's run, and versions of one", () => {
    const chat = createFakeChat([
      {
        id: "u1",
        role: "user",
        parts: [
          {
            type: "file",
            mediaType: "image/png",
            filename: "chart.png",
            url: "data:x",
          },
          { type: "text", text: "What's this?" },
        ],
      },
      reply("a1", "A chart.", [
        { type: "reasoning", text: "Looking.", state: "done" },
      ]),
    ])
    const thread = createAiSdkThread({ now: () => 0 })
    const { messages, status } = thread.getController(chat)
    expect(status).toBe("ready")
    expect(messages[0]).toMatchObject({
      role: "user",
      text: "What's this?",
      status: "sent",
      attachments: [
        { name: "chart.png", mediaType: "image/png", url: "data:x" },
      ],
      branch: { index: 0, count: 1 },
    })
    expect(messages[1]).toMatchObject({ role: "assistant", parentId: "u1" })
    expect(
      messages[1].role === "assistant" &&
        messages[1].run.steps.map((s) => s.type)
    ).toEqual(["reasoning", "message"])
  })

  it("status: submitted before the reply has a step, awaiting while a tool waits for approval", () => {
    const chat = createFakeChat([user("u1", "Deploy")])
    chat.status = "submitted"
    const thread = createAiSdkThread()
    expect(thread.getController(chat).status).toBe("submitted")
    expect(thread.getController(chat).messages[0]).toMatchObject({
      status: "sending",
    })

    chat.messages = [
      ...chat.messages,
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "call-1",
            state: "approval-requested",
            input: { env: "prod" },
            approval: { id: "approval-1" },
          },
        ],
      },
    ]
    chat.status = "ready"
    const controller = thread.getController(chat)
    expect(controller.status).toBe("awaiting")

    controller.respond?.("a1", "call-1", { type: "approval", approved: true })
    expect(chat.addToolApprovalResponse).toHaveBeenCalledWith({
      id: "approval-1",
      approved: true,
    })
  })

  it("answers a client tool with its output", () => {
    const chat = createFakeChat([
      user("u1", "Pick a plan"),
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-askUser",
            toolCallId: "ask-1",
            state: "input-available",
            input: {},
          },
        ],
      },
    ])
    const thread = createAiSdkThread()
    thread
      .getController(chat)
      .respond?.("a1", "ask-1", { type: "answer", value: "Pro" })
    expect(chat.addToolOutput).toHaveBeenCalledWith({
      tool: "askUser",
      toolCallId: "ask-1",
      output: "Pro",
    })
  })

  it("an error fails the last message and clears on retry", () => {
    const chat = createFakeChat([user("u1", "hi")])
    chat.status = "error"
    chat.error = { message: "Network down" }
    const thread = createAiSdkThread()
    const controller = thread.getController(chat)
    expect(controller.status).toBe("error")
    expect(controller.messages[0]).toMatchObject({
      status: "failed",
      error: { message: "Network down" },
    })
    controller.retry?.("u1")
    expect(chat.clearError).toHaveBeenCalled()
    expect(chat.regenerate).toHaveBeenCalledWith()
  })

  it("send, stop and resume call the chat", () => {
    const chat = createFakeChat()
    const thread = createAiSdkThread({ queue: false })
    thread.getController(chat).send({ text: "Hello" })
    expect(chat.sendMessage).toHaveBeenCalledWith({ text: "Hello" })
    thread.getController(chat).stop?.()
    expect(chat.stop).toHaveBeenCalled()
    thread.getController(chat).resume?.()
    expect(chat.resumeStream).toHaveBeenCalled()
  })

  it("retry keeps the old reply as a version, and the pager returns to it", () => {
    const chat = createFakeChat([
      user("u1", "Name a flag"),
      reply("a1", "billing-v2"),
    ])
    const thread = createAiSdkThread()
    thread.getController(chat).retry?.("a1")
    expect(chat.regenerate).toHaveBeenCalledWith({ messageId: "a1" })
    chat.answer("a2", "new-billing")

    let controller = thread.getController(chat)
    expect(controller.messages[1]).toMatchObject({
      id: "a2",
      branch: { index: 1, count: 2 },
    })

    controller.selectBranch?.("a2", 0)
    controller = thread.getController(chat)
    expect(controller.messages.map((m) => m.id)).toEqual(["u1", "a1"])
    expect(controller.messages[1]).toMatchObject({
      branch: { index: 0, count: 2 },
    })
  })

  it("edit sends a new message after the same start, keeping the old branch", () => {
    const chat = createFakeChat([
      user("u1", "Name a flag"),
      reply("a1", "billing-v2"),
    ])
    const thread = createAiSdkThread()
    thread.getController(chat).edit?.("u1", { text: "Name a short flag" })
    expect(chat.setMessages).toHaveBeenCalledWith([])
    expect(chat.sendMessage).toHaveBeenCalledWith({ text: "Name a short flag" })
    chat.answer("a2", "bill2")

    const controller = thread.getController(chat)
    expect(controller.messages[0]).toMatchObject({
      text: "Name a short flag",
      branch: { index: 1, count: 2 },
    })
    controller.selectBranch?.(controller.messages[0].id, 0)
    expect(thread.getController(chat).messages.map((m) => m.id)).toEqual([
      "u1",
      "a1",
    ])
  })

  it("queues while a reply runs and sends the next once it settles", () => {
    const chat = createFakeChat([user("u1", "First")])
    chat.status = "streaming"
    const thread = createAiSdkThread({ createId: () => "q1" })
    thread.sync(chat)
    thread.getController(chat).send({ text: "Second" })
    expect(chat.sendMessage).not.toHaveBeenCalled()
    expect(thread.getController(chat).queue).toEqual([
      { id: "q1", input: { text: "Second" } },
    ])

    chat.answer("a1", "Done")
    thread.sync(chat)
    expect(chat.sendMessage).toHaveBeenCalledWith({ text: "Second" })
    expect(thread.getState().queue).toEqual([])
  })

  it("send now stops the reply and sends ahead of the queue; recall takes the last back", () => {
    const ids = ["q1", "q2"]
    const chat = createFakeChat([user("u1", "First")])
    chat.status = "streaming"
    const thread = createAiSdkThread({ createId: () => ids.shift()! })
    thread.sync(chat)
    thread.getController(chat).send({ text: "Second" })
    thread.getController(chat).send({ text: "Third" })

    thread.getController(chat).sendQueuedNow?.("q2")
    expect(chat.stop).toHaveBeenCalled()
    thread.sync(chat)
    expect(chat.sendMessage).toHaveBeenCalledWith({ text: "Third" })

    thread.getController(chat).recallQueued?.()
    expect(thread.getState()).toMatchObject({ queue: [], draft: "Second" })
    thread.getController(chat).takeDraft?.()
    expect(thread.getState().draft).toBeUndefined()
  })

  it("retry while a reply runs stops it and hands the queue back as the draft", () => {
    const chat = createFakeChat([user("u1", "First"), reply("a1", "Partial")])
    chat.status = "streaming"
    const thread = createAiSdkThread({ createId: () => "q1" })
    thread.getController(chat).send({ text: "Also this" })
    thread.getController(chat).retry?.("a1")
    expect(chat.stop).toHaveBeenCalled()
    expect(thread.getState()).toMatchObject({ queue: [], draft: "Also this" })
  })

  it("a reply waiting for approval holds the queue", () => {
    const chat = createFakeChat([user("u1", "Deploy")])
    chat.status = "streaming"
    const thread = createAiSdkThread({ createId: () => "q1" })
    thread.sync(chat)
    thread.getController(chat).send({ text: "Then tell me" })
    chat.messages = [
      ...chat.messages,
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "c1",
            state: "approval-requested",
            approval: { id: "p1" },
          },
        ],
      },
    ]
    chat.status = "ready"
    thread.sync(chat)
    expect(chat.sendMessage).not.toHaveBeenCalled()
  })

  it("passes a denial's reason, and answers a tool allowed for the rest of the chat", () => {
    const asking = (id: string, call: string, approval: string) => ({
      id,
      role: "assistant",
      parts: [
        {
          type: "dynamic-tool",
          toolName: "Bash",
          toolCallId: call,
          state: "approval-requested",
          approval: { id: approval },
          input: { command: "bun test" },
        },
      ],
    })
    const chat = createFakeChat([
      user("u1", "Run the tests"),
      asking("a1", "c1", "p1"),
    ])
    const thread = createAiSdkThread()
    const controller = thread.getController(chat)
    controller.respond?.("a1", "c1", {
      type: "approval",
      approved: false,
      reason: "Not yet",
    })
    expect(chat.addToolApprovalResponse).toHaveBeenLastCalledWith({
      id: "p1",
      approved: false,
      reason: "Not yet",
    })
    controller.respond?.("a1", "c1", {
      type: "approval",
      approved: true,
      always: true,
    })
    // The agent asks about the same tool again: the thread answers.
    chat.status = "streaming"
    thread.sync(chat)
    chat.messages = [...chat.messages, asking("a2", "c2", "p2")]
    chat.status = "ready"
    thread.sync(chat)
    expect(chat.addToolApprovalResponse).toHaveBeenLastCalledWith({
      id: "p2",
      approved: true,
    })
  })

  it("feedback is kept and reported; without queue there are no queue actions", () => {
    const onFeedback = vi.fn()
    const chat = createFakeChat([user("u1", "hi"), reply("a1", "hello")])
    const thread = createAiSdkThread({ onFeedback, queue: false })
    const controller = thread.getController(chat)
    expect(controller.queue).toBeUndefined()
    expect(controller.removeQueued).toBeUndefined()
    controller.feedback?.("a1", "good")
    expect(onFeedback).toHaveBeenCalledWith("a1", "good")
    expect(thread.getController(chat).messages[1]).toMatchObject({
      feedback: "good",
    })
  })

  it("stores versions through onVersionsChange", () => {
    const onVersionsChange = vi.fn()
    const chat = createFakeChat([user("u1", "hi"), reply("a1", "hello")])
    const thread = createAiSdkThread({ onVersionsChange })
    thread.getController(chat).retry?.("a1")
    expect(onVersionsChange).toHaveBeenCalledWith([
      [user("u1", "hi"), reply("a1", "hello")],
    ])
  })
})

describe("files, answers and rewinding", () => {
  it("reads a picked file before it sends", async () => {
    vi.stubGlobal(
      "FileReader",
      class {
        result = ""
        onload = () => {}
        readAsDataURL(file: Blob) {
          this.result = `data:${file.type};base64,QQ==`
          queueMicrotask(() => this.onload())
        }
      }
    )
    const chat = createFakeChat()
    const thread = createAiSdkThread()
    await thread.getController(chat).send({
      text: "Look",
      attachments: [
        {
          name: "a.png",
          mediaType: "image/png",
          url: "blob:1",
          file: new Blob(["A"], { type: "image/png" }),
        },
      ],
    })
    vi.unstubAllGlobals()
    expect(chat.sendMessage).toHaveBeenCalledWith({
      text: "Look",
      files: [
        {
          type: "file",
          mediaType: "image/png",
          filename: "a.png",
          url: "data:image/png;base64,QQ==",
        },
      ],
    })
  })

  it("takes a queued message back whole", () => {
    const chat = createFakeChat([user("u1", "hi")])
    chat.status = "streaming"
    const thread = createAiSdkThread()
    const input = { text: "Next", attachments: [{ name: "a" }] }
    void thread.getController(chat).send(input)
    thread.getController(chat).recallQueued?.()
    expect(thread.getController(chat).draftInput).toEqual(input)
  })

  it("keeps no versions when it rewinds, and reads what wrote a reply", () => {
    const chat = createFakeChat([
      user("u1", "hi"),
      { ...reply("a1", "Hello"), metadata: { model: "Opus", costUsd: 0.1 } },
    ])
    const thread = createAiSdkThread({ editMode: "rewind" })
    const controller = thread.getController(chat)
    expect(controller.messages[1]).toMatchObject({
      meta: { model: "Opus", costUsd: 0.1 },
    })
    expect(controller.selectBranch).toBeUndefined()
    controller.edit?.("u1", { text: "hey" })
    expect(thread.getState().versions).toEqual([])
  })
})
