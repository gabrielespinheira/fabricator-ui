// The conversation: Thread draws the messages, a line per piece of a reply's
// work, its answer with the pages it cites, and keeps the composer docked
// under them, as on the website. The assistant adds two components of its own
// to a reply, each where it happened: the artifact it made, and a sign-in the
// reply waits on. The native scroller is an inverted list that stays on the
// newest message while a reply grows.
import * as React from "react"
import { TriangleAlertIcon } from "@fabricator-ui/icons-react-native"
import { type StyleProp, View, type ViewStyle } from "react-native"

import { type AssistantArtifact } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import {
  ARTIFACT_STEP,
  type AssistantSignIn,
  SIGN_IN_STEP,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { defineChatComponent } from "@/registry/bases/__base__/lib/chat-component-model"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import { AssistantArtifactCard } from "@/registry/native/blocks/assistant-01/components/assistant-artifact-card"
import { type AssistantColumnBox } from "@/registry/native/blocks/assistant-01/components/assistant-column"
import { Button } from "@/registry/native/ui/button"
import { type ChatComponentProps } from "@/registry/native/ui/chat-component"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadComposer,
  ThreadMessages,
  ThreadViewport,
  useThreadComposer,
  useThreadMessage,
} from "@/registry/native/ui/thread"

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
      <Text className="min-w-0 shrink text-foreground">
        {title} {detail}
      </Text>
      {controller.continue ? (
        // Touch puts it at the row's end, as the website's coarse pointer does.
        <Button
          variant="outline"
          size="sm"
          className="ms-auto shrink-0"
          loading={isConnecting}
          disabled={controller.status !== "ready"}
          onPress={() => controller.continue?.(message.id)}
        >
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
          className="w-full self-center pt-(--density-gap-40) pb-(--density-gap-24)"
          contentContainerStyle={column}
        >
          <ThreadMessages />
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
