"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadAuthor } from "@/styles/base-fabricator/lib/thread-model"
import { BotFace } from "@/styles/base-fabricator/ui/bot-face"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/styles/base-fabricator/ui/chat-input"
import {
  Thread,
  ThreadComposer,
  ThreadMessages,
  ThreadViewport,
  useThread,
  useThreadComposer,
} from "@/styles/base-fabricator/ui/thread"

// Two agents in one chat. Each reply names its author; `@Scout` goes to
// Scout and anything else to Builder. Above the composer, each agent's Bot
// Face shows what it's doing, and the presence line says it in words.

const SCOUT = {
  id: "scout",
  name: "Scout",
  color: "teal" as const,
} satisfies ThreadAuthor
const BUILDER = {
  id: "builder",
  name: "Builder",
  color: "violet" as const,
} satisfies ThreadAuthor
const AGENTS = [SCOUT, BUILDER] as const

const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

function Presence() {
  const { presence } = useThread()
  return (
    <div className="mb-2 flex items-center gap-(--density-gap-12) px-1">
      <div className="flex gap-(--density-gap-4)">
        {AGENTS.map((agent) => {
          const live = presence.agents.find(
            (entry) => entry.author?.id === agent.id
          )
          return (
            <BotFace
              key={agent.id}
              size="sm"
              color={agent.color}
              state={live?.state ?? "idle"}
              followPointer={false}
              aria-label={live?.words ?? `${agent.name} is idle`}
            />
          )
        })}
      </div>
      <p
        role="status"
        className="min-w-0 truncate text-(length:--type-sm-size) text-muted-foreground"
      >
        {presence.words || "Scout and Builder are here"}
      </p>
    </div>
  )
}

function GroupComposer() {
  const composer = useThreadComposer()
  return (
    <ThreadComposer>
      <Presence />
      <ChatInput {...composer}>
        <ChatInputTextarea
          aria-label="Message"
          placeholder="Message Builder, or @Scout to search"
        />
        <ChatInputFooter>
          <ChatInputTools />
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    </ThreadComposer>
  )
}

export function ThreadGroup() {
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "@Scout where do uploads retry?",
        },
        {
          id: "a1",
          role: "assistant",
          author: SCOUT,
          run: answered(
            "In `upload.ts:42`, three tries with a fixed one-second wait."
          ),
        },
        {
          id: "q2",
          role: "user",
          status: "sent",
          text: "Make it back off exponentially.",
        },
        {
          id: "a2",
          role: "assistant",
          author: BUILDER,
          run: answered("Done: 1s, 2s, then 4s, with jitter. The tests pass."),
        },
      ],
    },
    author: (input) => (/(^|\s)@scout\b/i.test(input.text) ? SCOUT : BUILDER),
    async run({ reply, update, signal }) {
      const emit = (event: ChainEvent) =>
        update((run, now) => applyChainEvent(run, event, now))
      const isScout = reply.author?.id === SCOUT.id
      await wait(500, signal)
      emit({
        type: "step-start",
        step: isScout
          ? {
              id: "search",
              type: "tool",
              name: "Grep",
              kind: "search",
              input: { pattern: "retry" },
            }
          : {
              id: "edit",
              type: "tool",
              name: "Edit",
              kind: "edit",
              input: { file_path: "lib/upload.ts" },
            },
      })
      await wait(1400, signal)
      emit({ type: "step-end", id: isScout ? "search" : "edit" })
      emit({
        type: "step-start",
        step: { id: "answer", type: "message", text: "" },
      })
      const text = isScout
        ? "Retries also run in `sync.ts:88`, with the same fixed wait."
        : "Updated `sync.ts` to share the same backoff."
      for (const word of text.match(/\S+\s*/g) ?? []) {
        await wait(60, signal)
        emit({ type: "step-delta", id: "answer", text: word })
      }
      emit({ type: "step-end", id: "answer" })
    },
  })

  return (
    <div className="h-[34rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread}>
        <ThreadViewport>
          <ThreadMessages />
        </ThreadViewport>
        <GroupComposer />
      </Thread>
    </div>
  )
}
