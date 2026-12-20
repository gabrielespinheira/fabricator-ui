// Documented-shape fixture: the JSON lines `codex exec --json` prints for
// one turn (the SDK's `ThreadEvent`s), written from the SDK's types rather
// than recorded.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { applyCodexEvent, type CodexEvent } from "./chain-of-thought-codex"
import {
  createChainRun,
  findStep,
  getChainHeader,
  splitChainTurn,
  type ChainRun,
} from "./chain-of-thought-model"

const events = readFileSync(
  join(
    import.meta.dirname,
    "__fixtures__/chain-of-thought/codex/exec-turn.jsonl"
  ),
  "utf8"
)
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line) as CodexEvent)

function replay() {
  const runs: ChainRun[] = []
  let run = createChainRun()
  events.forEach((event, index) => {
    run = applyCodexEvent(run, event, index * 1_000)
    runs.push(run)
  })
  return runs
}

const step = (run: ChainRun, id: string) => findStep(run.steps, id)

describe("Codex", () => {
  const runs = replay()

  it("starts on turn.started and reads reasoning as a summary", () => {
    expect(runs[0]!.status).toBe("pending")
    expect(runs[1]!.status).toBe("running")
    expect(step(runs[2]!, "item_0")).toMatchObject({
      type: "reasoning",
      visibility: "summary",
      status: "success",
    })
  })

  it("keeps commentary in the work and the final answer out", () => {
    const turn = splitChainTurn(runs[16]!)
    expect(step(runs[4]!, "item_2")).toMatchObject({ phase: "commentary" })
    expect(turn.answer).toBe(
      "The draft now stays when sending fails. One test still fails."
    )
  })

  it("moves a command from running to done", () => {
    expect(step(runs[5]!, "item_3")).toMatchObject({
      kind: "terminal",
      status: "running",
    })
    expect(getChainHeader(runs[5]!).title).toMatch(/rg -n/)
    expect(step(runs[6]!, "item_3")).toMatchObject({
      status: "success",
      output: 'src/chat-input.tsx:88:  setDraft("")\n',
    })
  })

  it("fails a command that exits non-zero", () => {
    expect(step(runs[13]!, "item_7")).toMatchObject({
      status: "error",
      error: "Exited with code 1",
    })
  })

  it("reads MCP calls, web searches and file changes", () => {
    expect(step(runs[10]!, "item_5")).toMatchObject({
      name: "mcp__linear__get_issue",
      kind: "mcp",
      server: "linear",
      output: "Draft lost on failed send",
      status: "success",
    })
    expect(step(runs[8]!, "item_4")).toMatchObject({
      kind: "web",
      providerExecuted: true,
      status: "success",
    })
    expect(step(runs[11]!, "item_6")).toMatchObject({
      kind: "edit",
      locations: ["src/chat-input.tsx"],
    })
  })

  it("keeps one plan, replaced as it changes", () => {
    const plans = runs[14]!.steps.filter((item) => item.type === "plan")
    expect(plans).toHaveLength(1)
    expect(plans[0]).toMatchObject({
      entries: [{ status: "completed" }, { status: "completed" }],
    })
  })

  it("ends with usage", () => {
    expect(runs.at(-1)).toMatchObject({
      status: "success",
      usage: {
        inputTokens: 24763,
        cachedInputTokens: 24448,
        outputTokens: 122,
        reasoningTokens: 64,
      },
    })
  })

  it("fails the run on turn.failed", () => {
    const run = applyCodexEvent(
      applyCodexEvent(createChainRun(), { type: "turn.started" }, 0),
      { type: "turn.failed", error: { message: "stream disconnected" } },
      4_000
    )
    expect(run).toMatchObject({
      status: "error",
      error: { message: "stream disconnected" },
    })
  })
})
