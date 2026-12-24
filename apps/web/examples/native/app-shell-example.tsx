import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  ActivityIcon,
  BellIcon,
  BoxIcon,
  CalendarIcon,
  GitBranchIcon,
  HomeIcon,
  InboxIcon,
  InfoIcon,
  LifeBuoyIcon,
  MessageSquareIcon,
  PlusIcon,
  SearchIcon,
  ShareIcon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { SafeAreaInsetsContext } from "react-native-safe-area-context"

import type {
  AppShellContentSize,
  PanelMobile,
} from "@/registry/fabricator/shared/lib/app-shell-model"
import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  AppShell,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanel,
  AppShellPanelBack,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelExpand,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelSection,
  AppShellPanelTabs,
  AppShellPanelTitle,
  AppShellPanelTrigger,
  AppShellPanelView,
  AppShellStatusBar,
  AppShellTitlebar,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "Enterprise" },
  { id: "studio", name: "Fabricator Studio", description: "Pro" },
]

const USER = { name: "Gabs Fabricator", email: "gabs@fabricator.dev" }

const GROUPS: AppNavGroup[] = [
  {
    id: "main",
    items: [
      { id: "home", label: "Home", href: "/", icon: HomeIcon, mobile: "tab" },
      {
        id: "inbox",
        label: "Inbox",
        href: "/inbox",
        icon: InboxIcon,
        badge: 4,
        mobile: "tab",
      },
      {
        id: "calendar",
        label: "Calendar",
        href: "/calendar",
        icon: CalendarIcon,
        mobile: "tab",
      },
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    collapsible: true,
    items: [
      {
        id: "projects",
        label: "Projects",
        href: "/projects",
        icon: BoxIcon,
        children: [
          { id: "launch", label: "Q4 launch", href: "/projects/launch" },
          { id: "website", label: "Website", href: "/projects/website" },
        ],
      },
      { id: "team", label: "Team", href: "/team", icon: UsersIcon },
      { id: "help", label: "Help center", href: "/help", icon: LifeBuoyIcon },
    ],
  },
]

const VIEWS = [
  { value: "details", label: "Details", icon: InfoIcon },
  { value: "activity", label: "Activity", icon: ActivityIcon, badge: 2 },
  { value: "comments", label: "Comments", icon: MessageSquareIcon },
  // Opened from a row under Activity, so it has a way back and no tab.
  { value: "event", label: "Event", parent: "activity" },
]

const FACTS = [
  { label: "Owner", value: "Maya Chen" },
  { label: "Due", value: "12 Dec" },
]

const EVENTS = ["Maya moved the launch date", "Daniel added the brief"]

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaInsetsContext value={NO_INSETS}>
      {/* A hairline, so the app inside reads as its own window on the page. */}
      <View className="h-[640px] w-full overflow-hidden rounded-xl border border-border">
        {children}
      </View>
    </SafeAreaInsetsContext>
  )
}

function DetailsPanel({ mobile }: { mobile: PanelMobile }) {
  const { reveal } = useShellPanel("details")
  const [event, setEvent] = React.useState(EVENTS[0])
  return (
    <AppShellPanel
      id="details"
      label="Details"
      side="right"
      views={VIEWS}
      defaultOpen
      defaultView="details"
      defaultWidth={320}
      minWidth={240}
      maxWidth={480}
      mobile={mobile}
      shortcut="mod+\"
    >
      <AppShellPanelHeader>
        <AppShellPanelBack>{event}</AppShellPanelBack>
        <AppShellPanelTabs />
        <AppShellPanelExpand />
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelView value="details">
        <AppShellPanelSection label="Project">
          {FACTS.map(({ label, value }) => (
            <View key={label} className="flex-row gap-4">
              <Text className="w-16 text-muted-foreground">{label}</Text>
              <Text className="flex-1">{value}</Text>
            </View>
          ))}
        </AppShellPanelSection>
        <AppShellPanelSection
          label="Links"
          collapsible
          actions={
            <Button
              variant="ghost"
              size="icon-xs"
              accessibilityLabel="Add a link"
            >
              <PlusIcon />
            </Button>
          }
        >
          <Text>Brief</Text>
          <Text>Design file</Text>
        </AppShellPanelSection>
      </AppShellPanelView>
      <AppShellPanelView value="activity">
        {/* The rows' pressed surface sits outside the text, which lines up with
            the header's tabs. */}
        <View className="px-(--density-8)">
          {EVENTS.map((name) => (
            <Button
              key={name}
              variant="ghost"
              className="justify-start px-(--density-8)"
              onPress={() => {
                setEvent(name)
                reveal("event")
              }}
            >
              {name}
            </Button>
          ))}
        </View>
      </AppShellPanelView>
      <AppShellPanelView value="event">
        <Text className="px-(--density-16) py-2">Yesterday at 16:20.</Text>
      </AppShellPanelView>
      <AppShellPanelView value="comments">
        <Text className="px-(--density-16) py-2 text-muted-foreground">
          No comments yet.
        </Text>
      </AppShellPanelView>
      <AppShellPanelFooter view="details">
        <Button variant="outline" className="flex-1">
          Archive project
        </Button>
      </AppShellPanelFooter>
    </AppShellPanel>
  )
}

