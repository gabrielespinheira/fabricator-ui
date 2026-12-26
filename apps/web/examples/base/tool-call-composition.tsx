"use client"

import {
  ToolCall,
  ToolCallContent,
  ToolCallHeader,
  ToolCallIcon,
  ToolCallOutput,
  ToolCallResult,
  ToolCallStatus,
  ToolCallTitle,
  ToolCallTool,
} from "@/styles/base-fabricator/ui/tool-call"

// Leave out `title` and the header is yours: any parts, in any order, with
// your own counts in the status.
export function ToolCallComposition() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        kind="terminal"
        status="error"
        startedAt={0}
        endedAt={3300}
        onRetry={() => {}}
      >
        <ToolCallHeader>
          <ToolCallIcon />
          <ToolCallTitle>Ran the unit tests</ToolCallTitle>
          <ToolCallTool>vitest run</ToolCallTool>
          <ToolCallStatus>
            <ToolCallResult tone="error">2 failed</ToolCallResult>
            <ToolCallResult tone="success">46 passed</ToolCallResult>
          </ToolCallStatus>
        </ToolCallHeader>
        <ToolCallContent>
          <ToolCallOutput
            output={[
              "FAIL  lib/session.test.ts > restores the draft",
              "AssertionError: expected '' to be 'Hello'",
              "FAIL  lib/session.test.ts > keeps attachments",
              "AssertionError: expected 0 to be 2",
            ].join("\n")}
          />
        </ToolCallContent>
      </ToolCall>
    </div>
  )
}
