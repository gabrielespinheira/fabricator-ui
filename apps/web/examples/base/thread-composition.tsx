"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import { applyChainEvent } from "@/styles/base-fabricator/lib/chain-of-thought-model"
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
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestion,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/styles/base-fabricator/ui/thread"

// A copilot in a side panel, composed by hand: the small reading size, the
// panel's own surface under the composer's fade, a greeting docked at the
// bottom with starters that fill the draft, and the app's own composer.

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

function PanelComposer() {
  const composer = useThreadComposer()
  return (
    <ThreadComposer>
      <ChatInput {...composer}>
        <ChatInputTextarea
          aria-label="Ask about this invoice"
          placeholder="Ask about this invoice"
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

export function ThreadComposition() {
  const thread = useLocalThread({
    async run({ update, signal }) {
      await wait(500, signal)
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: { id: "answer", type: "message", text: "" },
          },
          now
        )
      )
      const text =
        "Invoice INV-2041 is 12 days overdue. Acme usually pays within a week of a reminder, so send one today and offer the card link."
      for (const word of text.match(/\S+\s*/g) ?? []) {
        await wait(35, signal)
        update((run, now) =>
          applyChainEvent(
            run,
            { type: "step-delta", id: "answer", text: word },
            now
          )
        )
      }
      update((run, now) =>
        applyChainEvent(run, { type: "step-end", id: "answer" }, now)
      )
    },
  })

  return (
    <div className="flex h-[32rem] w-full max-w-sm flex-col overflow-hidden rounded-(--radius-surface) border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h3 className="text-(length:--type-sm-size) font-medium">Copilot</h3>
      </header>
      <Thread
        controller={thread}
        size="sm"
        className="min-h-0 flex-1 [--thread-surface:var(--color-card)]"
      >
        <ThreadViewport>
          <ThreadEmpty placement="bottom" className="items-start text-start">
            <p className="text-(length:--type-sm-size) text-muted-foreground">
              Ask about INV-2041 for Acme Corp.
            </p>
            <ThreadSuggestions className="justify-start">
              <ThreadSuggestion prompt="Why is this invoice overdue?" />
              <ThreadSuggestion prompt="Draft a reminder to Acme" fill>
                Draft a reminder…
              </ThreadSuggestion>
            </ThreadSuggestions>
          </ThreadEmpty>
          <ThreadMessages />
        </ThreadViewport>
        <PanelComposer />
      </Thread>
    </div>
  )
}
