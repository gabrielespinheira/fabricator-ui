import * as React from "react"
import { TriangleAlertIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import {
  BILLING_PEOPLE,
  SAMPLE_NOW,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  type BillingAccount,
  type BillingForecast,
  formatCount,
  formatDay,
  formatStorage,
  formatWeekday,
  getPlan,
  getUsageForecast,
  getUsageReset,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { BillingLoadable } from "@/registry/native/blocks/billing-01/components/billing-controls"
import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/registry/native/ui/avatar"
import { Badge } from "@/registry/native/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/native/ui/card"
import { Progress } from "@/registry/native/ui/progress"
import { Text } from "@/registry/native/ui/text"

function LevelBadge({ forecast }: { forecast: BillingForecast }) {
  if (forecast.level === "ok") return null
  if (forecast.level === "full") {
    return <Badge variant="destructive">At the limit</Badge>
  }
  return (
    <Badge variant="warning" className="tabular-nums">
      <TriangleAlertIcon />
      {forecast.percent}%
    </Badge>
  )
}

function UsageCard({
  label,
  value,
  limit,
  percent,
  badge,
  isLoading,
  className,
  children,
}: {
  label: string
  value: string
  limit: string
  percent: number
  badge?: React.ReactNode
  isLoading: boolean
  className?: string
  children: React.ReactNode
}) {
  // On the website a word too long for the title's column wraps whole and
  // overflows; a native title breaks it mid-word ("Automa-tion") instead. So
  // when a line ends inside a word, the action moves under the title, until
  // the card's width changes.
  const cardWidth = React.useRef(0)
  const [isActionBelow, setActionBelow] = React.useState(false)
  return (
    <Card
      className={className}
      onLayout={(event) => {
        const { width } = event.nativeEvent.layout
        if (cardWidth.current > 0 && width !== cardWidth.current) {
          setActionBelow(false)
        }
        cardWidth.current = width
      }}
    >
      <CardHeader
        className={
          isActionBelow ? "flex-col items-start gap-(--density-8)" : undefined
        }
      >
        <CardTitle
          onTextLayout={({ nativeEvent: { lines } }) => {
            const splitsWord = lines
              .slice(0, -1)
              .some((line) => !/\s$/.test(line.text))
            if (splitsWord) setActionBelow(true)
          }}
        >
          {label}
        </CardTitle>
        {badge ? (
          // Takes room in the header, so it holds its place while it waits.
          <CardAction
            aria-hidden={isLoading}
            pointerEvents={isLoading ? "none" : "auto"}
            className={cn(isLoading && "opacity-0")}
          >
            {badge}
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex-1">
        <BillingLoadable
          isLoading={isLoading}
          label={label.toLowerCase()}
          className="flex-1"
          contentClassName="flex-1 justify-between gap-(--density-12)"
        >
          <CardValue>
            {value}
            <CardValueCaption>of {limit}</CardValueCaption>
          </CardValue>
          <Progress value={percent} accessibilityLabel={label} />
          <Text variant="sm" tone="muted">
            {children}
          </Text>
        </BillingLoadable>
      </CardContent>
    </Card>
  )
}

function getRunsNote(account: BillingAccount, forecast: BillingForecast) {
  const reset = formatDay(getUsageReset(SAMPLE_NOW), SAMPLE_NOW)
  if (forecast.level === "full") {
    return account.extraRuns === "pause"
      ? `Automations are paused until ${reset}.`
      : "Runs past the limit are charged as extra."
  }
  if (forecast.reachesOn) {
    return `At this pace you reach it on ${formatWeekday(forecast.reachesOn)}.`
  }
  return `Starts over on ${reset}.`
}

/**
 * A goal card per limit: how close, and when it gets there. One under the
 * other on a phone and beside the invoice in the 12-column grid; three
 * across from the website's `@2xl` until then.
 */
export function BillingUsageCards({
  account,
  isLoading,
  layout,
  className,
}: {
  account: BillingAccount
  isLoading: boolean
  /** One under the other, three across, or a column that fills its row. */
  layout: "stack" | "row" | "fill"
  className?: string
}) {
  // A card shares the row, or the column's height, but a stack's cards keep
  // their own: a growing card in a column of no set height has none.
  const card = layout === "stack" ? undefined : "min-w-0 flex-1"
  const { limits } = getPlan(account.planId)
  const runs = getUsageForecast({
    used: account.runsUsed,
    limit: limits.runs,
    perDay: account.runsPerDay,
    now: SAMPLE_NOW,
    resetsOn: getUsageReset(SAMPLE_NOW),
  })
  const [seats, storage] = [
    { used: account.people, limit: account.seats },
    { used: account.storageUsed, limit: limits.storage },
  ].map(({ used, limit }) =>
    getUsageForecast({
      used,
      limit,
      perDay: 0,
      now: SAMPLE_NOW,
      resetsOn: SAMPLE_NOW,
    })
  )
  const free = account.seats - account.people
  const left = limits.storage - account.storageUsed

  return (
    <View
      className={cn(
        "gap-(--density-16)",
        layout === "row" && "flex-row items-stretch",
        className
      )}
    >
      <UsageCard
        label="Automation runs"
        value={formatCount(account.runsUsed)}
        limit={formatCount(limits.runs)}
        percent={runs.percent}
        badge={<LevelBadge forecast={runs} />}
        isLoading={isLoading}
        className={card}
      >
        {getRunsNote(account, runs)}
      </UsageCard>
      <UsageCard
        label="Seats"
        value={formatCount(account.people)}
        limit={formatCount(account.seats)}
        percent={seats?.percent ?? 0}
        badge={
          <AvatarGroup>
            {BILLING_PEOPLE.slice(0, 4).map((person) => (
              <Avatar
                key={person.name}
                size="sm"
                src={person.photo}
                alt={person.name}
                tooltip
              />
            ))}
            <AvatarGroupCount>+{account.people - 4}</AvatarGroupCount>
          </AvatarGroup>
        }
        isLoading={isLoading}
        className={card}
      >
        {free === 0 ? "Every seat is taken." : `${free} free to give out.`}
      </UsageCard>
      <UsageCard
        label="Storage"
        value={formatStorage(account.storageUsed)}
        limit={formatStorage(limits.storage)}
        percent={storage?.percent ?? 0}
        badge={storage && <LevelBadge forecast={storage} />}
        isLoading={isLoading}
        className={card}
      >
        {left > 0
          ? `${formatStorage(left)} left.`
          : "Full. New files can't be added."}
      </UsageCard>
    </View>
  )
}
