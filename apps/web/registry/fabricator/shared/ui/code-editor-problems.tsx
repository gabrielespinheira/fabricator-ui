"use client"

// What a checker found, as a list under the code and as a count in the status
// bar. Pressing either goes there. They're the same problems the code has
// underlined, so they move and leave with its lines.

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import type { CodeProblemSeverity } from "@/registry/bases/__base__/lib/code-editor-types"
import { useCodeEditor } from "@/registry/bases/__base__/ui/code-editor-context"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const severityVariants = cva("cn-code-editor-severity shrink-0", {
  variants: {
    severity: {
      error: "cn-code-editor-severity-error",
      warning: "cn-code-editor-severity-warning",
      info: "cn-code-editor-severity-info",
      hint: "cn-code-editor-severity-hint",
    },
  },
})

const SEVERITY_LABELS: Record<CodeProblemSeverity, string> = {
  error: "Error",
  warning: "Warning",
  info: "Note",
  hint: "Hint",
}

function SeverityIcon({ severity }: { severity: CodeProblemSeverity }) {
  const className = severityVariants({ severity })
  if (severity === "error") {
    return (
      <IconPlaceholder
        lucide="CircleXIcon"
        tabler="IconCircleX"
        hugeicons="CancelCircleIcon"
        phosphor="XCircleIcon"
        remixicon="RiCloseCircleLine"
        aria-hidden
        className={className}
      />
    )
  }
  if (severity === "warning") {
    return (
      <IconPlaceholder
        lucide="TriangleAlertIcon"
        tabler="IconAlertTriangle"
        hugeicons="Alert02Icon"
        phosphor="WarningIcon"
        remixicon="RiErrorWarningLine"
        aria-hidden
        className={className}
      />
    )
  }
  return (
    <IconPlaceholder
      lucide="InfoIcon"
      tabler="IconInfoCircle"
      hugeicons="InformationCircleIcon"
      phosphor="InfoIcon"
      remixicon="RiInformationLine"
      aria-hidden
      className={className}
    />
  )
}

/**
 * Every problem in the file, from the top: press one to go there. Put it under
 * the code, in CodeEditor.
 */
function CodeEditorProblems({
  className,
  empty = "No problems",
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  /** Shown while there are none. */
  empty?: React.ReactNode
}) {
  const { engine, problems } = useCodeEditor()
  return (
    <div
      role="region"
      aria-label="Problems"
      data-slot="code-editor-problems"
      className={cn("cn-code-editor-problems overflow-y-auto", className)}
      {...props}
    >
      {problems.length === 0 ? (
        <p className="cn-code-editor-problems-empty">{empty}</p>
      ) : (
        <ul>
          {problems.map(({ severity, message, source, from, to }, index) => (
            // By order: two checkers can say the same about one word.
            <li key={index}>
              <button
                type="button"
                data-slot="code-editor-problem"
                className="cn-code-editor-problem flex w-full items-start text-start outline-none"
                onClick={() => {
                  engine?.reveal({
                    line: from.line,
                    column: from.column,
                    endLine: to.line,
                    endColumn: to.column,
                  })
                  engine?.focus()
                }}
              >
                <SeverityIcon severity={severity} />
                <span className="min-w-0 flex-1 break-words">
                  <span className="sr-only">{SEVERITY_LABELS[severity]}: </span>
                  {message}
                  {source ? (
                    <span className="cn-code-editor-problem-detail">
                      {" "}
                      {source}
                    </span>
                  ) : null}
                </span>
                <span className="cn-code-editor-problem-detail shrink-0 tabular-nums">
                  Ln {from.line}, Col {from.column}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const COUNTED = [
  ["error", "error"],
  ["warning", "warning"],
] as const

/** How many errors and warnings there are. Pressing goes to the next one. */
function CodeEditorProblemCount() {
  const { engine, problems } = useCodeEditor()
  const counts = COUNTED.flatMap(([severity, name]) => {
    const count = problems.filter((found) => found.severity === severity).length
    return count === 0
      ? []
      : [
          {
            severity,
            count,
            label: `${count} ${name}${count === 1 ? "" : "s"}`,
          },
        ]
  })
  if (!engine || counts.length === 0) return null
  return (
    <button
      type="button"
      aria-label={`${counts.map(({ label }) => label).join(", ")}. Go to the next one.`}
      data-slot="code-editor-problem-count"
      className="cn-code-editor-problem-count flex shrink-0 items-center outline-none"
      onClick={() => {
        engine.focus()
        engine.run("nextProblem")
      }}
    >
      {counts.map(({ severity, count }) => (
        <span
          key={severity}
          className="cn-code-editor-problem-number flex items-center tabular-nums"
        >
          <SeverityIcon severity={severity} />
          {count}
        </span>
      ))}
    </button>
  )
}

export { CodeEditorProblemCount, CodeEditorProblems }
