import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"
import { Circle } from "react-native-svg"

import {
  type ChartConfig,
  ChartLayer,
  ChartPlot,
  ChartReferenceArea,
  ChartReferenceLine,
} from "@/registry/native/ui/chart-kit"
import { LineChart } from "@/registry/native/ui/line-chart"
import { Text } from "@/registry/native/ui/text"

const revenue = [
  { month: "Jan", actual: 36_400, target: 36_000 },
  { month: "Feb", actual: 43_000, target: 38_500 },
  { month: "Mar", actual: 43_900, target: 41_000 },
  { month: "Apr", actual: 44_200, target: 43_500 },
  { month: "May", actual: 49_100, target: 46_000 },
  { month: "Jun", actual: 52_200, target: 48_500 },
  { month: "Jul", actual: 53_600, target: 51_000 },
  { month: "Aug", actual: 58_700, target: 53_500 },
]

// A dashed series reads as a target.
const revenueConfig = {
  actual: { label: "Revenue" },
  target: { label: "Target", color: "muted-foreground", dashed: true },
} satisfies ChartConfig

const latency = [
  { day: "Mon", api: 182, web: 240, worker: 96, cron: 41 },
  { day: "Tue", api: 176, web: 251, worker: 104, cron: 44 },
  { day: "Wed", api: 214, web: 233, worker: 131, cron: 39 },
  { day: "Thu", api: 198, web: 262, worker: 122, cron: 52 },
  { day: "Fri", api: 241, web: 288, worker: 158, cron: 47 },
  { day: "Sat", api: 132, web: 174, worker: 88, cron: 45 },
  { day: "Sun", api: 121, web: 162, worker: 79, cron: 43 },
]

const latencyConfig = {
  api: { label: "API" },
  web: { label: "Web" },
  worker: { label: "Worker" },
  cron: { label: "Cron" },
} satisfies ChartConfig

// Releases don't ship on a schedule: two came a day apart, then none for
// seven weeks.
const releases = [
  { shipped: "2026-01-08", size: 212 },
  { shipped: "2026-01-09", size: 209 },
  { shipped: "2026-01-29", size: 224 },
  { shipped: "2026-03-03", size: 231 },
  { shipped: "2026-03-05", size: 198 },
  { shipped: "2026-04-28", size: 204 },
  { shipped: "2026-06-16", size: 219 },
  { shipped: "2026-06-18", size: 216 },
  { shipped: "2026-09-02", size: 187 },
  { shipped: "2026-10-27", size: 192 },
  { shipped: "2026-12-11", size: 181 },
]

const releasesConfig = {
  size: { label: "Bundle size" },
} satisfies ChartConfig

const checkout = [
  { time: "09:00", latency: 212 },
  { time: "10:00", latency: 240 },
  { time: "11:00", latency: 264 },
  { time: "12:00", latency: 278 },
  { time: "12:30", latency: 402 },
  { time: "13:00", latency: 571 },
  { time: "13:30", latency: 618 },
  { time: "14:00", latency: 455 },
  { time: "14:30", latency: 301 },
  { time: "15:00", latency: 246 },
  { time: "16:00", latency: 219 },
]

const checkoutConfig = {
  latency: { label: "p95 latency" },
} satisfies ChartConfig

const weeks = [
  { week: "26 Oct", revenue: 21_300, orders: 262, refunds: 5 },
  { week: "2 Nov", revenue: 22_750, orders: 281, refunds: 7 },
  { week: "9 Nov", revenue: 22_100, orders: 275, refunds: 11 },
  { week: "16 Nov", revenue: 25_600, orders: 318, refunds: 8 },
  { week: "23 Nov", revenue: 38_900, orders: 502, refunds: 14 },
]

const weeksConfig = {
  revenue: { label: "Revenue" },
} satisfies ChartConfig

// Support tickets: when each was opened, the minutes to its first reply and
// how many messages it took.
const tickets = [
  { opened: "2026-11-02T09:12", reply: 14, messages: 3 },
  { opened: "2026-11-02T10:40", reply: 32, messages: 5 },
  { opened: "2026-11-02T16:48", reply: 58, messages: 9 },
  { opened: "2026-11-03T08:31", reply: 11, messages: 2 },
  { opened: "2026-11-03T11:20", reply: 74, messages: 14 },
  { opened: "2026-11-03T14:26", reply: 39, messages: 3 },
  { opened: "2026-11-03T17:02", reply: 47, messages: 7 },
  { opened: "2026-11-04T09:08", reply: 18, messages: 3 },
  { opened: "2026-11-04T13:39", reply: 35, messages: 11 },
  { opened: "2026-11-05T08:47", reply: 9, messages: 1 },
  { opened: "2026-11-05T12:18", reply: 88, messages: 16 },
  { opened: "2026-11-05T16:20", reply: 53, messages: 8 },
  { opened: "2026-11-06T11:11", reply: 22, messages: 6 },
  { opened: "2026-11-06T15:30", reply: 45, messages: 12 },
]

