import * as React from "react"
import {
  ArchiveIcon,
  CheckIcon,
  HomeIcon,
  InboxIcon,
  ListChecksIcon,
  MailOpenIcon,
  PencilIcon,
  SettingsIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, View } from "react-native"

import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  AppShell,
  AppShellBottomBar,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import {
  BottomNavAction,
  BottomNavGroup,
  BottomNavSearch,
  BottomNavSpacer,
} from "@/registry/native/ui/bottom-nav"
import { Sidebar, SidebarContent } from "@/registry/native/ui/sidebar"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Mobile first: on phones the bottom bar holds the main places, a search that opens
// over the tabs and the primary action. Select turns the list into a selection, and
// the bar trades the tabs for what applies to it. Opening a message swaps the screen
// to it. From tablets up, the same shell shows a sidebar and docks the message beside
// the list.

const noop = () => {}

const groups: AppNavGroup[] = [
  {
    id: "main",
    items: [
      { id: "home", label: "Home", href: "/", icon: HomeIcon, mobile: "tab" },
      {
        id: "inbox",
        label: "Inbox",
        href: "/inbox",
        icon: InboxIcon,
        badge: 3,
        mobile: "tab",
      },
      {
        id: "settings",
        label: "Settings",
        href: "/settings",
        icon: SettingsIcon,
        mobile: "tab",
      },
    ],
  },
]

const messages = [
  { id: "1", from: "Ada", subject: "Launch checklist" },
  { id: "2", from: "Linus", subject: "Release notes draft" },
  { id: "3", from: "Grace", subject: "Design review on Friday" },
]

function MessageList({
  selected,
  onOpen,
  onToggle,
}: {
  /** The ids picked while selecting, or null when not selecting. */
  selected: string[] | null
  onOpen: (id: string) => void
  onToggle: (id: string) => void
}) {
  const message = useShellPanel("message")
  return (
    <View role="list">
      {messages.map((item) => {
        const isSelected = selected?.includes(item.id) ?? false
        return (
          <View key={item.id} role="listitem">
            <Pressable
              role={selected ? "checkbox" : "button"}
              accessibilityState={
                selected ? { checked: isSelected } : undefined
              }
              className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-muted/50"
              onPress={() => {
                if (selected) {
                  onToggle(item.id)
                  return
                }
                onOpen(item.id)
                message.setOpen(true)
              }}
            >
              {selected ? (
                <View
                  data-selected={isSelected}
                  className="size-5 shrink-0 items-center justify-center rounded-full border border-border data-[selected=true]:border-primary data-[selected=true]:bg-primary"
                >
                  {isSelected ? (
                    <TextStyle className="text-primary-foreground">
                      <CheckIcon size={14} />
                    </TextStyle>
                  ) : null}
                </View>
              ) : null}
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="font-medium">{item.from}</Text>
                <Text className="text-muted-foreground">{item.subject}</Text>
              </View>
            </Pressable>
          </View>
        )
      })}
    </View>
  )
}

// While selecting, the bar trades the tabs for what applies to the selection.
function SelectionBar({
  count,
  onDone,
}: {
  count: number
  onDone: () => void
}) {
  return (
    <AppShellBottomBar aria-label="Selection">
      <BottomNavAction label="Done" showLabel onPress={onDone} />
      <BottomNavSpacer />
      <BottomNavGroup>
        <BottomNavAction
          label="Mark as read"
          icon={<MailOpenIcon />}
          disabled={count === 0}
          onPress={onDone}
        />
        <BottomNavAction
          label="Archive"
          icon={<ArchiveIcon />}
          badge={count > 0 ? count : undefined}
          disabled={count === 0}
          onPress={onDone}
        />
      </BottomNavGroup>
    </AppShellBottomBar>
  )
}

function Inbox({
  pathname,
  onNavigate,
  onCompose,
  onOpen,
}: {
  pathname: string
  onNavigate: (item: AppNavItem) => void
  onCompose: () => void
  onOpen: (id: string) => void
}) {
  const { size } = useAppShell()
  const [selected, setSelected] = React.useState<string[] | null>(null)
  // Selecting is a phone's way to act on several rows; the bar holds the actions.
  const selection = size === "phone" ? selected : null

  return (
    <AppShellMain>
      <AppShellHeader>
        <AppShellBreadcrumb items={[{ label: "Inbox" }]} />
        <AppShellHeaderActions
          actions={
            size === "phone" && !selection
              ? [
                  {
                    id: "select",
                    label: "Select",
                    onSelect: () => setSelected([]),
                    icon: ListChecksIcon,
                  },
                ]
              : []
          }
          primaryAction={{
            id: "compose",
            label: "Compose",
            onSelect: onCompose,
            icon: PencilIcon,
          }}
        />
      </AppShellHeader>
      <AppShellContent>
        <MessageList
          selected={selection}
          onOpen={onOpen}
          onToggle={(id) =>
            setSelected((current) =>
              current?.includes(id)
                ? current.filter((value) => value !== id)
                : [...(current ?? []), id]
            )
          }
        />
      </AppShellContent>
      <AppNavBottomBar
        groups={groups}
        pathname={pathname}
        onNavigate={onNavigate}
        search={<BottomNavSearch label="Search mail" />}
      />
      {selection ? (
        <SelectionBar
          count={selection.length}
          onDone={() => setSelected(null)}
        />
      ) : null}
    </AppShellMain>
  )
}

function AppShell05({
  pathname = "/inbox",
  onNavigate = noop,
  onCompose = noop,
}: {
  pathname?: string
  onNavigate?: (item: AppNavItem) => void
  onCompose?: () => void
}) {
  const [openId, setOpenId] = React.useState("1")
  const open = messages.find((item) => item.id === openId)

  return (
    <AppShell storageKey="app-shell-05">
      <Sidebar>
        <SidebarContent>
          <AppNav groups={groups} pathname={pathname} onNavigate={onNavigate} />
        </SidebarContent>
      </Sidebar>
      <Inbox
        pathname={pathname}
        onNavigate={onNavigate}
        onCompose={onCompose}
        onOpen={setOpenId}
      />
      <AppShellPanel id="message" label="Message" defaultOpen mobile="swap">
        <AppShellPanelHeader>
          <AppShellPanelClose />
          <AppShellPanelTitle>{open?.subject}</AppShellPanelTitle>
        </AppShellPanelHeader>
        <AppShellPanelContent>
          <Text className="p-4">From {open?.from}.</Text>
        </AppShellPanelContent>
      </AppShellPanel>
    </AppShell>
  )
}

export { AppShell05 }
