import * as React from "react"
import { cn } from "cn"
import { Share, View } from "react-native"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { useSaasAnalytics } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas-analytics"
import {
  CITIES,
  FLOW_NODES,
  getGoals,
  getTrafficCsv,
  PERIODS,
  ROUTES,
  TRAFFIC_SOURCES,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-analytics-data"
import { formatChartNumber } from "@/registry/bases/__base__/lib/chart-model"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaitingRows,
  SaasWaitingText,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  SaasHeader,
  SaasIconButton,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import { AreaChart } from "@/registry/native/ui/area-chart"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { CompositionChart } from "@/registry/native/ui/composition-chart"
import { Delta } from "@/registry/native/ui/delta"
import { HeatCalendar } from "@/registry/native/ui/heat-calendar"
import { RadialChart } from "@/registry/native/ui/radial-chart"
import { SankeyChart } from "@/registry/native/ui/sankey-chart"
import { SignalMap } from "@/registry/native/ui/signal-map"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

const formatMoney = (value: number) =>
  `$${formatChartNumber(value, { compact: true })}`

export function SaasAnalytics() {
  const { state } = useSaas()
  const { size } = useAppShell()
  const { width, onLayout } = useContentWidth()
  const { data, period, setPeriod, shown, isLoading, isRefreshing } =
    useSaasAnalytics(notifySaas)
  const isWaiting = isLoading || isRefreshing
  const isPhone = size === "phone"
  const isWide = reaches(width, "4xl")
  const columns = isWide ? 4 : 2
  const dimmed = isRefreshing ? "opacity-50" : undefined

  const exportTraffic = () => {
    Share.share({
      title: `traffic-${shown}-days.csv`,
      message: getTrafficCsv(data.traffic),
    }).catch(() => notifySaas("The traffic wasn’t shared"))
  }

  const figures = data.figures.map((figure) => (
    <Card key={figure.label} className="flex-1 overflow-hidden pb-0">
      <CardHeader>
        <CardDescription>{figure.label}</CardDescription>
        <View className="flex-row flex-wrap items-center justify-between gap-(--density-8)">
          {isLoading ? (
            <>
              <SaasWaitingText variant="h2">0,000</SaasWaitingText>
              <Skeleton className="h-6 w-18" />
            </>
          ) : (
            <>
              <Text variant="h2" tabular className={dimmed}>
                {figure.value}
              </Text>
              <Delta
                change={figure.change}
                isGoodWhenUp={figure.isGoodWhenUp}
              />
            </>
          )}
        </View>
      </CardHeader>
      {/* The first and last week hang under the card's edge, out of sight. */}
      <View className="mt-auto h-16 overflow-hidden">
        <AreaChart
          minimal
          data={isLoading ? [] : figure.trend}
          loading={isWaiting}
          index="week"
          config={{ value: { label: figure.label, color: figure.color } }}
          label={`${figure.label}, last 16 weeks`}
          tooltip={false}
          className="h-[calc(64px+var(--density-8)+var(--type-xs-leading))] w-full gap-0"
        />
      </View>
    </Card>
  ))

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
          className="rounded-(--radius-control) bg-foreground/5"
        >
          {PERIODS.map((days) => (
            <ToggleGroupItem
              key={days}
              value={String(days)}
              accessibilityLabel={`${days} days`}
            >
              {isPhone ? `${days}` : `${days} days`}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {isPhone ? (
          <SaasIconButton
            label="Export"
            variant="outline"
            onPress={exportTraffic}
          >
            {saasIcons.download}
          </SaasIconButton>
        ) : (
          <Button variant="outline" size="sm" onPress={exportTraffic}>
            {saasIcons.download}
            Export
          </Button>
        )}
      </SaasHeader>
      <AppShellContent>
        <View className="w-full max-w-screen-xl self-center px-(--density-16) pb-(--density-gap-32)">
          <View onLayout={onLayout} className="gap-(--density-gap-12)">
            {width > 0 ? (
              <>
                <Card>
                  <CardContent
                    className={cn(
                      "gap-(--density-gap-24)",
                      isWide && "flex-row items-center"
                    )}
                  >
                    <View
                      className={cn(
                        "gap-(--density-gap-24)",
                        isWide && "w-64 shrink-0",
                        dimmed
                      )}
                    >
                      <View>
                        <Text role="heading" aria-level={2} tone="muted">
                          Revenue
                        </Text>
                        {isLoading ? (
                          <SaasWaitingText className="text-[36px] leading-[44px]">
                            $0,000,000
                          </SaasWaitingText>
                        ) : (
                          <Text
                            weight="semibold"
                            tabular
                            className="text-[36px] leading-[44px] tracking-tight"
                          >
                            {data.revenue}
                          </Text>
                        )}
                        <View className="min-h-7 flex-row items-center gap-(--density-8) pt-(--density-4)">
                          {isLoading ? (
                            <SaasWaitingText variant="sm">
                              +12.4%
                            </SaasWaitingText>
                          ) : (
                            <Delta change={12.4} />
                          )}
                          <Text variant="sm" tone="muted">
                            vs the period before
                          </Text>
                        </View>
                      </View>
                      <View className="gap-(--density-gap-12)">
                        <Text
                          role="heading"
                          aria-level={3}
                          variant="sm"
                          tone="muted"
                        >
                          Top cities
                        </Text>
                        {isLoading ? (
                          <SaasWaitingRows
                            count={4}
                            rowClassName="h-6.5"
                            className="gap-(--density-gap-12)"
                          />
                        ) : (
                          data.cities.map((city) => (
                            <View
                              key={city.id}
                              accessible
                              accessibilityLabel={`${city.label}, ${city.revenue}`}
                              className="gap-(--density-4)"
                            >
                              <View className="flex-row justify-between gap-(--density-8)">
                                <Text variant="sm">{city.label}</Text>
                                <Text variant="sm" weight="medium" tabular>
                                  {city.revenue}
                                </Text>
                              </View>
                              <View className="h-1 overflow-hidden rounded-full bg-hover">
                                <View
                                  className="h-full rounded-full bg-chart-series-1"
                                  style={{ width: `${city.share * 100}%` }}
                                />
                              </View>
                            </View>
                          ))
                        )}
                      </View>
                    </View>
                    <SignalMap
                      points={isLoading ? [] : CITIES}
                      routes={isLoading ? [] : ROUTES}
                      loading={isWaiting}
                      label="Customers active now, by city"
                      formatValue={(value) => `${value} active`}
                      projection="natural"
                      className={isWide ? "min-w-0 flex-1" : "w-full"}
                    />
                  </CardContent>
                </Card>
                {Array.from({ length: figures.length / columns }, (_, row) => (
                  <View key={row} className="flex-row gap-(--density-gap-12)">
                    {figures.slice(row * columns, (row + 1) * columns)}
                  </View>
                ))}
                <View
                  className={cn(
                    "gap-(--density-gap-12)",
                    isWide && "flex-row items-stretch"
                  )}
                >
                  <ChartCard
                    title="Traffic by source"
                    detail="Share of visits. Search is replacing social."
                    className={cn(isWide && "flex-2")}
                  >
                    <CompositionChart
                      data={isLoading ? [] : data.traffic}
                      loading={isWaiting}
                      index="date"
                      config={TRAFFIC_SOURCES}
                      label="Share of visits by source"
                      // Beside the goals it is as tall as they are.
                      className={cn(
                        "w-full",
                        isWide ? "h-auto min-h-72 flex-1" : "h-72"
                      )}
                    />
                  </ChartCard>
                  <ChartCard
                    title="Quarter goals"
                    detail="Five days left"
                    className={cn(isWide && "flex-1")}
                  >
                    <RadialChart
                      loading={isLoading}
                      data={isLoading ? [] : getGoals(state.isMerged)}
                      nameKey="goal"
                      maxKey="target"
                      formatValue={(value) => `${value}%`}
                      centerLabel="On track"
                      label="Quarter goals"
                      className="w-full"
                    />
                  </ChartCard>
                </View>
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
              </>
            ) : null}
          </View>
        </View>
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
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{detail}</CardDescription>
      </CardHeader>
      <CardContent className="grow">{children}</CardContent>
    </Card>
  )
}
