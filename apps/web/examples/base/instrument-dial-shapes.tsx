"use client"

import { InstrumentDial } from "@/styles/base-fabricator/ui/instrument-dial"

const percent = (value: number) => `${Math.round(value)}%`

// One reading on each scale: a 270° gauge, a watch-like full circle and a
// half-circle meter.
export function InstrumentDialShapes() {
  return (
    <div className="grid w-full max-w-2xl gap-(--density-gap-24) sm:grid-cols-3">
      <InstrumentDial
        data={[{ name: "CPU", value: 64 }]}
        label="CPU load"
        formatValue={percent}
      />
      <InstrumentDial
        data={[{ name: "Battery", value: 38 }]}
        label="Battery"
        shape="full"
        formatValue={percent}
      />
      <InstrumentDial
        data={[{ name: "Disk", value: 81 }]}
        label="Disk usage"
        shape="half"
        config={{ Disk: { label: "Disk", color: "warning" } }}
        formatValue={percent}
      />
    </div>
  )
}
