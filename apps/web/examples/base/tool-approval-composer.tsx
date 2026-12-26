"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolApproval,
  type ToolApprovalDecision,
  ToolApprovalDescription,
  type ToolApprovalStatus,
} from "@/styles/base-fabricator/ui/tool-approval"

export function ToolApprovalComposer() {
  const [status, setStatus] = React.useState<ToolApprovalStatus>()
  const [decision, setDecision] = React.useState<ToolApprovalDecision>()
  if (!status) {
    return (
      <Button variant="outline" onClick={() => setStatus("pending")}>
        Ask to edit 3 files
      </Button>
    )
  }
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-12)">
      <ToolApproval
        placement="composer"
        status={status}
        title="Edit 3 files?"
        tool="fs.write"
        decision={decision}
        scopes={[{ id: "chat", label: "In this chat" }]}
        onApprove={() => {
          setDecision({ kind: "once" })
          setStatus("approved")
        }}
        onAlwaysAllow={(scope) => {
          setDecision({ kind: "always", scope })
          setStatus("approved")
        }}
        onDeny={() => setStatus("denied")}
        onUndo={() => setStatus("pending")}
      >
        <ToolApprovalDescription>
          Updates chat-input.tsx, marker.tsx and message.tsx.
        </ToolApprovalDescription>
      </ToolApproval>
      {status === "approved" || status === "denied" ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => {
            setDecision(undefined)
            setStatus(undefined)
          }}
        >
          Reset
        </Button>
      ) : null}
    </div>
  )
}
