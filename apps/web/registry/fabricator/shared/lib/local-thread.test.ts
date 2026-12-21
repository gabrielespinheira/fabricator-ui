import { describe, expect, it } from "vitest"

import { applyAcpUpdate } from "./chain-of-thought-acp"
import { applyChainEvent } from "./chain-of-thought-model"
import {
  createLocalThread,
  type LocalThreadOptions,
  type LocalThreadRun,
} from "./local-thread"
import {
  getThreadMessageText,
  getThreadPath,
  getThreadStatus,
} from "./thread-model"

function setup(
  run: LocalThreadOptions["run"],
  extra: Partial<LocalThreadOptions> = {}
) {
  let id = 0
  const thread = createLocalThread({
    run,
    now: () => 1_000,
    createId: (prefix) => `${prefix}-${++id}`,
    ...extra,
  })
  const path = () => getThreadPath(thread.getState().tree)
  return { thread, path }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

/** A run the test finishes by hand. */
function deferred() {
  const runs: LocalThreadRun[] = []
  const finishers: (() => void)[] = []
  const run = (context: LocalThreadRun) =>
    new Promise<void>((resolve) => {
      runs.push(context)
      finishers.push(resolve)
    })
  return {
    run,
    runs,
    finish: (index = finishers.length - 1) => finishers[index]?.(),
  }
}

const say =
  (text: string) =>
  (
    run: Parameters<LocalThreadRun["update"]>[0] extends (
      r: infer R,
      n: number
    ) => unknown
      ? R
      : never,
    now: number
  ) =>
    applyChainEvent(
      run,
      { type: "step-start", step: { id: "answer", type: "message", text } },
      now
    )

describe("createLocalThread", () => {
  it("picks each reply's author from the message, and a retry keeps it", async () => {
    const scout = { id: "scout", name: "Scout" }
    const builder = { id: "builder", name: "Builder" }
    const { thread, path } = setup(({ update }) => update(say("On it")), {
      author: (input) => (input.text.includes("@Scout") ? scout : builder),
    })
    thread.actions.send({ text: "@Scout find the slow query" })
    await tick()
    thread.actions.send({ text: "Fix it" })
    await tick()
    expect(
      path()
        .filter((m) => m.role === "assistant")
        .map((m) => m.role === "assistant" && m.author?.id)
    ).toEqual(["scout", "builder"])
    thread.actions.retry(path()[1]!.id)
    await tick()
    expect(path()[1]).toMatchObject({
      author: scout,
      branch: { index: 1, count: 2 },
    })
  })

  it("runs the app's call and ends the reply when it returns", async () => {
    const { thread, path } = setup(({ update }) => {
      update(say("Hello"))
    })
    thread.actions.send({ text: "Hi" })
    expect(getThreadStatus(thread.getState())).toBe("submitted")
    await tick()
    const reply = path()[1]!
    expect(reply).toMatchObject({ run: { status: "success" } })
    expect(getThreadMessageText(reply)).toBe("Hello")
    expect(path()[0]).toMatchObject({ status: "sent" })
  })

  it("passes the branch up to the person's message", async () => {
    const seen: string[][] = []
    const { thread } = setup(({ messages }) => {
      seen.push(messages.map((message) => message.id))
    })
    thread.actions.send({ text: "One" })
    await tick()
    thread.actions.send({ text: "Two" })
    await tick()
    expect(seen).toEqual([["message-2"], ["message-2", "reply-1", "message-4"]])
  })

  it("turns an abort into a stopped reply", async () => {
    let signal: AbortSignal | undefined
    const { thread, path } = setup(
      (context) =>
        new Promise((_, reject) => {
          signal = context.signal
          context.update(say("Hal"))
          context.signal.addEventListener("abort", () => {
            const error = new Error("aborted")
            error.name = "AbortError"
            reject(error)
          })
        })
    )
    thread.actions.send({ text: "Hi" })
    await tick()
    thread.actions.stop()
    await tick()
    expect(signal?.aborted).toBe(true)
    expect(path()[1]).toMatchObject({ run: { status: "cancelled" } })
    expect(getThreadMessageText(path()[1]!)).toBe("Hal")
  })

  it("turns a thrown error into the reply's error", async () => {
    const { thread, path } = setup(() => {
      throw new Error("The model is unavailable")
    })
    thread.actions.send({ text: "Hi" })
    await tick()
    expect(path()[1]).toMatchObject({
      run: { status: "error", error: { message: "The model is unavailable" } },
    })
  })

  it("applies an adapter through update", async () => {
    const { thread, path } = setup(({ update }) => {
      update((run, now) =>
        applyAcpUpdate(
          run,
          {
            sessionUpdate: "tool_call",
            toolCallId: "t1",
            title: "Read schema.ts",
            kind: "read",
            status: "completed",
          },
          now
        )
      )
    })
    thread.actions.send({ text: "Read it" })
    await tick()
    const reply = path()[1]!
    expect(reply.role === "assistant" && reply.run.steps[0]).toMatchObject({
      id: "t1",
      kind: "read",
      status: "success",
    })
  })

  it("sends queued messages in order as replies finish", async () => {
    const control = deferred()
    const { thread, path } = setup(control.run)
    thread.actions.send({ text: "One" })
    thread.actions.send({ text: "Two" })
    thread.actions.send({ text: "Three" })
    expect(thread.getState().queue.map((queued) => queued.input.text)).toEqual([
      "Two",
      "Three",
    ])
    await tick()
    control.finish()
    await tick()
    expect(
      path()
        .filter((m) => m.role === "user")
        .map((m) => m.role === "user" && m.text)
    ).toEqual(["One", "Two"])
    control.finish()
    await tick()
    expect(
      path()
        .filter((m) => m.role === "user")
        .map((m) => m.role === "user" && m.text)
    ).toEqual(["One", "Two", "Three"])
    expect(thread.getState().queue).toEqual([])
  })

  it("leaves the queue alone after a stop", async () => {
    const control = deferred()
    const { thread } = setup(control.run)
    thread.actions.send({ text: "One" })
    thread.actions.send({ text: "Two" })
    await tick()
    thread.actions.stop()
    await tick()
    expect(thread.getState().queue.map((queued) => queued.input.text)).toEqual([
      "Two",
    ])
    expect(getThreadStatus(thread.getState())).toBe("ready")
  })

  it("waits for the person's answer to an approval", async () => {
    const answers: unknown[] = []
    const { thread, path } = setup(async ({ update, waitForResponse }) => {
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: {
              id: "push",
              type: "tool",
              name: "Bash",
              kind: "terminal",
              approval: "requested",
            },
          },
          now
        )
      )
      answers.push(await waitForResponse("push"))
      update((run, now) =>
        applyChainEvent(run, { type: "step-end", id: "push" }, now)
      )
    })
    thread.actions.send({ text: "Push it" })
    await tick()
    expect(getThreadStatus(thread.getState())).toBe("awaiting")
    thread.actions.respond(path()[1]!.id, "push", {
      type: "approval",
      approved: true,
    })
    await tick()
    expect(answers).toEqual([{ type: "approval", approved: true }])
    expect(path()[1]).toMatchObject({ run: { status: "success" } })
  })

  it("retries as a new version and stops the old run", async () => {
    const control = deferred()
    const { thread, path } = setup(control.run)
    thread.actions.send({ text: "One" })
    await tick()
    const first = path()[1]!.id
    thread.actions.retry(first)
    await tick()
    expect(control.runs[0]?.signal.aborted).toBe(true)
    expect(path()[1]).toMatchObject({ branch: { index: 1, count: 2 } })
  })

  it("loads earlier messages and reports a failed load", async () => {
    let fail = true
    const { thread, path } = setup(() => {}, {
      hasEarlier: true,
      initial: {
        messages: [{ id: "u", role: "user", text: "Now", status: "sent" }],
      },
      loadEarlier: async () => {
        if (fail) throw new Error("Offline")
        return {
          messages: [
            { id: "old", role: "user", text: "Before", status: "sent" },
          ],
          hasEarlier: false,
        }
      },
    })
    await thread.actions.loadEarlier()
    expect(thread.getState().history).toMatchObject({
      loading: false,
      error: { message: "Offline" },
    })
    fail = false
    await thread.actions.loadEarlier()
    expect(path().map((message) => message.id)).toEqual(["old", "u"])
    expect(thread.getState().history).toEqual({
      hasEarlier: false,
      loading: false,
    })
  })

  it("reports each change of the tree, to store it", async () => {
    const trees: unknown[] = []
    const { thread } = setup(() => {}, { onChange: (tree) => trees.push(tree) })
    thread.actions.send({ text: "Hi" })
    await tick()
    expect(trees.length).toBeGreaterThan(1)
  })
})
