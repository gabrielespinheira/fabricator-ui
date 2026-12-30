"use client"

import * as React from "react"

import {
  type CodeDiagnostic,
  CodeEditor,
  CodeEditorContent,
  CodeEditorProblems,
  CodeEditorStatus,
} from "@/styles/base-fabricator/ui/code-editor"

const code = `type Plan = "free" | "team"

export function getSeats(plan: Plan, seats?: string) {
  if (plan === "fre") return 1
  return parseInt(seats)
}
`

/** What your compiler or linter would say about this code. */
function check(value: string): CodeDiagnostic[] {
  const problems: CodeDiagnostic[] = []
  value.split("\n").forEach((text, index) => {
    const line = index + 1
    const typo = text.indexOf('"fre"')
    if (typo >= 0) {
      problems.push({
        from: { line, column: typo + 1 },
        to: { line, column: typo + 6 },
        message: 'This is never true: Plan has no "fre".',
        source: "ts",
        code: 2367,
      })
    }
    const radix = /parseInt\((\w+)\)/.exec(text)
    if (radix) {
      problems.push({
        from: { line, column: radix.index + 1 },
        severity: "warning",
        message: "Say which base the number is in.",
        source: "lint",
      })
    }
  })
  return problems
}

export function CodeEditorProblemsExample() {
  const [value, setValue] = React.useState(code)

  return (
    <CodeEditor
      value={value}
      onValueChange={setValue}
      diagnostics={check(value)}
      filename="seats.ts"
      className="w-full max-w-xl"
    >
      <CodeEditorContent aria-label="seats.ts" />
      <CodeEditorProblems />
      <CodeEditorStatus items={["problems", "language"]} />
    </CodeEditor>
  )
}
