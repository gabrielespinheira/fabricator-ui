import * as React from "react"
import {
  ChevronDownIcon,
  MonitorIcon,
  SmartphoneIcon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  describeOwned,
  formatAgo,
  formatDay,
  getFirstName,
  getRoleLabel,
  getRowName,
  type Invitation,
  type MemberRole,
  type MemberSession,
  type Person,
  type TeamRow,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import { MembersAvatar } from "@/registry/native/blocks/members-01/components/members-avatar"
import {
  MembersButton,
  MembersRolePicker,
  notifyMembers,
} from "@/registry/native/blocks/members-01/components/members-controls"
import {
  MembersInvitationBadge,
  MembersTwoFactor,
} from "@/registry/native/blocks/members-01/components/members-status"
import { Badge } from "@/registry/native/ui/badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

type DetailProps = {
  now: string
  roleNote: string | null
  onRoleChange: (row: TeamRow, role: MemberRole) => void
}

/** One person: what they can reach, where they are signed in, what they did. */
export function MembersDetail({
  row,
  onResend,
  onRevoke,
  ...props
}: DetailProps & {
  row: TeamRow | null
  onResend: (invitation: Invitation) => void
  onRevoke: (invitation: Invitation) => void
}) {
  if (!row) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon />
          </EmptyMedia>
          <EmptyTitle>Nobody open</EmptyTitle>
          <EmptyDescription>
            Choose a name to see their access, sessions and activity.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <View className="gap-(--density-gap-24) p-(--density-16)">
      <View className="flex-row items-center gap-(--density-12)">
        <MembersAvatar row={row} size="lg" />
        <View className="min-w-0 flex-1 items-start gap-(--density-2)">
          <Text variant="h4" weight="medium" role="heading">
            {getRowName(row)}
          </Text>
          {row.name ? (
            <Text variant="sm" tone="muted" numberOfLines={1}>
              {row.email}
            </Text>
          ) : null}
        </View>
      </View>
      {row.kind === "person" ? (
        <PersonDetail key={row.id} person={row} {...props} />
      ) : (
        <InvitationDetail
          invitation={row}
          onResend={onResend}
          onRevoke={onRevoke}
          {...props}
        />
      )}
    </View>
  )
}

function RoleValue({
  row,
  roleNote,
  onRoleChange,
}: Omit<DetailProps, "now"> & { row: TeamRow }) {
  return (
    <MembersRolePicker
      label={`Role of ${getRowName(row)}`}
      value={row.role}
      note={roleNote ?? undefined}
      isLocked={roleNote !== null}
      canBeOwner={row.kind === "person"}
      onValueChange={(role) => onRoleChange(row, role)}
      trigger={{
        variant: "ghost",
        className: "-me-(--density-10) -my-(--density-6) shrink-0",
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
  )
}

/** The website's definition list: a term, and its value at the end. */
function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <View className="min-h-(--density-24) flex-row items-center justify-between gap-(--density-16)">
      <Text tone="muted" className="min-w-0 shrink">
        {term}
      </Text>
      {typeof children === "string" ? (
        <Text className="min-w-0 shrink text-end text-foreground">
          {children}
        </Text>
      ) : (
        <View className="min-w-0 flex-1 flex-row justify-end">{children}</View>
      )}
    </View>
  )
}

function Facts({ children }: { children: React.ReactNode }) {
  return <View className="gap-(--density-12)">{children}</View>
}

function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <View className="gap-(--density-8)">
      <View className="min-h-(--density-28) flex-row items-center justify-between gap-(--density-8)">
        <Text weight="medium" role="heading">
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  )
}

function Nothing({ children }: { children: React.ReactNode }) {
  return <Text tone="muted">{children}</Text>
}

