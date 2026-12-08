"use client"

import { FileDiff } from "@/styles/radix-fabricator/ui/file-diff"

const PATCH = [
  "@@ -18,6 +18,8 @@ export async function run(task: Task) {",
  "   const started = performance.now()",
  "-  const result = await tool.call(input)",
  "-  return result",
  "+  const controller = new AbortController()",
  "+  try {",
  "+    return await tool.call(input, { signal: controller.signal })",
  "+  } finally {",
  "+    log.debug(`ran ${task.tool}`, performance.now() - started)",
  "+  }",
  " }",
].join("\n")

export function FileDiffSplit() {
  return (
    <div className="w-full max-w-4xl">
      <FileDiff path="src/agents/runner.ts" patch={PATCH} view="split" />
    </div>
  )
}
