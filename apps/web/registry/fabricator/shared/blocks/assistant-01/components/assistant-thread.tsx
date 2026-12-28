"use client"

import * as React from "react"

import { AssistantArtifactCard } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-artifact-card"
import { type AssistantArtifact } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import {
  ARTIFACT_STEP,
  type AssistantSignIn,
  SIGN_IN_STEP,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { defineChatComponent } from "@/registry/bases/__base__/lib/chat-component-model"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { type ChatComponentProps } from "@/registry/bases/__base__/ui/chat-component"
import {
  Thread,
  ThreadComposer,
  ThreadMessages,
  ThreadViewport,
  useThreadComposer,
  useThreadMessage,
} from "@/registry/bases/__base__/ui/thread"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The conversation: Thread draws the messages, a line per piece of a reply's
// work, its answer with the pages it cites, and keeps the composer docked
// under them. The assistant adds two components of its own to a reply, each
// where it happened: the artifact it made, and a sign-in the reply waits on.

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
      <span className="min-w-0 text-foreground">
        {title} {detail}
      </span>
      {controller.continue && (
        <Button
          variant="outline"
          size="sm"
          className="ms-(--density-4) shrink-0 pointer-coarse:ms-auto pointer-coarse:min-h-11"
          loading={isConnecting}
          disabled={controller.status !== "ready"}
          onClick={() => controller.continue?.(message.id)}
        >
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
        <ThreadViewport className="max-w-(--assistant-column) px-(--assistant-gutter) pt-(--density-gap-24)">
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer className="max-w-(--assistant-column) px-(--assistant-gutter)">
          <AssistantThreadComposer>{composer}</AssistantThreadComposer>
        </ThreadComposer>
      </Thread>
    </AssistantThreadContext>
  )
}
