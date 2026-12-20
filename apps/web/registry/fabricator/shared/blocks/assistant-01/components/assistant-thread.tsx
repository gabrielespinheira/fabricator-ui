"use client"

import * as React from "react"

import { AssistantArtifactCard } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-artifact-card"
import { AssistantSources } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-sources"
import { type AssistantArtifact } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import {
  ARTIFACT_STEP,
  getAssistantSources,
  SIGN_IN_STEP,
  type AssistantSignIn,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { isChainRunLive } from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { defineChatComponent } from "@/registry/bases/__base__/lib/chat-component-model"
import {
  type ThreadController,
  type ThreadMessage,
} from "@/registry/bases/__base__/lib/thread-model"
import {
  Alert,
  AlertAction,
  AlertTitle,
} from "@/registry/bases/__base__/ui/alert"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/registry/bases/__base__/ui/chain-of-thought"
import { type ChatComponentProps } from "@/registry/bases/__base__/ui/chat-component"
import { MessageResponse } from "@/registry/bases/__base__/ui/message-response"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import {
  Thread,
  ThreadAssistantMessage,
  ThreadComposer,
  ThreadMessages,
  ThreadUserMessage,
  ThreadViewport,
  useThreadComposer,
  useThreadMessage,
} from "@/registry/bases/__base__/ui/thread"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The conversation: Thread draws the messages, each reply's chain of tool
// calls and its answer, and keeps the composer docked under them. The
// assistant adds two components of its own to a reply: the artifact it made,
// under the answer, and a sign-in the reply waits on, above it.

const artifact = defineChatComponent({
  name: ARTIFACT_STEP,
  title: "Artifact",
  text: ({ input }) => (input.title as string | undefined) ?? "Artifact",
})

const signIn = defineChatComponent({
  name: SIGN_IN_STEP,
  title: "Sign-in",
  text: ({ input }) =>
    `${(input.title as string | undefined) ?? "A source"} needs a sign-in`,
})

const AssistantThreadContext = React.createContext<{
  onOpenArtifact: (artifactId: string) => void
} | null>(null)

function AssistantArtifactComponent({ input }: ChatComponentProps) {
  const context = React.use(AssistantThreadContext)
  const data = input as unknown as AssistantArtifact
  return (
    <AssistantArtifactCard
      artifact={data}
      onOpen={() => context?.onOpenArtifact(data.id)}
    />
  )
}

/** What the reply couldn't open, and the button that connects it. */
function AssistantSignInComponent({ input, status }: ChatComponentProps) {
  const { message, controller } = useThreadMessage()
  const { service, title, detail } = input as unknown as AssistantSignIn
  if (status === "success") return null
  const isConnecting = status === "running"
  return (
    <div
      data-slot="assistant-sign-in"
      className="flex items-center gap-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading)"
    >
      <span className="flex size-(--density-icon-16) shrink-0 items-center justify-center [&_svg:not([class*='size-'])]:size-(--density-icon-16)">
        <IconPlaceholder
          lucide="TriangleAlertIcon"
          tabler="IconAlertTriangle"
          hugeicons="Alert02Icon"
          phosphor="WarningIcon"
          remixicon="RiAlertLine"
          className="text-warning-text"
        />
      </span>
      <span className="flex min-w-0 flex-wrap gap-x-(--density-8)">
        <span className="text-foreground">{title}</span>
        <span className="text-warning-text">{detail}</span>
      </span>
      {controller.continue && (
        <Button
          variant="outline"
          size="sm"
          className="ms-(--density-4) shrink-0 pointer-coarse:ms-auto pointer-coarse:min-h-11"
          disabled={isConnecting || controller.status !== "ready"}
          onClick={() => controller.continue?.(message.id)}
        >
          {isConnecting && <Spinner data-icon="inline-start" />}
          Connect {service}
        </Button>
      )}
    </div>
  )
}

const COMPONENTS = [
  artifact.render(AssistantArtifactComponent),
  signIn.render(AssistantSignInComponent),
]

const isSignIn = (step: { type: string; name?: string }) =>
  step.type === "data" && step.name === SIGN_IN_STEP

/**
 * A reply's body, in the order the assistant reads: the work, what it's
 * waiting on, the answer, the artifact, then the pages it used. Thread adds
 * copy, retry, feedback and the versions under it.
 */
function AssistantReply() {
  const { message, turn, controller } = useThreadMessage()
  if (message.role !== "assistant" || !turn) return null
  const { run } = message
  const isLive = isChainRunLive(run.status)
  const retry = controller.retry
    ? () => controller.retry?.(message.id)
    : undefined
  return (
    <>
      <ChainOfThought run={run} onRetry={retry} />
      <ChainOfThoughtSteps
        steps={turn.pinned.filter(isSignIn)}
        className="cn-thread-pinned"
      />
      {turn.answer && (
        <MessageResponse
          streaming={isLive && turn.answering}
          className="cn-thread-answer"
        >
          {turn.answer}
        </MessageResponse>
      )}
      <ChainOfThoughtSteps
        steps={turn.pinned.filter((step) => !isSignIn(step))}
        className="mt-(--density-12)"
      />
      {run.status === "error" && (
        <Alert variant="error" className="mt-(--density-12)">
          <IconPlaceholder
            lucide="CircleAlertIcon"
            tabler="IconAlertCircle"
            hugeicons="AlertCircleIcon"
            phosphor="WarningCircleIcon"
            remixicon="RiErrorWarningLine"
          />
          <AlertTitle>
            {run.error?.message ?? "Something went wrong."}
          </AlertTitle>
          {retry && (
            <AlertAction>
              <Button variant="outline" size="sm" onClick={retry}>
                Retry
              </Button>
            </AlertAction>
          )}
        </Alert>
      )}
      {!isLive && (
        <div className="-ms-(--density-6) mt-(--density-8) flex empty:hidden">
          <AssistantSources sources={getAssistantSources(message)} />
        </div>
      )}
    </>
  )
}

// Rows are memoized by this function, so it lives outside the page.
function renderMessage(message: ThreadMessage) {
  if (message.role === "user") return <ThreadUserMessage />
  return (
    <ThreadAssistantMessage>
      <AssistantReply />
    </ThreadAssistantMessage>
  )
}

type ThreadComposerProps = ReturnType<typeof useThreadComposer>

/** The thread's status, stop, queue and recall, for the block's composer. */
function AssistantThreadComposer({
  children,
}: {
  children: (composer: ThreadComposerProps) => React.ReactNode
}) {
  return children(useThreadComposer())
}

export function AssistantThread({
  controller,
  composer,
  onOpenArtifact,
}: {
  controller: ThreadController
  /** The composer, from the thread's state. */
  composer: (thread: ThreadComposerProps) => React.ReactNode
  onOpenArtifact: (artifactId: string) => void
}) {
  const value = React.useMemo(() => ({ onOpenArtifact }), [onOpenArtifact])
  return (
    <AssistantThreadContext value={value}>
      <Thread
        controller={controller}
        components={COMPONENTS}
        className="[--thread-surface:var(--color-background)]"
      >
        <ThreadViewport className="max-w-(--assistant-column) gap-(--density-24) px-(--assistant-gutter) pt-(--density-24)">
          <ThreadMessages>{renderMessage}</ThreadMessages>
        </ThreadViewport>
        <ThreadComposer className="max-w-(--assistant-column) px-(--assistant-gutter)">
          <AssistantThreadComposer>{composer}</AssistantThreadComposer>
        </ThreadComposer>
      </Thread>
    </AssistantThreadContext>
  )
}
