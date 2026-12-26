"use client"

import * as React from "react"
import { cn } from "cn"

import { SaasVideoThumbnail } from "@/registry/bases/__base__/blocks/saas-01/components/saas-art"
import { SaasNewTicket } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  PersonAvatar,
  SaasHeader,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  formatClock,
  getAgenda,
  getNextStep,
  getNorthwind,
  getRenewalSteps,
  getWaitingCases,
  NORTHWIND,
  type PersonId,
  type SaasApp,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { VIDEOS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { AreaChart } from "@/registry/bases/__base__/ui/area-chart"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/bases/__base__/ui/card"
import { Delta } from "@/registry/bases/__base__/ui/delta"
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/bases/__base__/ui/item"
import { Progress } from "@/registry/bases/__base__/ui/progress"

const WEEKS = [
  84_200, 81_900, 92_100, 90_400, 97_800, 104_600, 101_300, 112_700, 118_400,
  124_900, 133_600, 142_410,
]
const REVENUE = WEEKS.map((revenue, index) => ({
  week: `Week ${index + 36}`,
  revenue,
}))
const TOTAL = WEEKS.reduce((sum, value) => sum + value, 0)
const REVENUE_SERIES = { revenue: { label: "Revenue" } }

const MONEY = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})
const formatMoney = (value: number) => MONEY.format(value)

const MENTIONS: {
  person: PersonId
  text: string
  app: SaasApp
  recordId: string
}[] = [
  {
    person: "daniel",
    text: "The fix is up. Can you look?",
    app: "messages",
    recordId: "daniel",
  },
  {
    person: "maya",
    text: "Is 10% our limit here?",
    app: "docs",
    recordId: NORTHWIND.doc,
  },
  {
    person: "sofia",
    text: "Can you confirm the price?",
    app: "mail",
    recordId: NORTHWIND.mail,
  },
]

const NEW_VIDEO = VIDEOS[0]

