// The product, a new session, and the person's sessions, each with where its
// agent stands: working, waiting for the person, or done. Sessions switch in
// place here. A phone opens it from the header as a drawer; a tablet starts
// with it closed, as the website does, so the conversation keeps the width.
import * as React from "react"
import {
  LogOutIcon,
  SettingsIcon,
  SquarePenIcon,
  TerminalIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type AgentSessionEntry,
  SESSION_STATUS_LABELS,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { AGENT_USER } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { AgentStatusIcon } from "@/registry/native/ui/agent-status"
import { AppNav, type AppNavGroup } from "@/registry/native/ui/app-nav"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/native/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"
import { UserMenu } from "@/registry/native/ui/user-menu"

const NEW_SESSION_ID = "new-session"

export function AgentSidebar({
  sessions,
  activeId,
  onSelect,
  onNewSession,
  onSignOut,
}: {
  sessions: AgentSessionEntry[]
  activeId: string | null
  onSelect: (sessionId: string) => void
  onNewSession: () => void
  onSignOut: () => void
}) {
  const { size } = useAppShell()
  const { setOpen } = useSidebar()

  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])

  const groups: AppNavGroup[] = [
    {
      id: "main",
      items: [
        { id: NEW_SESSION_ID, label: "New session", icon: SquarePenIcon },
      ],
    },
    {
      id: "sessions",
      label: "Sessions",
      items: sessions.map((session) => ({
        id: session.id,
        label: session.title,
        icon: (
          <AgentStatusIcon
            status={session.status}
            label={SESSION_STATUS_LABELS[session.status]}
          />
        ),
      })),
    },
  ]

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="flex-row items-center">
        {/* Starts where the rows' icons start. */}
        <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8) ps-(--density-8)">
          <TerminalIcon aria-hidden />
          <Text variant="lg" weight="semibold" numberOfLines={1}>
            Acme Agent
          </Text>
        </View>
        <SidebarTrigger className="ms-auto" />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          aria-label="Sessions"
          groups={groups}
          activeId={activeId ?? NEW_SESSION_ID}
          onNavigate={(item) =>
            item.id === NEW_SESSION_ID ? onNewSession() : onSelect(item.id)
          }
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu
          user={{
            name: AGENT_USER.name,
            email: AGENT_USER.email,
            avatarUrl: AGENT_USER.avatarUrl,
          }}
        >
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => toast("Your settings open here.")}>
              <SettingsIcon />
              Settings
            </DropdownMenuItem>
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
