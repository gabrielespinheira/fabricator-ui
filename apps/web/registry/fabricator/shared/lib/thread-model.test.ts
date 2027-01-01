import { describe, expect, it } from "vitest"

import {
  applyChainEvent,
  type ChainRun,
  type ChainToolStep,
  isChainRequest,
} from "./chain-of-thought-model"
import {
  defineChatComponent,
  getArtifactView,
  getChatArtifacts,
} from "./chat-component-model"
import {
  createThreadState,
  getReplySources,
  getThreadActivity,
  getThreadMessageText,
  getThreadPath,
  getThreadPresence,
  getThreadRequestCommand,
  getThreadRequestParameters,
  getThreadStatus,
  getThreadUsage,
  groupThreadDays,
  isThreadBusy,
  reduceThread,
  type ThreadAction,
  type ThreadState,
} from "./thread-model"

const NOW = 1_000_000

function run(state: ThreadState, ...actions: ThreadAction[]) {
  return actions.reduce(
    (next, action, index) => reduceThread(next, action, NOW + index * 1000),
    state
  )
}

const send = (text: string, n: number, extra: Partial<ThreadAction> = {}) =>
  ({
    type: "send",
    input: { text },
    userId: `u${n}`,
    replyId: `a${n}`,
    ...extra,
  }) as ThreadAction

const update = (
  replyId: string,
  fn: (run: ChainRun, now: number) => ChainRun
) => ({ type: "run-update", replyId, update: fn }) as ThreadAction

const answer = (replyId: string, text: string, id = "answer") =>
  update(replyId, (current, now) =>
    applyChainEvent(
      current,
      { type: "step-start", step: { id, type: "message", text } },
      now
    )
  )

const end = (replyId: string): ThreadAction => ({ type: "run-end", replyId })

const path = (state: ThreadState) =>
  getThreadPath(state.tree).map((message) => message.id)

/** A finished first turn. */
function firstTurn() {
  return run(
    createThreadState(),
    send("Hi", 1),
    answer("a1", "Hello"),
    end("a1")
  )
}

describe("send", () => {
  it("adds the person's message and a pending reply, then confirms it", () => {
    const sent = run(createThreadState(), send("Why does the draft vanish?", 1))
    const [question, reply] = getThreadPath(sent.tree)
    expect(question).toMatchObject({
      role: "user",
      text: "Why does the draft vanish?",
      status: "sending",
      branch: { index: 0, count: 1 },
    })
    expect(reply).toMatchObject({
      role: "assistant",
      run: { status: "pending" },
    })
    expect(getThreadStatus(sent)).toBe("submitted")

    const started = run(sent, answer("a1", "Because"))
    expect(getThreadPath(started.tree)[0]).toMatchObject({ status: "sent" })
    expect(getThreadStatus(started)).toBe("streaming")
  })

  it("queues while a reply runs, and ignores a send when it can't queue", () => {
    const busy = run(createThreadState(), send("One", 1))
    expect(isThreadBusy(busy)).toBe(true)
    const queued = run(busy, send("Two", 2, { queue: true }))
    expect(queued.queue).toEqual([{ id: "u2", input: { text: "Two" } }])
    expect(path(queued)).toEqual(["u1", "a1"])
    expect(run(busy, send("Two", 2))).toBe(busy)
  })

  it("marks a message that never reached the server, and resends it", () => {
    const failed = run(createThreadState(), send("Hi", 1), {
      type: "send-failed",
      messageId: "u1",
      error: { message: "Network error" },
    })
    expect(path(failed)).toEqual(["u1"])
    expect(getThreadPath(failed.tree)[0]).toMatchObject({
      status: "failed",
      error: { message: "Network error" },
    })
    expect(getThreadStatus(failed)).toBe("error")

    const resent = run(failed, {
      type: "retry",
      messageId: "u1",
      replyId: "a2",
    })
    expect(path(resent)).toEqual(["u1", "a2"])
    expect(getThreadPath(resent.tree)[0]).toMatchObject({ status: "sending" })
    expect(getThreadPath(resent.tree)[0]).not.toHaveProperty("error")
  })
})

