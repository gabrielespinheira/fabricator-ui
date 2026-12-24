import { describe, expect, it } from "vitest"

import {
  getAgentTasks,
  hasPassingTests,
  parseGoalCommand,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import {
  type ChainStep,
  createChainRun,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type ThreadMessage } from "@/registry/bases/__base__/lib/thread-model"

function reply(id: string, steps: ChainStep[]): ThreadMessage {
  return {
    id,
    parentId: null,
    role: "assistant",
    run: createChainRun({ status: "success", startedAt: 1_000, steps }),
  } as ThreadMessage
}

const devServer: ChainStep = {
  id: "dev",
  type: "tool",
  name: "Bash",
  kind: "terminal",
  status: "success",
  startedAt: 5_000,
  background: true,
  input: { command: "bun run dev", description: "Dev server" },
}

describe("getAgentTasks", () => {
  it("lists background calls after their turn settles", () => {
    const tasks = getAgentTasks([reply("r1", [devServer])])
    expect(tasks).toEqual([
      {
        id: "r1:dev",
        command: "bun run dev",
        description: "Dev server",
        startedAt: 5_000,
      },
    ])
  })

  it("skips foreground, failed and stopped calls", () => {
    const messages = [
      reply("r1", [
        { ...devServer, id: "fg", background: undefined },
        { ...devServer, id: "failed", status: "error" },
        devServer,
      ]),
    ]
    expect(getAgentTasks(messages, new Set(["r1:dev"]))).toEqual([])
  })

  it("finds a sub-agent's background calls and falls back to the command", () => {
    const watcher: ChainStep = {
      ...devServer,
      id: "watch",
      input: { command: "bun test --watch" },
    }
    const agent: ChainStep = {
      id: "agent",
      type: "tool",
      name: "Task",
      kind: "agent",
      status: "success",
      steps: [watcher],
    }
    const [task] = getAgentTasks([reply("r2", [agent])])
    expect(task?.id).toBe("r2:watch")
    expect(task?.description).toBe("bun test --watch")
  })
})

describe("parseGoalCommand", () => {
  it("reads the objective after /goal", () => {
    expect(parseGoalCommand("/goal Ship it with tests passing")).toBe(
      "Ship it with tests passing"
    )
  })

  it("ignores anything else", () => {
    expect(parseGoalCommand("/goal")).toBeUndefined()
    expect(parseGoalCommand("set a /goal")).toBeUndefined()
  })
})

function testRun(id: string, statuses: string[], status = "success") {
  return {
    id,
    type: "data",
    name: "test-results",
    status,
    data: { suites: [{ tests: statuses.map((status) => ({ status })) }] },
  } as ChainStep
}

describe("hasPassingTests", () => {
  it("reads the latest finished run of the named step", () => {
    expect(
      hasPassingTests(
        [
          reply("r1", [testRun("t1", ["failed", "passed"])]),
          reply("r2", [testRun("t2", ["passed", "passed"])]),
        ],
        "test-results"
      )
    ).toBe(true)
    expect(
      hasPassingTests(
        [
          reply("r1", [testRun("t1", ["passed"])]),
          reply("r2", [testRun("t2", ["passed", "failed"])]),
        ],
        "test-results"
      )
    ).toBe(false)
  })

  it("waits for a run that is still going, and needs a run at all", () => {
    expect(
      hasPassingTests(
        [reply("r1", [testRun("t1", ["passed"], "running")])],
        "test-results"
      )
    ).toBe(false)
    expect(hasPassingTests([reply("r1", [devServer])], "test-results")).toBe(
      false
    )
  })
})
