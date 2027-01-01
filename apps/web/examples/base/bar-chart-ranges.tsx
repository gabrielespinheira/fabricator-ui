"use client"

import { BarChart } from "@/styles/base-fabricator/ui/bar-chart"
import {
  type ChartConfig,
  ChartLayer,
} from "@/styles/base-fabricator/ui/chart-kit"

const data = [
  { carrier: "Nordex", days: 2.4, fastest: 1.6, slowest: 3.9 },
  { carrier: "Pacer", days: 3.1, fastest: 2.2, slowest: 5.4 },
  { carrier: "Swift", days: 1.8, fastest: 1.1, slowest: 2.5 },
  { carrier: "Harbor", days: 4.2, fastest: 2.9, slowest: 6.3 },
]

const config = {
  days: { label: "Median" },
} satisfies ChartConfig

/** Half the width of a whisker's caps. */
const CAP = 5

// The bar is the median and the whisker holds 8 of 10 parcels. The axis is
// worked out from the bars alone, so the domain makes room for the whiskers.
export function BarChartRanges() {
  return (
    <BarChart
      data={data}
      index="carrier"
      config={config}
      label="Delivery time by carrier"
      domain={[0, 7]}
      formatValue={(value) => `${value} days`}
      className="max-w-2xl"
    >
      <ChartLayer<(typeof data)[number]> className="stroke-foreground">
        {({ data: carriers, positions, toY }) =>
          carriers.map((row, position) => {
            const x = Math.round(positions[position] ?? 0) + 0.5
            const top = toY(row.slowest)
            const bottom = toY(row.fastest)
            return (
              <path
                key={row.carrier}
                d={`M${x - CAP},${top}H${x + CAP}M${x},${top}V${bottom}M${x - CAP},${bottom}H${x + CAP}`}
                fill="none"
              />
            )
          })
        }
      </ChartLayer>
    </BarChart>
  )
}