describe("runs", () => {
  it("streams work, then the answer, then ends", () => {
    const state = run(
      createThreadState(),
      send("Fix it", 1),
      update("a1", (current, now) =>
        applyChainEvent(
          current,
          {
            type: "step-start",
            step: { id: "t1", type: "tool", name: "Read", kind: "read" },
          },
          now
        )
      ),
      answer("a1", "Done."),
      end("a1")
    )
    const reply = getThreadPath(state.tree)[1]
    expect(reply).toMatchObject({ run: { status: "success" } })
    expect(getThreadMessageText(reply!)).toBe("Done.")
    expect(getThreadStatus(state)).toBe("ready")
  })

  it("stops the running reply and its running steps, keeping what it wrote", () => {
    const state = run(createThreadState(), send("Hi", 1), answer("a1", "Hel"), {
      type: "stop",
    })
    const reply = getThreadPath(state.tree)[1]
    expect(reply).toMatchObject({ run: { status: "cancelled" } })
    expect(reply?.role === "assistant" && reply.run.steps[0]?.status).toBe(
      "cancelled"
    )
    expect(getThreadMessageText(reply!)).toBe("Hel")
    expect(getThreadStatus(state)).toBe("ready")
  })

  it.each<[string, ThreadAction]>([
    ["stopped", { type: "stop" }],
    [
      "that fails",
      { type: "run-error", replyId: "a1", error: { message: "Lost" } },
    ],
  ])("asks nothing more in a reply %s during an approval", (_name, end) => {
    const asked = run(
      createThreadState(),
      send("Hi", 1),
      update("a1", (current, now) =>
        applyChainEvent(
          current,
          {
            type: "step-start",
            step: {
              id: "push",
              type: "tool",
              name: "push",
              kind: "terminal",
              status: "pending",
              approval: "requested",
            },
          },
          now
        )
      )
    )
    expect(getThreadStatus(asked)).toBe("awaiting")
    const reply = getThreadPath(run(asked, end).tree)[1]
    const steps = reply?.role === "assistant" ? reply.run.steps : []
    expect(steps[0]).toMatchObject({ id: "push", status: "cancelled" })
    expect(steps.filter(isChainRequest)).toEqual([])
  })

  it("fails a reply with its reason and keeps what it wrote", () => {
    const state = run(createThreadState(), send("Hi", 1), answer("a1", "Hel"), {
      type: "run-error",
      replyId: "a1",
      error: { message: "Rate limited" },
    })
    expect(getThreadPath(state.tree)[1]).toMatchObject({
      run: { status: "error", error: { message: "Rate limited" } },
    })
    expect(getThreadStatus(state)).toBe("error")
  })

  it("continues a stopped reply in place", () => {
    const stopped = run(
      createThreadState(),
      send("Hi", 1),
      answer("a1", "Hel"),
      {
        type: "stop",
      }
    )
    const continued = run(stopped, { type: "continue", replyId: "a1" })
    expect(path(continued)).toEqual(["u1", "a1"])
    expect(getThreadPath(continued.tree)[1]).toMatchObject({
      run: { status: "running" },
    })
    expect(isThreadBusy(continued)).toBe(true)
  })

  it("continues a finished reply in place, clearing its end and error", () => {
    const failed = run(
      createThreadState(),
      send("Hi", 1),
      answer("a1", "Hel"),
      {
        type: "run-error",
        replyId: "a1",
        error: { message: "Needs a sign-in" },
      }
    )
    const continued = run(failed, { type: "continue", replyId: "a1" })
    const reply = getThreadPath(continued.tree)[1]
    expect(reply).toMatchObject({ run: { status: "running" } })
    expect(reply?.role === "assistant" && reply.run).not.toHaveProperty(
      "endedAt"
    )
    expect(reply?.role === "assistant" && reply.run).not.toHaveProperty("error")
    expect(getThreadMessageText(reply!)).toBe("Hel")
    expect(getThreadStatus(continued)).toBe("streaming")
  })

  it("resumes the clock from the time it worked, not the time it sat idle", () => {
    // Sent at NOW, answered at +1s, ended at +2s: it worked for 2s.
    const finished = firstTurn()
    const later = NOW + 3_600_000
    const continued = reduceThread(
      finished,
      { type: "continue", replyId: "a1" },
      later
    )
    const reply = getThreadPath(continued.tree)[1]
    expect(reply?.role === "assistant" && reply.run.startedAt).toBe(
      later - 2_000
    )
  })

  it("follows the reply that runs, after an earlier one started over", () => {
    const retried = run(
      firstTurn(),
      send("More", 2),
      answer("a2", "Sure"),
      end("a2"),
      {
        type: "retry",
        messageId: "a1",
        replyId: "a1b",
      }
    )
    expect(path(retried)).toEqual(["u1", "a1b"])
    expect(getThreadStatus(retried)).toBe("submitted")
    expect(isThreadBusy(retried)).toBe(true)
  })

  it("copies only the answer, without the work or narration before it", () => {
    const state = run(
      createThreadState(),
      send("Fix it", 1),
      update("a1", (current, now) =>
        [
          {
            id: "m1",
            type: "message",
            text: "Let me look.",
            phase: "commentary",
          },
          { id: "t1", type: "tool", name: "Read", kind: "read" },
          { id: "m2", type: "message", text: "Done.", phase: "answer" },
          { id: "d1", type: "data", name: "artifact", data: {} },
        ].reduce(
          (next, step) =>
            applyChainEvent(next, { type: "step-start", step } as never, now),
          current
        )
      ),
      end("a1")
    )
    expect(getThreadMessageText(getThreadPath(state.tree)[1]!)).toBe("Done.")
  })

  it("changes only the reply it names", () => {
    const state = run(firstTurn(), send("More", 2), answer("a2", "Sure"))
    const [, first, , second] = getThreadPath(state.tree)
    expect(getThreadMessageText(first!)).toBe("Hello")
    expect(getThreadMessageText(second!)).toBe("Sure")
  })

  it("takes feedback, and takes it back when chosen again", () => {
    const rated = run(firstTurn(), {
      type: "feedback",
      replyId: "a1",
      value: "good",
    })
    expect(getThreadPath(rated.tree)[1]).toMatchObject({ feedback: "good" })
    const unrated = run(rated, {
      type: "feedback",
      replyId: "a1",
      value: "good",
    })
    expect(getThreadPath(unrated.tree)[1]).not.toHaveProperty("feedback")
  })
})

