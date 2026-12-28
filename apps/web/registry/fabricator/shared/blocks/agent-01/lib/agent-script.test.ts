import { describe, expect, it } from "vitest"

import { createAgentRun } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-script"
import {
  applyChainEvent,
  type ChainRun,
  type ChainStep,
  createChainRun,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type LocalThreadRun } from "@/registry/bases/__base__/lib/local-thread"
import {
  type ThreadMessage,
  type ThreadResponse,
} from "@/registry/bases/__base__/lib/thread-model"

const run = createAgentRun(() => Promise.resolve())

function user(id: string, text: string): ThreadMessage {
  return {
    id,
    parentId: null,
    role: "user",
    text,
    status: "sent",
  } as ThreadMessage
}

/** Plays the script against a run in memory, answering approvals with `approve`. */
async function play(messages: ThreadMessage[], approve = true) {
  let state: ChainRun = applyChainEvent(
    createChainRun(),
    { type: "run-start" },
    0
  )
  let now = 0
  const asked: string[] = []
  const context = {
    messages,
    reply: { id: "reply", parentId: null, role: "assistant", run: state },
    signal: new AbortController().signal,
    continuing: false,
    update: (change: (run: ChainRun, now: number) => ChainRun) => {
      state = change(state, (now += 10))
    },
    waitForResponse: (stepId: string): Promise<ThreadResponse> => {
      asked.push(stepId)
      // What Thread's reducer does with the answer before the run resumes.
      state = applyChainEvent(
        state,
        {
          type: "step-update",
          id: stepId,
          patch: {
            approval: approve ? "approved" : "denied",
            ...(approve ? { status: "running" } : {}),
          } as Partial<ChainStep>,
        },
        (now += 10)
      )
      if (!approve) {
        state = applyChainEvent(
          state,
          { type: "step-end", id: stepId, status: "cancelled" },
          (now += 10)
        )
      }
      return Promise.resolve({ type: "approval", approved: approve })
    },
  } as unknown as LocalThreadRun
  await run(context)
  return { run: state, asked }
}

const byId = (steps: readonly ChainStep[], id: string) =>
  steps.find((step) => step.id === id)

describe("runAgentReply", () => {
  it("plays the whole turn once the tests are approved", async () => {
    const { run: result, asked } = await play([user("u1", "Fix the drafts")])
    expect(asked).toEqual(["tests"])
    const kinds = result.steps.map((step) =>
      step.type === "tool"
        ? `${step.kind}:${step.id}`
        : `${step.type}:${step.id}`
    )
    expect(kinds).toEqual([
      "plan:plan",
      "read:read-composer",
      "read:read-upload",
      "search:search",
      "message:note-edit",
      "edit:edit",
      "terminal:dev-server",
      "terminal:tests",
      "agent:review",
      "message:answer",
    ])

    const edit = byId(result.steps, "edit")
    expect(edit?.type === "tool" && edit.diffs?.length).toBe(1)
    const server = byId(result.steps, "dev-server")
    expect(server?.type === "tool" && server.background).toBe(true)
    const tests = byId(result.steps, "tests")
    expect(tests?.type === "tool" && tests.approval).toBe("approved")
    expect(tests?.type === "tool" && String(tests.output)).toContain("6 pass")
    expect(tests?.type === "tool" && tests.progress).toBe("6 of 6")
    expect(tests?.type === "tool" && tests.result).toBe("6 passed")

    const review = byId(result.steps, "review")
    expect(
      review?.type === "tool" && review.steps?.map((step) => step.id)
    ).toEqual(["review-diff", "review-read", "review-note"])

    const plan = byId(result.steps, "plan")
    expect(
      plan?.type === "plan" &&
        plan.entries?.every((item) => item.status === "completed")
    ).toBe(true)
    expect(result.usage?.contextUsed).toBeGreaterThan(0)
    expect(result.usage?.contextWindow).toBe(200_000)
  })

  it("leaves the tests to the person when they deny them", async () => {
    const { run: result } = await play([user("u1", "Fix the drafts")], false)
    const tests = byId(result.steps, "tests")
    expect(tests?.type === "tool" && tests.approval).toBe("denied")
    expect(tests?.type === "tool" && tests.result).toBeUndefined()
    const answer = byId(result.steps, "answer")
    expect(answer?.type === "message" && answer.text).toContain(
      "bun test composer"
    )
  })

  it("opens a pull request for the queued follow-up", async () => {
    const earlier = {
      id: "r0",
      parentId: "u1",
      role: "assistant",
      run: createChainRun({ status: "success" }),
    } as ThreadMessage
    const { run: result, asked } = await play([
      user("u1", "Fix the drafts"),
      earlier,
      user("u2", "Then open a pull request"),
    ])
    expect(asked).toEqual([])
    expect(result.steps.map((step) => step.id)).toEqual([
      "push",
      "pr",
      "answer",
    ])
  })
})
