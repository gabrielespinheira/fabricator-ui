import * as React from "react"
import {
  BanIcon,
  BellIcon,
  BellOffIcon,
  ChevronLeftIcon,
  CircleAlertIcon,
  InfoIcon,
  PhoneIcon,
  PinIcon,
  PinOffIcon,
  VideoIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type Conversation,
  formatPresence,
  type Person,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerConversationAvatar } from "@/registry/native/blocks/messenger-01/components/messenger-avatar"
import {
  MessengerIconButton,
  type MessengerMenuEntry,
  MessengerMenuItems,
} from "@/registry/native/blocks/messenger-01/components/messenger-controls"
import {
  type AppShellAction,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Text } from "@/registry/native/ui/text"

/** What the conversation's menu does. */
export type ConversationHandlers = {
  onCall: (kind: "voice" | "video") => void
  onShowDetails: () => void
  onTogglePin: () => void
  onToggleMute: () => void
  onBlock: () => void
  onUnblock: () => void
  onReport: () => void
}

// The website shows the group's names from a 48rem shell, and a count below.
const NAMES_WIDTH = 768

function getMenu(
  conversation: Conversation,
  handlers: ConversationHandlers
): MessengerMenuEntry[][] {
  const { isPinned, isMuted, isBlocked, kind } = conversation
  const options: MessengerMenuEntry[] = [
    {
      id: "details",
      label: "Details",
      icon: <InfoIcon />,
      onSelect: handlers.onShowDetails,
    },
    {
      id: "pin",
      label: isPinned ? "Unpin" : "Pin to top",
      icon: isPinned ? <PinOffIcon /> : <PinIcon />,
      onSelect: handlers.onTogglePin,
    },
    {
      id: "mute",
      label: isMuted ? "Unmute" : "Mute",
      icon: isMuted ? <BellIcon /> : <BellOffIcon />,
      onSelect: handlers.onToggleMute,
    },
  ]
  if (kind === "group") return [options]
  return [
    options,
    [
      isBlocked
        ? {
            id: "unblock",
            label: "Unblock",
            icon: <BanIcon />,
            onSelect: handlers.onUnblock,
          }
        : {
            id: "block",
            label: "Block…",
            icon: <BanIcon />,
            isDestructive: true,
            onSelect: handlers.onBlock,
          },
      {
        id: "report",
        label: "Report…",
        icon: <CircleAlertIcon />,
        isDestructive: true,
        onSelect: handlers.onReport,
      },
    ],
  ]
}

function getCalls(handlers: ConversationHandlers): AppShellAction[] {
  return [
    {
      id: "voice-call",
      label: "Voice call",
      icon: PhoneIcon,
      onSelect: () => handlers.onCall("voice"),
    },
    {
      id: "video-call",
      label: "Video call",
      icon: VideoIcon,
      onSelect: () => handlers.onCall("video"),
    },
  ]
}

function Subtitle({
  conversation,
  members,
  now,
  timeFormat,
}: {
  conversation: Conversation
  members: Person[]
  now: number
  timeFormat: TimeFormat
}) {
  const { width } = useAppShell()
  if (conversation.kind === "direct") {
    const [contact] = members
    if (!contact) return null
    return (
      <>
        {contact.presence.kind === "online" ? (
          <View
            aria-hidden
            className="size-(--density-6) shrink-0 rounded-full bg-success-mark"
          />
        ) : null}
        <Text variant="sm" tone="muted" numberOfLines={1} className="shrink">
          {formatPresence(contact.presence, now, timeFormat)}
        </Text>
      </>
    )
  }
  const names = members.map((person) => person.name.split(" ")[0]).join(", ")
  return (
    <Text variant="sm" tone="muted" numberOfLines={1} className="shrink">
      {width >= NAMES_WIDTH
        ? `${names} and you`
        : `${members.length + 1} people`}
    </Text>
  )
}

/**
 * Who the conversation is with, calls, the conversation's menu and the
 * details panel. While the list isn't beside it (phones, narrow windows, or
 * closed) a button at the start leads back to it.
 */
export function MessengerConversationHeader({
  conversation,
  members,
  now,
  timeFormat,
  canShowList,
  onShowList,
  handlers,
}: {
  conversation: Conversation
  members: Person[]
  now: number
  timeFormat: TimeFormat
  canShowList: boolean
  onShowList: () => void
  handlers: ConversationHandlers
}) {
  const { size } = useAppShell()
  return (
    <AppShellHeader trigger="never">
      {canShowList ? (
        <MessengerIconButton
          label="Back to conversations"
          size={size === "phone" ? "icon" : "icon-sm"}
          onPress={onShowList}
          className="-ms-(--density-4)"
        >
          <ChevronLeftIcon />
        </MessengerIconButton>
      ) : null}
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-10)">
        {/* The title names who it is; the picture is decoration. */}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <MessengerConversationAvatar
            conversation={conversation}
            members={members}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text role="heading" weight="semibold" numberOfLines={1}>
            {conversation.title}
          </Text>
          <View className="min-w-0 flex-row items-center gap-(--density-6)">
            <Subtitle
              conversation={conversation}
              members={members}
              now={now}
              timeFormat={timeFormat}
            />
          </View>
        </View>
      </View>
      <AppShellHeaderActions
        actions={conversation.isBlocked ? [] : getCalls(handlers)}
        menuLabel="Conversation options"
        menu={<MessengerMenuItems groups={getMenu(conversation, handlers)} />}
      />
      <AppShellPanelTrigger panel="details" />
    </AppShellHeader>
  )
}