describe("requests", () => {
  const asking = () =>
    run(
      createThreadState(),
      send("Deploy", 1),
      update("a1", (current, now) =>
        applyChainEvent(
          applyChainEvent(
            current,
            {
              type: "step-start",
              step: {
                id: "push",
                type: "tool",
                name: "Bash",
                kind: "terminal",
                input: { command: "git push" },
                approval: "requested",
              },
            },
            now
          ),
          {
            type: "step-start",
            step: {
              id: "pick",
              type: "tool",
              name: "AskUserQuestion",
              kind: "custom",
              question: { prompt: "Which region?" },
              awaiting: true,
            },
          },
          now
        )
      )
    )

  it("waits for the person while an approval or question is open", () => {
    expect(getThreadStatus(asking())).toBe("awaiting")
  })

  it("resumes a step the person allowed, and cancels one they denied", () => {
    const allowed = run(asking(), {
      type: "respond",
      replyId: "a1",
      stepId: "push",
      response: { type: "approval", approved: true },
    })
    const reply = getThreadPath(allowed.tree)[1]
    const push =
      reply?.role === "assistant"
        ? reply.run.steps.find((s) => s.id === "push")
        : undefined
    expect(push).toMatchObject({ approval: "approved", status: "running" })

    const denied = run(asking(), {
      type: "respond",
      replyId: "a1",
      stepId: "push",
      response: {
        type: "approval",
        approved: false,
        reason: "Push after the tests pass.",
      },
    })
    const deniedReply = getThreadPath(denied.tree)[1]
    expect(
      deniedReply?.role === "assistant"
        ? deniedReply.run.steps.find((s) => s.id === "push")
        : undefined
    ).toMatchObject({
      approval: "denied",
      status: "cancelled",
      approvalReason: "Push after the tests pass.",
    })
  })

  it("settles an answered question with the answer as its output", () => {
    const answered = run(
      asking(),
      {
        type: "respond",
        replyId: "a1",
        stepId: "push",
        response: { type: "approval", approved: true },
      },
      {
        type: "respond",
        replyId: "a1",
        stepId: "pick",
        response: { type: "answer", value: "eu-west" },
      }
    )
    const reply = getThreadPath(answered.tree)[1]
    expect(
      reply?.role === "assistant"
        ? reply.run.steps.find((s) => s.id === "pick")
        : undefined
    ).toMatchObject({ status: "success", output: "eu-west", awaiting: false })
    expect(getThreadStatus(answered)).toBe("streaming")
  })
})

