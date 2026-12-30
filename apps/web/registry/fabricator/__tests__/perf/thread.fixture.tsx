import * as React from "react"

import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainRun,
  createChainRun,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import type {
  ThreadMessage,
  ThreadMessageInit,
} from "@/registry/bases/__base__/lib/thread-model"
import {
  Thread,
  ThreadAssistantMessage,
  ThreadComposer,
  ThreadMessages,
  ThreadSystemMessage,
  ThreadUserMessage,
  ThreadViewport,
} from "@/registry/bases/__base__/ui/thread"

import { mountFixture } from "./mount"

// 1,000 turns: a question, then a reply that read, searched and ran a command
// before it answered, its chain folded. Then a new reply streams at 60
// tokens a second while the person types the next question. The same again
// with a reply that has worked for hours, 2,000 steps, before it answers.
const TURNS = 1000
const STEPS = 2000
// Longer than the typing, so every key lands while the reply streams.
const TOKENS = 600

function turn(index: number): ThreadMessageInit[] {
  const at = index * 60_000
  return [
    {
      id: `turn-${index}-question`,
      role: "user",
      status: "sent",
      text: `Why does upload ${index} retry only once?`,
    },
    {
      id: `turn-${index}-reply`,
      role: "assistant",
      run: createChainRun({
        status: "success",
        startedAt: at,
        endedAt: at + 9_000,
        steps: [
          {
            id: `turn-${index}-think`,
            type: "reasoning",
            status: "success",
            visibility: "full",
            text: "Find the retry, then the setting that caps it.",
            startedAt: at,
            endedAt: at + 2_000,
          },
          {
            id: `turn-${index}-read`,
            type: "tool",
            name: "Read",
            kind: "read",
            status: "success",
            locations: [`src/upload-${index}.ts`],
            startedAt: at + 2_000,
            endedAt: at + 3_000,
          },
          {
            id: `turn-${index}-grep`,
            type: "tool",
            name: "Grep",
            kind: "search",
            status: "success",
            input: { pattern: "maxRetries" },
            output: `src/config.ts:${index + 3}: maxRetries: 1`,
            startedAt: at + 3_000,
            endedAt: at + 4_000,
          },
          {
            id: `turn-${index}-test`,
            type: "tool",
            name: "Bash",
            kind: "terminal",
            status: "success",
            input: { command: "bun test upload" },
            output: "12 pass\n0 fail",
            startedAt: at + 4_000,
            endedAt: at + 7_000,
          },
          {
            id: `turn-${index}-answer`,
            type: "message",
            status: "success",
            text: `Upload ${index} retries once because \`maxRetries\` is **1** in \`src/config.ts\`. Raise it, and add backoff so the retries don't land together.`,
            startedAt: at + 7_000,
            endedAt: at + 9_000,
          },
        ],
      }),
    },
  ]
}

const HISTORY = Array.from({ length: TURNS }, (_, index) => turn(index)).flat()

// Each row draws inside a Profiler named for its message, so the bench can
// count renders of the turns before the one streaming.
function countRow(id: string) {
  const renders = (window.__perf.rowRenders ??= {}) as Record<string, number>
  renders[id] = (renders[id] ?? 0) + 1
}

function renderRow(message: ThreadMessage) {
  return (
    <React.Profiler id={message.id} onRender={countRow}>
      {message.role === "user" ? (
        <ThreadUserMessage />
      ) : message.role === "assistant" ? (
        <ThreadAssistantMessage />
      ) : (
        <ThreadSystemMessage />
      )}
    </React.Profiler>
  )
}

function streamAnswer(
  update: (change: (run: ChainRun, now: number) => ChainRun) => void,
  signal: AbortSignal,
  steps: ChainRun["steps"]
) {
  if (steps.length > 0) update((run) => ({ ...run, steps }))
  update((run, now) =>
    applyChainEvent(
      run,
      { type: "step-start", step: { id: "answer", type: "message", text: "" } },
      now
    )
  )
  return new Promise<void>((resolve) => {
    let sent = 0
    const timer = setInterval(() => {
      if (signal.aborted || sent >= TOKENS) {
        clearInterval(timer)
        update((run, now) =>
          applyChainEvent(run, { type: "step-end", id: "answer" }, now)
        )
        window.__perf.streamed = true
        resolve()
        return
      }
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-delta",
            id: "answer",
            text: sent % 40 === 39 ? "word.\n\n" : `word${sent} `,
          },
          now
        )
      )
      sent += 1
    }, 1000 / 60)
  })
}

const LONG_RUN: ChainRun["steps"] = Array.from({ length: STEPS }, (_, index) =>
  index % 20 === 0
    ? {
        id: `step-${index}`,
        type: "message",
        status: "success",
        text: `Part ${index / 20} is next.`,
        startedAt: index * 1_000,
        endedAt: index * 1_000 + 900,
      }
    : {
        id: `step-${index}`,
        type: "tool",
        name: index % 2 ? "Read" : "Grep",
        kind: index % 2 ? "read" : "search",
        status: "success",
        input: index % 2 ? undefined : { pattern: `retry${index}` },
        locations: index % 2 ? [`src/upload-${index}.ts`] : undefined,
        startedAt: index * 1_000,
        endedAt: index * 1_000 + 900,
      }
)

const NO_STEPS: ChainRun["steps"] = []

function Chat({
  history,
  steps = NO_STEPS,
}: {
  history: readonly ThreadMessageInit[]
  steps?: ChainRun["steps"]
}) {
  const thread = useLocalThread({
    initial: { messages: history },
    run: ({ update, signal }) => streamAnswer(update, signal, steps),
  })
  return (
    <div className="h-[900px] w-full max-w-3xl">
      <Thread controller={thread}>
        <ThreadViewport>
          <ThreadMessages>{renderRow}</ThreadMessages>
        </ThreadViewport>
        <ThreadComposer />
      </Thread>
    </div>
  )
}

mountFixture({
  empty: () => <Chat history={[]} />,
  long: () => <Chat history={HISTORY} />,
  steps: () => <Chat history={[]} steps={LONG_RUN} />,
})
