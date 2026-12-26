"use client"

import {
  ToolCall,
  ToolCallArguments,
  ToolCallMethod,
  ToolCallPhrase,
  ToolCallRequest,
  ToolCallResult,
  ToolCallTarget,
} from "@/styles/base-fabricator/ui/tool-call"

export function ToolCallKinds() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        kind="read"
        status="success"
        title={
          <ToolCallPhrase
            verb="Read"
            target={
              <ToolCallTarget kind="file" value="apps/web/lib/session.ts" />
            }
            suffix="lines 1–120"
          />
        }
      />
      <ToolCall
        kind="edit"
        status="success"
        title={
          <ToolCallPhrase
            verb="Edited"
            target={
              <ToolCallTarget kind="file" value="apps/web/lib/session.ts" />
            }
          />
        }
        result={
          <>
            <ToolCallResult tone="success">+12</ToolCallResult>{" "}
            <ToolCallResult tone="error">−3</ToolCallResult>
          </>
        }
      />
      <ToolCall
        kind="search"
        status="success"
        title={
          <ToolCallPhrase
            verb="Searched for"
            target={<ToolCallTarget kind="quote" value="useSession(" />}
          />
        }
        result={<ToolCallResult>14 results</ToolCallResult>}
      />
      <ToolCall
        kind="web"
        status="success"
        title={
          <ToolCallPhrase
            verb="Searched the web for"
            target={
              <ToolCallTarget kind="quote" value="react 19 useOptimistic" />
            }
          />
        }
      />
      <ToolCall
        kind="web"
        status="success"
        title={
          <ToolCallPhrase
            verb="Read"
            target={
              <ToolCallTarget
                kind="url"
                value="https://react.dev/reference/react/useOptimistic"
              />
            }
          />
        }
      />
      <ToolCall
        kind="request"
        status="success"
        title="Checked the preview deploy"
        meta={<ToolCallMethod method="GET" path="/api/deployments/dpl_8Fq" />}
        result="200"
        startedAt={0}
        endedAt={312}
        defaultOpen={false}
      >
        <ToolCallRequest
          response={{ state: "READY", url: "fabricator-8fq.vercel.app" }}
        />
      </ToolCall>
      <ToolCall
        kind="mcp"
        server="Linear"
        status="success"
        title={
          <ToolCallPhrase
            verb="Created issue"
            target={<ToolCallTarget value="“Draft lost on failed upload”" />}
          />
        }
        tool="create_issue"
        startedAt={0}
        endedAt={640}
        defaultOpen={false}
      >
        <ToolCallArguments
          args={{
            team: "WEB",
            title: "Draft lost on failed upload",
            priority: 2,
            labels: ["bug", "composer"],
          }}
        />
      </ToolCall>
      <ToolCall
        kind="terminal"
        status="warning"
        title={
          <ToolCallPhrase
            verb="Ran"
            target={<ToolCallTarget kind="code" value="bun audit --prod" />}
          />
        }
        result={<ToolCallResult tone="warning">2 advisories</ToolCallResult>}
        startedAt={0}
        endedAt={2100}
      />
    </div>
  )
}
