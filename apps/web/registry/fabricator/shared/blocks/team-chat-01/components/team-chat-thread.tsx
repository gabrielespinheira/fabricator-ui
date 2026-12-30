"use client"

import { TeamChatComposer } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-composer"
import { TeamChatMessage } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-message"
import { SHOWS_ACTIONS } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-message-actions"
import { TeamChatBackButton } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-room-header"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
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
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useAppShell,
  useShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Marker, MarkerContent } from "@/registry/bases/__base__/ui/marker"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/registry/bases/__base__/ui/message-scroller"

export const THREAD_PANEL = "thread"

/**
 * A thread beside its room, so an answer doesn't lose the conversation. It
 * docks where there's room, floats on a tablet and takes a phone's screen.
 */
export function TeamChatThreadPanel({ thread }: { thread?: ThreadRef }) {
  const { state, openRoom } = useTeamChatContext()
  const { size } = useAppShell()
  const panel = useShellPanel(THREAD_PANEL)
  const room = state.rooms.find(({ id }) => id === thread?.roomId)
  const root = findMessage(room, thread?.messageId)
  const replies = root?.replies ?? []
  const rows = getTranscriptRows(replies, {
    now: SAMPLE_NOW,
    timeFormat: SAMPLE_TIME_FORMAT,
  })

  return (
    <AppShellPanel
      id={THREAD_PANEL}
      label="Thread"
      defaultWidth={400}
      minWidth={320}
      maxWidth={560}
      mobile="swap"
    >
      <AppShellPanelHeader>
        {size === "phone" && (
          <TeamChatBackButton
            label="Close thread"
            onClick={() => panel.setOpen(false)}
          />
        )}
        <AppShellPanelTitle className="flex items-center gap-(--density-4) overflow-visible">
          Thread
          {room && (
            <Button
              variant="ghost"
              size="xs"
              className="min-w-0 font-normal text-muted-foreground"
              onClick={() => openRoom(room.id, root?.id)}
            >
              <span className="truncate">{getRoomName(room)}</span>
            </Button>
          )}
        </AppShellPanelTitle>
        {size !== "phone" && <AppShellPanelClose />}
      </AppShellPanelHeader>
      {room && root ? (
        <>
          <MessageScrollerProvider
            key={root.id}
            autoScroll
            defaultScrollPosition="end"
          >
            <MessageScroller className="min-h-0 flex-1">
              <MessageScrollerViewport aria-label="Thread">
                <MessageScrollerContent className="gap-0 pb-(--density-8)">
                  <MessageScrollerItem messageId={root.id}>
                    <TeamChatMessage
                      message={root}
                      roomId={room.id}
                      isFirst
                      hasThread={false}
                    />
                  </MessageScrollerItem>
                  <MessageScrollerItem className="px-(--density-16) pt-(--density-12)">
                    <Marker variant="separator">
                      <MarkerContent>
                        {replies.length === 0
                          ? "No replies yet"
                          : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
                      </MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                  {rows.map(
                    (row) =>
                      row.type === "message" && (
                        <MessageScrollerItem
                          key={row.id}
                          messageId={row.id}
                          className={SHOWS_ACTIONS}
                        >
                          <TeamChatMessage
                            message={row.message}
                            roomId={room.id}
                            threadId={root.id}
                            isFirst={row.isFirst}
                            hasThread={false}
                          />
                        </MessageScrollerItem>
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
          />
        </>
      ) : null}
    </AppShellPanel>
  )
}
