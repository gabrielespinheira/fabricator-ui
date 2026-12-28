"use client"

import * as React from "react"

import { alderIcons } from "@/registry/bases/__base__/blocks/landing-02/components/alder-icons"
import {
  AlderHeading,
  AlderSection,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-section"
import {
  BUSINESS_POINTS,
  PERSONAL_POINTS,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import { Avatar } from "@/registry/bases/__base__/ui/avatar"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Card, CardContent } from "@/registry/bases/__base__/ui/card"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"

export function AlderAccounts() {
  return (
    <AlderSection id="accounts">
      <Tabs defaultValue="business" className="gap-(--density-gap-48)">
        <div className="flex flex-col items-start gap-(--density-gap-32) md:flex-row md:items-end md:justify-between">
          <AlderHeading id="accounts" title="Yours, ours and the shop’s">
            Keep home and work apart without a second bank. Switch between
            accounts from the same app.
          </AlderHeading>
          <TabsList>
            <TabsTrigger value="personal">Personal</TabsTrigger>
            <TabsTrigger value="business">Business</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="personal">
          <Panel points={PERSONAL_POINTS}>
            <div className="flex min-h-[30rem] items-center justify-center rounded-(--radius-card) bg-(--alder-lime) p-6 sm:min-h-[36rem]">
              <SplitCard />
            </div>
          </Panel>
        </TabsContent>
        <TabsContent value="business">
          <Panel points={BUSINESS_POINTS}>
            <div className="relative min-h-[30rem] overflow-hidden rounded-(--radius-card) sm:min-h-[36rem]">
              <img
                src="/media/landing/florist.webp"
                alt="A florist arranging stems at the counter of her shop"
                width={1120}
                height={1400}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-cover object-[50%_30%]"
              />
              <InvoiceCard />
            </div>
          </Panel>
        </TabsContent>
      </Tabs>
    </AlderSection>
  )
}

function Panel({
  points,
  children,
}: {
  points: string[]
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-(--density-gap-40) lg:grid-cols-[1.700fr_1fr] lg:items-end lg:gap-16">
      {children}
      <ul className="flex flex-col gap-(--density-gap-24) lg:pb-4">
        {points.map((point) => (
          <li
            key={point}
            className="flex gap-(--density-gap-12) text-[20px] leading-snug font-medium tracking-[-0.015em] text-balance [&>svg]:mt-1 [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-primary-mark"
          >
            {alderIcons.check}
            {point}
          </li>
        ))}
      </ul>
    </div>
  )
}

function InvoiceCard() {
  return (
    <Card className="absolute start-4 bottom-4 w-[min(20rem,calc(100%-2rem))] sm:start-6 sm:bottom-6">
      <CardContent className="flex flex-col gap-(--density-12)">
        <div className="flex items-center justify-between">
          <span className="font-medium">Invoice 204</span>
          <Badge variant="success">Paid just now</Badge>
        </div>
        <p className="text-[36px] leading-none font-medium tracking-[-0.04em] tabular-nums">
          €640.00
        </p>
        <dl className="flex flex-col gap-(--density-4) text-muted-foreground tabular-nums">
          <div className="flex justify-between">
            <dt>To your account</dt>
            <dd>€520.33</dd>
          </div>
          <div className="flex justify-between">
            <dt>To your VAT pot, 23%</dt>
            <dd>€119.67</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

const DINNER = 126
const FRIENDS = [
  { id: "tom", name: "Tomás" },
  { id: "rita", name: "Rita" },
  { id: "leo", name: "Leo" },
  { id: "ana", name: "Ana" },
  { id: "noah", name: "Noah" },
]

/** Pick who was there and the shares follow. */
function SplitCard() {
  const [ids, setIds] = React.useState(["tom", "rita"])
  const share = DINNER / (ids.length + 1)

  return (
    <Card className="w-full max-w-sm">
      <CardContent className="flex flex-col gap-(--density-gap-20) sm:px-(--density-gap-24) sm:py-(--density-8)">
        <div className="flex flex-col gap-(--density-8)">
          <span className="text-muted-foreground">
            Dinner at Zé’s, €{DINNER.toFixed(2)}
          </span>
          <output className="text-[44px] leading-none font-medium tracking-[-0.045em] tabular-nums">
            €{share.toFixed(2)}
            <span className="ms-2 text-[17px] tracking-normal text-muted-foreground">
              each
            </span>
          </output>
        </div>
        <ul className="flex flex-col gap-(--density-4)">
          {FRIENDS.map(({ id, name }) => (
            <li key={id}>
              <label className="flex cursor-pointer items-center gap-(--density-12) rounded-(--radius-control) py-(--density-6)">
                <Avatar alt="" fallback={name[0]} />
                <span className="flex-1 font-medium">{name}</span>
                <Checkbox
                  checked={ids.includes(id)}
                  onCheckedChange={(isChecked) =>
                    setIds((current) =>
                      isChecked
                        ? [...current, id]
                        : current.filter((other) => other !== id)
                    )
                  }
                />
              </label>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
