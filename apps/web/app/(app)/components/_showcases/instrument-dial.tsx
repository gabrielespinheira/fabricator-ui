"use client"

import { InstrumentDial } from "@/styles/base-fabricator/ui/instrument-dial"

const DATA = [
  { name: "Uptime", value: 99.2, min: 90, max: 100 },
  { name: "Latency", value: 182, min: 0, max: 400 },
]

const FORMATS: Record<string, (value: number) => string> = {
  Uptime: (value) => `${value.toFixed(1)}%`,
  Latency: (value) => `${Math.round(value)} ms`,
}

// Two dials side by side, each on its own scale.
export function InstrumentDialShowcase() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">Service health</span>
        <span className="text-muted-foreground">Last 5 minutes</span>
      </div>
      <InstrumentDial
        data={DATA}
        minKey="min"
        maxKey="max"
        label="Service health"
        formatValue={(value, name) => FORMATS[name]?.(value) ?? `${value}`}
      />
    </div>
  )
}
