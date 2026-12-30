"use client"

import {
  ChannelIcon,
  MutedIcon,
  NotifyIcon,
  PrivateIcon,
  ReadIcon,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-icons"
import {
  TeamChatAvatar,
  TeamChatFaces,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  PEOPLE,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  formatLocalTime,
  getContact,
  getUnread,
  type Room,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPageTitle,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Back to where a phone came from. */
export function TeamChatBackButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      onClick={onClick}
      className="-ms-(--density-8) shrink-0"
    >
      <IconPlaceholder
        lucide="ChevronLeftIcon"
        tabler="IconChevronLeft"
        hugeicons="ArrowLeft01Icon"
        phosphor="CaretLeftIcon"
        remixicon="RiArrowLeftSLine"
        className="rtl:rotate-180"
      />
    </Button>
  )
}

/** Which room this is, what it's for and who's in it. */
export function TeamChatRoomHeader({
  room,
  onBack,
}: {
  room: Room
  /** Phones only: the sidebar isn't there to go back to. */
  onBack?: () => void
}) {
  const { dispatch, clock } = useTeamChatContext()
  const contact = getContact(room, PEOPLE)
  const about = contact
    ? `${contact.title} · ${formatLocalTime(contact, SAMPLE_NOW, SAMPLE_TIME_FORMAT)}`
    : room.topic
  const memberCount = room.memberIds.length + 1

  return (
    <AppShellHeader trigger={onBack ? "never" : "auto"}>
      {onBack && <TeamChatBackButton label="Back" onClick={onBack} />}
      <div className="flex min-w-0 flex-1 items-center gap-(--density-8)">
        {contact ? (
          <TeamChatAvatar person={contact} size="sm" showsPresence />
        ) : (
          <span
            aria-hidden
            className="shrink-0 text-muted-foreground [&_svg]:size-(--density-icon-16)"
          >
            {room.isPrivate ? <PrivateIcon /> : <ChannelIcon />}
          </span>
        )}
        <div className="flex min-w-0 flex-1 items-baseline gap-(--density-12) max-md:flex-col max-md:gap-0">
          <AppShellPageTitle className="max-w-full shrink-0 truncate text-(length:--type-lg-size) leading-(--type-lg-leading) tracking-normal">
            {room.name}
          </AppShellPageTitle>
          {about && (
            <p className="max-w-full min-w-0 truncate type-sm text-muted-foreground">
              {about}
            </p>
          )}
        </div>
      </div>
      {!contact && (
        <div className="flex shrink-0 items-center gap-(--density-8) type-sm text-muted-foreground tabular-nums max-md:hidden">
          <TeamChatFaces personIds={room.memberIds} />
          <span>
            {memberCount}
            <span className="sr-only"> people</span>
          </span>
        </div>
      )}
      <AppShellHeaderActions
        menuLabel="Room options"
        menu={
          <DropdownMenuGroup>
            <DropdownMenuItem
              onClick={() =>
                dispatch({
                  type: "mute",
                  roomId: room.id,
                  isMuted: !room.isMuted,
                })
              }
            >
              {room.isMuted ? <NotifyIcon /> : <MutedIcon />}
              {room.isMuted ? "Unmute" : "Mute"}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={getUnread(room).length === 0}
              onClick={() =>
                dispatch({ type: "read", roomId: room.id, at: clock() })
              }
            >
              <ReadIcon />
              Mark as read
            </DropdownMenuItem>
          </DropdownMenuGroup>
        }
      />
    </AppShellHeader>
  )
}
