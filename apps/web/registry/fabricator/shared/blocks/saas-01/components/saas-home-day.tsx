"use client"

import * as React from "react"
import { cn } from "cn"

import {
  SaasWaiting,
  SaasWaitingText,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  createDay,
  DAY_END,
  DAY_HOURS,
  DAY_START,
  type DayPoint,
  formatHour,
  formatMoney,
  formatNow,
  formatUntil,
  getDayPosition,
  getMoments,
  NOW,
  type SaasMoment,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-home-data"
import { AreaChart } from "@/registry/bases/__base__/ui/area-chart"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CardValue,
} from "@/registry/bases/__base__/ui/card"
import { Delta } from "@/registry/bases/__base__/ui/delta"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

const SERIES = {
  today: { label: "Today" },
  usual: { label: "A usual day", color: "muted-foreground", dashed: true },
} as const

const toPercent = (position: number) => `${position * 100}%`

/**
 * The signature: the day on one line. Revenue runs up to now against a usual
 * day, and the meetings stand on the same clock, so what is coming reads on
 * from what has happened.
 */
export function SaasHomeDay({ isLoading }: { isLoading: boolean }) {
  const { state, open } = useSaas()
  const moments = getMoments(state)
  const day = React.useMemo(() => createDay(), [])
  const [active, setActive] = React.useState<DayPoint>()
  const next = moments.find(({ state }) => state === "next")

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Revenue today</h2>
        </CardTitle>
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
      <CardContent className="flex flex-col gap-(--density-gap-16)">
        <div className="flex flex-wrap items-end justify-between gap-x-(--density-gap-24) gap-y-(--density-gap-8)">
          <CardValue className="flex-wrap">
            {isLoading ? (
              <SaasWaitingText>$0,000</SaasWaitingText>
            ) : active ? (
              formatMoney(active.today ?? active.usual)
            ) : (
              formatMoney(day.total)
            )}
            <div className="flex min-h-(--density-24) items-center gap-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading) font-normal tracking-normal text-muted-foreground">
              {isLoading ? (
                <SaasWaitingText>+10.0% on a usual day</SaasWaitingText>
              ) : active ? (
                active.today === undefined ? (
                  `usually around ${active.time}`
                ) : (
                  `around ${active.time}`
                )
              ) : (
                <>
                  <Delta change={Math.round(day.change * 10) / 10} />
                  on a usual day
                </>
              )}
            </div>
          </CardValue>
          {next &&
            (isLoading ? (
              <SaasWaitingText>Sprint planning in 1 h 15 min</SaasWaitingText>
            ) : (
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">
                  {next.title}
                </span>{" "}
                {formatUntil(next.from)}
              </p>
            ))}
        </div>
        <div>
          <div className="relative h-44 @4xl:h-52">
            {!isLoading &&
              moments.map(
                ({ id, from, to, state }) =>
                  to && (
                    <span
                      key={id}
                      aria-hidden
                      data-state={state}
                      style={{
                        insetInlineStart: toPercent(getDayPosition(from)),
                        width: toPercent(
                          getDayPosition(to) - getDayPosition(from)
                        ),
                      }}
                      className="absolute inset-y-0 rounded-(--radius-mark) bg-foreground/[0.045] data-[state=next]:bg-foreground/10"
                    />
                  )
              )}
            <AreaChart
              minimal
              legend={false}
              tooltip={false}
              data={isLoading ? [] : day.points}
              loading={isLoading}
              index="time"
              config={SERIES}
              label="Revenue every 15 minutes, today and on a usual day"
              formatValue={formatMoney}
              onActiveChange={(next) => setActive(next?.datum)}
              // A usual day is a line to compare with, so it has no wash.
              className="absolute inset-0 size-full **:data-[slot=chart-ends]:hidden [&_[data-slot=chart-area]~[data-slot=chart-area]]:hidden"
            />
            {!isLoading && (
              <span
                aria-hidden
                style={{ insetInlineStart: toPercent(getDayPosition(NOW)) }}
                className="pointer-events-none absolute inset-y-0 w-px bg-foreground/60"
              >
                <span className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-(--density-6) text-(length:--type-xs-size) leading-(--type-sm-leading) font-medium text-background tabular-nums">
                  {formatNow()}
                </span>
              </span>
            )}
          </div>
          <div
            aria-hidden
            className="relative mt-(--density-6) h-(--density-20) text-(length:--type-xs-size) leading-(--type-sm-leading) text-muted-foreground tabular-nums"
          >
            {DAY_HOURS.map((hour) => (
              <span
                key={hour}
                style={{
                  insetInlineStart: toPercent(
                    (hour - DAY_START) / (DAY_END - DAY_START)
                  ),
                }}
                className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0 last:-translate-x-full"
              >
                {formatHour(hour)}
              </span>
            ))}
          </div>
          <Moments moments={moments} isLoading={isLoading} />
        </div>
      </CardContent>
    </Card>
  )
}

/** The moments under the hours they fall on, or as a list on a phone. */
function Moments({
  moments,
  isLoading,
}: {
  moments: SaasMoment[]
  isLoading: boolean
}) {
  const { open } = useSaas()

  return (
    <ul className="relative mt-(--density-gap-8) grid grid-cols-1 gap-px @xl:grid-cols-3 @3xl:block @3xl:h-(--density-48)">
      {moments.map((moment, index) => {
        const from = getDayPosition(moment.from)
        const until = moments[index + 1]
        const width = (until ? getDayPosition(until.from) : 1) - from
        return (
          <li
            key={moment.id}
            style={
              {
                "--from": toPercent(from),
                "--width": toPercent(width),
              } as React.CSSProperties
            }
            className="@3xl:absolute @3xl:start-(--from) @3xl:w-(--width) @3xl:pe-(--density-gap-8)"
          >
            {isLoading ? (
              <SaasWaiting className="h-(--density-48) py-0.5">
                <Skeleton className="size-full" />
              </SaasWaiting>
            ) : (
              <button
                type="button"
                data-state={moment.state}
                onClick={() => open(moment.app, moment.recordId)}
                className={cn(
                  "group/moment flex h-(--density-48) w-full min-w-0 items-center gap-(--density-8) rounded-(--radius-control) pe-(--density-8) text-start transition-colors duration-feedback outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                )}
              >
                <span
                  aria-hidden
                  className="h-(--density-32) w-0.75 shrink-0 rounded-full bg-foreground/25 group-data-[state=next]/moment:bg-foreground group-data-[state=now]/moment:bg-chart-series-1"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium group-data-[state=past]/moment:font-normal">
                    {moment.title}
                  </span>
                  <span className="block truncate text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
                    {moment.detail}
                  </span>
                </span>
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
