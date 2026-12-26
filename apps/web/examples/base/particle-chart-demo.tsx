"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { ParticleChart } from "@/styles/base-fabricator/ui/particle-chart"

const weeks = {
  "This week": [
    { channel: "Search", visits: 48.2 },
    { channel: "Social", visits: 31.6 },
    { channel: "Direct", visits: 22.4 },
    { channel: "Email", visits: 12.9 },
    { channel: "Referral", visits: 8.1 },
  ],
  "Last week": [
    { channel: "Search", visits: 39.5 },
    { channel: "Social", visits: 36.8 },
    { channel: "Direct", visits: 18.2 },
    { channel: "Email", visits: 17.4 },
    { channel: "Referral", visits: 5.6 },
  ],
}

type Week = keyof typeof weeks

// The same scale for both weeks, so grains move between bars instead of
// every pile resizing.
const MAX = 50

export function ParticleChartDemo() {
  const [week, setWeek] = React.useState<Week>("This week")
  const total = weeks[week].reduce((sum, row) => sum + row.visits, 0)

  return (
    <Card className="w-full max-w-xl">
      <CardHeader>
        <CardTitle>{total.toFixed(1)}K visits</CardTitle>
        <CardDescription>Acme Inc, by channel</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-(--density-gap-12)">
        <div className="flex flex-wrap gap-(--density-gap-4)">
          {(Object.keys(weeks) as Week[]).map((name) => (
            <Button
              key={name}
              size="sm"
              variant={week === name ? "secondary" : "ghost"}
              aria-pressed={week === name}
              onClick={() => setWeek(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        <ParticleChart
          data={weeks[week]}
          nameKey="channel"
          valueKey="visits"
          max={MAX}
          label={`Visits by channel, ${week.toLowerCase()}`}
          formatValue={(value) => `${value.toFixed(1)}K`}
        />
      </CardContent>
    </Card>
  )
}