function Shell({
  collapsible = "icon",
  mobile = "drawer",
  contentSize = "md",
  hasHeaderExtras = false,
  hasStatusBar = false,
  titlebar,
}: {
  collapsible?: "offcanvas" | "icon" | "none"
  mobile?: PanelMobile
  contentSize?: AppShellContentSize
  /** A breadcrumb and actions in the header, added the way a project would. */
  hasHeaderExtras?: boolean
  hasStatusBar?: boolean
  titlebar?: React.ReactNode
}) {
  const [pathname, setPathname] = React.useState("/projects/launch")
  const [workspace, setWorkspace] = React.useState("acme")
  const navigate = (item: AppNavItem) => {
    if (item.href) setPathname(item.href)
  }
  return (
    <AppShell minMainWidth={420} titlebar={titlebar} storage={null}>
      <Sidebar collapsible={collapsible}>
        <SidebarHeader>
          <WorkspaceSwitcher
            workspaces={WORKSPACES}
            activeId={workspace}
            onSelect={setWorkspace}
            onCreate={() => {}}
            onManage={() => {}}
          />
        </SidebarHeader>
        <SidebarContent>
          <AppNav groups={GROUPS} pathname={pathname} onNavigate={navigate} />
        </SidebarContent>
        <SidebarFooter>
          <UserMenu user={USER} />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <AppShellMain>
        <AppShellHeader trigger="auto">
          {hasHeaderExtras ? (
            <>
              <AppShellBreadcrumb
                maxItems={3}
                items={[
                  { label: "Acme Inc" },
                  { label: "Workspace", onSelect: () => setPathname("/") },
                  {
                    label: "Projects",
                    onSelect: () => setPathname("/projects"),
                  },
                  { label: "Q4 launch" },
                ]}
              />
              <AppShellHeaderActions
                actions={[
                  {
                    id: "search",
                    label: "Search",
                    icon: SearchIcon,
                    onSelect: () => {},
                  },
                  {
                    id: "share",
                    label: "Share",
                    icon: ShareIcon,
                    onSelect: () => {},
                  },
                  {
                    id: "alerts",
                    label: "Alerts",
                    icon: BellIcon,
                    disabled: true,
                    onSelect: () => {},
                  },
                ]}
                primaryAction={{
                  id: "new",
                  label: "New task",
                  icon: PlusIcon,
                  onSelect: () => {},
                }}
              />
            </>
          ) : (
            <Text className="flex-1 font-medium">Q4 launch</Text>
          )}
          <AppShellPanelTrigger panel="details" />
        </AppShellHeader>
        <AppShellContent size={contentSize}>
          {/* The breadcrumb takes the heading's name once it scrolls away. */}
          {hasHeaderExtras ? (
            <AppShellPageTitle>Q4 launch</AppShellPageTitle>
          ) : null}
          {Array.from({ length: 12 }, (_, index) => (
            <View key={index} className="my-3 h-24 rounded-xl bg-muted/50" />
          ))}
        </AppShellContent>
        <AppNavBottomBar
          groups={GROUPS}
          pathname={pathname}
          onNavigate={navigate}
        />
      </AppShellMain>
      <DetailsPanel mobile={mobile} />
      <AppShellPanel id="outline" label="Outline" side="left" mobile="none">
        <AppShellPanelHeader>
          <AppShellPanelTitle />
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent>
          <Text className="p-4">A panel without views.</Text>
        </AppShellPanelContent>
      </AppShellPanel>
      {hasStatusBar ? (
        <AppShellStatusBar>
          <GitBranchIcon />
          <Text>main</Text>
          <Button variant="ghost" size="sm" className="ml-auto">
            4 open
          </Button>
        </AppShellStatusBar>
      ) : null}
    </AppShell>
  )
}

function AppShellExample() {
  return (
    <ExampleWrapper>
      <Example
        title="Inset cards, a drawer panel and a bottom nav"
        className="p-0"
      >
        <Frame>
          <Shell />
        </Frame>
      </Example>
      <Example
        title="A breadcrumb, header actions and a status bar, swap on phones"
        className="p-0"
      >
        <Frame>
          <Shell
            collapsible="offcanvas"
            mobile="swap"
            contentSize="lg"
            hasHeaderExtras
            hasStatusBar
          />
        </Frame>
      </Example>
      <Example
        title="A titlebar and a sidebar that stays, no panel on phones"
        className="p-0"
      >
        <Frame>
          <Shell
            collapsible="none"
            mobile="none"
            contentSize="sm"
            titlebar={
              <AppShellTitlebar>
                <Text>Acme Inc</Text>
              </AppShellTitlebar>
            }
          />
        </Frame>
      </Example>
    </ExampleWrapper>
  )
}

export { AppShellExample }
