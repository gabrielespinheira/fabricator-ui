"use client"

import * as React from "react"

import { CheckIcon, PlusIcon } from "@/lib/site-icons"
import { formatChartNumber } from "@/styles/base-fabricator/lib/chart-model"
import { AreaChart } from "@/styles/base-fabricator/ui/area-chart"
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/styles/base-fabricator/ui/avatar"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/styles/base-fabricator/ui/card"
import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { Delta } from "@/styles/base-fabricator/ui/delta"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { SegmentedMeter } from "@/styles/base-fabricator/ui/segmented-meter"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Switch } from "@/styles/base-fabricator/ui/switch"

const REVENUE = [
  { month: "Jan", thisYear: 36_400, lastYear: 36_500 },
  { month: "Feb", thisYear: 43_000, lastYear: 35_800 },
  { month: "Mar", thisYear: 43_900, lastYear: 36_300 },
  { month: "Apr", thisYear: 44_200, lastYear: 39_900 },
  { month: "May", thisYear: 49_100, lastYear: 43_300 },
  { month: "Jun", thisYear: 52_200, lastYear: 40_900 },
  { month: "Jul", thisYear: 53_600, lastYear: 44_200 },
  { month: "Aug", thisYear: 58_700, lastYear: 45_600 },
  { month: "Sep", thisYear: 63_800, lastYear: 51_100 },
  { month: "Oct", thisYear: 67_100, lastYear: 55_500 },
  { month: "Nov", thisYear: 71_600, lastYear: 53_700 },
  { month: "Dec", thisYear: 75_600, lastYear: 55_500 },
]

const REVENUE_CONFIG = {
  thisYear: { label: "This year" },
  lastYear: { label: "Last year" },
} satisfies ChartConfig

function formatDollars(value: number) {
  return `$${formatChartNumber(value, { compact: true })}`
}

function RevenueCard() {
  return (
    <>
      <CardHeader>
        <CardTitle>Revenue</CardTitle>
        <CardAction>
          <Delta change={36.2} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-(--density-16)">
        <CardValue>
          $75,600
          <CardValueCaption>in December</CardValueCaption>
        </CardValue>
        <AreaChart
          data={REVENUE}
          index="month"
          config={REVENUE_CONFIG}
          label="Monthly revenue"
          formatValue={formatDollars}
          className="min-h-56 flex-1"
        />
      </CardContent>
    </>
  )
}

const ROLES = [
  { value: "admin", label: "Admin" },
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
]

const MEMBERS = [
  { name: "Ana Silva", team: "Design", initials: "AS", role: "admin" },
  { name: "Tomás Reyes", team: "Engineering", initials: "TR", role: "editor" },
  { name: "Mia Chen", team: "Research", initials: "MC", role: "editor" },
  { name: "Leo Martin", team: "Support", initials: "LM", role: "viewer" },
  { name: "Priya Nair", team: "Finance", initials: "PN", role: "viewer" },
]