describe("branches", () => {
  it("retries a reply as a new version under the same message", () => {
    const retried = run(firstTurn(), {
      type: "retry",
      messageId: "a1",
      replyId: "a1b",
    })
    expect(path(retried)).toEqual(["u1", "a1b"])
    expect(getThreadPath(retried.tree)[1]).toMatchObject({
      branch: { index: 1, count: 2 },
    })
  })

  it("replaces a failed reply that wrote nothing instead of keeping it", () => {
    const failed = run(createThreadState(), send("Hi", 1), {
      type: "run-error",
      replyId: "a1",
      error: { message: "Model unavailable" },
    })
    const retried = run(failed, {
      type: "retry",
      messageId: "a1",
      replyId: "a1b",
    })
    expect(path(retried)).toEqual(["u1", "a1b"])
    expect(getThreadPath(retried.tree)[1]).toMatchObject({
      branch: { index: 0, count: 1 },
    })
    expect(retried.tree.nodes.a1).toBeUndefined()
  })

  it("edits a message into a new version, keeping the old branch", () => {
    const state = run(
      firstTurn(),
      send("Two", 2),
      answer("a2", "Second"),
      end("a2")
    )
    const edited = run(state, {
      type: "edit",
      messageId: "u2",
      input: { text: "Two, edited" },
      userId: "u2b",
      replyId: "a2b",
    })
    expect(path(edited)).toEqual(["u1", "a1", "u2b", "a2b"])
    expect(getThreadPath(edited.tree)[2]).toMatchObject({
      text: "Two, edited",
      branch: { index: 1, count: 2 },
    })
  })

  it("switches everything below and returns to the branch last viewed", () => {
    const state = run(
      firstTurn(),
      send("Two", 2),
      answer("a2", "Second"),
      end("a2"),
      send("Three", 3),
      answer("a3", "Third"),
      end("a3"),
      // A version of the second reply, then back to the first version.
      { type: "retry", messageId: "a2", replyId: "a2b" },
      end("a2b")
    )
    expect(path(state)).toEqual(["u1", "a1", "u2", "a2b"])

    const back = run(state, {
      type: "select-branch",
      messageId: "a2b",
      index: 0,
    })
    expect(path(back)).toEqual(["u1", "a1", "u2", "a2", "u3", "a3"])

    const forward = run(back, {
      type: "select-branch",
      messageId: "a2",
      index: 1,
    })
    expect(path(forward)).toEqual(["u1", "a1", "u2", "a2b"])
  })

  it("stops a running reply before an edit or a retry", () => {
    const running = run(firstTurn(), send("Two", 2), answer("a2", "Sec"))
    const retried = run(running, {
      type: "retry",
      messageId: "a2",
      replyId: "a2b",
    })
    expect(retried.tree.nodes.a2).toMatchObject({
      run: { status: "cancelled" },
    })
  })

  it("clears the queue on an edit or retry and returns its text as the draft", () => {
    const state = run(
      createThreadState(),
      send("One", 1),
      send("Two", 2, { queue: true }),
      send("Three", 3, { queue: true })
    )
    const retried = run(state, {
      type: "retry",
      messageId: "a1",
      replyId: "a1b",
    })
    expect(retried.queue).toEqual([])
    expect(retried.draft).toBe("Two\n\nThree")
    expect(run(retried, { type: "draft-taken" }).draft).toBeUndefined()
  })
})

describe("queue", () => {
  const queued = () =>
    run(
      createThreadState(),
      send("One", 1),
      send("Two", 2, { queue: true }),
      send("Three", 3, { queue: true })
    )

  it("removes a queued message", () => {
    expect(
      run(queued(), { type: "queue-remove", id: "u2" }).queue.map((q) => q.id)
    ).toEqual(["u3"])
  })

  it("takes the last one back to edit", () => {
    const recalled = run(queued(), { type: "queue-recall" })
    expect(recalled.queue.map((q) => q.id)).toEqual(["u2"])
    expect(recalled.draft).toBe("Three")
  })

  it("sends one now, stopping the running reply", () => {
    const now = run(queued(), {
      type: "queue-send-now",
      id: "u3",
      replyId: "a3",
    })
    expect(now.tree.nodes.a1).toMatchObject({ run: { status: "cancelled" } })
    expect(path(now)).toEqual(["u1", "a1", "u3", "a3"])
    expect(now.queue.map((q) => q.id)).toEqual(["u2"])
  })
})

