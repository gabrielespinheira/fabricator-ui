"use client"

import { InstrumentDial } from "@/styles/radix-fabricator/ui/instrument-dial"

// Live readings drift slightly round their values, the way a real
// instrument's needle never quite rests.
export function InstrumentDialLive() {
  return (
    <InstrumentDial
      className="max-w-md"
      data={[
        { name: "Throughput", value: 72 },
        { name: "Error budget", value: 41 },
      ]}
      label="Live traffic"
      shape="half"
      trail={0.8}
      live
      formatValue={(value) => `${Math.round(value)}%`}
    />
  )
}
