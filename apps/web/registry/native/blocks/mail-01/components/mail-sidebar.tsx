// Accounts, folders with their counts, labels and the person's menu. A phone
// opens it from the list's header; a tablet, or an iPad under 1100pt, keeps it
// as an icon rail, as the website does in a narrow window.
import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

import {
  MAIL_ACCOUNTS,
  MAIL_CONTACTS,
  MAIL_LABELS,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-data"
import {
  findContact,
  type MailAccountId,
  type MailFolder,
  type MailLabelId,
  type MailView,
  ME,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  type MailIcon,
  notifyMail,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import { MAIL_LABEL_DOTS } from "@/registry/native/blocks/mail-01/lib/mail-label-dots"
import { AppNav, type AppNavGroup } from "@/registry/native/ui/app-nav"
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
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

const FOLDERS: { id: MailFolder; label: string; icon: MailIcon }[] = [
  { id: "inbox", label: "Inbox", icon: mailIcons.inbox },
  { id: "starred", label: "Starred", icon: mailIcons.star },
  { id: "snoozed", label: "Snoozed", icon: mailIcons.snooze },
  { id: "sent", label: "Sent", icon: mailIcons.sent },
  { id: "drafts", label: "Drafts", icon: mailIcons.draft },
  { id: "archive", label: "Archive", icon: mailIcons.archive },
  { id: "spam", label: "Spam", icon: mailIcons.spam },
  { id: "trash", label: "Trash", icon: mailIcons.trash },
]

/** The name of what the list shows: a folder's or a label's. */
export function getMailViewLabel(view: MailView) {
  return view.kind === "folder"
    ? (FOLDERS.find(({ id }) => id === view.folder)?.label ?? "Mail")
    : (MAIL_LABELS.find(({ id }) => id === view.label)?.name ?? "Mail")
}

/** The id AppNav knows a view by: the folder's id, or "label:<id>". */
function getViewId(view: MailView) {
  return view.kind === "folder" ? view.folder : `label:${view.label}`
}

type MailCounts = { inbox: number; drafts: number; spam: number }

/** A label's colour, in an icon's box; its name is always beside it. */
function LabelDot({ id }: { id: MailLabelId }) {
  return (
    <View
      aria-hidden
      className="size-(--density-icon-16) items-center justify-center"
    >
      <MailLabelMark id={id} />
    </View>
  )
}

/** A label's dot, wherever its name stands beside it. */
export function MailLabelMark({ id }: { id: MailLabelId }) {
  return (
    <View
      aria-hidden
      className={cn("size-(--density-8) rounded-full", MAIL_LABEL_DOTS[id])}
    />
  )
}

function getGroups(counts: MailCounts): AppNavGroup[] {
  const badges: Partial<Record<MailFolder, number>> = counts
  return [
    {
      id: "folders",
      // No hrefs: the folders switch the list in place.
      items: FOLDERS.map(({ id, label, icon }) => ({
        id,
        label,
        icon,
        badge: badges[id] || undefined,
      })),
    },
    {
      id: "labels",
      label: "Labels",
      items: MAIL_LABELS.map(({ id, name }) => ({
        id: `label:${id}`,
        label: name,
        icon: <LabelDot id={id} />,
      })),
    },
  ]
}

/** Accounts, folders with their counts, labels and the person's menu. */
export function MailSidebar({
  accountId,
  view,
  counts,
  onAccountChange,
  onViewChange,
  onSignOut,
}: {
  accountId: MailAccountId
  view: MailView
  counts: MailCounts
  onAccountChange: (id: MailAccountId) => void
  onViewChange: (view: MailView) => void
  onSignOut: () => void
}) {
  const groups = React.useMemo(() => getGroups(counts), [counts])
  const me = findContact(MAIL_CONTACTS, ME)
  const { state, isMobile } = useSidebar()

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="flex-row items-center gap-(--density-4)">
        <View className="min-w-0 flex-1">
          <WorkspaceSwitcher
            label="Accounts"
            createLabel="Add account"
            workspaces={MAIL_ACCOUNTS.map(({ id, name, email }) => ({
              id,
              name,
              description: email,
            }))}
            activeId={accountId}
            onSelect={(id) => {
              const account = MAIL_ACCOUNTS.find((entry) => entry.id === id)
              if (account) onAccountChange(account.id)
            }}
            onCreate={() => notifyMail("Adding an account opens here.")}
          />
        </View>
        {/* The rail has no room for it; the list's header has one then. */}
        {state === "expanded" && !isMobile ? (
          <SidebarTrigger className="shrink-0" />
        ) : null}
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          aria-label="Mail"
          groups={groups}
          activeId={getViewId(view)}
          onNavigate={(item) => {
            const label = MAIL_LABELS.find(
              ({ id }) => `label:${id}` === item.id
            )
            if (label) {
              onViewChange({ kind: "label", label: label.id })
              return
            }
            const folder = FOLDERS.find(({ id }) => id === item.id)
            if (folder) onViewChange({ kind: "folder", folder: folder.id })
          }}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu
          // The address is the account's, at the top.
          user={{ name: me?.name ?? "", avatarUrl: me?.avatar }}
        >
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={() => notifyMail("Your profile opens here.")}
            >
              <mailIcons.profile />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={() => notifyMail("Mail settings open here.")}
            >
              <mailIcons.settings />
              Mail settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={onSignOut}>
              <mailIcons.signOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