describe("history and connection", () => {
  it("loads earlier messages above the first one", () => {
    const state = run(firstTurn(), {
      type: "load-earlier",
      messages: [
        { id: "old-u", role: "user", text: "Earlier", status: "sent" },
        {
          id: "old-a",
          role: "assistant",
          run: { status: "success", steps: [] },
        },
      ],
      hasEarlier: false,
    })
    expect(path(state)).toEqual(["old-u", "old-a", "u1", "a1"])
    expect(state.history).toEqual({ hasEarlier: false, loading: false })
  })

  it("starts from saved messages", () => {
    const state = createThreadState({
      messages: [
        { id: "u", role: "user", text: "Saved", status: "sent" },
        { id: "a", role: "assistant", run: { status: "success", steps: [] } },
      ],
    })
    expect(path(state)).toEqual(["u", "a"])
  })

  it("keeps the connection and a thread-wide rate limit", () => {
    const state = run(firstTurn(), {
      type: "connection",
      connection: "offline",
      retryAt: NOW + 40_000,
    })
    expect(state).toMatchObject({
      connection: "offline",
      retryAt: NOW + 40_000,
    })
  })
})

describe("getThreadPresence", () => {
  it("says what each agent is doing", () => {
    const scout = { id: "scout", name: "Scout" }
    const state = run(
      createThreadState(),
      send("Find it", 1, { author: scout }),
      update("a1", (current, now) =>
        applyChainEvent(
          current,
          {
            type: "step-start",
            step: { id: "w", type: "tool", name: "WebSearch", kind: "web" },
          },
          now
        )
      )
    )
    expect(getThreadPresence(getThreadPath(state.tree))).toEqual({
      agents: [{ author: scout, state: "working", words: "Scout is working" }],
      words: "Scout is working",
    })
    expect(getThreadPresence(getThreadPath(firstTurn().tree)).agents).toEqual(
      []
    )
  })
})

describe("getThreadUsage", () => {
  it("fills the context meter and its categories from the latest usage", () => {
    const state = run(firstTurn(), {
      type: "run-end",
      replyId: "a1",
      usage: {
        inputTokens: 12_000,
        cachedInputTokens: 8_000,
        outputTokens: 900,
        reasoningTokens: 400,
        contextWindow: 200_000,
        contextUsed: 12_900,
      },
    })
    expect(getThreadUsage(getThreadPath(state.tree))).toEqual({
      used: 12_900,
      limit: 200_000,
      categories: [
        { id: "input", label: "Input", tokens: 4_000 },
        { id: "cached", label: "Cached input", tokens: 8_000 },
        { id: "output", label: "Output", tokens: 500 },
        { id: "reasoning", label: "Reasoning", tokens: 400 },
      ],
    })
    expect(getThreadUsage(getThreadPath(firstTurn().tree))).toBeUndefined()
  })
})

describe("getReplySources", () => {
  it("lists each source once, in the order the steps found them", () => {
    const docs = { id: "1", title: "MDN", url: "https://developer.mozilla.org" }
    const aws = { id: "2", title: "AWS", url: "https://aws.amazon.com" }
    expect(
      getReplySources({
        status: "success",
        steps: [
          {
            id: "s1",
            type: "sources",
            status: "success",
            sources: [docs, aws],
          },
          {
            id: "s2",
            type: "sources",
            status: "success",
            sources: [{ ...docs, id: "3" }],
          },
        ],
      })
    ).toEqual([docs, aws])
  })

  it("leaves out sources from a step that failed", () => {
    const docs = { id: "1", title: "MDN", url: "https://developer.mozilla.org" }
    const paywall = { id: "2", title: "Gartner", url: "https://gartner.com" }
    expect(
      getReplySources({
        status: "success",
        steps: [
          { id: "s1", type: "sources", status: "success", sources: [docs] },
          { id: "s2", type: "sources", status: "error", sources: [paywall] },
        ],
      })
    ).toEqual([docs])
  })
})

