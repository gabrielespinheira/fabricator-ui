"use client"

import {
  ToolCall,
  ToolCallGroup,
  ToolCallInput,
} from "@/styles/radix-fabricator/ui/tool-call"

export function ToolCallGroupDemo() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <ToolCallGroup summary="read 3 files, 1 search" defaultOpen>
        <ToolCall
          status="success"
          title="Read chat-input.tsx"
          tool="read"
          startedAt={0}
          endedAt={40}
        />
        <ToolCall
          status="success"
          title="Read marker.tsx"
          tool="read"
          startedAt={0}
          endedAt={22}
        />
        <ToolCall
          status="success"
          title="Read message.tsx"
          tool="read"
          startedAt={0}
          endedAt={31}
        />
        <ToolCall
          status="success"
          title="Searched for ContextMeter"
          tool="grep"
          result="12 hits"
          startedAt={0}
          endedAt={2200}
          defaultOpen={false}
        >
          <ToolCallInput
            input={{ pattern: "ContextMeter", path: "registry" }}
          />
        </ToolCall>
      </ToolCallGroup>
    </div>
  )
}
