"use client"

import * as React from "react"

import { AGENT_USER } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import { AgentStatusIcon } from "@/registry/bases/__base__/ui/agent-status"
import { AppNav, type AppNavGroup } from "@/registry/bases/__base__/ui/app-nav"
import { useAppShell } from "@/registry/bases/__base__/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The product, a new session, and the person's sessions, each with where its
// agent stands: working, waiting for the person, or done. Sessions switch in
// place here; give each one an `href` (/agent/[id]) to route instead.

const NEW_SESSION_ID = "new-session"

export type AgentSessionEntry = {
  id: string
  title: string
  status: AgentStatus
}

const STATUS_LABELS: Partial<Record<AgentStatus, string>> = {
  running: "Working",
  pending: "Waiting for you",
  success: "Done",
  error: "Failed",
  cancelled: "Stopped",
}

export function AgentSidebar({
  sessions,
  activeId,
  onSelect,
  onNewSession,
}: {
  sessions: AgentSessionEntry[]
  activeId: string | null
  onSelect: (sessionId: string) => void
  onNewSession: () => void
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
        {
          id: NEW_SESSION_ID,
          label: "New session",
          icon: (
            <IconPlaceholder
              lucide="SquarePenIcon"
              tabler="IconEdit"
              hugeicons="PencilEdit02Icon"
              phosphor="NotePencilIcon"
              remixicon="RiEditBoxLine"
            />
          ),
        },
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
            label={STATUS_LABELS[session.status]}
          />
        ),
      })),
    },
  ]

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="flex-row items-center">
        <header className="flex min-w-0 items-center gap-(--density-8) ps-(--density-8)">
          <IconPlaceholder
            lucide="TerminalIcon"
            tabler="IconTerminal"
            hugeicons="ComputerTerminal01Icon"
            phosphor="TerminalWindowIcon"
            remixicon="RiTerminalLine"
            aria-hidden="true"
            className="size-(--density-icon-16)"
          />
          <span className="truncate text-(length:--type-lg-size) leading-(--type-lg-leading) weight-semibold">
            Acme Agent
          </span>
        </header>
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
            <DropdownMenuItem>
              <IconPlaceholder
                lucide="SettingsIcon"
                tabler="IconSettings"
                hugeicons="Settings01Icon"
                phosphor="GearIcon"
                remixicon="RiSettingsLine"
              />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem>
              <IconPlaceholder
                lucide="LogOutIcon"
                tabler="IconLogout"
                hugeicons="Logout01Icon"
                phosphor="SignOutIcon"
                remixicon="RiLogoutBoxLine"
              />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