describe("artifacts", () => {
  const film = defineChatComponent({
    name: "make_film",
    artifact: ({ input }) =>
      typeof input.title === "string" && input.title
        ? `film:${input.title}`
        : false,
  })
  const components = [film.render(null)]
  const call = (replyId: string, id: string, title: string) =>
    update(replyId, (current, now) =>
      applyChainEvent(
        current,
        {
          type: "step-start",
          step: {
            id,
            type: "tool",
            name: "make_film",
            kind: "custom",
            input: { title },
          },
        },
        now
      )
    )
  const turns = () =>
    run(
      createThreadState(),
      send("Film", 1),
      call("a1", "f1", "Launch"),
      end("a1"),
      send("Again", 2),
      call("a2", "f2", "Launch"),
      call("a2", "f3", "Launch"),
      call("a2", "other", "Teaser"),
      end("a2")
    )

  it("groups calls by key across the path, each call a version", () => {
    const artifacts = getChatArtifacts(getThreadPath(turns().tree), components)
    expect(
      artifacts.byKey
        .get("film:Launch")!
        .versions.map((item) => [item.version, item.step.id])
    ).toEqual([
      [1, "f1"],
      [2, "f2"],
      [3, "f3"],
    ])
    expect(artifacts.byStep.get("other")).toEqual({
      key: "film:Teaser",
      version: 1,
    })
  })

  it("merges a turn's calls into its last, folds older turns", () => {
    const artifacts = getChatArtifacts(getThreadPath(turns().tree), components)
    expect(getArtifactView(artifacts, "f1")).toEqual({
      state: "replaced",
      key: "film:Launch",
      version: 1,
      latest: 3,
    })
    expect(getArtifactView(artifacts, "f2")).toEqual({
      state: "merged",
      key: "film:Launch",
    })
    expect(getArtifactView(artifacts, "f3")).toEqual({
      state: "current",
      key: "film:Launch",
      version: 3,
      versions: 3,
    })
    expect(getArtifactView(artifacts, "answer")).toBeUndefined()
  })

  it("leaves a line where the panel's key would be", () => {
    const artifacts = getChatArtifacts(getThreadPath(turns().tree), components)
    expect(
      getArtifactView(artifacts, "f3", {
        panel: { key: "film:Launch", version: 1 },
      })
    ).toEqual({
      state: "elsewhere",
      key: "film:Launch",
      version: 3,
      where: "panel",
    })
    expect(
      getArtifactView(artifacts, "other", { panel: { key: "film:Launch" } })
    ).toMatchObject({
      state: "current",
    })
  })

  it("follows the branch after an edit", () => {
    const edited = run(turns(), {
      type: "edit",
      messageId: "u2",
      input: { text: "Something else" },
      userId: "u2b",
      replyId: "a2b",
    })
    const artifacts = getChatArtifacts(getThreadPath(edited.tree), components)
    expect(artifacts.byKey.get("film:Launch")!.versions).toHaveLength(1)
    expect(getArtifactView(artifacts, "f1")).toMatchObject({
      state: "current",
      versions: 1,
    })
  })

  it("skips calls with no key yet, and components without artifact", () => {
    const plain = defineChatComponent({ name: "make_film" })
    const artifacts = getChatArtifacts(getThreadPath(turns().tree), [
      plain.render(null),
    ])
    expect(artifacts.byStep.size).toBe(0)
    expect(
      getChatArtifacts(getThreadPath(turns().tree), undefined).byKey.size
    ).toBe(0)
  })
})

describe("getThreadActivity", () => {
  const withPlan = (
    entries: NonNullable<
      Extract<ChainRun["steps"][number], { type: "plan" }>["entries"]
    >,
    status: ChainRun["status"] = "running"
  ) =>
    getThreadPath(
      createThreadState({
        messages: [
          { role: "user", id: "u1", text: "Fix it", status: "sent" },
          {
            role: "assistant",
            id: "a1",
            run: {
              status,
              steps: [{ id: "p", type: "plan", status: "running", entries }],
            },
          },
        ],
      }).tree
    )

  it("names the task under way and counts the ones done", () => {
    expect(
      getThreadActivity(
        withPlan([
          { content: "Find the bug", status: "completed" },
          {
            content: "Fix it",
            activeForm: "Fixing it",
            status: "in_progress",
          },
          { content: "Test it", status: "pending" },
        ])
      )
    ).toMatchObject({
      isLive: true,
      label: "Fixing it",
      completed: 1,
      total: 3,
    })
  })

  it("names the next task between two, and says when the plan is done", () => {
    expect(
      getThreadActivity(
        withPlan([
          { content: "Find the bug", status: "completed" },
          { content: "Fix it", status: "pending" },
        ])
      ).label
    ).toBe("Fix it")
    expect(
      getThreadActivity(
        withPlan([{ content: "Find the bug", status: "completed" }], "success")
      )
    ).toMatchObject({ isLive: false, label: "Plan done" })
  })

  it("has nothing to say without a reply or a plan", () => {
    expect(getThreadActivity([])).toEqual({
      isLive: false,
      completed: 0,
      total: 0,
    })
  })
})

