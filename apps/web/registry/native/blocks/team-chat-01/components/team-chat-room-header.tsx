import {
  BellIcon,
  BellOffIcon,
  CheckCheckIcon,
  ChevronLeftIcon,
  HashIcon,
  LockIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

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
  TeamChatAvatar,
  TeamChatFaces,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShellHeader,
  AppShellHeaderActions,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/native/ui/dropdown-menu"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** Back to where a phone came from. */
export function TeamChatBackButton({
  label,
  onPress,
}: {
  label: string
  onPress: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      accessibilityLabel={label}
      onPress={onPress}
      className="-ms-(--density-8) shrink-0"
    >
      <ChevronLeftIcon />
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
  const iconSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const contact = getContact(room, PEOPLE)
  const about = contact
    ? `${contact.title} · ${formatLocalTime(contact, SAMPLE_NOW, SAMPLE_TIME_FORMAT)}`
    : room.topic
  const RoomIcon = room.isPrivate ? LockIcon : HashIcon

  return (
    <AppShellHeader trigger={onBack ? "never" : "auto"}>
      {onBack ? <TeamChatBackButton label="Back" onPress={onBack} /> : null}
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8)">
        {contact ? (
          <TeamChatAvatar person={contact} size="sm" showsPresence />
        ) : (
          <TextStyle className="text-muted-foreground">
            <RoomIcon size={iconSize} aria-hidden />
          </TextStyle>
        )}
        <View className="min-w-0 flex-1">
          <Text role="heading" weight="semibold" numberOfLines={1}>
            {room.name}
          </Text>
          {about ? (
            <Text variant="xs" tone="muted" numberOfLines={1}>
              {about}
            </Text>
          ) : null}
        </View>
      </View>
      {!contact && !onBack ? (
        <View
          accessible
          accessibilityLabel={`${room.memberIds.length + 1} people`}
          className="shrink-0 flex-row items-center gap-(--density-8)"
        >
          <TeamChatFaces personIds={room.memberIds} />
          <Text variant="sm" tone="muted">
            {String(room.memberIds.length + 1)}
          </Text>
        </View>
      ) : null}
      <AppShellHeaderActions
        menuLabel="Room options"
        menu={
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={() =>
                dispatch({
                  type: "mute",
                  roomId: room.id,
                  isMuted: !room.isMuted,
                })
              }
            >
              {room.isMuted ? <BellIcon /> : <BellOffIcon />}
              {room.isMuted ? "Unmute" : "Mute"}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={getUnread(room).length === 0}
              onPress={() =>
                dispatch({ type: "read", roomId: room.id, at: clock() })
              }
            >
              <CheckCheckIcon />
              Mark as read
            </DropdownMenuItem>
          </DropdownMenuGroup>
        }
      />
    </AppShellHeader>
  )
}
