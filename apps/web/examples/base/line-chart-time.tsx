"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  type ChartConfig,
  ChartLayer,
} from "@/styles/base-fabricator/ui/chart-kit"
import { LineChart } from "@/styles/base-fabricator/ui/line-chart"

// Releases don't ship on a schedule: two came a day apart, then none for
// seven weeks.
const data = [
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

const config = {
  size: { label: "Bundle size" },
} satisfies ChartConfig

export function LineChartTime() {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Bundle size</CardTitle>
        <CardDescription>A point for each release of 2026</CardDescription>
      </CardHeader>
      <CardContent>
        <LineChart
          data={data}
          index="shipped"
          scale="time"
          config={config}
          label="Bundle size by release date"
          curve="linear"
          domain={[160, 240]}
          formatValue={(value) => `${value} kB`}
        >
          <ChartLayer<(typeof data)[number]>>
            {({ data: releases, positions, toY, series }) =>
              releases.map((release, position) => (
                <circle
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
      </CardContent>
    </Card>
  )
}
