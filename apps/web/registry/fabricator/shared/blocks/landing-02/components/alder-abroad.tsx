"use client"

import * as React from "react"

import { AlderAmount } from "@/registry/bases/__base__/blocks/landing-02/components/alder-amount"
import {
  AlderHeading,
  AlderSection,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-section"
import {
  ALDER_FEE,
  BANK_FEE,
  DESTINATIONS,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import {
  formatEuros,
  getTransfer,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-model"
import { Slider } from "@/registry/bases/__base__/ui/slider"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

/** The transfer, worked out in the open: amount, fee, rate, what arrives. */
export function AlderAbroad() {
  const [euros, setEuros] = React.useState(1_000)
  const [destinationId, setDestinationId] = React.useState<string>(
    DESTINATIONS[0].id
  )
  const destination =
    DESTINATIONS.find(({ id }) => id === destinationId) ?? DESTINATIONS[0]
  const { id, place, rate, symbol, arrives } = destination
  const alder = getTransfer(euros, { rate, feeRate: ALDER_FEE })
  const bank = getTransfer(euros, { rate, feeRate: BANK_FEE })
  const formatAbroad = (value: number) =>
    `${symbol}${value.toLocaleString("en-US", {
      minimumFractionDigits: id === "JPY" ? 0 : 2,
      maximumFractionDigits: id === "JPY" ? 0 : 2,
    })}`

  return (
    <AlderSection id="abroad">
      <AlderHeading id="abroad" title="Do the maths before you send">
        We use the rate you’d find in a search and charge one fee, written next
        to it. Nothing is hidden in the exchange.
      </AlderHeading>
      <div className="mt-14 flex flex-col gap-(--density-gap-40)">
        <div className="flex flex-col gap-(--density-gap-12)">
          <p className="text-[20px] tracking-[-0.015em] sm:text-[24px]">
            Send{" "}
            <span className="font-medium tabular-nums">
              {formatEuros(euros)}
            </span>{" "}
            to {place} and they get
          </p>
          <p className="-mx-1 overflow-hidden px-1">
            <AlderAmount
              value={formatAbroad(alder.arrives)}
              className="text-[clamp(3rem,13.500vw,10.500rem)] font-medium tracking-[-0.06em] text-primary-text"
            />
          </p>
        </div>
        <div className="grid items-end gap-(--density-gap-32) lg:grid-cols-[1fr_auto]">
          <Slider
            size="lg"
            aria-label="Amount to send, in euros"
            min={50}
            max={5_000}
            step={50}
            value={[euros]}
            onValueChange={(value) =>
              setEuros(Array.isArray(value) ? value[0] : value)
            }
          />
          <ToggleGroup
            aria-label="Send to"
            className="max-w-full flex-wrap"
            value={[id]}
            onValueChange={([next]) => {
              if (typeof next === "string") setDestinationId(next)
            }}
          >
            {DESTINATIONS.map((option) => (
              <ToggleGroupItem key={option.id} value={option.id}>
                {option.id}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <dl className="grid grid-cols-2 gap-x-(--density-gap-24) gap-y-(--density-gap-32) lg:grid-cols-4">
          {[
            { label: "Our fee", value: `€${alder.fee.toFixed(2)}` },
            { label: "Rate", value: `1 EUR = ${rate} ${id}` },
            { label: "Arrives", value: arrives },
            {
              label: "More than a bank with a 3.2% margin",
              value: `+${formatAbroad(alder.arrives - bank.arrives)}`,
            },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-(--density-gap-4)">
              <dt className="text-pretty text-muted-foreground">{label}</dt>
              <dd className="mt-auto text-[20px] font-medium tracking-[-0.02em] tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </AlderSection>
  )
}
