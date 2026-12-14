import { FolderIcon, HomeIcon, InboxIcon, SettingsIcon } from "@/lib/site-icons"
import {
  AppShell,
  AppShellBottomNav,
  AppShellBottomNavItem,
  AppShellBottomNavMore,
  AppShellContent,
  AppShellMain,
} from "@/styles/base-fabricator/ui/app-shell"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/styles/base-fabricator/ui/sidebar"

export function AppShellBottomNavMoreExample() {
  return (
    <AppShell className="mx-auto max-w-sm" storage={null}>
      <Sidebar>
        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton render={<a href="#" />}>
                  <InboxIcon />
                  Inbox
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton render={<a href="#" />}>
                  <SettingsIcon />
                  Settings
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <AppShellMain>
        <AppShellContent className="p-4">Projects</AppShellContent>
        <AppShellBottomNav aria-label="Workspace">
          <AppShellBottomNavItem href="#" icon={HomeIcon} label="Home" />
          <AppShellBottomNavItem
            href="#"
            icon={FolderIcon}
            label="Projects"
            isActive
          />
          <AppShellBottomNavMore />
        </AppShellBottomNav>
      </AppShellMain>
    </AppShell>
  )
}
