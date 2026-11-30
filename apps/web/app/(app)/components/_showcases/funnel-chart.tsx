"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { FunnelChart } from "@/styles/base-fabricator/ui/funnel-chart"

const COHORTS = [
  {
    name: "October",
    stages: [
      { stage: "Visited site", people: 12_400 },
      { stage: "Signed up", people: 7_310 },
      { stage: "Created a project", people: 4_870 },
      { stage: "Invited a teammate", people: 2_640 },
      { stage: "First payment", people: 1_190 },
    ],
  },
  {
    name: "November",
    stages: [
      { stage: "Visited site", people: 13_900 },
      { stage: "Signed up", people: 9_020 },
      { stage: "Created a project", people: 6_480 },
      { stage: "Invited a teammate", people: 3_150 },
      { stage: "First payment", people: 1_720 },
    ],
  },
  {
    name: "December",
    stages: [
      { stage: "Visited site", people: 10_800 },
      { stage: "Signed up", people: 5_560 },
      { stage: "Created a project", people: 3_940 },
      { stage: "Invited a teammate", people: 2_310 },
      { stage: "First payment", people: 1_380 },
    ],
  },
]

const config = { people: { label: "People" } } satisfies ChartConfig

// The next cohort morphs each stage to its new size and conversion.
export function FunnelChartShowcase() {
  const [cohort, setCohort] = React.useState(0)
  const { name, stages } = COHORTS[cohort]

  return (
    <div className="w-full">
      <FunnelChart
        data={stages}
        nameKey="stage"
        valueKey="people"
        config={config}
        label={`Sign-up funnel, ${name} cohort`}
      />
    </div>
  )
}