describe("getThreadRequestParameters", () => {
  const ask = (kind: ChainToolStep["kind"], input: unknown) =>
    ({
      id: "t",
      type: "tool",
      name: "t",
      status: "pending",
      kind,
      input,
    }) as ChainToolStep
  const names = (kind: ChainToolStep["kind"], input: unknown) => {
    const { shown, more } = getThreadRequestParameters(ask(kind, input))
    return [shown, more].map((part) => part.map(({ name }) => name))
  }

  it("names the first short arguments in words, and keeps the others", () => {
    expect(
      getThreadRequestParameters(
        ask("custom", {
          note: "",
          place: "Taberna da Rua",
          party_size: 2,
          guests: [{ name: "Ada" }],
          tags: ["quiet", "late"],
          terrace: true,
        })
      )
    ).toEqual({
      shown: [
        { name: "place", label: "Place", value: "Taberna da Rua" },
        { name: "party_size", label: "Party size", value: "2" },
        { name: "guests", label: "Guests", value: '[{"name":"Ada"}]' },
        { name: "tags", label: "Tags", value: "quiet, late" },
      ],
      more: [
        { name: "note", label: "Note", value: '""' },
        { name: "terrace", label: "Terrace", value: "true" },
      ],
    })
    expect(names("custom", "ls")).toEqual([[], []])
  })

  it("leaves a long text for the details, and drops nothing", () => {
    expect(names("mcp", { title: "Launch", body: "One\nTwo" })).toEqual([
      ["title"],
      ["body"],
    ])
  })

  it("says what a command, a path and an address are in full, once", () => {
    expect(
      names("terminal", { command: ["rm", "-rf", "dist"], cwd: "/srv" })
    ).toEqual([[], ["cwd"]])
    const read = ask("read", { file_path: "/etc/app/.env", limit: 5 })
    expect(getThreadRequestCommand(read)).toBe("/etc/app/.env")
    expect(getThreadRequestParameters(read).more).toEqual([
      { name: "limit", label: "Limit", value: "5" },
    ])
    expect(
      getThreadRequestCommand(
        ask("request", { url: "https://a.b/pay?to=1", method: "POST" })
      )
    ).toBe("https://a.b/pay?to=1")
  })
})

describe("drafts", () => {
  const file = { name: "shot.png", url: "https://a.b/shot.png" }
  const mention = { kind: "file", id: "1", label: "@a.ts" }
  const full = {
    text: "Look at @a.ts",
    attachments: [file],
    data: { mentions: [mention] },
  }

  it("takes a queued message back with its files and data", () => {
    const state = run(
      createThreadState(),
      send("Hi", 1),
      { ...send("", 2), input: full, queue: true } as ThreadAction,
      { type: "queue-recall" }
    )
    expect(state).toMatchObject({ draft: full.text, draftInput: full })
    expect(run(state, { type: "draft-taken" })).not.toHaveProperty("draftInput")
  })

  it("joins the queue into one draft after a retry", () => {
    const other = {
      text: "And this",
      attachments: [{ name: "b" }],
      data: { mentions: [{ ...mention, id: "2" }], page: 1 },
    }
    const state = run(
      createThreadState(),
      send("Hi", 1),
      { ...send("", 2), input: full, queue: true } as ThreadAction,
      { ...send("", 3), input: other, queue: true } as ThreadAction,
      { type: "retry", messageId: "a1", replyId: "a4" }
    )
    expect(state.draftInput).toEqual({
      text: "Look at @a.ts\n\nAnd this",
      attachments: [file, { name: "b" }],
      data: { mentions: [mention, { ...mention, id: "2" }], page: 1 },
    })
  })
})

