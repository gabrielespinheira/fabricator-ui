"use client"

import { formatChartNumber } from "@/styles/base-fabricator/lib/chart-model"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { LineChart } from "@/styles/base-fabricator/ui/line-chart"

const data = [
  { week: "5 Oct", revenue: 18_400, orders: 231, refunds: 4 },
  { week: "12 Oct", revenue: 19_150, orders: 244, refunds: 6 },
  { week: "19 Oct", revenue: 17_900, orders: 219, refunds: 3 },
  { week: "26 Oct", revenue: 21_300, orders: 262, refunds: 5 },
  { week: "2 Nov", revenue: 22_750, orders: 281, refunds: 7 },
  { week: "9 Nov", revenue: 22_100, orders: 275, refunds: 11 },
  { week: "16 Nov", revenue: 25_600, orders: 318, refunds: 8 },
  { week: "23 Nov", revenue: 38_900, orders: 502, refunds: 14 },
]

const config = {
  revenue: { label: "Revenue" },
} satisfies ChartConfig

const money = (value: number) =>
  `$${formatChartNumber(value, { compact: true })}`

// The tooltip reads the whole row, not only the series the chart draws.
export function LineChartTooltip() {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Weekly revenue</CardTitle>
        <CardDescription>Orders and refunds are in the tooltip</CardDescription>
      </CardHeader>
      <CardContent>
        <LineChart
          data={data}
          index="week"
          config={config}
          label="Weekly revenue"
          formatValue={money}
          renderTooltip={({ index, datum, content }) => {
            const before = data[index - 1]
            const change = before ? datum.revenue / before.revenue - 1 : null
            return (
              <>
                <div className="text-muted-foreground">
                  Week of {content.title}
                </div>
                <div className="flex items-baseline justify-between gap-(--density-gap-24)">
                  <span className="type-lg font-medium text-foreground tabular-nums">
                    {money(datum.revenue)}
                  </span>
                  {change !== null && (
                    <span className="text-muted-foreground tabular-nums">
                      {change < 0 ? "−" : "+"}
                      {Math.abs(change * 100).toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground tabular-nums">
                  {datum.orders} orders, {datum.refunds} refunded
                </div>
              </>
            )
          }}
        />
      </CardContent>
    </Card>
  )
}
