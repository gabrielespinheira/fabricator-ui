"use client"

import { FileDiff } from "@/styles/base-fabricator/ui/file-diff"

const EDIT = [
  "@@ -40,3 +40,3 @@ function ToolCall({",
  "   const duration = useAgentDuration(startedAt, endedAt)",
  "-  const hasBody = children !== undefined",
  "+  const hasBody = React.Children.count(children) > 0",
  '   const isRunning = status === "running"',
].join("\n")

const NEW_FILE = Array.from(
  { length: 12 },
  (_, index) => `+${index === 0 ? "# Chat expansion" : `Line ${index}`}`
).join("\n")

const DELETED_FILE = Array.from(
  { length: 8 },
  (_, index) => `-.legacy-chat-${index} { display: none; }`
).join("\n")

export function FileDiffStates() {
  return (
    <div className="grid w-full max-w-3xl items-start gap-(--density-gap-16) lg:grid-cols-2">
      <FileDiff
        path="registry/ui/tool-call.tsx"
        patch={EDIT}
        defaultOpen={false}
        onOpenFile={() => {}}
      />
      <FileDiff
        path="docs/plans/chat-expansion.md"
        change="added"
        patch={`@@ -0,0 +1,12 @@\n${NEW_FILE}`}
        defaultOpen={false}
      />
      <FileDiff
        path="styles/legacy-chat.css"
        change="deleted"
        patch={`@@ -1,8 +0,0 @@\n${DELETED_FILE}`}
        defaultOpen={false}
      />
      <FileDiff
        patch={[
          "diff --git a/lib/trace.ts b/lib/trace-model.ts",
          "rename from lib/trace.ts",
          "rename to lib/trace-model.ts",
          "@@ -1,1 +1,1 @@",
          "-export type Span = TraceSpan",
          "+export type { TraceSpan as Span }",
        ].join("\n")}
        defaultOpen={false}
      />
      <FileDiff
        path="bun.lock"
        added={1_604}
        removed={814}
        onOpenFile={() => {}}
      />
      <FileDiff path="public/og.png" binary onOpenFile={() => {}} />
      <FileDiff
        path="src/index.ts"
        status="error"
        error="The file changed since the agent read it. Nothing was written."
      />
    </div>
  )
}
