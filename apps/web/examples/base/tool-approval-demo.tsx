"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolApproval,
  ToolApprovalCode,
  type ToolApprovalDecision,
  ToolApprovalDescription,
  ToolApprovalDetails,
  ToolApprovalParameter,
  type ToolApprovalStatus,
} from "@/styles/base-fabricator/ui/tool-approval"

export function ToolApprovalDemo() {
  const [status, setStatus] = React.useState<ToolApprovalStatus>("pending")
  const [decision, setDecision] = React.useState<ToolApprovalDecision>()

  function decide(next: ToolApprovalDecision) {
    setStatus("approving")
    window.setTimeout(() => {
      setDecision(next)
      setStatus("approved")
    }, 900)
  }

  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-12)">
      <ToolApproval
        status={status}
        tool="terminal.run"
        decision={decision}
        onApprove={() => decide({ kind: "once" })}
        onAlwaysAllow={(scope) => decide({ kind: "always", scope })}
        onDeny={() => setStatus("denied")}
        onUndo={() => setStatus("pending")}
      >
        <ToolApprovalDescription>
          Runs the project test suite in fabricator-ui. It can read files and
          start processes.
        </ToolApprovalDescription>
        <ToolApprovalDetails>
          <ToolApprovalParameter label="Command">
            <ToolApprovalCode code="bun test tests/a11y.test.tsx --reporter=dot" />
          </ToolApprovalParameter>
          <ToolApprovalParameter label="Directory">
            ~/dev/fabricator-ui
          </ToolApprovalParameter>
          <ToolApprovalParameter label="Access">
            Read files, run processes
          </ToolApprovalParameter>
        </ToolApprovalDetails>
      </ToolApproval>
      {status === "approved" || status === "denied" ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => {
            setDecision(undefined)
            setStatus("pending")
          }}
        >
          Ask again
        </Button>
      ) : null}
    </div>
  )
}