function PersonDetail({
  person,
  now,
  ...role
}: DetailProps & { person: Person }) {
  const [ended, setEnded] = React.useState<string[]>([])
  const sessions = person.sessions.filter(({ id }) => !ended.includes(id))
  const others = sessions.filter(({ isCurrent }) => !isCurrent)
  const owned = describeOwned(person.owns)

  const end = (ids: string[], message: string) => {
    setEnded((current) => [...current, ...ids])
    notifyMembers(message)
  }

  return (
    <>
      <Facts>
        <Fact term="Role">
          <RoleValue row={person} {...role} />
        </Fact>
        <Fact term="Two-factor">
          <MembersTwoFactor isOn={person.hasTwoFactor} />
        </Fact>
        <Fact term="Signs in with">{person.signIn}</Fact>
        <Fact term="Owns">
          {owned ? (
            <Text className="text-end text-foreground">{owned}</Text>
          ) : (
            <Text tone="muted">Nothing</Text>
          )}
        </Fact>
        <Fact term="Joined">
          <Text tabular className="text-foreground">
            {formatMonth(person.joinedAt)}
          </Text>
        </Fact>
      </Facts>
      <Section title="Teams">
        {person.teams.length > 0 ? (
          <View className="flex-row flex-wrap gap-(--density-6)">
            {person.teams.map((team) => (
              <Badge key={team} variant="secondary">
                {team}
              </Badge>
            ))}
          </View>
        ) : (
          <Nothing>In no team yet.</Nothing>
        )}
      </Section>
      <Section
        title="Sessions"
        action={
          others.length > 1 ? (
            <MembersButton
              variant="ghost"
              size="sm"
              className="-me-(--density-10)"
              onPress={() =>
                end(
                  others.map(({ id }) => id),
                  `${getFirstName(person.name)} signed out everywhere`
                )
              }
            >
              Sign out all
            </MembersButton>
          ) : null
        }
      >
        {sessions.length > 0 ? (
          <ItemGroup className="gap-(--density-4)">
            {sessions.map((session) => (
              <SessionItem
                key={session.id}
                session={session}
                now={now}
                onEnd={() => end([session.id], `${session.device} signed out`)}
              />
            ))}
          </ItemGroup>
        ) : (
          <Nothing>Signed out everywhere.</Nothing>
        )}
      </Section>
      <Section title="Activity">
        {person.activity.length > 0 ? (
          <View role="list" className="gap-(--density-10)">
            {person.activity.map((entry) => (
              <View
                key={entry.id}
                role="listitem"
                className="flex-row items-baseline justify-between gap-(--density-12)"
              >
                <Text className="min-w-0 shrink text-foreground">
                  {entry.text}
                </Text>
                <Text variant="sm" tone="muted" tabular className="shrink-0">
                  {formatAgo(entry.at, now)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Nothing>Nothing in the last 30 days.</Nothing>
        )}
      </Section>
    </>
  )
}

function SessionItem({
  session,
  now,
  onEnd,
}: {
  session: MemberSession
  now: string
  onEnd: () => void
}) {
  return (
    <Item role="listitem" variant="muted" size="xs">
      <ItemMedia variant="icon">
        {session.kind === "desktop" ? <MonitorIcon /> : <SmartphoneIcon />}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{session.device}</ItemTitle>
        <ItemDescription className="text-foreground/70 tabular-nums">
          {session.place},{" "}
          {session.isCurrent
            ? "this device"
            : formatAgo(session.lastActiveAt, now)}
        </ItemDescription>
      </ItemContent>
      {!session.isCurrent ? (
        <ItemActions>
          <MembersButton
            variant="ghost"
            size="sm"
            accessibilityLabel={`Sign out ${session.device}`}
            onPress={onEnd}
          >
            Sign out
          </MembersButton>
        </ItemActions>
      ) : null}
    </Item>
  )
}

function InvitationDetail({
  invitation,
  now,
  onResend,
  onRevoke,
  ...role
}: DetailProps & {
  invitation: Invitation
  onResend: (invitation: Invitation) => void
  onRevoke: (invitation: Invitation) => void
}) {
  return (
    <>
      <Facts>
        <Fact term="Status">
          <MembersInvitationBadge status={invitation.status} />
        </Fact>
        <Fact term="Role">
          <RoleValue row={invitation} {...role} />
        </Fact>
        <Fact term="Invited by">{invitation.invitedBy}</Fact>
        <Fact term="Sent">
          <Text tabular className="text-foreground">
            {formatAgo(invitation.sentAt, now)}
          </Text>
        </Fact>
      </Facts>
      <View className="flex-row flex-wrap gap-(--density-8)">
        <MembersButton
          variant="outline"
          className="flex-1"
          onPress={() => onResend(invitation)}
        >
          {invitation.status === "undelivered" ? "Fix address" : "Resend"}
        </MembersButton>
        <MembersButton
          variant="destructive"
          className="flex-1"
          onPress={() => onRevoke(invitation)}
        >
          Revoke
        </MembersButton>
      </View>
    </>
  )
}

function formatMonth(iso: string) {
  return `${formatDay(iso)}, ${iso.slice(0, 4)}`
}
