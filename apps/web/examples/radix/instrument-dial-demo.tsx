"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/radix-fabricator/ui/card"
import { InstrumentDial } from "@/styles/radix-fabricator/ui/instrument-dial"

const data = [
  { name: "Uptime", value: 99.2, min: 90, max: 100 },
  { name: "Latency", value: 182, min: 0, max: 400 },
  { name: "Requests", value: 7_420, min: 0, max: 10_000 },
]

const units: Record<string, (value: number) => string> = {
  Uptime: (value) => `${value.toFixed(1)}%`,
  Latency: (value) => `${Math.round(value)} ms`,
  Requests: (value) => `${(value / 1000).toFixed(1)}K/s`,
}

export function InstrumentDialDemo() {
  return (
    <Card className="w-full max-w-xl">
      <CardHeader>
        <CardTitle>Service health</CardTitle>
        <CardDescription>Acme API, last 5 minutes</CardDescription>
      </CardHeader>
      <CardContent>
        <InstrumentDial
          data={data}
          minKey="min"
          maxKey="max"
          label="Service health"
          formatValue={(value, name) => units[name]?.(value) ?? `${value}`}
        />
      </CardContent>
    </Card>
  )
}