const ticketsConfig = {
  reply: { label: "First reply" },
} satisfies ChartConfig

/** A dot's area grows with its ticket's messages. */
const getRadius = (messages: number) => 2 + Math.sqrt(messages) * 2

export function LineChartExample() {
  return (
    <ExampleWrapper>
      <Example title="Against a target" className="items-stretch">
        <LineChart
          data={revenue}
          index="month"
          config={revenueConfig}
          label="Revenue against target"
          formatValue={(value) => `$${(value / 1000).toFixed(1)}K`}
          className="h-60 w-full"
        />
      </Example>
      <Example title="Several series" className="items-stretch">
        <LineChart
          data={latency}
          index="day"
          config={latencyConfig}
          label="p95 latency by service, in milliseconds"
          formatValue={(value) => `${value} ms`}
          curve="linear"
          className="h-60 w-full"
        />
      </Example>
      <Example title="Uneven dates" className="items-stretch">
        <LineChart
          data={releases}
          index="shipped"
          scale="time"
          config={releasesConfig}
          label="Bundle size by release date"
          curve="linear"
          domain={[160, 240]}
          formatValue={(value) => `${value} kB`}
          className="h-60 w-full"
        >
          <ChartLayer<(typeof releases)[number]>>
            {({ data, positions, toY, series }) =>
              data.map((release, position) => (
                <Circle
                  key={release.shipped}
                  cx={positions[position]}
                  cy={toY(release.size)}
                  r={3}
                  fill={series[0]?.color}
                />
              ))
            }
          </ChartLayer>
        </LineChart>
      </Example>
      <Example title="A threshold and a healthy band" className="items-stretch">
        <LineChart
          data={checkout}
          index="time"
          config={checkoutConfig}
          label="Checkout p95 latency"
          domain={[0, 700]}
          formatValue={(value) => `${value} ms`}
          className="h-60 w-full"
        >
          <ChartReferenceArea y={[0, 300]} label="Healthy" color="success" />
          <ChartReferenceLine
            y={500}
            label="Alert"
            color="destructive-mark"
            dashed
          />
          <ChartReferenceLine x="12:00" label="Deploy" />
        </LineChart>
      </Example>
      <Example title="A tooltip of its own" className="items-stretch">
        <LineChart
          data={weeks}
          index="week"
          config={weeksConfig}
          label="Weekly revenue"
          formatValue={(value) => `$${(value / 1000).toFixed(1)}K`}
          renderTooltip={({ datum, content }) => (
            <View className="gap-1">
              <Text className="text-sm text-muted-foreground">
                Week of {content.title}
              </Text>
              <Text className="text-lg font-medium tabular-nums">
                {content.rows[0]?.value}
              </Text>
              <Text className="text-sm text-muted-foreground tabular-nums">
                {datum.orders} orders, {datum.refunds} refunded
              </Text>
            </View>
          )}
          className="h-60 w-full"
        />
      </Example>
      <Example title="A scatter from layers" className="items-stretch">
        <ChartPlot
          data={tickets}
          index="opened"
          scale="time"
          config={ticketsConfig}
          label="Time to first reply by ticket"
          domain={[0, 100]}
          formatValue={(value) => `${value} min`}
          className="h-60 w-full"
        >
          <ChartReferenceLine y={60} label="Promised" dashed />
          <ChartLayer<(typeof tickets)[number]>>
            {({ data, positions, toY, series, activeIndex }) =>
              data.map((ticket, position) => (
                <Circle
                  key={ticket.opened}
                  cx={positions[position]}
                  cy={toY(ticket.reply)}
                  r={getRadius(ticket.messages)}
                  fill={series[0]?.color}
                  fillOpacity={position === activeIndex ? 0.8 : 0.3}
                  stroke={series[0]?.color}
                />
              ))
            }
          </ChartLayer>
        </ChartPlot>
      </Example>
    </ExampleWrapper>
  )
}
