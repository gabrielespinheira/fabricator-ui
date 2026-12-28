"use client"

import * as React from "react"

import {
  ToolCall,
  ToolCallChildren,
  ToolCallGroup,
  ToolCallPhrase,
  ToolCallSection,
  ToolCallTarget,
  ToolCallText,
} from "@/styles/base-fabricator/ui/tool-call"

export function ToolCallAgent() {
  const [startedAt] = React.useState(() => Date.now() - 41_000)
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        kind="agent"
        status="running"
        title="Explore agent is mapping the session code"
        tool="explore"
        startedAt={startedAt}
        onStop={() => {}}
      >
        <ToolCallSection label="Brief">
          <ToolCallText>
            <p>
              Find where a session's messages load and where the draft is kept.
              Report file paths and the functions involved.
            </p>
          </ToolCallText>
        </ToolCallSection>
        <ToolCallChildren>
          <ToolCallGroup>
            {["session-view.tsx", "session-queries.ts", "draft.ts"].map(
              (file) => (
                <ToolCall
                  key={file}
                  kind="read"
                  status="success"
                  title={
                    <ToolCallPhrase
                      verb="Read"
                      target={
                        <ToolCallTarget
                          kind="file"
                          value={`features/session/${file}`}
                        />
                      }
                    />
                  }
                />
              )
            )}
          </ToolCallGroup>
          <ToolCall
            kind="search"
            status="success"
            title={
              <ToolCallPhrase
                verb="Searched for"
                target={<ToolCallTarget kind="quote" value="saveDraft" />}
                suffix="3 results"
              />
            }
          />
          <ToolCall
            kind="read"
            status="running"
            title={
              <ToolCallPhrase
                verb="Reading"
                target={
                  <ToolCallTarget
                    kind="file"
                    value="features/session/composer.tsx"
                  />
                }
              />
            }
          />
        </ToolCallChildren>
      </ToolCall>
      <ToolCall
        kind="agent"
        status="success"
        title="Test agent fixed 2 failing tests"
        tool="general"
        startedAt={0}
        endedAt={94_000}
        collapseOnComplete={false}
        defaultOpen={false}
      >
        <ToolCallSection label="Result">
          <ToolCallText>
            <p>
              Both failures came from a stale fixture. I regenerated it and the
              suite passes: 48 tests in 3.1s.
            </p>
          </ToolCallText>
        </ToolCallSection>
      </ToolCall>
    </div>
  )
}