function MembersCard() {
  return (
    <>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardAction>
          <Button variant="outline" size="sm">
            <PlusIcon data-icon="inline-start" />
            Invite
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <ul className="flex flex-1 flex-col justify-between gap-(--density-12)">
          {MEMBERS.map(({ name, team, initials, role }) => (
            <li key={name} className="flex items-center gap-(--density-12)">
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-medium">{name}</span>
                <span className="truncate text-[13px] text-muted-foreground">
                  {team}
                </span>
              </span>
              <Select items={ROLES} defaultValue={role}>
                <SelectTrigger
                  size="sm"
                  aria-label={`Role of ${name}`}
                  className="w-24"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {ROLES.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      </CardContent>
    </>
  )
}

const NOTIFICATIONS = [
  { id: "mentions", label: "Mentions", isOn: true },
  { id: "comments", label: "Comments", isOn: true },
  { id: "digest", label: "Weekly digest", isOn: false },
]

function NotificationsCard() {
  const id = React.useId()
  return (
    <>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className="gap-(--density-16)">
          {NOTIFICATIONS.map((item) => (
            <Field key={item.id} orientation="horizontal">
              <FieldLabel htmlFor={`${id}-${item.id}`}>{item.label}</FieldLabel>
              <Switch id={`${id}-${item.id}`} defaultChecked={item.isOn} />
            </Field>
          ))}
        </FieldGroup>
      </CardContent>
    </>
  )
}

const PRICE_PER_SEAT = 12

function formatSeats(value: number) {
  return `${value}`
}

function SeatsCard() {
  const [seats, setSeats] = React.useState(24)
  return (
    <>
      <CardHeader>
        <CardTitle>Seats</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-(--density-16)">
        <CardValue className="tabular-nums">
          ${seats * PRICE_PER_SEAT}
          <CardValueCaption>a month</CardValueCaption>
        </CardValue>
        <Slider
          aria-label="Seats"
          value={[seats]}
          min={1}
          max={50}
          onValueChange={(next) => setSeats([next].flat()[0] ?? seats)}
        />
        <SegmentedMeter
          label="Seats used"
          segments={[
            { label: "Members", value: Math.min(14, seats) },
            { label: "Invited", value: Math.min(4, Math.max(0, seats - 14)) },
          ]}
          max={seats}
          formatValue={formatSeats}
        />
      </CardContent>
    </>
  )
}

// How long the stand-in publish takes.
const PUBLISH_MS = 1400

function ReleaseCard() {
  const [status, setStatus] = React.useState<"ready" | "publishing" | "live">(
    "ready"
  )

  React.useEffect(() => {
    if (status !== "publishing") return
    const timer = window.setTimeout(() => setStatus("live"), PUBLISH_MS)
    return () => window.clearTimeout(timer)
  }, [status])

  const isLive = status === "live"
  return (
    <>
      <CardHeader>
        <CardTitle>Release 2.4</CardTitle>
        <CardDescription>12 changes, 5 approvals</CardDescription>
        <CardAction>
          <Badge variant={isLive ? "success" : "info"}>
            {isLive ? "Live" : "Ready"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 items-end">
        <AvatarGroup aria-label="Approved by">
          {/* One letter each: the next avatar would cover a second. */}
          {MEMBERS.slice(0, 3).map(({ name }) => (
            <Avatar key={name} tooltip={name}>
              <AvatarFallback>{name[0]}</AvatarFallback>
            </Avatar>
          ))}
          <AvatarGroupCount>+2</AvatarGroupCount>
        </AvatarGroup>
      </CardContent>
      <CardFooter className="gap-(--density-8)">
        <Button
          className="flex-1"
          loading={status === "publishing"}
          onClick={() => setStatus(isLive ? "ready" : "publishing")}
          variant={isLive ? "secondary" : "default"}
        >
          {isLive ? (
            <>
              <CheckIcon data-icon="inline-start" />
              Roll back
            </>
          ) : (
            "Publish"
          )}
        </Button>
        <Button variant="outline" className="flex-1">
          Preview
        </Button>
      </CardFooter>
    </>
  )
}

/**
 * Live components under the docs home's look bar: a small product in place,
 * so every setting has something to change (a chart for the colour, controls
 * for the shape, rows for the density). Narrow columns leave out the cards that need room.
 */
export function LookStage() {
  return (
    <div className="@container">
      <div className="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-3">
        <Card className="min-w-0 @lg:col-span-2">
          <RevenueCard />
        </Card>
        <Card className="min-w-0 @max-4xl:hidden">
          <MembersCard />
        </Card>
        <Card className="min-w-0">
          <NotificationsCard />
        </Card>
        <Card className="min-w-0 @max-lg:hidden">
          <SeatsCard />
        </Card>
        <Card className="min-w-0 @lg:col-span-2 @4xl:col-span-1">
          <ReleaseCard />
        </Card>
      </div>
    </div>
  )
}
