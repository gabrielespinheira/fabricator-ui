"use client"

import * as React from "react"

import {
  CodeEditor,
  CodeEditorConflicts,
  CodeEditorContent,
  CodeEditorStatus,
} from "@/styles/base-fabricator/ui/code-editor"

const conflicted = `export const limits = {
<<<<<<< main
  requests: 60,
  window: "1m",
=======
  requests: 600,
  window: "10m",
>>>>>>> longer-windows
  burst: 10,
}
`

export function CodeEditorConflictsExample() {
  const [count, setCount] = React.useState(1)

  return (
    <CodeEditor
      defaultValue={conflicted}
      filename="limits.ts"
      className="w-full max-w-xl"
    >
      <CodeEditorContent aria-label="limits.ts">
        <CodeEditorConflicts onCountChange={setCount} />
      </CodeEditorContent>
      <CodeEditorStatus>
        <span role="status">
          {count === 0
            ? "No conflicts left"
            : `${count} ${count === 1 ? "conflict" : "conflicts"}`}
        </span>
      </CodeEditorStatus>
    </CodeEditor>
  )
}