describe("rewind", () => {
  it("drops the message and everything after it", () => {
    const state = run(
      firstTurn(),
      send("Second", 2),
      answer("a2", "Two"),
      end("a2"),
      {
        type: "edit",
        messageId: "u1",
        input: { text: "Hello" },
        userId: "u3",
        replyId: "a3",
        mode: "rewind",
      }
    )
    expect(path(state)).toEqual(["u3", "a3"])
    expect(Object.keys(state.tree.nodes).sort()).toEqual(["a3", "u3"])
    expect(getThreadPath(state.tree)[0]?.branch).toEqual({ index: 0, count: 1 })
  })

  it("replaces a reply tried again", () => {
    const state = run(firstTurn(), {
      type: "retry",
      messageId: "a1",
      replyId: "a2",
      mode: "rewind",
    })
    expect(path(state)).toEqual(["u1", "a2"])
    expect(getThreadPath(state.tree)[1]?.branch.count).toBe(1)
  })
})

describe("steering", () => {
  it("moves a queued message into the reply that runs", () => {
    const busy = run(
      createThreadState(),
      send("Hi", 1),
      send("Also Safari", 2, { queue: true } as Partial<ThreadAction>)
    )
    const steered = run(busy, { type: "queue-steer", id: "u2" })
    expect(steered.queue).toEqual([])
    expect(isThreadBusy(steered)).toBe(true)
    const reply = getThreadPath(steered.tree).at(-1)
    expect(reply?.role === "assistant" && reply.run.steps[0]).toMatchObject({
      type: "notice",
      message: "You added “Also Safari”",
    })
  })
})

describe("answers", () => {
  it("writes each question's answer in words and lets the run go on", () => {
    const state = run(
      createThreadState(),
      send("Hi", 1),
      update("a1", (current, now) =>
        applyChainEvent(
          current,
          {
            type: "step-start",
            step: {
              id: "q",
              type: "tool",
              name: "ask",
              kind: "custom",
              status: "pending",
              questions: [
                { prompt: "Store?", options: [{ id: "1", label: "Convex" }] },
                { prompt: "Name?" },
              ],
            },
          },
          now
        )
      ),
      {
        type: "respond",
        replyId: "a1",
        stepId: "q",
        response: {
          type: "answers",
          answers: [{ optionIds: ["1"] }, { optionIds: [], text: "Acme" }],
        },
      }
    )
    const reply = getThreadPath(state.tree).at(-1)
    expect(reply?.role === "assistant" && reply.run.steps[0]).toMatchObject({
      status: "success",
      output: {
        answers: [
          { question: "Store?", selected: ["Convex"] },
          { question: "Name?", selected: [], text: "Acme" },
        ],
      },
    })
    expect(getThreadStatus(state)).toBe("streaming")
  })
})

describe("the activity line's outcome", () => {
  it("tells a failure and a stop from a reply that is done", () => {
    const outcome = (...actions: ThreadAction[]) =>
      getThreadActivity(
        getThreadPath(run(createThreadState(), send("Hi", 1), ...actions).tree)
      ).outcome
    expect(outcome()).toBeUndefined()
    expect(outcome(end("a1"))).toBe("done")
    expect(outcome({ type: "stop" })).toBe("stopped")
    expect(
      outcome({ type: "run-error", replyId: "a1", error: { message: "No" } })
    ).toBe("failed")
  })
})

describe("days", () => {
  it("groups messages under the day they were written", () => {
    const now = new Date(2026, 4, 12, 9).getTime()
    const at = (year: number, month: number, day: number) =>
      new Date(year, month, day, 23).getTime()
    const messages = getThreadPath(
      createThreadState({
        messages: [
          { id: "1", role: "system", text: "a", createdAt: at(2025, 11, 30) },
          { id: "2", role: "system", text: "b", createdAt: at(2026, 4, 11) },
          { id: "3", role: "system", text: "c" },
          { id: "4", role: "system", text: "d", createdAt: now },
        ],
      }).tree
    )
    expect(
      groupThreadDays(messages, now, "en-US").map((day) => [
        day.label,
        day.messages.map((message) => message.id),
      ])
    ).toEqual([
      ["Tuesday, December 30, 2025", ["1"]],
      ["Yesterday", ["2", "3"]],
      ["Today", ["4"]],
    ])
  })
})
