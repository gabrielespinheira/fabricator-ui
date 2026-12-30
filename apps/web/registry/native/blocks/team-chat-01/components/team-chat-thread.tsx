import { cn } from "cn"
import { View } from "react-native"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"

import {
  TeamChatProvider,
  useTeamChatContext,
} from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  findMessage,
  getRoomName,
  getTranscriptRows,
  type ThreadRef,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatComposer } from "@/registry/native/blocks/team-chat-01/components/team-chat-composer"
import { TeamChatMessage } from "@/registry/native/blocks/team-chat-01/components/team-chat-message"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { Marker, MarkerContent } from "@/registry/native/ui/marker"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/registry/native/ui/message-scroller"

export const THREAD_PANEL = "thread"

function Thread({ thread }: { thread: ThreadRef | undefined }) {
  const { state, openRoom } = useTeamChatContext()
  const { isFloating } = useShellPanel(THREAD_PANEL)
  const room = state.rooms.find(({ id }) => id === thread?.roomId)
  const root = findMessage(room, thread?.messageId)
  if (!room || !root) return <View className="flex-1" />
  const replies = root.replies ?? []
  const rows = getTranscriptRows(replies, {
    now: SAMPLE_NOW,
    timeFormat: SAMPLE_TIME_FORMAT,
  })
  return (
    <>
      <AppShellPanelHeader>
        <View className="min-w-0 flex-1 flex-row items-center gap-(--density-4)">
          <AppShellPanelTitle className="flex-none">Thread</AppShellPanelTitle>
          <Button
            variant="ghost"
            size="xs"
            hitSlop={8}
            className="min-w-0 shrink"
            onPress={() => openRoom(room.id, root.id)}
          >
            {getRoomName(room)}
          </Button>
        </View>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      {/* A sheet makes room for the keyboard itself. */}
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        enabled={!isFloating}
        style={{ flex: 1, minHeight: 0 }}
      >
        <MessageScrollerProvider
          key={root.id}
          autoScroll
          defaultScrollPosition="end"
        >
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport
              aria-label="Thread"
              className={cn(isFloating && "bg-transparent")}
            >
              <MessageScrollerContent className="gap-0 pt-(--density-8)">
                <MessageScrollerItem key={root.id} messageId={root.id}>
                  <TeamChatMessage
                    message={root}
                    roomId={room.id}
                    isFirst
                    hasThread={false}
                  />
                </MessageScrollerItem>
                <MessageScrollerItem
                  key="count"
                  className="px-(--density-16) pt-(--density-12)"
                >
                  <Marker variant="separator">
                    <MarkerContent>
                      {replies.length === 0
                        ? "No replies yet"
                        : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
                    </MarkerContent>
                  </Marker>
                </MessageScrollerItem>
                {rows.flatMap((row) =>
                  row.type === "message" ? (
                    <MessageScrollerItem key={row.id} messageId={row.id}>
                      <TeamChatMessage
                        message={row.message}
                        roomId={room.id}
                        threadId={root.id}
                        isFirst={row.isFirst}
                        hasThread={false}
                      />
                    </MessageScrollerItem>
                  ) : (
                    []
                  )
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
        <TeamChatComposer
          key={`composer-${root.id}`}
          roomId={room.id}
          threadId={root.id}
          label="Reply…"
          isInSheet={isFloating}
        />
      </KeyboardAvoidingView>
    </>
  )
}

/**
 * A thread beside its room, so an answer doesn't lose the conversation. It
 * docks where there's room, floats on a tablet and takes a phone's screen.
 */
export function TeamChatThreadPanel({ thread }: { thread?: ThreadRef }) {
  const chat = useTeamChatContext()
  const { isFloating } = useShellPanel(THREAD_PANEL)
  const isKeyboardVisible = useKeyboardState((keyboard) => keyboard.isVisible)
  return (
    <AppShellPanel
      id={THREAD_PANEL}
      label="Thread"
      defaultWidth={400}
      minWidth={320}
      maxWidth={560}
      mobile="swap"
      // The keyboard covers the home indicator, whose room a sheet keeps.
      style={isFloating && isKeyboardVisible ? { paddingBottom: 0 } : undefined}
    >
      {/* A sheet draws at the app's root, which the provider around the screen
          doesn't reach. */}
      <TeamChatProvider value={chat}>
        <Thread thread={thread} />
      </TeamChatProvider>
    </AppShellPanel>
  )
}
