"use client"

import { BarChart } from "@/styles/base-fabricator/ui/bar-chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  type ChartConfig,
  ChartReferenceArea,
  ChartReferenceLine,
} from "@/styles/base-fabricator/ui/chart-kit"

const data = [
  { month: "May", signups: 312 },
  { month: "Jun", signups: 348 },
  { month: "Jul", signups: 296 },
  { month: "Aug", signups: 271 },
  { month: "Sep", signups: 405 },
  { month: "Oct", signups: 438 },
  { month: "Nov", signups: 467 },
  { month: "Dec", signups: 389 },
]

const config = {
  signups: { label: "Sign-ups" },
} satisfies ChartConfig

export function BarChartTarget() {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Sign-ups</CardTitle>
        <CardDescription>
          Against 350 a month, with the summer pause marked
        </CardDescription>
      </CardHeader>
      <CardContent>
        <BarChart
          data={data}
          index="month"
          config={config}
          label="Sign-ups by month"
        >
          <ChartReferenceArea x={["Jul", "Aug"]} label="Ads paused" />
          <ChartReferenceLine y={350} label="Goal" color="foreground" dashed />
        </BarChart>
      </CardContent>
    </Card>
  )
}
