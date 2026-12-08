"use client"

import { ParticleChart } from "@/styles/radix-fabricator/ui/particle-chart"

const data = [
  { name: "Mon", value: 12 },
  { name: "Tue", value: 18 },
  { name: "Wed", value: 15 },
  { name: "Thu", value: 22 },
  { name: "Fri", value: 27 },
  { name: "Sat", value: 9 },
  { name: "Sun", value: 6 },
]

// Square grains that rain straight down, without the empty glass, and one
// day in its own colour.
export function ParticleChartRain() {
  return (
    <ParticleChart
      className="max-w-xl"
      data={data}
      label="Deploys per day"
      grain="square"
      pour="rain"
      track={false}
      config={{ Fri: { label: "Fri", color: "chart-series-2" } }}
    />
  )
}