/** What needs you today, across every app, each one press from its record. */
export function SaasHome({ onSearch }: { onSearch: () => void }) {
  const { state, open } = useSaas()
  const [isCreating, setCreating] = React.useState(false)
  const waiting = getWaitingCases(state).length

  return (
    <>
      <SaasHeader title="Home">
        <Button
          variant="outline"
          size="sm"
          className="hidden @3xl/app-shell:inline-flex"
          onClick={onSearch}
        >
          {saasIcons.search}
          Search
        </Button>
        <Button size="sm" onClick={() => setCreating(true)}>
          {saasIcons.add}
          New ticket
        </Button>
      </SaasHeader>
      <AppShellContent size="lg">
        <div className="@container flex flex-col gap-(--density-gap-24)">
          <div className="flex flex-col gap-(--density-4)">
            <h2 className="text-(length:--type-h1-size) leading-(--type-h1-leading) font-semibold tracking-(--type-h1-tracking) text-balance">
              Good morning, Ada
            </h2>
            <p className="text-pretty text-muted-foreground">
              {state.isMerged
                ? "The export fix is out. One thing left on the brief before the call."
                : "Northwind renews today, and their export bug is waiting for your review."}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-(--density-gap-16) @2xl:grid-cols-12">
            <RenewalCard />
            <Card className="@2xl:col-span-7">
              <CardHeader>
                <CardTitle>Revenue</CardTitle>
                <CardDescription>The last 12 weeks</CardDescription>
                <CardAction>
                  <Delta change={12.4} />
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-(--density-gap-16)">
                <CardValue>{formatMoney(TOTAL)}</CardValue>
                <AreaChart
                  className="h-44 @2xl:h-auto @2xl:min-h-44 @2xl:flex-1"
                  data={REVENUE}
                  index="week"
                  config={REVENUE_SERIES}
                  label="Weekly revenue"
                  formatValue={formatMoney}
                />
              </CardContent>
            </Card>
            <AgendaCard />
            <Card className="@2xl:col-span-6 @4xl:col-span-4">
              <CardHeader>
                <CardTitle>Support</CardTitle>
                <CardAction>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-me-3 whitespace-nowrap"
                    onClick={() => open("support")}
                  >
                    Open queue
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-(--density-gap-12)">
                <CardValue>
                  84%
                  <CardValueCaption>answered by Assist</CardValueCaption>
                </CardValue>
                <Progress value={84} aria-label="Answered by Assist" />
                <p className="text-muted-foreground">
                  {waiting === 1
                    ? "1 case needs a person"
                    : `${waiting} cases need a person`}
                </p>
              </CardContent>
            </Card>
            <Card className="@2xl:col-span-6 @4xl:col-span-4">
              <CardHeader>
                <CardTitle>Mentions</CardTitle>
              </CardHeader>
              <CardContent>
                <ItemGroup>
                  {MENTIONS.map(({ person, text, app, recordId }) => (
                    <HomeRow
                      key={person}
                      media={<PersonAvatar id={person} />}
                      title={PEOPLE[person].name}
                      description={text}
                      onClick={() => open(app, recordId)}
                    />
                  ))}
                </ItemGroup>
              </CardContent>
            </Card>
            {NEW_VIDEO && (
              <Card className="@2xl:col-span-12 @4xl:col-span-4">
                <CardHeader>
                  <CardTitle>New video</CardTitle>
                </CardHeader>
                <CardContent>
                  <button
                    type="button"
                    className="flex w-full flex-col gap-(--density-8) rounded-(--radius-control) text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    onClick={() => open("videos", NEW_VIDEO.id)}
                  >
                    <SaasVideoThumbnail
                      video={NEW_VIDEO}
                      className="@2xl:aspect-21/9 @4xl:aspect-video"
                    />
                    <span className="font-medium">{NEW_VIDEO.title}</span>
                  </button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </AppShellContent>
      <SaasNewTicket isOpen={isCreating} onOpenChange={setCreating} />
    </>
  )
}

/** The signature: one deal and the five apps it depends on. */
function RenewalCard() {
  const { state, open } = useSaas()
  const northwind = getNorthwind(state)
  const next = getNextStep(state)

  return (
    <Card className="col-span-full">
      <CardHeader>
        <CardTitle>Northwind renewal</CardTitle>
        <CardAction className="flex items-center gap-(--density-gap-12)">
          <SaasStatusLabel status={northwind.health} />
          <span className="font-semibold tabular-nums">
            {formatMoney(northwind.value)}
          </span>
        </CardAction>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-(--density-gap-8) @md:grid-cols-2 @4xl:grid-cols-5">
        {getRenewalSteps(state).map((step) => {
          const isNext = step.app === next
          return (
            <Item
              key={step.app}
              variant="muted"
              size="sm"
              render={<button type="button" />}
              aria-current={isNext ? "step" : undefined}
              data-next={isNext ? "" : undefined}
              className={cn(
                "flex-nowrap text-start hover:bg-active data-next:border-foreground/70 @md:flex-col @md:items-start @md:gap-(--density-4)",
                "@md:max-@4xl:last:col-span-full"
              )}
              onClick={() => open(step.app, step.recordId)}
            >
              <span className="flex w-20 shrink-0 items-center gap-(--density-6) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground @md:w-auto [&_svg]:size-(--density-icon-16)">
                {APP_ICONS[step.app]}
                {APP_LABELS[step.app]}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium @md:w-full @md:flex-none">
                {step.title}
              </span>
              <SaasStatusLabel status={step.status} />
            </Item>
          )
        })}
      </CardContent>
    </Card>
  )
}

function AgendaCard() {
  const { state, open } = useSaas()

  return (
    <Card className="@2xl:col-span-5">
      <CardHeader>
        <CardTitle>Today</CardTitle>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            className="-me-3 whitespace-nowrap"
            onClick={() => open("calendar")}
          >
            Open calendar
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {getAgenda(state).map((event) => (
            <HomeRow
              key={event.id}
              media={
                <span className="w-(--density-48) text-(length:--type-sm-size) leading-(--type-base-leading) text-muted-foreground tabular-nums">
                  {formatClock(event.start).replace(/ [AP]M/, "")}
                </span>
              }
              title={event.title}
              description={event.location ?? "No room"}
              onClick={() => open("calendar", event.id)}
            />
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  )
}

function HomeRow({
  media,
  title,
  description,
  onClick,
}: {
  media: React.ReactNode
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <Item
      size="sm"
      role="listitem"
      className="relative flex-nowrap hover:bg-hover"
    >
      <ItemMedia>{media}</ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle className="block truncate">
          {/* The button covers its row, so the whole row opens the record. */}
          <button
            type="button"
            className="max-w-full truncate rounded-(--radius-mark) text-start outline-none after:absolute after:inset-0 after:rounded-(--radius-control) focus-visible:after:ring-2 focus-visible:after:ring-ring"
            onClick={onClick}
          >
            {title}
          </button>
        </ItemTitle>
        <p className="truncate text-muted-foreground">{description}</p>
      </ItemContent>
    </Item>
  )
}
