"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { Thread } from "@/styles/base-fabricator/ui/thread"

// A coding agent on a clock: it reads, searches, edits with a diff, asks to
// run the tests in the composer, streams their output, then answers.
type Update = (change: (run: ChainRun, now: number) => ChainRun) => void

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

const emit = (update: Update, event: ChainEvent) =>
  update((run, now) => applyChainEvent(run, event, now))

const OUTPUT = [
  "$ bun test chat-input",
  "✓ sends on Enter [14ms]",
  "✓ keeps the draft while uploading [22ms]",
  "✓ restores the draft after a failed upload [31ms]",
  " 12 pass",
  " 0 fail",
]

const ANSWER =
  "Fixed. The composer now keeps the draft until the upload succeeds and puts it back when it fails. The new test covers it, and all 12 input tests pass."

export function ThreadAgent() {
  const thread = useLocalThread({
    async run({ update, signal, waitForResponse }) {
      await wait(500, signal)
      for (const [id, path] of [
        ["read-1", "registry/ui/chat-input.tsx"],
        ["read-2", "lib/chat-input-model.ts"],
      ] as const) {
        emit(update, {
          type: "step-start",
          step: {
            id,
            type: "tool",
            name: "Read",
            kind: "read",
            input: { file_path: path },
          },
        })
        await wait(700, signal)
        emit(update, { type: "step-end", id })
      }
      emit(update, {
        type: "step-start",
        step: {
          id: "grep",
          type: "tool",
          name: "Grep",
          kind: "search",
          input: { pattern: "setDraft(" },
        },
      })
      await wait(600, signal)
      emit(update, { type: "step-end", id: "grep" })
      emit(update, {
        type: "step-start",
        step: {
          id: "edit",
          type: "tool",
          name: "Edit",
          kind: "edit",
          input: { file_path: "registry/ui/chat-input.tsx" },
          diffs: [
            {
              path: "registry/ui/chat-input.tsx",
              oldText: 'setDraft("")\nawait onUpload(files)',
              newText:
                "const kept = draft\ntry {\n  await onUpload(files)\n} catch {\n  setDraft(kept)\n}",
            },
          ],
        },
      })
      await wait(900, signal)
      emit(update, { type: "step-end", id: "edit" })
      emit(update, {
        type: "step-start",
        step: {
          id: "test",
          type: "tool",
          name: "Bash",
          kind: "terminal",
          input: { command: "bun test chat-input" },
          approval: "requested",
          status: "pending",
        },
      })
      const response = await waitForResponse("test")
      if (response.type === "approval" && !response.approved) {
        emit(update, {
          type: "step-start",
          step: {
            id: "answer",
            type: "message",
            text: "I left the tests for you to run. The fix is in chat-input.tsx.",
          },
        })
        return
      }
      for (const line of OUTPUT) {
        await wait(350, signal)
        emit(update, { type: "step-delta", id: "test", output: `${line}\n` })
      }
      emit(update, { type: "step-end", id: "test" })
      emit(update, {
        type: "step-start",
        step: { id: "answer", type: "message", text: "" },
      })
      for (const word of ANSWER.match(/\S+\s*/g) ?? []) {
        await wait(30, signal)
        emit(update, { type: "step-delta", id: "answer", text: word })
      }
      emit(update, { type: "step-end", id: "answer" })
    },
  })

  return (
    <div className="h-[40rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} />
    </div>
  )
}
