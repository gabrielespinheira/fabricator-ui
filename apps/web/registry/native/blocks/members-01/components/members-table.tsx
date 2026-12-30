import * as React from "react"
import {
  ChevronDownIcon,
  EllipsisIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import {
  formatAgo,
  formatDay,
  getRoleLabel,
  getRowName,
  type Invitation,
  isProblem,
  type MemberRole,
  type Person,
  type TeamRow,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import { MembersAvatar } from "@/registry/native/blocks/members-01/components/members-avatar"
import {
  MembersButton,
  MembersCheckbox,
  MembersMenuButton,
  type MembersMenuItem,
  MembersRolePicker,
} from "@/registry/native/blocks/members-01/components/members-controls"
import {
  MembersInvitationBadge,
  MembersTwoFactor,
} from "@/registry/native/blocks/members-01/components/members-status"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/native/ui/table"
import { Text } from "@/registry/native/ui/text"

/**
 * The name takes what the other columns leave, as the website's `w-full
 * max-w-0` does: the table would otherwise size it to its longest address.
 * It needs the table held to a width, since the table scrolls sideways.
 */
const NAME_COLUMN = { minWidth: 0 }

export type MembersTableProps = {
  rows: TeamRow[]
  now: string
  meId: string
  selectedIds: ReadonlySet<string>
  openId: string | null
  /** Why someone's role is fixed, or null when it can change. */
  getRoleNote: (row: TeamRow) => string | null
  getMenu: (row: TeamRow) => MembersMenuItem[][]
  onSelect: (id: string, isSelected: boolean) => void
  onOpen: (id: string) => void
  onRoleChange: (row: TeamRow, role: MemberRole) => void
  onResend: (invitation: Invitation) => void
  onFixAddress: (invitation: Invitation) => void
}

type RowProps = Omit<MembersTableProps, "rows"> & { row: TeamRow }

/**
 * Everyone in the workspace and everyone on the way in. The website's
 * `@container/members` is the page's column: below its `@lg` a phone's one
 * column becomes rows, each with what the other columns say on a second
 * line; from it the columns come in as the column widens. The wash of a row
 * bleeds past the page's edge; its text stays on it.
 */
export function MembersTable({ rows, ...props }: MembersTableProps) {
  const { width, onLayout } = useContentWidth()
  // A new width starts the table over: its column widths only grow and are
  // kept by position, so a column added on rotation would inherit its
  // neighbour's.
  const table = useContentWidth()
  const columns = {
    teams: reaches(width, "4xl"),
    active: reaches(width, "2xl"),
    twoFactor: reaches(width, "3xl"),
  }

  return (
    <View onLayout={onLayout}>
      {width === 0 ? null : reaches(width, "lg") ? (
        <View onLayout={table.onLayout} className="-mx-(--density-12)">
          {table.width > 0 ? (
            <Table
              key={Math.round(table.width)}
              accessibilityLabel="Members"
              style={{ width: table.width }}
            >
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="flex-1 ps-(--density-12)"
                    style={NAME_COLUMN}
                  >
                    Name
                  </TableHead>
                  <TableHead>Role</TableHead>
                  {columns.teams ? <TableHead>Teams</TableHead> : null}
                  {columns.active ? <TableHead>Last active</TableHead> : null}
                  {columns.twoFactor ? <TableHead>Two-factor</TableHead> : null}
                  <TableHead accessibilityLabel="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <MembersTableRow
                    key={row.id}
                    row={row}
                    columns={columns}
                    {...props}
                  />
                ))}
              </TableBody>
            </Table>
          ) : null}
        </View>
      ) : (
        <View
          role="list"
          accessibilityLabel="Members"
          className="-mx-(--density-12)"
        >
          {/* The table's header, for the eye: each row reads as one. */}
          <View
            aria-hidden
            className="h-(--density-36) justify-center px-(--density-12)"
          >
            <Text weight="medium">Name</Text>
          </View>
          {rows.map((row, index) => (
            <MembersListRow
              key={row.id}
              row={row}
              isStriped={index % 2 === 0}
              {...props}
            />
          ))}
        </View>
      )}
    </View>
  )
}

