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
  ChartReferenceArea,
  ChartReferenceLine,
} from "@/styles/base-fabricator/ui/chart-kit"
import { LineChart } from "@/styles/base-fabricator/ui/line-chart"

const data = [
  { time: "09:00", latency: 212 },
  { time: "09:30", latency: 198 },
  { time: "10:00", latency: 240 },
  { time: "10:30", latency: 231 },
  { time: "11:00", latency: 264 },
  { time: "11:30", latency: 249 },
  { time: "12:00", latency: 278 },
  { time: "12:30", latency: 402 },
  { time: "13:00", latency: 571 },
  { time: "13:30", latency: 618 },
  { time: "14:00", latency: 455 },
  { time: "14:30", latency: 301 },
  { time: "15:00", latency: 246 },
  { time: "15:30", latency: 228 },
  { time: "16:00", latency: 219 },
]

const config = {
  latency: { label: "p95 latency" },
} satisfies ChartConfig

export function LineChartReferences() {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Checkout latency</CardTitle>
        <CardDescription>p95, every 30 minutes, 3 November</CardDescription>
      </CardHeader>
      <CardContent>
        <LineChart
          data={data}
          index="time"
          config={config}
          label="Checkout p95 latency"
          domain={[0, 700]}
          formatValue={(value) => `${value} ms`}
        >
          <ChartReferenceArea y={[0, 300]} label="Healthy" color="success" />
          <ChartReferenceLine
            y={500}
            label="Alert"
            color="destructive-mark"
            dashed
          />
          <ChartReferenceLine x="12:00" label="Deploy 4f6a5f1" />
        </LineChart>
      </CardContent>
    </Card>
  )
}
