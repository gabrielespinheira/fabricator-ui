"use client"

import * as React from "react"

import { AlderAmount } from "@/registry/bases/__base__/blocks/landing-02/components/alder-amount"
import { AlderBankCard } from "@/registry/bases/__base__/blocks/landing-02/components/alder-bank-card"
import { alderIcons } from "@/registry/bases/__base__/blocks/landing-02/components/alder-icons"
import {
  CARD_COLOURS,
  FACTS,
  OPENING_ACCOUNT,
  PURCHASES,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import {
  type Account,
  formatCents,
  pay,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Card, CardContent } from "@/registry/bases/__base__/ui/card"
import { Label } from "@/registry/bases/__base__/ui/label"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/registry/bases/__base__/ui/radio-group"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import {
  TextMotion,
  TextMotionGroup,
} from "@/registry/bases/__base__/ui/text-motion"

const ENTRY_ICONS: Record<string, React.ReactNode> = {
  coffee: alderIcons.coffee,
  groceries: alderIcons.cart,
  rent: alderIcons.home,
  books: alderIcons.receipt,
  taxi: alderIcons.taxi,
}

const SHOWN_ENTRIES = 3

export function AlderHero() {
  const [colourId, setColourId] = React.useState<string>(CARD_COLOURS[0].id)
  const [isFrozen, setFrozen] = React.useState(false)
  const colour =
    CARD_COLOURS.find(({ id }) => id === colourId) ?? CARD_COLOURS[0]

  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="mx-auto w-full max-w-[1400px] px-3 sm:px-4"
    >
      <div className="rounded-(--radius-card) bg-(--alder-ink) text-white">
        <div className="mx-auto grid w-full max-w-6xl gap-14 px-5 py-14 sm:px-6 lg:grid-cols-[1fr_27rem] lg:items-center lg:gap-16 lg:py-16">
          <div className="flex flex-col items-start gap-(--density-gap-32)">
            <TextMotionGroup className="flex flex-col gap-(--density-gap-24)">
              <h1
                id="hero-title"
                className="max-w-[9ch] text-[60px] leading-[0.92] font-medium tracking-[-0.055em] sm:text-[88px] xl:text-[108px]"
              >
                <TextMotion by="word" effect={["fade", "rise"]}>
                  Money in plain sight
                </TextMotion>
              </h1>
              <p className="max-w-[27rem] text-[18px] leading-relaxed text-pretty text-white/75">
                <TextMotion by="text" effect="fade">
                  A bank for you and your business that shows the fee, the rate
                  and what’s left before you press anything.
                </TextMotion>
              </p>
            </TextMotionGroup>
            <div className="flex flex-wrap gap-(--density-gap-12)">
              <Button
                size="lg"
                nativeButton={false}
                render={<a href="#plans" />}
                className="bg-(--alder-lime) text-[oklch(0.24_0.05_162)] hover:bg-(--alder-lime)/90 active:bg-(--alder-lime)/80"
              >
                Open an account
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<a href="#abroad" />}
                className="text-white hover:bg-white/10 hover:text-white active:bg-white/15"
              >
                Check our fees
                {alderIcons.down}
              </Button>
            </div>
          </div>
          <div className="mx-auto flex w-full max-w-[27rem] flex-col">
            <AlderBankCard
              surface={colour.surface}
              ink={colour.ink}
              isFrozen={isFrozen}
              className="relative z-10 mx-auto w-[86%]"
            />
            <AccountCard isFrozen={isFrozen}>
              <RadioGroup
                aria-label="Card colour"
                value={colourId}
                onValueChange={(value) => {
                  if (typeof value === "string") setColourId(value)
                }}
                className="flex w-fit shrink-0 flex-row gap-(--density-8) sm:gap-(--density-10)"
              >
                {CARD_COLOURS.map(({ id, label, surface }) => (
                  <RadioGroupItem
                    key={id}
                    value={id}
                    aria-label={label}
                    style={{ backgroundColor: surface }}
                    className="size-6 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)] sm:size-7 data-checked:ring-2 data-checked:ring-foreground data-checked:ring-offset-2 data-checked:ring-offset-card [&_[data-slot=radio-group-indicator]]:hidden"
                  />
                ))}
              </RadioGroup>
              <span className="flex items-center gap-(--density-10) whitespace-nowrap">
                <Label htmlFor="freeze-card">Freeze card</Label>
                <Switch
                  id="freeze-card"
                  checked={isFrozen}
                  onCheckedChange={setFrozen}
                />
              </span>
            </AccountCard>
          </div>
        </div>
      </div>
      <dl className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-(--density-gap-24) gap-y-(--density-gap-40) px-2 pt-14 sm:px-6 lg:grid-cols-4">
        {FACTS.map(({ value, label }) => (
          <div
            key={value}
            className="flex flex-col-reverse justify-end gap-(--density-gap-8)"
          >
            <dt className="max-w-[12rem] text-pretty text-muted-foreground">
              {label}
            </dt>
            <dd className="text-[40px] leading-none font-medium tracking-[-0.045em] tabular-nums sm:text-[56px]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** A working account: pay for something and watch it leave the balance. */
function AccountCard({
  isFrozen,
  children,
}: {
  isFrozen: boolean
  children: React.ReactNode
}) {
  const [account, setAccount] = React.useState<Account>(OPENING_ACCOUNT)
  const count = React.useRef(0)

  return (
    <Card className="-mt-20 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.5)]">
      <CardContent className="flex flex-col gap-(--density-gap-20) px-(--density-gap-24) pt-[5.500rem] pb-(--density-8)">
        <div className="flex items-center justify-between gap-(--density-gap-16)">
          {children}
        </div>
        <div className="flex flex-col gap-(--density-8)">
          <span className="text-muted-foreground">Balance</span>
          <span role="status">
            <AlderAmount
              value={formatCents(account.cents)}
              className="text-[48px] font-medium tracking-[-0.045em]"
            />
          </span>
        </div>
        <div className="grid grid-cols-3 gap-(--density-8)">
          {PURCHASES.map(({ id, label, name, cents }) => (
            <Button
              key={id}
              variant="secondary"
              className="h-auto flex-col gap-0 px-(--density-8) py-(--density-8)"
              onClick={() => {
                const entryId = `${id}:${count.current++}`
                setAccount((current) =>
                  pay(current, { id: entryId, name, cents }, isFrozen)
                )
              }}
            >
              <span>
                <span className="sr-only">Pay for </span>
                {label}
              </span>
              <span className="type-sm font-normal tabular-nums">
                {formatCents(cents)}
              </span>
            </Button>
          ))}
        </div>
        <ul aria-label="Latest payments" className="flex flex-col">
          {account.entries
            .slice(0, SHOWN_ENTRIES)
            .map(({ id, name, cents, isDeclined }) => (
              <li
                key={id}
                className="flex h-(--density-40) animate-in items-center gap-(--density-10) duration-sheet ease-enter fade-in-0 slide-in-from-top-1 [&>svg]:size-(--density-icon-18) [&>svg]:shrink-0 [&>svg]:text-muted-foreground"
              >
                {ENTRY_ICONS[id.replace(/:.*/, "")]}
                <span className="min-w-0 flex-1 truncate">{name}</span>
                {isDeclined ? (
                  <span className="text-destructive-text">Declined</span>
                ) : (
                  <span className="font-medium tabular-nums">
                    −{formatCents(cents)}
                  </span>
                )}
              </li>
            ))}
        </ul>
      </CardContent>
    </Card>
  )
}
