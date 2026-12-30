import * as React from "react"
import { cn } from "cn"
import { type DimensionValue, Pressable, View } from "react-native"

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
import { type ChartConfig } from "@/registry/bases/__base__/lib/chart-model"
import {
  SaasWaiting,
  SaasWaitingText,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CardValue,
} from "@/registry/native/ui/card"
import { Delta } from "@/registry/native/ui/delta"
import { LineChart } from "@/registry/native/ui/line-chart"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

const SERIES: ChartConfig = {
  today: { label: "Today" },
  usual: {
    label: "A usual day",
    color: "var(--muted-foreground)",
    dashed: true,
  },
}

const toPercent = (position: number): DimensionValue => `${position * 100}%`

/** `6:00 AM` as the hours under the plot say it. */
const formatPoint = (time: string) => time.replace(":00", "")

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
  const { width, onLayout } = useContentWidth()
  const next = moments.find(({ state }) => state === "next")

  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue today</CardTitle>
        <CardAction className="-me-(--density-16)">
          <Button variant="ghost" size="sm" onPress={() => open("calendar")}>
            Open calendar
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="gap-(--density-gap-16)">
        <View className="flex-row flex-wrap items-end justify-between gap-x-(--density-gap-24) gap-y-(--density-gap-8)">
          <CardValue className="min-h-(--density-32) items-center">
            {isLoading ? (
              <SaasWaitingText variant="h1">$0,000</SaasWaitingText>
            ) : (
              formatMoney(active ? (active.today ?? active.usual) : day.total)
            )}
            {isLoading ? (
              <SaasWaitingText>+10.0% on a usual day</SaasWaitingText>
            ) : active ? (
              <Text tone="muted">
                {active.today === undefined ? "usually " : ""}around{" "}
                {active.time}
              </Text>
            ) : (
              <View className="min-h-(--density-24) flex-row items-center gap-(--density-8)">
                <Delta change={Math.round(day.change * 10) / 10} />
                <Text tone="muted">on a usual day</Text>
              </View>
            )}
          </CardValue>
          {next ? (
            isLoading ? (
              <SaasWaitingText>Sprint planning in 1 h 15 min</SaasWaitingText>
            ) : (
              <Text tone="muted">
                <Text weight="medium" tone="default">
                  {next.title}
                </Text>{" "}
                {formatUntil(next.from)}
              </Text>
            )
          ) : null}
        </View>
        <View onLayout={onLayout}>
          <View className={reaches(width, "4xl") ? "h-58" : "h-50"}>
            {isLoading
              ? null
              : moments.map(({ id, from, to, state }) =>
                  to ? (
                    <View
                      key={id}
                      aria-hidden
                      style={{
                        start: toPercent(getDayPosition(from)),
                        width: toPercent(
                          getDayPosition(to) - getDayPosition(from)
                        ),
                      }}
                      className={cn(
                        "absolute top-0 rounded-(--radius-mark)",
                        PLOT_BOTTOM,
                        state === "next"
                          ? "bg-foreground/10"
                          : "bg-foreground/[0.045]"
                      )}
                    />
                  ) : null
                )}
            {/* Its own first and last labels end the row of hours below. */}
            <LineChart
              minimal
              legend={false}
              tooltip={false}
              data={isLoading ? [] : day.points}
              loading={isLoading}
              index="time"
              config={SERIES}
              label="Revenue every 15 minutes, today and on a usual day"
              formatValue={formatMoney}
              formatIndex={formatPoint}
              onActiveChange={(next) => setActive(next?.datum)}
              className="absolute inset-0 h-auto gap-0"
            />
            {isLoading ? null : <NowMark />}
            <Hours />
          </View>
          <Moments moments={moments} isLoading={isLoading} width={width} />
        </View>
      </CardContent>
    </Card>
  )
}

/** The plot ends above the chart's own first and last label. */
const PLOT_BOTTOM = "bottom-[calc(var(--density-8)+var(--type-xs-leading))]"

/** Where the day is, over the plot. */
function NowMark() {
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={{ start: toPercent(getDayPosition(NOW)) }}
      className={cn(
        "absolute top-0 w-px items-center bg-foreground/60",
        PLOT_BOTTOM
      )}
    >
      <View className="absolute top-0 w-16 items-center">
        <View className="rounded-full bg-foreground px-(--density-6)">
          <Text
            variant="xs"
            weight="medium"
            tabular
            className="text-background"
          >
            {formatNow()}
          </Text>
        </View>
      </View>
    </View>
  )
}

/** The hours between the first and the last, which the chart writes itself. */
function Hours() {
  return (
    <View
      aria-hidden
      pointerEvents="none"
      className="absolute inset-x-0 bottom-0 h-(--density-16)"
    >
      {DAY_HOURS.slice(1, -1).map((hour) => (
        <View
          key={hour}
          style={{
            start: toPercent((hour - DAY_START) / (DAY_END - DAY_START)),
          }}
          className="absolute bottom-0 w-0 items-center"
        >
          <View className="w-16 items-center">
            <Text variant="xs" tone="muted" tabular>
              {formatHour(hour)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const MARKS: Record<SaasMoment["state"], string> = {
  past: "bg-foreground/25",
  now: "bg-chart-series-1",
  next: "bg-foreground",
  later: "bg-foreground/25",
}

/** The moments under the hours they fall on, or as a list on a phone. */
function Moments({
  moments,
  isLoading,
  width,
}: {
  moments: SaasMoment[]
  isLoading: boolean
  /** Of the plot, which the moments line up with where there is room. */
  width: number
}) {
  const { open } = useSaas()
  const isTimeline = reaches(width, "3xl")
  const isColumns = !isTimeline && reaches(width, "xl")

  return (
    <View
      role="list"
      className={cn(
        "relative mt-(--density-gap-8)",
        isTimeline
          ? "h-(--density-48)"
          : isColumns
            ? "flex-row flex-wrap"
            : "gap-px"
      )}
    >
      {moments.map((moment, index) => {
        const from = getDayPosition(moment.from)
        const until = moments[index + 1]
        const span = (until ? getDayPosition(until.from) : 1) - from
        return (
          <View
            key={moment.id}
            style={
              isTimeline
                ? { start: toPercent(from), width: toPercent(span) }
                : undefined
            }
            className={cn(
              isTimeline && "absolute pe-(--density-gap-8)",
              isColumns && "w-1/3"
            )}
          >
            {isLoading ? (
              <SaasWaiting className="h-(--density-48) py-0.5">
                <Skeleton className="flex-1" />
              </SaasWaiting>
            ) : (
              <Pressable
                role="button"
                onPress={() => open(moment.app, moment.recordId)}
                className="h-(--density-48) min-w-0 flex-row items-center gap-(--density-8) rounded-(--radius-control) pe-(--density-8) active:bg-hover"
              >
                <View
                  aria-hidden
                  className={cn(
                    "h-(--density-32) w-0.75 shrink-0 rounded-full",
                    MARKS[moment.state]
                  )}
                />
                <View className="min-w-0 flex-1">
                  <Text
                    weight={moment.state === "past" ? "regular" : "medium"}
                    numberOfLines={1}
                  >
                    {moment.title}
                  </Text>
                  <Text variant="sm" tone="muted" numberOfLines={1}>
                    {moment.detail}
                  </Text>
                </View>
              </Pressable>
            )}
          </View>
        )
      })}
    </View>
  )
}
