"use client"

import { InstrumentDial } from "@/styles/radix-fabricator/ui/instrument-dial"

// A coarse scale with its values printed and a needle that ratchets from
// tick to tick, like a stepper motor's.
export function InstrumentDialNumerals() {
  return (
    <InstrumentDial
      className="max-w-sm"
      data={[
        { name: "Build queue", value: 34 },
        { name: "Runners busy", value: 18 },
      ]}
      max={50}
      label="Build farm"
      ticks={26}
      majorEvery={5}
      numerals
      stepped
    />
  )
}
