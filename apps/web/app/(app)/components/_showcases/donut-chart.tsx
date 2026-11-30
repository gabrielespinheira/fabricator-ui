"use client"

import { formatChartNumber } from "@/styles/base-fabricator/lib/chart-model"
import { DonutChart } from "@/styles/base-fabricator/ui/donut-chart"

const data = [
  { plan: "Enterprise", revenue: 48_200 },
  { plan: "Team", revenue: 31_600 },
  { plan: "Pro", revenue: 22_900 },
  { plan: "Starter", revenue: 9_400 },
]

export function DonutChartShowcase() {
  return (
    <div className="w-full">
      <DonutChart
        data={data}
        nameKey="plan"
        valueKey="revenue"
        label="Revenue by plan"
        centerLabel="MRR"
        formatValue={(value) =>
          `$${formatChartNumber(value, { compact: true })}`
        }
      />
    </div>
  )
}
