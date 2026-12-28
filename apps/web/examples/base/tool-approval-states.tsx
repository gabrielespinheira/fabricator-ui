"use client"

import {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalParameter,
  ToolApprovalParameters,
} from "@/styles/base-fabricator/ui/tool-approval"

export function ToolApprovalStates() {
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-16)">
      <ToolApproval
        status="pending"
        risk="high"
        title="Delete 214 files?"
        tool="terminal.run"
        holdLabel="Hold to delete"
        onApprove={() => {}}
        onDeny={() => {}}
      >
        <ToolApprovalCode code="rm -rf ./dist ./coverage ./.turbo" />
      </ToolApproval>
      <ToolApproval
        status="pending"
        title="Push to origin?"
        tool="git.push"
        index={2}
        total={3}
        onApprove={() => {}}
        onAlwaysAllow={() => {}}
        onApproveAll={() => {}}
        onDeny={() => {}}
      >
        <ToolApprovalCode code="git push -u origin fix/draft" />
      </ToolApproval>
      <ToolApproval
        status="pending"
        title="Open a pull request on GitHub?"
        tool="github.create_pull_request"
        onApprove={() => {}}
        onAlwaysAllow={() => {}}
        onDeny={() => {}}
      >
        <ToolApprovalParameters>
          <ToolApprovalParameter label="Title">
            Keep the draft after a failed upload
          </ToolApprovalParameter>
          <ToolApprovalParameter label="Branch">
            fix/draft into main
          </ToolApprovalParameter>
        </ToolApprovalParameters>
      </ToolApproval>
      <ToolApproval
        status="approving"
        tool="web.fetch"
        onApprove={() => {}}
        onAlwaysAllow={() => {}}
        onDeny={() => {}}
      />
      <div className="flex flex-col">
        <ToolApproval status="approved" tool="bun test" />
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
          tool="git push"
          reason="Push after the tests pass."
        />
        <ToolApproval status="expired" tool="terminal.run" onRetry={() => {}} />
      </div>
    </div>
  )
}
