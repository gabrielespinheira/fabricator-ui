"use client"

import * as React from "react"
import { cn } from "cn"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaitingRows,
  SaasWaitingText,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import { SaasHeader } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  CITIES,
  createAnalytics,
  FLOW_NODES,
  PERIODS,
  ROUTES,
  type SaasPeriod,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-analytics-data"
import { loadSaas } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-api"
import { formatChartNumber } from "@/registry/bases/__base__/lib/chart-model"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { AreaChart } from "@/registry/bases/__base__/ui/area-chart"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import { CompositionChart } from "@/registry/bases/__base__/ui/composition-chart"
import { Delta } from "@/registry/bases/__base__/ui/delta"
import { HeatCalendar } from "@/registry/bases/__base__/ui/heat-calendar"
import { RadialChart } from "@/registry/bases/__base__/ui/radial-chart"
import { SankeyChart } from "@/registry/bases/__base__/ui/sankey-chart"
import { SignalMap } from "@/registry/bases/__base__/ui/signal-map"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

const SOURCES = {
  search: { label: "Search" },
  direct: { label: "Direct" },
  referral: { label: "Referral" },
  social: { label: "Social" },
  email: { label: "Email" },
}

const formatMoney = (value: number) =>
  `$${formatChartNumber(value, { compact: true })}`

