"use client"

import * as React from "react"

import {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalDescription,
} from "@/styles/base-fabricator/ui/tool-approval"
import {
  ToolCall,
  ToolCallApproval,
  type ToolCallApprovalState,
  ToolCallArguments,
  ToolCallPhrase,
  ToolCallTarget,
} from "@/styles/base-fabricator/ui/tool-call"

type Answer = ToolCallApprovalState | undefined

export function ToolCallApprovalDemo() {
  const [inline, setInline] = React.useState<Answer>("requested")
  const [docked, setDocked] = React.useState<Answer>("requested")
  const dockRef = React.useRef<HTMLDivElement>(null)

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        kind="mcp"
        server="GitHub"
        status={
          inline === "requested"
            ? "pending"
            : inline === "denied"
              ? "cancelled"
              : "success"
        }
        approval={inline}
        title={
          <ToolCallPhrase
            verb={inline === "approved" ? "Opened" : "Open"}
            target={<ToolCallTarget value="pull request #128" />}
          />
        }
        tool="create_pull_request"
        startedAt={inline === "approved" ? 0 : undefined}
        endedAt={inline === "approved" ? 820 : undefined}
        collapseOnComplete={false}
      >
        <ToolCallArguments
          args={{
            title: "Keep the draft after a failed upload",
            head: "fix/draft",
            base: "main",
            draft: false,
          }}
        />
        {inline === "requested" ? (
          <ToolCallApproval
            onApprove={() => setInline("approved")}
            onAlwaysAllow={() => setInline("approved")}
            onDeny={() => setInline("denied")}
          >
            Open this pull request on GitHub?
          </ToolCallApproval>
        ) : null}
      </ToolCall>
      <ToolCall
        kind="terminal"
        status={
          docked === "requested"
            ? "pending"
            : docked === "denied"
              ? "cancelled"
              : "success"
        }
        approval={docked}
        title={
          <ToolCallPhrase
            verb={docked === "approved" ? "Ran" : "Wants to run"}
            target={<ToolCallTarget kind="code" value="bun run db:migrate" />}
          />
        }
        startedAt={docked === "approved" ? 0 : undefined}
        endedAt={docked === "approved" ? 2300 : undefined}
      >
        {docked === "requested" ? (
          <ToolCallApproval
            onReview={() => {
              dockRef.current?.querySelector("button")?.focus()
              dockRef.current?.scrollIntoView({ block: "nearest" })
            }}
          >
            Answered in the composer below.
          </ToolCallApproval>
        ) : null}
      </ToolCall>
      {docked === "requested" ? (
        <div ref={dockRef} className="mt-4">
          <ToolApproval
            status="pending"
            tool="terminal.run"
            title="Run the database migration?"
            onApprove={() => setDocked("approved")}
            onAlwaysAllow={() => setDocked("approved")}
            onDeny={() => setDocked("denied")}
          >
            <ToolApprovalDescription>
              Applies 2 pending migrations to the local database.
            </ToolApprovalDescription>
            <ToolApprovalCode code="bun run db:migrate" />
          </ToolApproval>
        </div>
      ) : null}
    </div>
  )
}
