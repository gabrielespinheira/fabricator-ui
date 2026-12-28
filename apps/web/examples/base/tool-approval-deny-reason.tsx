"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolApproval,
  ToolApprovalCode,
} from "@/styles/base-fabricator/ui/tool-approval"

// With `askReason`, Deny opens a field first: the reason goes back to the
// agent with the denial, and the answered line keeps it. Enter denies with
// the reason, Escape closes the field, and an empty field denies without one.

export function ToolApprovalDenyReason() {
  const [answer, setAnswer] = React.useState<{
    approved: boolean
    reason?: string
  }>()

  if (answer) {
    return (
      <div className="flex w-full max-w-lg flex-col gap-(--density-gap-12)">
        <ToolApproval
          status={answer.approved ? "approved" : "denied"}
          tool="Edit"
          reason={answer.reason}
        />
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setAnswer(undefined)}
        >
          Ask again
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full max-w-lg">
      <ToolApproval
        status="pending"
        title="Edit src/notes.js?"
        tool="Edit"
        askReason
        onApprove={() => setAnswer({ approved: true })}
        onDeny={(reason) => setAnswer({ approved: false, reason })}
      >
        <ToolApprovalCode language="diff" code={DIFF} />
      </ToolApproval>
    </div>
  )
}

const DIFF = `+export function removeNote(notes, id) {
+  return notes.filter((note) => note.id !== id);
+}`
