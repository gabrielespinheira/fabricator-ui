"use client"

import * as React from "react"

import { relateIcons } from "@/registry/bases/__base__/blocks/landing-01/components/relate-icons"
import {
  RelateHeading,
  RelateSection,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-section"
import {
  formatMoney,
  PLANS,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/bases/__base__/ui/card"
import { Slider } from "@/registry/bases/__base__/ui/slider"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

type Billing = "monthly" | "yearly"

const isBilling = (value: unknown): value is Billing =>
  value === "monthly" || value === "yearly"

export function RelatePricing() {
  const [billing, setBilling] = React.useState<Billing>("yearly")
  const [seats, setSeats] = React.useState(12)

  return (
    <RelateSection id="pricing">
      <div className="flex flex-col gap-(--density-gap-40) md:flex-row md:items-end md:justify-between">
        <RelateHeading id="pricing" title="Priced per seat, not per surprise">
          Sales, support and messaging are in every plan. Free for 14 days, no
          card needed.
        </RelateHeading>
        <div className="flex w-full flex-col gap-(--density-gap-20) md:w-72">
          <ToggleGroup
            aria-label="Billing"
            value={[billing]}
            onValueChange={([next]) => {
              if (isBilling(next)) setBilling(next)
            }}
          >
            <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
            <ToggleGroupItem value="yearly">Yearly, 20% off</ToggleGroupItem>
          </ToggleGroup>
          <div className="flex flex-col gap-(--density-gap-12)">
            <p className="flex justify-between">
              <span>Seats</span>
              <output className="font-medium tabular-nums">{seats}</output>
            </p>
            <Slider
              aria-label="Seats"
              min={2}
              max={60}
              value={[seats]}
              onValueChange={(value) =>
                setSeats(Array.isArray(value) ? value[0] : value)
              }
            />
          </div>
        </div>
      </div>
      <div className="mt-10 grid gap-(--density-gap-24) lg:grid-cols-3">
        {PLANS.map((plan) => {
          const price = plan[billing]
          return (
            <Card key={plan.id}>
              <CardHeader>
                <CardTitle>{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
                {plan.isPopular && (
                  <CardAction>
                    <Badge>Most chosen</Badge>
                  </CardAction>
                )}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-(--density-gap-24)">
                <div className="flex flex-col gap-(--density-gap-4)">
                  <CardValue className="text-[44px] leading-none tracking-[-0.04em]">
                    ${price}
                    <CardValueCaption>per seat a month</CardValueCaption>
                  </CardValue>
                  <p className="text-muted-foreground tabular-nums">
                    {formatMoney(price * seats)} a month for {seats} seats
                  </p>
                </div>
                <ul className="flex flex-1 flex-col gap-(--density-10)">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-(--density-8) [&>svg]:size-(--density-icon-16) [&>svg]:shrink-0 [&>svg]:text-muted-foreground"
                    >
                      {relateIcons.check}
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={plan.isPopular ? "default" : "outline"}
                  size="lg"
                  nativeButton={false}
                  render={<a href={`#start-${plan.id}`} />}
                  className="w-full"
                >
                  Start with {plan.name}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </RelateSection>
  )
}
