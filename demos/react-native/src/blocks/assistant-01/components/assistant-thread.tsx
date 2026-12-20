// The conversation: Thread draws the messages, each reply's chain of tool
// calls and its answer, and keeps the composer docked under them, as on the
// website. The assistant adds two components of its own to a reply: the
// artifact it made, under the answer, and a sign-in the reply waits on, above
// it. The native scroller is an inverted list that stays on the newest
// message while a reply grows.
import * as React from "react"
import {
  CircleAlertIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"
import { View, type StyleProp, type ViewStyle } from "react-native"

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
import { Alert, AlertAction, AlertTitle } from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/registry/native/ui/chain-of-thought"
import { type ChatComponentProps } from "@/registry/native/ui/chat-component"
import { MessageResponse } from "@/registry/native/ui/message-response"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadAssistantMessage,
  ThreadComposer,
  ThreadMessages,
  ThreadUserMessage,
  ThreadViewport,
  useThreadComposer,
  useThreadMessage,
} from "@/registry/native/ui/thread"

import { AssistantArtifactCard } from "./assistant-artifact-card"
import { type AssistantColumnBox } from "./assistant-column"
import { AssistantSources } from "./assistant-sources"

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
    <View
      data-slot="assistant-sign-in"
      className="flex-row items-center gap-(--density-8)"
    >
      <TextStyle className="text-warning-text">
        <View
          aria-hidden
          className="size-(--density-icon-16) shrink-0 items-center justify-center"
        >
          <TriangleAlertIcon />
        </View>
      </TextStyle>
      <View
        accessible
        className="min-w-0 shrink flex-row flex-wrap gap-x-(--density-8)"
      >
        <Text className="text-foreground">{title}</Text>
        <Text tone="warning">{detail}</Text>
      </View>
      {controller.continue ? (
        // Touch puts it at the row's end, as the website's coarse pointer does.
        <Button
          variant="outline"
          size="sm"
          className="ms-auto shrink-0"
          disabled={isConnecting || controller.status !== "ready"}
          onPress={() => controller.continue?.(message.id)}
        >
          {isConnecting ? <Spinner /> : null}
          Connect {service}
        </Button>
      ) : null}
    </View>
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
  const signIns = turn.pinned.filter(isSignIn)
  const others = turn.pinned.filter((step) => !isSignIn(step))
  const sources = isLive ? [] : getAssistantSources(message)
  return (
    <>
      <ChainOfThought run={run} onRetry={retry} />
      {signIns.length > 0 ? (
        <ChainOfThoughtSteps steps={signIns} className="cn-thread-pinned" />
      ) : null}
      {turn.answer ? (
        <MessageResponse
          streaming={isLive && turn.answering}
          className="cn-thread-answer"
        >
          {turn.answer}
        </MessageResponse>
      ) : null}
      {others.length > 0 ? (
        <ChainOfThoughtSteps steps={others} className="mt-(--density-12)" />
      ) : null}
      {run.status === "error" ? (
        <Alert variant="error" className="mt-(--density-12)">
          <CircleAlertIcon />
          <AlertTitle>
            {run.error?.message ?? "Something went wrong."}
          </AlertTitle>
          {retry ? (
            <AlertAction>
              <Button variant="outline" size="sm" onPress={retry}>
                Retry
              </Button>
            </AlertAction>
          ) : null}
        </Alert>
      ) : null}
      {sources.length > 0 ? (
        <View className="-ms-(--density-6) mt-(--density-8) flex-row">
          <AssistantSources sources={sources} />
        </View>
      ) : null}
    </>
  )
}

// Rows are memoized by this function, so it lives outside the screen.
function renderMessage(message: ThreadMessage) {
  if (message.role === "user") return <ThreadUserMessage />
  return (
    <ThreadAssistantMessage>
      <AssistantReply />
    </ThreadAssistantMessage>
  )
}

export type AssistantThreadComposerProps = ReturnType<typeof useThreadComposer>

/** The thread's status, stop, queue and recall, for the block's composer. */
function AssistantThreadComposer({
  children,
}: {
  children: (composer: AssistantThreadComposerProps) => React.ReactNode
}) {
  return children(useThreadComposer())
}

export function AssistantThread({
  controller,
  column,
  composerStyle,
  composer,
  onOpenArtifact,
}: {
  controller: ThreadController
  /** The reading column the transcript and the composer share. */
  column: AssistantColumnBox
  /** The composer's room under it: the home indicator, or the keyboard. */
  composerStyle?: StyleProp<ViewStyle>
  /** The composer, from the thread's state. */
  composer: (thread: AssistantThreadComposerProps) => React.ReactNode
  onOpenArtifact: (artifactId: string) => void
}) {
  const value = React.useMemo(() => ({ onOpenArtifact }), [onOpenArtifact])
  return (
    <AssistantThreadContext value={value}>
      {/* The inverted list opens on the newest message. */}
      <Thread
        controller={controller}
        components={COMPONENTS}
        scrollPosition="end"
      >
        {/* Inverted, the list's top padding is the space under the last
            message and its bottom padding the space over the first. */}
        <ThreadViewport
          className="w-full gap-(--density-24) self-center pt-(--density-40) pb-(--density-24)"
          contentContainerStyle={column}
        >
          <ThreadMessages>{renderMessage}</ThreadMessages>
        </ThreadViewport>
        <ThreadComposer
          className="w-full shrink-0 self-center pt-0"
          style={[column, composerStyle]}
        >
          <AssistantThreadComposer>{composer}</AssistantThreadComposer>
        </ThreadComposer>
      </Thread>
    </AssistantThreadContext>
  )
}
