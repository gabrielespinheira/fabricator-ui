"use client"

import * as React from "react"

import { AgentReview } from "@/registry/bases/__base__/blocks/agent-01/components/agent-review"
import {
  type ChainChanges,
  getChainChanges,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import {
  Thread,
  type ThreadActivitySection,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/registry/bases/__base__/ui/thread"

// The session's conversation. Thread writes each reply as it works (what the
// agent says, a line per piece of work, then the answer), asks for approvals
// in place, and keeps what is happening now on one line over the composer.

// The line is reserved from the start of a reply, so a plan that arrives
// doesn't move the composer.
const CHAIN = { expectWork: true }

const SUGGESTIONS = [
  "Drafts vanish when a file upload fails. Fix it and add a test.",
  "Find what slowed the nightly build",
  "Write tests for the upload retry",
]

type ThreadComposerProps = ReturnType<typeof useThreadComposer>

/** The thread's status, stop, queue and recall, for the block's composer. */
function AgentThreadComposer({
  children,
}: {
  children: (composer: ThreadComposerProps) => React.ReactNode
}) {
  return children(useThreadComposer())
}

export function AgentThread({
  controller,
  repository,
  isOpening,
  activity,
  composer,
}: {
  controller: ThreadController
  /** Named in a new session's greeting. */
  repository: string
  /** The session opens on a prompt about to be sent, so nothing greets. */
  isOpening: boolean
  /** The goal and the commands left running, for the line over the composer. */
  activity: readonly ThreadActivitySection[]
  composer: (thread: ThreadComposerProps) => React.ReactNode
}) {
  // Kept while the sheet closes, so it doesn't empty on its way out.
  const [review, setReview] = React.useState<ChainChanges>()
  const [isReviewing, setReviewing] = React.useState(false)

  return (
    <Thread
      controller={controller}
      chain={CHAIN}
      onReview={(message) => {
        if (message.role !== "assistant") return
        setReview(getChainChanges(message.run.steps))
        setReviewing(true)
      }}
      scrollPosition="end"
      className="[--thread-surface:var(--color-background)]"
    >
      <ThreadViewport className="max-w-(--agent-column) px-(--agent-gutter) pt-(--density-gap-24)">
        {isOpening ? null : (
          <ThreadEmpty>
            <h2 className="text-center font-heading text-(length:--type-h4-size) leading-(--type-h4-leading) weight-semibold">
              What should we work on in{" "}
              <span className="font-mono">{repository}</span>?
            </h2>
            <ThreadSuggestions suggestions={SUGGESTIONS} />
          </ThreadEmpty>
        )}
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer
        activity={activity}
        className="max-w-(--agent-column) px-(--agent-gutter)"
      >
        <AgentThreadComposer>{composer}</AgentThreadComposer>
      </ThreadComposer>
      {review ? (
        <AgentReview
          changes={review}
          isOpen={isReviewing}
          onOpenChange={setReviewing}
        />
      ) : null}
    </Thread>
  )
}
