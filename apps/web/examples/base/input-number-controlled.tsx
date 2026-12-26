"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

const PRICE_PER_TICKET = 24

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

export function InputNumberControlled() {
  const [tickets, setTickets] = React.useState<number | null>(2)
  const total = (tickets ?? 0) * PRICE_PER_TICKET

  return (
    <div className="flex w-full max-w-48 flex-col gap-(--density-gap-12)">
      <Field>
        <FieldLabel htmlFor="input-number-controlled">Tickets</FieldLabel>
        <Input
          id="input-number-controlled"
          type="number"
          value={tickets}
          onValueChange={setTickets}
          min={0}
          max={10}
        />
      </Field>
      <div className="flex items-center justify-between gap-(--density-gap-8)">
        <p className="type-sm text-muted-foreground tabular-nums">
          Total {currency.format(total)}
        </p>
        <Button variant="outline" size="sm" onClick={() => setTickets(2)}>
          Reset
        </Button>
      </div>
    </div>
  )
}
