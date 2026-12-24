import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { getChatMessages } from "@/registry/fabricator/shared/blocks/assistant-01/lib/assistant-chat-model"
import { ASSISTANT_CHATS } from "@/registry/fabricator/shared/blocks/assistant-01/lib/assistant-chats"
import {
  ASSISTANT_SUGGESTIONS,
  createFinishedRun,
  pickReplyScript,
  runAssistantReply,
} from "@/registry/fabricator/shared/blocks/assistant-01/lib/assistant-replies"
import { splitChainTurn } from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import { createLocalThread } from "@/registry/fabricator/shared/lib/local-thread"
import {
  getThreadPath,
  getThreadStatus,
  type ThreadAssistantNode,
} from "@/registry/fabricator/shared/lib/thread-model"

function pick(text: string) {
  return pickReplyScript(text, []).id
}

describe("pickReplyScript", () => {
  it.each([
    ["Which regions grew fastest?", "growth"],
    ["Show revenue growth by region", "growth"],
    ["Summarize this quarter's churn", "churn"],
    ["What was our churn in Q3?", "churn"],
    ["Draft a launch email for weekly reports", "launch-email"],
    ["Compare us with SaaS benchmarks", "benchmarks"],
    ["How does that compare with the market?", "benchmarks"],
    ["Review the copy on our pricing page", "pricing-copy"],
    ["Write SQL for monthly cohort retention", "cohort-sql"],
    ["Outline the November board update", "board-update"],
    ["Build a feature matrix of our competitors", "competitors"],
    ["Suggest questions for our onboarding survey", "survey"],
    ["Thanks!", "thanks"],
    ["hello", "hello"],
    ["What can you do?", "hello"],
  ])("answers %j with %s", (question, id) => {
    expect(pick(question)).toBe(id)
  })

  it.each([
    "What's the weather in Lisbon?",
    "Why did APAC shrink?",
    "What is churn?",
    "What should we do about churn?",
    "How do we calculate churn?",
    "Predict next quarter's churn",
    "Draft an email about churn this quarter",
    "Draft an apology email to a customer",
    "Which regions should we hire in to grow?",
    "Which regions will grow fastest next year?",
    "Write SQL for churn by month",
    "What's the capital of Portugal?",
    "Make it shorter",
    "Translate the launch email to Portuguese",
    "Hello, can you book a flight?",
    "Thanks, now export it to PDF",
    "Who wrote the pricing page?",
    "Cancel the board meeting",
    "",
  ])("doesn't pretend to answer %j", (question) => {
    expect(pick(question)).toBe("fallback")
  })

  it("says so when it can't read an attached file", () => {
    const script = pickReplyScript("Which regions grew fastest?", [
      { name: "2025-budget.xlsx", size: 12_000 },
    ])
    expect(script.id).toBe("unread-file")
    expect(script.text).toContain("2025-budget.xlsx")
  })

  it("reads the sample file", () => {
    const script = pickReplyScript("Which regions grew fastest?", [
      { name: "q3-revenue.csv", size: 305_152 },
    ])
    expect(script.id).toBe("growth")
  })

  it("has an answer for every suggestion", () => {
    for (const { prompt } of ASSISTANT_SUGGESTIONS) {
      expect(pick(prompt)).not.toBe("fallback")
    }
  })

  it("can answer every question of the sample chats again", () => {
    for (const chat of ASSISTANT_CHATS) {
      for (const message of getChatMessages(chat)) {
        if (message.role !== "user") continue
        const script = pickReplyScript(message.text, message.attachments)
        expect([message.text, script.id]).not.toContain("fallback")
        expect([message.text, script.id]).not.toContain("unread-file")
      }
    }
  })
})

