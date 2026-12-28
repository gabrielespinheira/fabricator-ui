"use client"

import * as React from "react"

import { RelateAvatar } from "@/registry/bases/__base__/blocks/landing-01/components/relate-avatar"
import { relateIcons } from "@/registry/bases/__base__/blocks/landing-01/components/relate-icons"
import {
  RelateHeading,
  RelateSection,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-section"
import {
  PEOPLE,
  TIMELINE,
  TIMELINE_KINDS,
  type TimelineKind,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { AreaChart } from "@/registry/bases/__base__/ui/area-chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import { type ChartConfig } from "@/registry/bases/__base__/ui/chart-kit"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

const KIND_ICONS: Record<TimelineKind, React.ReactNode> = {
  email: relateIcons.mail,
  call: relateIcons.phone,
  ticket: relateIcons.ticket,
  deal: relateIcons.deal,
}

type Filter = TimelineKind | "all"

const isFilter = (value: unknown): value is Filter =>
  value === "all" || TIMELINE_KINDS.some(({ id }) => id === value)

/** The whole history of one customer, then what runs on top of it. */
export function RelateRecord() {
  const [filter, setFilter] = React.useState<Filter>("all")
  const events = TIMELINE.filter(
    ({ kind }) => filter === "all" || kind === filter
  )

  return (
    <RelateSection id="record">
      <RelateHeading
        id="record"
        title="Three years with a customer, one scroll"
      >
        Every email, call, ticket and deal lands on the same timeline without
        anyone logging it.
      </RelateHeading>
      <ToggleGroup
        aria-label="Show"
        className="mt-8 max-w-full overflow-x-auto"
        value={[filter]}
        onValueChange={([next]) => {
          if (isFilter(next)) setFilter(next)
        }}
      >
        <ToggleGroupItem value="all">All</ToggleGroupItem>
        {TIMELINE_KINDS.map(({ id, label }) => (
          <ToggleGroupItem key={id} value={id}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {/* Six rows of room, so a filter never moves the page. */}
      <ol className="mt-6 flex flex-col gap-(--density-gap-4) sm:min-h-[27rem]">
        {events.map(({ id, kind, title, detail, when, who }) => (
          <li
            key={id}
            className="grid animate-in grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-x-(--density-gap-16) py-3 duration-sheet ease-enter fade-in-0 sm:grid-cols-[4.5rem_1.25rem_minmax(0,1fr)_auto]"
          >
            <span className="hidden text-muted-foreground tabular-nums sm:block">
              {when}
            </span>
            <span className="mt-0.5 [&>svg]:size-[18px] [&>svg]:text-muted-foreground">
              {KIND_ICONS[kind]}
            </span>
            <span className="min-w-0">
              <span className="block text-[17px] leading-snug font-medium">
                {title}
              </span>
              <span className="block text-pretty text-muted-foreground">
                {detail}
              </span>
              <span className="type-sm text-muted-foreground sm:hidden">
                {when}
              </span>
            </span>
            <span className="flex items-center gap-(--density-gap-8) text-muted-foreground">
              <RelateAvatar person={who} size="sm" />
              <span className="hidden md:inline">{PEOPLE[who].name}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-16 grid gap-(--density-gap-24) lg:grid-cols-[5fr_7fr]">
        <AutomationsCard />
        <RepliesCard />
      </div>
    </RelateSection>
  )
}

const AUTOMATIONS = [
  {
    id: "signal",
    title: "Upgrade signals open a deal",
    text: "When a chat mentions seats, stores or limits",
    isOn: true,
  },
  {
    id: "quiet",
    title: "Quiet accounts get a check-in",
    text: "After 30 days without a reply",
    isOn: true,
  },
  {
    id: "renewal",
    title: "Renewals start 60 days early",
    text: "A task for the owner, with a draft email",
    isOn: false,
  },
  {
    id: "review",
    title: "Happy customers get a thank you",
    text: "After a five-star rating, from their owner",
    isOn: true,
  },
]

function AutomationsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Work that starts itself</CardTitle>
        <CardDescription>Turn a rule on and it runs from now</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          {AUTOMATIONS.map(({ id, title, text, isOn }) => (
            <Field key={id} orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor={`automation-${id}`}>{title}</FieldLabel>
                <FieldDescription>{text}</FieldDescription>
              </FieldContent>
              <Switch id={`automation-${id}`} defaultChecked={isOn} />
            </Field>
          ))}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

const REPLIES = [
  { month: "Jul", ai: 410, team: 920 },
  { month: "Aug", ai: 640, team: 880 },
  { month: "Sep", ai: 1_020, team: 790 },
  { month: "Oct", ai: 1_460, team: 720 },
  { month: "Nov", ai: 1_890, team: 690 },
  { month: "Dec", ai: 2_240, team: 640 },
]

const REPLIES_CONFIG = {
  ai: { label: "Answered by AI", color: "primary" },
  team: { label: "Answered by the team" },
} satisfies ChartConfig

function RepliesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>78% of questions never wait for a person</CardTitle>
        <CardDescription>
          Conversations answered, July to December
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AreaChart
          data={REPLIES}
          index="month"
          config={REPLIES_CONFIG}
          label="Conversations answered by month"
          className="h-60"
        />
      </CardContent>
    </Card>
  )
}