// A row's cells are its direct children: the native TableRow counts only
// those as columns, so each cell is written out here rather than in a
// component of its own.
function MembersTableRow({
  row,
  columns,
  now,
  meId,
  selectedIds,
  openId,
  getRoleNote,
  getMenu,
  onSelect,
  onOpen,
  onRoleChange,
  onResend,
  onFixAddress,
}: RowProps & {
  columns: { teams: boolean; active: boolean; twoFactor: boolean }
}) {
  const isSelected = selectedIds.has(row.id)
  const isLit = isSelected || openId === row.id
  const name = getRowName(row)
  const note = getRoleNote(row)

  return (
    <TableRow data-state={isLit ? "selected" : undefined}>
      <TableCell className="flex-1 ps-(--density-12)" style={NAME_COLUMN}>
        <View className="flex-row items-center gap-(--density-12)">
          <RowSelect
            row={row}
            isSelected={isSelected}
            isSelecting={selectedIds.size > 0}
            onSelect={onSelect}
          />
          <Pressable
            role="button"
            accessibilityLabel={describeRow(row, meId, now)}
            accessibilityHint="Opens their details"
            onPress={() => onOpen(row.id)}
            className="min-h-(--density-40) min-w-0 flex-1 justify-center gap-(--density-2) active:opacity-70"
          >
            <View className="flex-row items-center gap-(--density-8)">
              <Text
                weight="medium"
                numberOfLines={1}
                className="min-w-0 shrink text-foreground"
              >
                {name}
              </Text>
              {row.id === meId ? (
                <Text tone={isLit ? "default" : "muted"} className="shrink-0">
                  You
                </Text>
              ) : null}
              {row.kind === "invitation" ? (
                <View className="shrink-0">
                  <MembersInvitationBadge status={row.status} />
                </View>
              ) : null}
            </View>
            <Text
              variant="sm"
              tone={isLit ? "default" : "muted"}
              numberOfLines={1}
            >
              {row.kind === "invitation" && !row.name
                ? `Invited by ${row.invitedBy}`
                : row.email}
            </Text>
          </Pressable>
        </View>
      </TableCell>
      <TableCell>
        <MembersRolePicker
          label={`Role of ${name}`}
          value={row.role}
          note={note ?? undefined}
          isLocked={note !== null}
          canBeOwner={row.kind === "person"}
          onValueChange={(role) => onRoleChange(row, role)}
          trigger={{
            variant: "ghost",
            // Pulled out by its padding, so the role sits on the column's line.
            className: "-ms-(--density-10)",
            content: (
              <>
                <Text
                  variant="base"
                  weight="regular"
                  numberOfLines={1}
                  className="shrink-0 text-foreground"
                >
                  {getRoleLabel(row.role)}
                </Text>
                <ChevronDownIcon />
              </>
            ),
          }}
        />
      </TableCell>
      {columns.teams ? (
        <TableCell>
          <Text numberOfLines={1} className="max-w-40">
            {row.kind === "person" && row.teams.length > 0
              ? row.teams.join(", ")
              : "None"}
          </Text>
        </TableCell>
      ) : null}
      {columns.active ? (
        <TableCell className="tabular-nums">
          {row.kind === "person"
            ? formatActive(row, now)
            : formatInvited(row, now)}
        </TableCell>
      ) : null}
      {columns.twoFactor ? (
        <TableCell>
          {row.kind === "person" ? (
            <MembersTwoFactor isOn={row.hasTwoFactor} />
          ) : (
            <InvitationAction
              invitation={row}
              onResend={onResend}
              onFixAddress={onFixAddress}
            />
          )}
        </TableCell>
      ) : null}
      <TableCell className="items-end pe-(--density-8)">
        <MembersMenuButton
          label={`Actions for ${name}`}
          icon={EllipsisIcon}
          groups={getMenu(row)}
        />
      </TableCell>
    </TableRow>
  )
}

/**
 * A phone's member: the name, and what the table's other columns say on a
 * second line (a badge only for an invitation that needs someone). Odd rows
 * carry the table's stripe; selected and open ones its selected fill.
 */
