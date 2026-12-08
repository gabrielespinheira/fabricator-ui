import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { FileDiff, FileDiffGroup } from "@/registry/native/ui/file-diff"

const PATCH_LINES = [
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
  "+  }",
  " }",
  " ",
  " export function describe(task: Task) {",
  "   return `${task.tool}(${JSON.stringify(task.input)})`",
  " }",
  " ",
  " export function getBackoff(attempt: number) {",
  "   return Math.min(30_000, 2 ** attempt * 250)",
  " }",
]

const lines = (sign: "+" | "-", count: number, text: string) =>
  Array.from({ length: count }, (_, index) => `${sign}${text} ${index + 1}`)

function FileDiffExample() {
  const [run, setRun] = React.useState(0)
  const [count, setCount] = React.useState(4)

  React.useEffect(() => {
    setCount(4)
    const timer = setInterval(() => {
      setCount((value) => {
        if (value + 1 >= PATCH_LINES.length) clearInterval(timer)
        return Math.min(value + 1, PATCH_LINES.length)
      })
    }, 160)
    return () => clearInterval(timer)
  }, [run])

  const isDone = count >= PATCH_LINES.length

  return (
    <ExampleWrapper>
      <Example title="Streaming">
        <View className="gap-3 self-stretch">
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
            onPress={() => setRun((value) => value + 1)}
          >
            Run again
          </Button>
        </View>
      </Example>
      <Example title="States">
        <View className="gap-3 self-stretch">
          <FileDiff
            path="docs/plans/chat-expansion.md"
            change="added"
            patch={["@@ -0,0 +1,12 @@", ...lines("+", 12, "Line")].join("\n")}
            defaultOpen={false}
          />
          <FileDiff
            path="styles/legacy-chat.css"
            change="deleted"
            patch={["@@ -1,8 +0,0 @@", ...lines("-", 8, ".legacy")].join("\n")}
            defaultOpen={false}
          />
          <FileDiff
            path="bun.lock"
            added={1_604}
            removed={814}
            onOpenFile={() => {}}
          />
          <FileDiff
            path="src/index.ts"
            status="error"
            error="The file changed since the agent read it. Nothing was written."
          />
        </View>
      </Example>
      <Example title="Group">
        <View className="self-stretch">
          <FileDiffGroup onReviewAll={() => {}}>
            <FileDiff
              path="registry/ui/tool-call.tsx"
              patch={[
                "@@ -1,9 +1,48 @@",
                ...lines("-", 9, "// old"),
                ...lines("+", 48, "// new"),
              ].join("\n")}
            />
            <FileDiff
              path="registry/styles/tool-call.css"
              patch={[
                "@@ -1,4 +1,12 @@",
                ...lines("-", 4, "/* old */"),
                ...lines("+", 12, "/* new */"),
              ].join("\n")}
            />
          </FileDiffGroup>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { FileDiffExample }
