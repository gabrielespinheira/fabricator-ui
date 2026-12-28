"use client"

import * as React from "react"

import {
  AlderHeading,
  AlderSection,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-section"
import {
  type PotId,
  POTS,
  SALARY,
  SAVINGS_RATE,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import {
  formatEuros,
  getSavings,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-model"
import { AreaChart } from "@/registry/bases/__base__/ui/area-chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardValue,
} from "@/registry/bases/__base__/ui/card"
import { type ChartConfig } from "@/registry/bases/__base__/ui/chart-kit"
import { SegmentedMeter } from "@/registry/bases/__base__/ui/segmented-meter"
import { Slider } from "@/registry/bases/__base__/ui/slider"

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const SAVINGS_CONFIG = {
  trip: { label: "Japan in October", color: "var(--chart-series-2)" },
  rainy: { label: "Rainy day", color: "var(--chart-series-3)" },
} satisfies ChartConfig

type Amounts = Record<PotId, number>

const OPENING_AMOUNTS: Amounts = { home: 1_150, trip: 250, rainy: 200 }

/** Split a salary into pots and see what the year looks like. */
export function AlderPots() {
  const [amounts, setAmounts] = React.useState(OPENING_AMOUNTS)
  const potted = POTS.reduce((total, { id }) => total + amounts[id], 0)
  const trip = getSavings(amounts.trip, SAVINGS_RATE, MONTHS.length)
  const rainy = getSavings(amounts.rainy, SAVINGS_RATE, MONTHS.length)
  const year = (trip.at(-1) ?? 0) + (rainy.at(-1) ?? 0)

  return (
    <AlderSection id="pots">
      <div className="grid gap-(--density-gap-48) lg:grid-cols-[1fr_1.150fr] lg:gap-20">
        <div className="flex flex-col gap-(--density-gap-48)">
          <AlderHeading id="pots" title="Payday sorts itself out">
            Decide once where your salary goes. The morning it lands, every pot
            fills itself and what’s left is yours to spend.
          </AlderHeading>
          <div className="flex flex-col gap-7">
            {POTS.map(({ id, label, max }) => (
              <div key={id} className="flex flex-col gap-(--density-gap-12)">
                <p className="flex items-baseline justify-between gap-(--density-gap-16)">
                  <span className="font-medium">{label}</span>
                  <output className="tabular-nums">
                    {formatEuros(amounts[id])}
                  </output>
                </p>
                <Slider
                  aria-label={`${label}, a month`}
                  min={0}
                  max={max}
                  step={10}
                  value={[amounts[id]]}
                  onValueChange={(value) => {
                    const next = Array.isArray(value) ? value[0] : value
                    setAmounts((current) => ({ ...current, [id]: next }))
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        <Card className="self-end">
          <CardHeader>
            <CardTitle>In your savings a year from now</CardTitle>
            <CardDescription>
              With 3.1% interest, if you change nothing
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-(--density-gap-24)">
            <CardValue className="text-[56px] leading-none font-medium tracking-[-0.05em]">
              <output>{formatEuros(year)}</output>
            </CardValue>
            <AreaChart
              data={MONTHS.map((month, index) => ({
                month,
                trip: trip[index],
                rainy: rainy[index],
              }))}
              index="month"
              config={SAVINGS_CONFIG}
              stack="stacked"
              label="Savings by month"
              formatValue={formatEuros}
              className="h-64"
            />
            <SegmentedMeter
              label={`Your ${formatEuros(SALARY)} salary`}
              max={SALARY}
              segments={POTS.map(({ id, label }) => ({
                label,
                value: amounts[id],
              }))}
              formatValue={formatEuros}
            />
            <p className="flex items-baseline justify-between">
              <span>Left to spend</span>
              <output className="font-medium tabular-nums">
                {formatEuros(SALARY - potted)}
              </output>
            </p>
          </CardContent>
        </Card>
      </div>
    </AlderSection>
  )
}