export default function SaasAnalytics() {
  const { state } = useSaas()
  const { isLoading } = useSaasQuery("analytics")
  const [period, setPeriod] = React.useState<SaasPeriod>(30)
  // The last period that arrived: its charts stay, dimmed, until the next one.
  const [shown, setShown] = React.useState(period)
  const isRefreshing = period !== shown
  const isWaiting = isLoading || isRefreshing
  const data = React.useMemo(
    () => createAnalytics(state.today, shown),
    [state.today, shown]
  )

  React.useEffect(() => {
    if (!isRefreshing) return
    let isCurrent = true
    loadSaas("analytics").then(
      () => {
        if (isCurrent) setShown(period)
      },
      () => {
        if (!isCurrent) return
        setPeriod(shown)
        notifySaas(`The last ${period} days didn’t load. Try again.`)
      }
    )
    return () => {
      isCurrent = false
    }
  }, [isRefreshing, period, shown])

  const exportTraffic = () => {
    const keys = [
      "date",
      ...Object.keys(SOURCES),
    ] as (keyof (typeof data.traffic)[number])[]
    const rows = data.traffic.map((row) => keys.map((key) => row[key]))
    const file = new Blob(
      [[keys, ...rows].map((row) => row.join(",")).join("\n")],
      {
        type: "text/csv",
      }
    )
    const link = document.createElement("a")
    link.href = URL.createObjectURL(file)
    link.download = `traffic-${shown}-days.csv`
    link.click()
    URL.revokeObjectURL(link.href)
    notifySaas(`${rows.length} days exported`)
  }

  const dimmed = cn(
    "transition-opacity duration-feedback",
    isRefreshing && "opacity-50"
  )

  return (
    <>
      <SaasHeader title="Analytics">
        <ToggleGroup
          aria-label="Period"
          size="sm"
          spacing={0}
          value={[String(period)]}
          onValueChange={([next]) => {
            const option = PERIODS.find((days) => String(days) === next)
            if (option) setPeriod(option)
          }}
          className="rounded-(--radius-control) bg-foreground/[0.05]"
        >
          {PERIODS.map((days) => (
            <ToggleGroupItem key={days} value={String(days)}>
              {days}
              <span className="@max-xl/app-shell:sr-only"> days</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button variant="outline" size="sm" onClick={exportTraffic}>
          {saasIcons.download}
          <span className="@max-xl/app-shell:sr-only">Export</span>
        </Button>
      </SaasHeader>
      <AppShellContent>
        <div className="mx-auto grid w-full max-w-screen-xl grid-cols-2 gap-(--density-gap-12) px-(--density-16) pb-(--density-gap-32) @4xl/app-shell:grid-cols-12">
          <Card className="col-span-full">
            <CardContent className="grid items-center gap-(--density-gap-24) @4xl/app-shell:grid-cols-[16rem_minmax(0,1fr)]">
              <div
                className={cn("flex flex-col gap-(--density-gap-24)", dimmed)}
              >
                <div>
                  <h2 className="text-muted-foreground">Revenue</h2>
                  <div className="text-[clamp(2.25rem,4vw,3rem)] leading-tight weight-semibold tracking-tight tabular-nums">
                    {isLoading ? (
                      <SaasWaitingText>$0,000,000</SaasWaitingText>
                    ) : (
                      data.revenue
                    )}
                  </div>
                  <div className="flex min-h-7 items-center gap-(--density-8) pt-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
                    {isLoading ? (
                      <SaasWaitingText>+12.4%</SaasWaitingText>
                    ) : (
                      <Delta change={12.4} />
                    )}
                    vs the period before
                  </div>
                </div>
                <div className="flex flex-col gap-(--density-gap-12)">
                  <h3 className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
                    Top cities
                  </h3>
                  {isLoading ? (
                    <SaasWaitingRows
                      count={4}
                      rowClassName="h-6.5"
                      className="gap-(--density-gap-12)"
                    />
                  ) : (
                    data.cities.map((city) => (
                      <div
                        key={city.id}
                        className="grid grid-cols-[1fr_auto] gap-y-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading)"
                      >
                        <span>{city.label}</span>
                        <span className="font-medium tabular-nums">
                          {city.revenue}
                        </span>
                        <span className="col-span-2 h-1 overflow-hidden rounded-full bg-hover">
                          <span
                            className="block h-full rounded-full bg-chart-series-1"
                            style={{ width: `${city.share * 100}%` }}
                          />
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <SignalMap
                points={isLoading ? [] : CITIES}
                routes={isLoading ? [] : ROUTES}
                loading={isWaiting}
                label="Customers active now, by city"
                formatValue={(value) => `${value} active`}
                projection="natural"
                className="w-full"
              />
            </CardContent>
          </Card>
          {data.figures.map((figure) => (
            <Card
              key={figure.label}
              className="overflow-hidden pb-0 @4xl/app-shell:col-span-3"
            >
              <CardHeader>
                <CardDescription>{figure.label}</CardDescription>
                <CardTitle className="flex flex-wrap items-center justify-between gap-(--density-8) text-(length:--type-h2-size) leading-(--type-h2-leading) tabular-nums">
                  {isLoading ? (
                    <>
                      <SaasWaitingText>0,000</SaasWaitingText>
                      <Skeleton className="h-6 w-18" />
                    </>
                  ) : (
                    <>
                      <span className={dimmed}>{figure.value}</span>
                      <Delta
                        change={figure.change}
                        isGoodWhenUp={figure.isGoodWhenUp}
                      />
                    </>
                  )}
                </CardTitle>
              </CardHeader>
              <AreaChart
                minimal
                data={isLoading ? [] : figure.trend}
                loading={isWaiting}
                index="week"
                config={{ value: { label: figure.label, color: figure.color } }}
                label={`${figure.label}, last 16 weeks`}
                tooltip={false}
                className="h-16 w-full **:data-[slot=chart-ends]:hidden"
              />
            </Card>
          ))}
          <ChartCard
            title="Traffic by source"
            detail="Share of visits. Search is replacing social."
            className="@4xl/app-shell:col-span-8"
          >
            <CompositionChart
              data={isLoading ? [] : data.traffic}
              loading={isWaiting}
              index="date"
              config={SOURCES}
              label="Share of visits by source"
              className="h-72 w-full"
            />
          </ChartCard>
          <ChartCard
            title="Quarter goals"
            detail="Five days left"
            className="@4xl/app-shell:col-span-4"
          >
            <RadialChart
              loading={isLoading}
              data={
                isLoading
                  ? []
                  : [
                      { goal: "Revenue", value: 92, target: 100 },
                      { goal: "New customers", value: 78, target: 100 },
                      // Northwind’s renewal is safe once its fix is live.
                      {
                        goal: "Renewals",
                        value: state.isMerged ? 96 : 88,
                        target: 100,
                      },
                    ]
              }
              nameKey="goal"
              maxKey="target"
              formatValue={(value) => `${value}%`}
              centerLabel="On track"
              label="Quarter goals"
              className="w-full"
            />
          </ChartCard>
          <ChartCard
            title="Where revenue comes from"
            detail="From channel, to plan, to region"
          >
            <SankeyChart
              nodes={isLoading ? [] : FLOW_NODES}
              links={isLoading ? [] : data.flows}
              loading={isWaiting}
              formatValue={formatMoney}
              label="Where revenue comes from"
              className="h-80 w-full"
            />
          </ChartCard>
          <ChartCard title="Cases answered" detail="The last 52 weeks">
            <HeatCalendar
              data={isLoading ? [] : data.cases}
              loading={isLoading}
              label="Cases answered each day"
              color="chart-series-3"
              formatValue={(value) =>
                value === 1 ? "1 case" : `${value} cases`
              }
              className="w-full"
            />
          </ChartCard>
        </div>
      </AppShellContent>
    </>
  )
}

function ChartCard({
  title,
  detail,
  className,
  children,
}: {
  title: string
  detail: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card className={cn("col-span-full", className)}>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{detail}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
