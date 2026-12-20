"use client"

import * as React from "react"

import {
  applyAcpStopReason,
  applyAcpUpdate,
  type AcpUpdate,
} from "@/styles/base-fabricator/lib/chain-of-thought-acp"
import {
  createChainRun,
  splitChainTurn,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/styles/base-fabricator/ui/chain-of-thought"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

// `session/update` notifications from an ACP agent (gemini --acp, codex-acp,
// claude-agent-acp), as a client receives them.
const UPDATES: AcpUpdate[] = [
  {
    sessionUpdate: "agent_thought_chunk",
    content: {
      type: "text",
      text: "**Planning the change**\n\nThe button needs a loading state.",
    },
  },
  {
    sessionUpdate: "plan",
    entries: [
      { content: "Add a pending prop", status: "in_progress" },
      { content: "Show a spinner", status: "pending" },
    ],
  },
  {
    sessionUpdate: "tool_call",
    toolCallId: "c1",
    title: "Reading button.tsx",
    kind: "read",
    status: "in_progress",
    locations: [{ path: "src/button.tsx" }],
  },
  { sessionUpdate: "tool_call_update", toolCallId: "c1", status: "completed" },
  {
    sessionUpdate: "tool_call",
    toolCallId: "c2",
    title: "Editing button.tsx",
    kind: "edit",
    status: "in_progress",
  },
  {
    sessionUpdate: "tool_call_update",
    toolCallId: "c2",
    status: "completed",
    content: [
      {
        type: "diff",
        path: "src/button.tsx",
        oldText: "<button {...props} />",
        newText:
          "<button aria-busy={pending} {...props}>\n  {pending ? <Spinner /> : children}\n</button>",
      },
    ],
  },
  {
    sessionUpdate: "plan",
    entries: [
      { content: "Add a pending prop", status: "completed" },
      { content: "Show a spinner", status: "completed" },
    ],
  },
  {
    sessionUpdate: "agent_message_chunk",
    content: { type: "text", text: "The button now shows a spinner " },
  },
  {
    sessionUpdate: "agent_message_chunk",
    content: { type: "text", text: "and sets aria-busy while pending." },
  },
]

export function ChainOfThoughtAcp() {
  const [run, setRun] = React.useState<ChainRun>(() => createChainRun())
  const [take, setTake] = React.useState(0)

  React.useEffect(() => {
    setRun(createChainRun())
    const timers = UPDATES.map((update, index) =>
      setTimeout(
        () => setRun((current) => applyAcpUpdate(current, update, Date.now())),
        300 + index * 700
      )
    )
    timers.push(
      setTimeout(
        () =>
          setRun((current) =>
            applyAcpStopReason(current, "end_turn", Date.now())
          ),
        300 + UPDATES.length * 700
      )
    )
    return () => timers.forEach(clearTimeout)
  }, [take])

  const { pinned, answer, answering } = splitChainTurn(run)
  const isDone = run.status === "success"
  return (
    <div className="flex w-full max-w-lg flex-col items-start gap-3">
      <ChainOfThought className="w-full" run={run} />
      <ChainOfThoughtSteps className="w-full" steps={pinned} />
      {answering ? (
        <MessageResponse streaming={!isDone}>{answer}</MessageResponse>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        disabled={!isDone}
        onClick={() => setTake((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
