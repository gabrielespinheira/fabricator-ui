"use client"

import {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalDescription,
} from "@/styles/base-fabricator/ui/tool-approval"

export function ToolApprovalStates() {
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-16)">
      <ToolApproval
        status="pending"
        risk="high"
        title="Delete 214 files?"
        tool="terminal.run"
        onApprove={() => {}}
        onDeny={() => {}}
      >
        <ToolApprovalCode code="rm -rf ./dist ./coverage ./.turbo" />
      </ToolApproval>
      <ToolApproval
        status="pending"
        tool="git.push"
        index={2}
        total={3}
        onApprove={() => {}}
        onApproveAll={() => {}}
        onDeny={() => {}}
      />
      <ToolApproval
        status="approving"
        tool="web.fetch"
        onApprove={() => {}}
        onAlwaysAllow={() => {}}
        onDeny={() => {}}
      />
      <ToolApproval
        status="expired"
        title="Request expired"
        tool="terminal.run"
        onRetry={() => {}}
      >
        <ToolApprovalDescription>
          The agent moved on after 5 minutes. Ask it again to run this tool.
        </ToolApprovalDescription>
      </ToolApproval>
      <div className="flex flex-col">
        <ToolApproval status="approved" tool="terminal.run" />
        <ToolApproval
          status="approved"
          tool="web.fetch"
          decision={{ kind: "always", scope: "project" }}
          onUndo={() => {}}
        />
        <ToolApproval
          status="approved"
          tool="file.read"
          decision={{ kind: "automatic" }}
        />
        <ToolApproval
          status="denied"
          tool="git.push"
          reason="Push after the tests pass."
        />
      </div>
    </div>
  )
}
