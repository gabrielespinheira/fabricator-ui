import * as React from "react"

import { AreaChart } from "@/styles/base-fabricator/ui/area-chart"
import { BarChart } from "@/styles/base-fabricator/ui/bar-chart"
import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { LineChart } from "@/styles/base-fabricator/ui/line-chart"

import { mountFixture } from "./mount"

const config = {
  visits: { label: "Visits" },
  signups: { label: "Signups" },
  orders: { label: "Orders" },
} satisfies ChartConfig

function createRows(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    day: `Day ${index + 1}`,
    visits: 4000 + Math.round(Math.sin(index / 9) * 900) + (index % 7) * 60,
    signups: 1800 + Math.round(Math.cos(index / 13) * 500) + (index % 5) * 40,
    orders: 900 + Math.round(Math.sin(index / 5) * 240) + (index % 3) * 30,
  }))
}

const year = createRows(365)
const month = createRows(30)

function Frame({ children }: { children: React.ReactNode }) {
  return <div style={{ width: 900 }}>{children}</div>
}

mountFixture({
  // A year of days in three series: the densest chart a dashboard holds.
  line: () => (
    <Frame>
      <LineChart data={year} index="day" config={config} label="Traffic" />
    </Frame>
  ),
  bars: () => (
    <Frame>
      <BarChart data={month} index="day" config={config} label="Traffic" />
    </Frame>
  ),
  // A dashboard: six charts that come into view together.
  dashboard: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 400px)" }}>
      <LineChart data={month} index="day" config={config} label="One" />
      <AreaChart data={month} index="day" config={config} label="Two" />
      <BarChart data={month} index="day" config={config} label="Three" />
      <LineChart data={year} index="day" config={config} label="Four" />
      <AreaChart data={year} index="day" config={config} label="Five" />
      <BarChart data={month} index="day" config={config} label="Six" />
    </div>
  ),
})
