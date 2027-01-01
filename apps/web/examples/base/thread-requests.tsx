"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainToolStep,
  getChainAnswerOutput,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadResponse } from "@/styles/base-fabricator/lib/thread-model"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
} from "@/styles/base-fabricator/ui/thread"

// What a coding agent really asks: three questions at once, a plan to go
// ahead with, a change to a file before it's made, and a command that leaves
// the sandbox, with its reason. From
// an empty field, ↵ goes to the request; Esc denies it.

type Request = Omit<ChainToolStep, "type" | "status"> &
  Partial<Pick<ChainToolStep, "status">>

const swatch = (background: string, panel: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="${background}"/><rect x="16" y="14" width="128" height="62" rx="8" fill="${panel}"/><rect x="28" y="28" width="60" height="8" rx="4" fill="${background}"/><rect x="28" y="44" width="92" height="6" rx="3" fill="${background}" opacity=".6"/></svg>`
  )}`

const REQUESTS: readonly Request[] = [
  {
    id: "ask",
    name: "AskUserQuestion",
    kind: "custom",
    canSkip: true,
    questions: [
      {
        header: "Storage",
        prompt: "Where should the drafts live?",
        options: [
          {
            id: "local",
            label: "On the device",
            description: "Works offline, stays on one device",
          },
          {
            id: "server",
            label: "On the server",
            description: "Follows the person across devices",
          },
        ],
      },
      {
        header: "Scope",
        prompt: "Which fields does a draft keep?",
        multiple: true,
        options: [
          { id: "text", label: "The text" },
          { id: "files", label: "Attached files" },
          { id: "model", label: "The model picked" },
        ],
      },
      {
        header: "Look",
        prompt: "How should a saved draft look?",
        options: [
          {
            id: "quiet",
            label: "Quiet",
            preview: { src: swatch("#e8e8ec", "#ffffff"), alt: "A light card" },
          },
          {
            id: "bold",
            label: "Bold",
            preview: {
              src: swatch("#26262b", "#5b5bd6"),
              alt: "A violet card",
            },
          },
        ],
      },
    ],
  },
  {
    id: "plan",
    name: "ExitPlanMode",
    kind: "custom",
    approval: "requested",
    request: {
      title: "Go ahead with this plan?",
      plan: "1. Add a `drafts` table with the text and its files\n2. Save half a second after the last key\n3. Put the draft back when the page opens\n\nNothing changes for a person who never leaves a draft.",
      scopes: [{ id: "edits", label: "Yes, and accept edits" }],
    },
  },
  {
    id: "edit",
    name: "Edit",
    kind: "edit",
    diffs: [
      {
        path: "src/composer/draft.ts",
        oldText:
          "export function saveDraft(text: string) {\n  sessionStorage.setItem(KEY, text)\n}",
        newText:
          "export async function saveDraft(text: string, files: File[]) {\n  await db.drafts.put({ text, files })\n}",
      },
    ],
    approval: "requested",
    request: { scopes: [{ id: "edits", label: "Every edit in this session" }] },
  },
  {
    id: "push",
    name: "Bash",
    kind: "terminal",
    input: { command: "bunx drizzle-kit push" },
    approval: "requested",
    request: {
      title: "Run outside the sandbox?",
      reason:
        "The migration needs the network, which the sandbox blocks. First time in this project.",
      risk: "medium",
      scopes: [
        { id: "session", label: "In this session" },
        { id: "project", label: "In this project" },
      ],
    },
  },
]

function describe(response: ThreadResponse) {
  if (response.type !== "approval") return "Answered"
  if (!response.approved) return "Denied"
  return response.scope ? `Allowed (${response.scope})` : "Allowed"
}

export function ThreadRequests() {
  const thread = useLocalThread({
    async run({ update, waitForResponse }) {
      const emit = (event: ChainEvent) =>
        update((run, now) => applyChainEvent(run, event, now))
      const said: string[] = []
      for (const request of REQUESTS) {
        const step: ChainToolStep = {
          ...request,
          type: "tool",
          status: "pending",
        }
        emit({ type: "step-start", step })
        const response = await waitForResponse(request.id)
        said.push(describe(response))
        emit({
          type: "step-end",
          id: request.id,
          ...(response.type === "answers"
            ? {
                output: getChainAnswerOutput(
                  step,
                  response.answers,
                  response.skipped
                ),
              }
            : {}),
        })
      }
      emit({
        type: "step-start",
        step: {
          id: "answer",
          type: "message",
          text: `Drafts are saved. What you told me: ${said.join(", ").toLowerCase()}.`,
          status: "success",
        },
      })
    },
  })

  return (
    <div className="h-[40rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread}>
        <ThreadViewport>
          <ThreadEmpty>
            <ThreadSuggestions suggestions={["Keep drafts in the composer"]} />
          </ThreadEmpty>
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer />
      </Thread>
    </div>
  )
}
