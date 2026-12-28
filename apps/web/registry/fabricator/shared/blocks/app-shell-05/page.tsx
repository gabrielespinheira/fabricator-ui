"use client"

import * as React from "react"

import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
} from "@/registry/bases/__base__/ui/app-nav"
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
} from "@/registry/bases/__base__/ui/app-shell"
import {
  BottomNavAction,
  BottomNavGroup,
  BottomNavSearch,
  BottomNavSpacer,
} from "@/registry/bases/__base__/ui/bottom-nav"
import { Sidebar, SidebarContent } from "@/registry/bases/__base__/ui/sidebar"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Mobile first: on phones the bottom bar holds the main places, a search
// that opens over the tabs and the primary action. Select turns the list
// into a selection, and the bar trades the tabs for what applies to it.
// Opening a message swaps the screen to it. From tablets up, the same shell
// shows a sidebar and docks the message beside the list.

const homeIcon = (
  <IconPlaceholder
    lucide="HomeIcon"
    tabler="IconHome"
    hugeicons="Home01Icon"
    phosphor="HouseIcon"
    remixicon="RiHomeLine"
  />
)
const inboxIcon = (
  <IconPlaceholder
    lucide="InboxIcon"
    tabler="IconInbox"
    hugeicons="InboxIcon"
    phosphor="TrayIcon"
    remixicon="RiInboxLine"
  />
)
const settingsIcon = (
  <IconPlaceholder
    lucide="SettingsIcon"
    tabler="IconSettings"
    hugeicons="SettingsIcon"
    phosphor="GearIcon"
    remixicon="RiSettingsLine"
  />
)

const groups: AppNavGroup[] = [
  {
    id: "main",
    items: [
      { id: "home", label: "Home", href: "/", icon: homeIcon, mobile: "tab" },
      {
        id: "inbox",
        label: "Inbox",
        href: "/inbox",
        icon: inboxIcon,
        badge: 3,
        mobile: "tab",
      },
      {
        id: "settings",
        label: "Settings",
        href: "/settings",
        icon: settingsIcon,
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
    <ul className="flex flex-col">
      {messages.map((item) => {
        const isSelected = selected?.includes(item.id) ?? false
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={selected ? isSelected : undefined}
              className="flex w-full items-center gap-(--density-gap-12) border-b px-(--density-gap-16) py-(--density-gap-12) text-start hover:bg-muted/50"
              onClick={() => {
                if (selected) {
                  onToggle(item.id)
                  return
                }
                onOpen(item.id)
                message.setOpen(true)
              }}
            >
              {selected && (
                <span
                  aria-hidden
                  data-selected={isSelected || undefined}
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border text-primary-foreground data-selected:border-primary data-selected:bg-primary"
                >
                  {isSelected && (
                    <IconPlaceholder
                      lucide="CheckIcon"
                      tabler="IconCheck"
                      hugeicons="Tick02Icon"
                      phosphor="CheckIcon"
                      remixicon="RiCheckLine"
                      className="size-3.5"
                    />
                  )}
                </span>
              )}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium">{item.from}</span>
                <span className="text-muted-foreground">{item.subject}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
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
      <BottomNavAction label="Done" showLabel onClick={onDone} />
      <BottomNavSpacer />
      <BottomNavGroup>
        <BottomNavAction
          label="Mark as read"
          disabled={count === 0}
          onClick={onDone}
          icon={
            <IconPlaceholder
              lucide="MailOpenIcon"
              tabler="IconMailOpened"
              hugeicons="MailOpen01Icon"
              phosphor="EnvelopeOpenIcon"
              remixicon="RiMailOpenLine"
            />
          }
        />
        <BottomNavAction
          label="Archive"
          badge={count > 0 ? count : undefined}
          disabled={count === 0}
          onClick={onDone}
          icon={
            <IconPlaceholder
              lucide="ArchiveIcon"
              tabler="IconArchive"
              hugeicons="Archive02Icon"
              phosphor="ArchiveIcon"
              remixicon="RiArchiveLine"
            />
          }
        />
      </BottomNavGroup>
    </AppShellBottomBar>
  )
}

function Inbox({ onOpen }: { onOpen: (id: string) => void }) {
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
                    icon: (
                      <IconPlaceholder
                        lucide="ListChecksIcon"
                        tabler="IconListCheck"
                        hugeicons="CheckListIcon"
                        phosphor="ListChecksIcon"
                        remixicon="RiListCheck3"
                      />
                    ),
                  },
                ]
              : []
          }
          primaryAction={{
            id: "compose",
            label: "Compose",
            onSelect: () => {},
            icon: (
              <IconPlaceholder
                lucide="PencilIcon"
                tabler="IconPencil"
                hugeicons="PencilEdit01Icon"
                phosphor="PencilSimpleIcon"
                remixicon="RiPencilLine"
              />
            ),
          }}
        />
      </AppShellHeader>
      <AppShellContent>
        <h1 className="sr-only">Inbox</h1>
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
        pathname="/inbox"
        search={<BottomNavSearch label="Search mail" />}
      />
      {selection && (
        <SelectionBar
          count={selection.length}
          onDone={() => setSelected(null)}
        />
      )}
    </AppShellMain>
  )
}

export default function Page() {
  const [openId, setOpenId] = React.useState("1")
  const open = messages.find((item) => item.id === openId)

  return (
    <AppShell storageKey="app-shell-05">
      <Sidebar>
        <SidebarContent>
          <AppNav groups={groups} pathname="/inbox" />
        </SidebarContent>
      </Sidebar>
      <Inbox onOpen={setOpenId} />
      <AppShellPanel id="message" label="Message" defaultOpen mobile="swap">
        <AppShellPanelHeader>
          <AppShellPanelClose />
          <AppShellPanelTitle>{open?.subject}</AppShellPanelTitle>
        </AppShellPanelHeader>
        <AppShellPanelContent className="p-(--density-gap-16)">
          From {open?.from}.
        </AppShellPanelContent>
      </AppShellPanel>
    </AppShell>
  )
}