describe("createFinishedRun", () => {
  it("plays a script to its end, each step settled", () => {
    const script = pickReplyScript("Which regions grew fastest?")
    const run = createFinishedRun(script, "q3", 0)
    expect(run.status).toBe("success")
    expect(run.steps.map((step) => step.type)).toEqual([
      ...script.steps.map(() => "tool"),
      "message",
      "data",
    ])
    expect(run.steps.every((step) => step.status === "success")).toBe(true)
    expect(splitChainTurn(run).answer).toBe(script.text)
    // The time the steps took, for "Worked for 4s".
    expect(run.endedAt! - run.startedAt!).toBeGreaterThan(3900)
  })

  it("cuts a failed reply after a few words, without its artifact", () => {
    const script = pickReplyScript("Summarize this quarter's churn.")
    const run = createFinishedRun(script, "churn", 0, {
      error: "Dropped",
      words: 3,
    })
    expect(run).toMatchObject({
      status: "error",
      error: { message: "Dropped" },
    })
    expect(splitChainTurn(run).answer).toBe("Churn fell every")
    expect(run.steps.some((step) => step.type === "data")).toBe(false)
  })
})

describe("runAssistantReply", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function lastReply(thread: ReturnType<typeof createLocalThread>) {
    return getThreadPath(thread.getState().tree).at(-1) as ThreadAssistantNode
  }

  it("streams the tool calls, the answer and the artifact", async () => {
    const thread = createLocalThread({ run: runAssistantReply })
    thread.actions.send({ text: "Show revenue growth by region" })
    await vi.advanceTimersByTimeAsync(2400)
    const working = lastReply(thread).run
    expect(working.steps[0]).toMatchObject({
      type: "tool",
      phrase: "Read q3-revenue.csv",
      status: "success",
    })
    expect(working.steps[1]).toMatchObject({
      phrase: "Running Python",
      status: "running",
    })

    await vi.runAllTimersAsync()
    const { run } = lastReply(thread)
    expect(run.status).toBe("success")
    expect(splitChainTurn(run).answer).toBe(
      pickReplyScript("Show revenue growth by region").text
    )
    expect(run.steps.at(-1)).toMatchObject({ type: "data", name: "artifact" })
    expect(getThreadStatus(thread.getState())).toBe("ready")
  })

  it("continues a stopped reply from where it stopped", async () => {
    const thread = createLocalThread({ run: runAssistantReply })
    thread.actions.send({ text: "Thanks!" })
    await vi.advanceTimersByTimeAsync(720)
    thread.actions.stop()
    const stopped = splitChainTurn(lastReply(thread).run).answer
    expect(stopped.length).toBeGreaterThan(0)
    expect(stopped).not.toBe("You're welcome.\n")

    thread.actions.continue(lastReply(thread).id)
    await vi.runAllTimersAsync()
    expect(splitChainTurn(lastReply(thread).run).answer).toBe(
      "You're welcome.\n"
    )
  })

  it("reads what a sign-in unlocked once the person connects", async () => {
    const thread = createLocalThread({ run: runAssistantReply })
    thread.actions.send({ text: "Compare us with SaaS benchmarks" })
    await vi.runAllTimersAsync()
    vi.advanceTimersByTime(3 * 60 * 60 * 1000)
    const waiting = lastReply(thread)
    expect(waiting.run.status).toBe("success")
    expect(waiting.run.steps).toContainEqual(
      expect.objectContaining({ name: "sign_in", status: "warning" })
    )

    thread.actions.continue(waiting.id)
    await vi.runAllTimersAsync()
    const { run } = lastReply(thread)
    expect(run.status).toBe("success")
    expect(run.steps).toContainEqual(
      expect.objectContaining({ name: "sign_in", status: "success" })
    )
    expect(run.steps).toContainEqual(
      expect.objectContaining({
        phrase: "Read Gartner's SaaS growth report",
        status: "success",
      })
    )
    expect(splitChainTurn(run).answer).toContain("Gartner's report agrees.")
    expect(splitChainTurn(run).answer).toMatch(/^You're ahead of the market/)
    // Hours later, it still worked for seconds.
    expect(run.endedAt! - run.startedAt!).toBeLessThan(20_000)
  })
})
