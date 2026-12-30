// The product, a new chat, the search, and the person's chats: the pinned
// ones, then the rest by recency. Chats switch in place here. A phone opens
// it from the header as a drawer; a tablet starts with it closed, as the
// website does, so the conversation keeps the width.
import * as React from "react"
import {
  CircleHelpIcon,
  LogOutIcon,
  PencilIcon,
  PinIcon,
  SearchIcon,
  SettingsIcon,
  SquarePenIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type AssistantChat,
  groupAssistantChats,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import {
  ASSISTANT_USER,
  SAMPLE_NOW,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chats"
import { notifyAssistant } from "@/registry/native/blocks/assistant-01/components/assistant-controls"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { AppNav, type AppNavGroup } from "@/registry/native/ui/app-nav"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { BotFace } from "@/registry/native/ui/bot-face"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"
import { UserMenu } from "@/registry/native/ui/user-menu"

const NEW_CHAT_ID = "new-chat"
const SEARCH_ID = "search-chats"

const USER = {
  name: ASSISTANT_USER.name,
  email: ASSISTANT_USER.email,
  avatarUrl: ASSISTANT_USER.avatarUrl,
}

export function AssistantSidebar({
  chats,
  activeId,
  onSelect,
  onNewChat,
  onSearch,
  onRename,
  onTogglePin,
  onDelete,
  onSignOut,
}: {
  chats: AssistantChat[]
  activeId: string | null
  onSelect: (chatId: string) => void
  onNewChat: () => void
  onSearch: () => void
  onRename: (chatId: string) => void
  onTogglePin: (chatId: string) => void
  onDelete: (chatId: string) => void
  onSignOut: () => void
}) {
  const { size } = useAppShell()
  const { setOpen } = useSidebar()
  const mark = parseNumber(useCSSVariable("--density-20"), 20)

  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])

  // The website's search shows its ⌘K here; a touch screen has no shortcut.
  const groups: AppNavGroup[] = [
    {
      id: "main",
      items: [
        { id: NEW_CHAT_ID, label: "New chat", icon: SquarePenIcon },
        { id: SEARCH_ID, label: "Search chats", icon: SearchIcon },
      ],
    },
    ...groupAssistantChats(chats, SAMPLE_NOW).map((group) => ({
      id: group.id,
      label: group.label,
      items: group.chats.map((chat) => ({
        id: chat.id,
        label: chat.title,
        actions: [
          {
            id: "rename",
            label: "Rename…",
            icon: PencilIcon,
            onSelect: () => onRename(chat.id),
          },
          {
            id: "pin",
            label: chat.isPinned ? "Unpin" : "Pin",
            icon: PinIcon,
            onSelect: () => onTogglePin(chat.id),
          },
          {
            id: "delete",
            label: "Delete chat…",
            icon: Trash2Icon,
            destructive: true,
            separatorBefore: true,
            onSelect: () => onDelete(chat.id),
          },
        ],
      })),
    })),
  ]

  const handleNavigate = (id: string) => {
    if (id === NEW_CHAT_ID) return onNewChat()
    if (id === SEARCH_ID) return onSearch()
    onSelect(id)
  }

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="flex-row items-center">
        {/* Starts where the rows' icons start. */}
        <View className="min-w-0 flex-1 flex-row items-center gap-(--density-4) ps-(--density-8)">
          <BotFace
            animated={false}
            aria-hidden
            style={{ width: mark, height: mark }}
          />
          <Text variant="lg" weight="semibold" numberOfLines={1}>
            Acme AI
          </Text>
        </View>
        <SidebarTrigger className="ms-auto" />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          aria-label="Chats"
          groups={groups}
          activeId={activeId ?? NEW_CHAT_ID}
          onNavigate={(item) => handleNavigate(item.id)}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={USER}>
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={() => notifyAssistant("Your settings open here.")}
            >
              <SettingsIcon />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={() => notifyAssistant("Help opens here.")}
            >
              <CircleHelpIcon />
              Help
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={onSignOut}>
              <LogOutIcon />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
