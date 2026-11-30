import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { RadarChart } from "@/styles/base-fabricator/ui/radar-chart"

const data = [
  { measure: "Performance", acme: 86, average: 70 },
  { measure: "Reliability", acme: 92, average: 75 },
  { measure: "Usability", acme: 78, average: 72 },
  { measure: "Support", acme: 88, average: 66 },
  { measure: "Price", acme: 64, average: 70 },
  { measure: "Integrations", acme: 72, average: 68 },
]

const config = {
  acme: { label: "Acme Inc" },
  average: { label: "Industry average" },
} satisfies ChartConfig

export function RadarChartShowcase() {
  return (
    <div className="w-full">
      <RadarChart
        data={data}
        index="measure"
        config={config}
        label="Customer scorecard"
      />
    </div>
  )
}
