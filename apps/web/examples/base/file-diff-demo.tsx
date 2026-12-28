"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { FileDiff } from "@/styles/base-fabricator/ui/file-diff"

const PATCH = [
  "diff --git a/src/agents/runner.ts b/src/agents/runner.ts",
  "--- a/src/agents/runner.ts",
  "+++ b/src/agents/runner.ts",
  "@@ -14,22 +14,27 @@ export async function run(task: Task) {",
  "   const tool = tools.get(task.tool)",
  "   if (!tool) throw new UnknownToolError(task.tool)",
  " ",
  "   const started = performance.now()",
  "-  const result = await tool.call(task.input)",
  "-  return result",
  "+  const controller = new AbortController()",
  "+  const timeout = setTimeout(() => controller.abort(), task.timeoutMs)",
  "+  try {",
  "+    return await tool.call(task.input, { signal: controller.signal })",
  "+  } finally {",
  "+    clearTimeout(timeout)",
  "+    log.debug(`ran ${task.tool}`, performance.now() - started)",
  "+  }",
  " }",
  " ",
  " export function describe(task: Task) {",
  "   return `${task.tool}(${JSON.stringify(task.input)})`",
  " }",
  " ",
  " export function isRetryable(error: unknown) {",
  "   if (!(error instanceof ToolError)) return false",
  '   return error.code === "timeout" || error.code === "rate_limited"',
  " }",
  " ",
  " export function getBackoff(attempt: number) {",
  "   return Math.min(30_000, 2 ** attempt * 250)",
  " }",
].join("\n")

const PATCH_LINES = PATCH.split("\n")

export function FileDiffDemo() {
  const [run, setRun] = React.useState(0)
  const [count, setCount] = React.useState(4)

  React.useEffect(() => {
    setCount(4)
    const timer = window.setInterval(() => {
      setCount((value) => {
        if (value + 1 >= PATCH_LINES.length) window.clearInterval(timer)
        return Math.min(value + 1, PATCH_LINES.length)
      })
    }, 160)
    return () => window.clearInterval(timer)
  }, [run])

  const isDone = count >= PATCH_LINES.length

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-12)">
      <FileDiff
        key={run}
        patch={PATCH_LINES.slice(0, count).join("\n")}
        status={isDone ? "complete" : "streaming"}
        collapseOnComplete={false}
        onOpenFile={() => {}}
      />
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!isDone}
        onClick={() => setRun((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
