// An admin sees who is in, changes a role, and invites people without typing
// much. The website's App Shell, on touch: a phone lists members as rows and
// opens a member's details in a sheet, with Invite people as the floating
// button; a tablet and a desktop list them as a table as wide as the page
// allows, with the details in the side panel beside it, or over it where
// there is no room.
//
// Everything a person has started lives here, above the layout: the team,
// the filter, the selection, the open member and the invitation being
// written, so turning the device and the theme switch keep them. The
// website's ?state=loading and ?state=error have no address to come from
// here, so the list is always the sample team.
import * as React from "react"
import {
  BanIcon,
  CircleCheckIcon,
  CopyIcon,
  DownloadIcon,
  LinkIcon,
  LogOutIcon,
  MailIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  UserIcon,
  UserRoundXIcon,
} from "@fabricator-ui/icons-react-native"
import * as Clipboard from "expo-clipboard"
import { View } from "react-native"

import {
  ME_ID,
  SAMPLE_NOW,
  SAMPLE_ROWS,
  SEATS,
  SIGN_IN_DOMAINS,
  WORKSPACE,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-data"
import {
  filterRows,
  getPeople,
  getRemovalBlock,
  getRoleChange,
  getTeamSummary,
  type Invitation,
  isProblem,
  type MemberRole,
  type MembersFilter,
  sortRows,
  type TeamRow,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import {
  MembersButton,
  type MembersMenuItem,
  MembersMenuItems,
  MembersViewPanel,
  MembersViewTabs,
  notifyMembers,
} from "@/registry/native/blocks/members-01/components/members-controls"
import { MembersDetail } from "@/registry/native/blocks/members-01/components/members-detail"
import {
  MembersDemoteDialog,
  MembersFixAddressDialog,
  MembersOnlyOwnerDialog,
  MembersRemoveDialog,
} from "@/registry/native/blocks/members-01/components/members-dialogs"
import { MembersInviteDialog } from "@/registry/native/blocks/members-01/components/members-invite-dialog"
import { MembersSidebar } from "@/registry/native/blocks/members-01/components/members-sidebar"
import { MembersTable } from "@/registry/native/blocks/members-01/components/members-table"
import {
  MembersSelectionBar,
  MembersToolbar,
} from "@/registry/native/blocks/members-01/components/members-toolbar"
import { useMembers } from "@/registry/native/blocks/members-01/hooks/use-members"
import {
  AppShell,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  AppShellPanelTrigger,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"

const EMPTY_FILTER: MembersFilter = { view: "all", query: "", roles: [] }

type DialogState =
  | { kind: "invite" }
  | { kind: "remove"; ids: string[] }
  | { kind: "demote"; role: MemberRole }
  | { kind: "only-owner" }
  | { kind: "fix"; id: string }

/**
 * Whether the member panel is open, kept across a turn of the device. The
 * shell remembers a panel that floats apart from one that docks, so a
 * member open over the list in portrait would close in landscape, beside
 * it; this opens it again where it lands. A panel that lands floating while
 * a dialog is open waits for the dialog to close, so it can't cover it.
 */
function useMemberPanel(isDialogOpen: boolean) {
  const panel = useShellPanel("member")
  const [isShown, setShown] = React.useState(false)
  const [isWaiting, setWaiting] = React.useState(false)
  const wasFloating = React.useRef(panel.isFloating)
  const { open, isFloating, setOpen } = panel
  React.useEffect(() => {
    if (wasFloating.current !== isFloating) {
      wasFloating.current = isFloating
      if (!isShown || open) return
      if (isFloating && isDialogOpen) setWaiting(true)
      else setOpen(true)
      return
    }
    if (isWaiting) {
      if (open) setWaiting(false)
      else if (!isDialogOpen) {
        setWaiting(false)
        setOpen(true)
      }
      return
    }
    setShown(open)
  }, [open, isFloating, isShown, isWaiting, isDialogOpen, setOpen])
  return panel
}

type Members01Props = {
  /** Opens one of your pages by its address, such as "/settings/members". */
  onNavigate?: (href: string) => void
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}

function Members({ onNavigate, onSignOut }: Members01Props) {
  const { size } = useAppShell()

  const me = getPeople(SAMPLE_ROWS).find(({ id }) => id === ME_ID)
  const members = useMembers({
    rows: SAMPLE_ROWS,
    seats: SEATS,
    now: SAMPLE_NOW,
    invitedBy: me?.name ?? "",
  })
  const { rows } = members
  const people = getPeople(rows)

  const [filter, setFilter] = React.useState(EMPTY_FILTER)
  const [selection, setSelection] = React.useState<ReadonlySet<string>>(
    new Set()
  )
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [dialog, setDialog] = React.useState<DialogState | null>(null)
  // A closing dialog keeps what it says until it is gone.
  const [lastDialog, setLastDialog] = React.useState<DialogState | null>(null)
  if (dialog && dialog !== lastDialog) setLastDialog(dialog)
  const shown = dialog ?? lastDialog
  const panel = useMemberPanel(dialog !== null)

  const visible = filterRows(sortRows(rows), filter)
  const selected = visible.filter(({ id }) => selection.has(id))
  const openRow = rows.find(({ id }) => id === openId) ?? null
  const isFiltered = filter.query.trim() !== "" || filter.roles.length > 0

  const clearSelection = () => setSelection(new Set())
  const closeDialog = (isOpen: boolean) => {
    if (!isOpen) setDialog(null)
  }

  const open = (id: string) => {
    setOpenId(id)
    panel.setOpen(true)
  }

  const select = (id: string, isSelected: boolean) =>
    setSelection((current) => {
      const next = new Set(current)
      if (isSelected) next.add(id)
      else next.delete(id)
      return next
    })

  const getRoleNote = (row: TeamRow) => {
    if (row.kind !== "person") return null
    const change = getRoleChange(
      people,
      row,
      row.role === "member" ? "viewer" : "member",
      ME_ID
    )
    return change.kind === "blocked" ? change.reason : null
  }

  const changeRole = (row: TeamRow, role: MemberRole) => {
    if (row.kind === "invitation") {
      members.changeRole([row.id], role)
      return
    }
    const change = getRoleChange(people, row, role, ME_ID)
    if (change.kind === "blocked") notifyMembers(change.reason)
    else if (change.kind === "confirm-self") setDialog({ kind: "demote", role })
    else members.changeRole([row.id], role)
  }

  const requestRemove = (ids: string[]) => {
    const going = rows.filter(({ id }) => ids.includes(id))
    const [only] = going
    if (going.length === 1 && only?.kind === "person") {
      if (getRemovalBlock(people, only, ME_ID)) {
        setDialog({ kind: "only-owner" })
        return
      }
      // Nothing to hand over: do it, and offer the way back.
      if (only.id !== ME_ID && only.owns.projects + only.owns.reports === 0) {
        members.remove(ids)
        return
      }
    }
    setDialog({ kind: "remove", ids })
  }

  const resend = (invitation: Invitation) => {
    if (invitation.status === "undelivered") {
      setDialog({ kind: "fix", id: invitation.id })
    } else {
      members.resend(invitation.id)
    }
  }

  const getMenu = (row: TeamRow): MembersMenuItem[][] => {
    const first: MembersMenuItem[] = [
      {
        id: "open",
        label: "View details",
        icon: UserIcon,
        onSelect: () => open(row.id),
      },
      {
        id: "copy",
        label: "Copy email",
        icon: CopyIcon,
        onSelect: () => {
          void Clipboard.setStringAsync(row.email)
          notifyMembers("Email copied")
        },
      },
      {
        id: "select",
        label: "Select",
        icon: CircleCheckIcon,
        onSelect: () => select(row.id, true),
      },
    ]
    if (row.kind === "invitation") {
      return [
        [
          {
            id: "resend",
            label:
              row.status === "undelivered"
                ? "Fix address…"
                : "Resend invitation",
            icon: row.status === "undelivered" ? PencilIcon : SendIcon,
            onSelect: () => resend(row),
          },
          ...first,
        ],
        [
          {
            id: "revoke",
            label: "Revoke invitation",
            icon: BanIcon,
            isDestructive: true,
            onSelect: () => members.revoke(row.id),
          },
        ],
      ]
    }
    return [
      first,
      [
        row.id === ME_ID
          ? {
              id: "leave",
              label: "Leave workspace…",
              icon: LogOutIcon,
              isDestructive: true,
              onSelect: () => requestRemove([row.id]),
            }
          : {
              id: "remove",
              label:
                row.owns.projects + row.owns.reports > 0
                  ? "Remove from workspace…"
                  : "Remove from workspace",
              icon: UserRoundXIcon,
              isDestructive: true,
              onSelect: () => requestRemove([row.id]),
            },
      ],
    ]
  }

  const removableRows = (ids: string[]) =>
    rows.filter(
      (row) =>
        ids.includes(row.id) &&
        (row.kind === "invitation" || !getRemovalBlock(people, row, ME_ID))
    )

  const settings = onNavigate
    ? { label: "Settings", onSelect: () => onNavigate("/settings") }
    : { label: "Settings" }

  return (
    <>
      <MembersSidebar
        user={{
          name: me?.name ?? "",
          email: me?.email,
          avatarUrl: me?.photo,
        }}
        problemCount={rows.filter(isProblem).length}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
      />
      <AppShellMain>
        <AppShellHeader>
          <AppShellBreadcrumb items={[settings, { label: "Members" }]} />
          <AppShellHeaderActions
            className="ms-auto"
            primaryAction={{
              id: "invite",
              label: "Invite people",
              icon: PlusIcon,
              onSelect: () => setDialog({ kind: "invite" }),
            }}
            menuLabel="Members options"
            menu={
              <MembersMenuItems
                groups={[
                  [
                    {
                      id: "export",
                      label: "Export as CSV",
                      icon: DownloadIcon,
                      // Download from your server's export.
                      onSelect: () =>
                        notifyMembers("acme-members.csv downloaded"),
                    },
                  ],
                  [
                    {
                      id: "link",
                      label: "Copy invite link",
                      icon: LinkIcon,
                      onSelect: () => notifyMembers("Invite link copied"),
                    },
                  ],
                ]}
              />
            }
          />
          <AppShellPanelTrigger panel="member" />
        </AppShellHeader>
        <AppShellContent size="lg" keyboardShouldPersistTaps="handled">
          <View className="gap-(--density-gap-24)">
            <View className="gap-(--density-4)">
              <AppShellPageTitle>Members</AppShellPageTitle>
              <Text tone="muted" tabular>
                {getTeamSummary(rows, members.seats)}
              </Text>
            </View>
            <MembersViewTabs
              value={filter.view}
              onValueChange={(view) => setFilter({ ...filter, view })}
            >
              {selected.length > 0 ? (
                <MembersSelectionBar
                  count={selected.length}
                  total={visible.length}
                  onRoleChange={(role) => {
                    const ids = selected
                      .filter((row) => getRoleNote(row) === null)
                      .map(({ id }) => id)
                    members.changeRole(ids, role)
                    clearSelection()
                  }}
                  onRemove={() => requestRemove(selected.map(({ id }) => id))}
                  onSelectAll={() =>
                    setSelection(new Set(visible.map(({ id }) => id)))
                  }
                  onClear={clearSelection}
                />
              ) : (
                <MembersToolbar
                  filter={filter}
                  count={visible.length}
                  total={rows.length}
                  onFilterChange={setFilter}
                  onClear={() =>
                    setFilter({ ...EMPTY_FILTER, view: filter.view })
                  }
                />
              )}
              <MembersViewPanel value={filter.view}>
                {visible.length === 0 ? (
                  <MembersEmpty
                    filter={filter}
                    isFiltered={isFiltered}
                    onClear={() => setFilter(EMPTY_FILTER)}
                    onInvite={() => setDialog({ kind: "invite" })}
                  />
                ) : (
                  <MembersTable
                    rows={visible}
                    now={SAMPLE_NOW}
                    meId={ME_ID}
                    selectedIds={new Set(selected.map(({ id }) => id))}
                    openId={panel.open ? openId : null}
                    getRoleNote={getRoleNote}
                    getMenu={getMenu}
                    onSelect={select}
                    onOpen={open}
                    onRoleChange={changeRole}
                    onResend={resend}
                    onFixAddress={resend}
                  />
                )}
              </MembersViewPanel>
            </MembersViewTabs>
          </View>
        </AppShellContent>
      </AppShellMain>
      <AppShellPanel id="member" label="Member details" defaultWidth={340}>
        <AppShellPanelHeader>
          <AppShellPanelTitle>Details</AppShellPanelTitle>
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent contentContainerClassName="grow">
          <MembersDetail
            row={openRow}
            now={SAMPLE_NOW}
            roleNote={openRow ? getRoleNote(openRow) : null}
            onRoleChange={changeRole}
            onResend={resend}
            onRevoke={(invitation) => members.revoke(invitation.id)}
          />
        </AppShellPanelContent>
      </AppShellPanel>

      <MembersInviteDialog
        open={dialog?.kind === "invite"}
        onOpenChange={closeDialog}
        isPhone={size === "phone"}
        rows={rows}
        seats={members.seats}
        domains={SIGN_IN_DOMAINS}
        now={SAMPLE_NOW}
        onInvite={members.invite}
        onAddSeats={members.addSeats}
      />
      <MembersOnlyOwnerDialog
        open={dialog?.kind === "only-owner"}
        onOpenChange={closeDialog}
        workspace={WORKSPACE}
        people={people}
        meId={ME_ID}
        onMakeOwner={(person) => members.changeRole([person.id], "owner")}
      />
      {shown?.kind === "remove" ? (
        <MembersRemoveDialog
          open={dialog?.kind === "remove"}
          onOpenChange={closeDialog}
          rows={removableRows(shown.ids)}
          people={people}
          onRemove={(heirId) => {
            members.remove(
              removableRows(shown.ids).map(({ id }) => id),
              heirId
            )
            clearSelection()
          }}
        />
      ) : null}
      {shown?.kind === "demote" ? (
        <MembersDemoteDialog
          open={dialog?.kind === "demote"}
          onOpenChange={closeDialog}
          role={shown.role}
          onConfirm={() => members.changeRole([ME_ID], shown.role)}
        />
      ) : null}
      {shown?.kind === "fix" ? (
        <FixAddress
          key={shown.id}
          id={shown.id}
          rows={rows}
          open={dialog?.kind === "fix"}
          onOpenChange={closeDialog}
          onSend={(email) => members.resend(shown.id, email)}
        />
      ) : null}
    </>
  )
}

function FixAddress({
  id,
  rows,
  ...props
}: {
  id: string
  rows: TeamRow[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSend: (email: string) => void
}) {
  const invitation = rows.find(
    (row): row is Invitation => row.kind === "invitation" && row.id === id
  )
  // The address it opened with, so the words hold while the dialog closes.
  const [original] = React.useState(invitation)
  if (!original) return null
  return (
    <MembersFixAddressDialog
      invitation={original}
      domains={SIGN_IN_DOMAINS}
      {...props}
    />
  )
}

function MembersEmpty({
  filter,
  isFiltered,
  onClear,
  onInvite,
}: {
  filter: MembersFilter
  isFiltered: boolean
  onClear: () => void
  onInvite: () => void
}) {
  if (isFiltered) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchIcon />
          </EmptyMedia>
          <EmptyTitle>
            {filter.query.trim()
              ? `Nobody matches "${filter.query.trim()}"`
              : "Nobody has that role"}
          </EmptyTitle>
          <EmptyDescription>
            Try a shorter name, or clear the search and filters.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <MembersButton variant="outline" onPress={onClear}>
            Clear search and filters
          </MembersButton>
        </EmptyContent>
      </Empty>
    )
  }
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MailIcon />
        </EmptyMedia>
        <EmptyTitle>No invitations waiting</EmptyTitle>
        <EmptyDescription>
          People you invite show here until they join.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <MembersButton variant="outline" onPress={onInvite}>
          Invite people
        </MembersButton>
      </EmptyContent>
    </Empty>
  )
}

export function Members01(props: Members01Props) {
  return (
    <AppShell storage={null} storageKey="members-01">
      <Members {...props} />
    </AppShell>
  )
}
