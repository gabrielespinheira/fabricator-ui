"use client"

import * as React from "react"

import {
  type AgentTestSuite,
  TEST_RESULTS_STEP,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-script"
import { defineChatComponent } from "@/registry/bases/__base__/lib/chat-component-model"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import { type ChatComponentProps } from "@/registry/bases/__base__/ui/chat-component"
import { TestResults } from "@/registry/bases/__base__/ui/test-results"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/registry/bases/__base__/ui/thread"

// The session's conversation. Thread draws each reply's chain (the plan,
// reads, the diff, terminal output, the sub-agent on its own rail) and its
// answer, asks for approvals in the composer's place and queues what the
// person sends while the agent works. The block adds one step of its own:
// the test run's results, on the chain's rail.

type TestRun = { suites?: AgentTestSuite[]; duration?: number }

const testResults = defineChatComponent({
  name: TEST_RESULTS_STEP,
  title: "Test results",
  // The card carries the counts, so its line on the rail is just the name.
  placement: "step",
})

function AgentTestResults({ input, status }: ChatComponentProps) {
  const { suites = [], duration } = input as TestRun
  const isRunning = status === "running" || status === "pending"
  const current = suites
    .flatMap((suite) => suite.tests)
    .find((test) => test.status === "running")
  return (
    <TestResults
      suites={suites}
      status={isRunning ? "running" : "complete"}
      duration={duration}
      currentTest={current?.name}
      collapseOnComplete={false}
    />
  )
}

const COMPONENTS = [testResults.render(AgentTestResults)]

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
  trays,
  composer,
}: {
  controller: ThreadController
  /** Named in a new session's greeting. */
  repository: string
  /** The session opens on a prompt about to be sent, so nothing greets. */
  isOpening: boolean
  /** The goal and background task trays, furthest back first. */
  trays: React.ReactNode
  composer: (thread: ThreadComposerProps) => React.ReactNode
}) {
  return (
    <Thread
      controller={controller}
      components={COMPONENTS}
      scrollPosition="end"
      className="[--thread-surface:var(--color-background)]"
    >
      <ThreadViewport className="max-w-(--agent-column) gap-(--density-gap-24) px-(--agent-gutter) pt-(--density-gap-24)">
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
        trays={trays}
        className="max-w-(--agent-column) px-(--agent-gutter)"
      >
        <AgentThreadComposer>{composer}</AgentThreadComposer>
      </ThreadComposer>
    </Thread>
  )
}