function MembersListRow({
  row,
  isStriped,
  now,
  meId,
  selectedIds,
  openId,
  getMenu,
  onSelect,
  onOpen,
}: RowProps & { isStriped: boolean }) {
  const { size } = useAppShell()
  const isSelected = selectedIds.has(row.id)
  const isLit = isSelected || openId === row.id
  const name = getRowName(row)
  const tone = isLit ? "default" : "muted"

  return (
    <View
      role="listitem"
      className={cn(
        "corner-curve flex-row items-center gap-(--density-12) rounded-(--radius-control) py-(--density-6) ps-(--density-12) pe-(--density-4)",
        isLit ? "bg-active" : isStriped && "bg-hover/50"
      )}
    >
      <RowSelect
        row={row}
        isSelected={isSelected}
        isSelecting={selectedIds.size > 0}
        onSelect={onSelect}
      />
      <Pressable
        role="button"
        accessibilityLabel={describeRow(row, meId, now)}
        accessibilityHint="Opens their details"
        onPress={() => onOpen(row.id)}
        className="min-h-(--density-48) min-w-0 flex-1 justify-center gap-(--density-2) active:opacity-70"
      >
        <View className="flex-row items-center gap-(--density-8)">
          <Text weight="medium" numberOfLines={1} className="min-w-0 shrink">
            {name}
          </Text>
          {row.id === meId ? (
            <Text tone={tone} className="shrink-0">
              You
            </Text>
          ) : null}
        </View>
        <View className="flex-row items-center gap-(--density-8)">
          {isProblem(row) && row.kind === "invitation" ? (
            <MembersInvitationBadge status={row.status} />
          ) : null}
          <Text
            variant="sm"
            tone={tone}
            numberOfLines={1}
            className="min-w-0 shrink"
          >
            {getSummary(row, now)}
          </Text>
        </View>
      </Pressable>
      <MembersMenuButton
        label={`Actions for ${name}`}
        icon={EllipsisIcon}
        groups={getMenu(row)}
        size={size === "phone" ? "icon" : "icon-sm"}
      />
    </View>
  )
}

// The avatar is the checkbox once a selection has started: touch has no
// pointing at a row, so the first one is chosen from its menu's Select.
function RowSelect({
  row,
  isSelected,
  isSelecting,
  onSelect,
}: {
  row: TeamRow
  isSelected: boolean
  isSelecting: boolean
  onSelect: (id: string, isSelected: boolean) => void
}) {
  return (
    <View className="size-(--density-32) shrink-0 items-center justify-center">
      {isSelecting ? (
        <MembersCheckbox
          label={`Select ${getRowName(row)}`}
          checked={isSelected}
          onCheckedChange={(next) => onSelect(row.id, next)}
        />
      ) : (
        <MembersAvatar row={row} />
      )}
    </View>
  )
}

function InvitationAction({
  invitation,
  onResend,
  onFixAddress,
}: {
  invitation: Invitation
  onResend: (invitation: Invitation) => void
  onFixAddress: (invitation: Invitation) => void
}) {
  if (invitation.status === "pending") {
    return <Text>Once they join</Text>
  }
  return invitation.status === "undelivered" ? (
    <MembersButton
      variant="outline"
      size="sm"
      accessibilityLabel={`Fix address for ${getRowName(invitation)}`}
      onPress={() => onFixAddress(invitation)}
      className="self-start"
    >
      Fix address
    </MembersButton>
  ) : (
    <MembersButton
      variant="outline"
      size="sm"
      accessibilityLabel={`Resend the invitation to ${getRowName(invitation)}`}
      onPress={() => onResend(invitation)}
      className="self-start"
    >
      Resend
    </MembersButton>
  )
}

function getSummary(row: TeamRow, now: string) {
  const role = getRoleLabel(row.role)
  if (row.kind === "person")
    return `${role}, ${lowerFirst(formatActive(row, now))}`
  return row.status === "pending" ? `${role}, pending` : role
}

/** What VoiceOver reads for a row's name: the name and its second line. */
function describeRow(row: TeamRow, meId: string, now: string) {
  const status =
    row.kind === "invitation"
      ? {
          pending: "Pending",
          expired: "Expired",
          undelivered: "Not delivered",
        }[row.status]
      : null
  return [
    getRowName(row),
    row.id === meId && "You",
    status,
    getRoleLabel(row.role),
    row.kind === "person" ? formatActive(row, now) : formatInvited(row, now),
  ]
    .filter(Boolean)
    .join(", ")
}

function formatActive(person: Person, now: string) {
  const ago = formatAgo(person.lastActiveAt, now)
  return ago === "Now" ? "Active now" : ago
}

function formatInvited({ status, sentAt }: Invitation, now: string) {
  if (status === "expired") return `Sent ${formatDay(sentAt)}`
  return `Sent ${lowerFirst(formatAgo(sentAt, now))}`
}

function lowerFirst(text: string) {
  return /^(Active|Yesterday|Now)/.test(text)
    ? text.charAt(0).toLowerCase() + text.slice(1)
    : text
}
