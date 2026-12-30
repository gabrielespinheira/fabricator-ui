// The session's conversation. Thread writes each reply as it works (what the
// agent says, a line per piece of work, then the answer), asks for approvals
// in place, and keeps what is happening now on one line over the composer.
// The native scroller is an inverted list that stays on the newest message
// while a reply grows.
import * as React from "react"
import { type StyleProp, View, type ViewStyle } from "react-native"

import { AGENT_SUGGESTIONS } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-commands"
import {
  type ChainChanges,
  getChainChanges,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import { AgentReview } from "@/registry/native/blocks/agent-01/components/agent-review"
import { Text } from "@/registry/native/ui/text"
import {
  Thread,
  type ThreadActivitySection,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/registry/native/ui/thread"

// The line is reserved from the start of a reply, so a plan that arrives
// doesn't move the composer.
const CHAIN = { expectWork: true }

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
  column,
  composerStyle,
  composer,
}: {
  controller: ThreadController
  /** Named in a new session's greeting. */
  repository: string
  /** The session opens on a prompt about to be sent, so nothing greets. */
  isOpening: boolean
  /** The goal and the commands left running, for the line over the composer. */
  activity: readonly ThreadActivitySection[]
  /** The reading column the transcript and the composer share. */
  column: { maxWidth: number; paddingHorizontal: number }
  /** The composer's room under it: the home indicator, or the keyboard. */
  composerStyle?: StyleProp<ViewStyle>
  composer: (thread: ThreadComposerProps) => React.ReactNode
}) {
  // Kept while the sheet closes, so it doesn't empty on its way out.
  const [review, setReview] = React.useState<ChainChanges>()
  const [isReviewing, setReviewing] = React.useState(false)

  return (
    <>
      <Thread
        controller={controller}
        chain={CHAIN}
        onReview={(message) => {
          if (message.role !== "assistant") return
          setReview(getChainChanges(message.run.steps))
          setReviewing(true)
        }}
        scrollPosition="end"
      >
        {/* Inverted, the list's top padding is the space under the last
            message and its bottom padding the space over the first. */}
        <ThreadViewport
          className="w-full self-center pt-(--density-gap-40) pb-(--density-gap-24)"
          contentContainerStyle={column}
        >
          {isOpening ? null : (
            <ThreadEmpty>
              <View className="w-full items-center gap-(--density-16) px-(--density-16)">
                <Text variant="h4" role="heading" className="text-center">
                  What should we work on in{" "}
                  <Text variant="h4" className="font-mono">
                    {repository}
                  </Text>
                  ?
                </Text>
                <ThreadSuggestions suggestions={AGENT_SUGGESTIONS} />
              </View>
            </ThreadEmpty>
          )}
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer
          activity={activity}
          className="w-full shrink-0 self-center pt-0"
          style={[column, composerStyle]}
        >
          <AgentThreadComposer>{composer}</AgentThreadComposer>
        </ThreadComposer>
      </Thread>
      {review ? (
        <AgentReview
          changes={review}
          isOpen={isReviewing}
          onOpenChange={setReviewing}
        />
      ) : null}
    </>
  )
}
