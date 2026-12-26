"use client"

import * as React from "react"

import { alderIcons } from "@/registry/bases/__base__/blocks/landing-02/components/alder-icons"
import {
  AlderHeading,
  AlderSection,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-section"
import { formatEuros } from "@/registry/bases/__base__/blocks/landing-02/lib/alder-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Device } from "@/registry/bases/__base__/ui/device"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { SlideToConfirm } from "@/registry/bases/__base__/ui/slide-to-confirm"
import { Slider } from "@/registry/bases/__base__/ui/slider"
import { Switch } from "@/registry/bases/__base__/ui/switch"

const PRICE = 249

const CONTROLS = [
  {
    id: "online",
    label: "Online payments",
    text: "Off, a leaked number is worthless",
    isOn: true,
  },
  {
    id: "abroad",
    label: "Payments abroad",
    text: "On by itself while your phone is travelling",
    isOn: false,
  },
  {
    id: "cash",
    label: "Cash machines",
    text: "On for ten minutes, then off again",
    isOn: false,
  },
]

/** Limits that work: lower the limit and the phone refuses the payment. */
export function AlderControl() {
  const [limit, setLimit] = React.useState(500)
  const [isOnlineOn, setOnlineOn] = React.useState(true)
  const reason = !isOnlineOn
    ? "Online payments are off"
    : limit < PRICE
      ? `Over your ${formatEuros(limit)} daily limit`
      : null

  return (
    <AlderSection id="control">
      <div className="grid gap-14 lg:grid-cols-[1.150fr_1fr] lg:items-center lg:gap-20">
        <div className="flex flex-col gap-(--density-gap-48)">
          <AlderHeading id="control" title="Nothing leaves without your say">
            Every payment over €100 waits for you. Set the limits once, change
            them any time, and see what they do.
          </AlderHeading>
          <FieldGroup className="max-w-lg gap-7">
            {CONTROLS.map(({ id, label, text, isOn }) => (
              <Field key={id} orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor={`control-${id}`}>{label}</FieldLabel>
                  <FieldDescription>{text}</FieldDescription>
                </FieldContent>
                <Switch
                  id={`control-${id}`}
                  defaultChecked={isOn}
                  onCheckedChange={id === "online" ? setOnlineOn : undefined}
                />
              </Field>
            ))}
            <div className="flex flex-col gap-(--density-gap-12)">
              <p className="flex items-baseline justify-between font-medium">
                <span>Daily limit</span>
                <output className="tabular-nums">{formatEuros(limit)}</output>
              </p>
              <Slider
                aria-label="Daily limit, in euros"
                min={50}
                max={2_000}
                step={50}
                value={[limit]}
                onValueChange={(value) =>
                  setLimit(Array.isArray(value) ? value[0] : value)
                }
              />
            </div>
          </FieldGroup>
        </div>
        <div className="flex justify-center rounded-(--radius-card) bg-muted px-6 py-12">
          <Device variant="iphone" className="w-full max-w-[18.500rem]">
            <ApprovalScreen reason={reason} limit={limit} />
          </Device>
        </div>
      </div>
    </AlderSection>
  )
}

function ApprovalScreen({
  reason,
  limit,
}: {
  reason: string | null
  limit: number
}) {
  const [round, setRound] = React.useState(0)
  const [isPaid, setPaid] = React.useState(false)

  return (
    <div className="flex h-full flex-col px-[6cqw] pt-(--device-inset-top) pb-[calc(var(--device-inset-bottom)+3cqw)] text-center">
      <span className="mx-auto mt-[9cqw] flex size-[18cqw] items-center justify-center rounded-full bg-(--alder-lime) text-[oklch(0.27_0.055_162)] [&>svg]:size-[8.500cqw]">
        {alderIcons.shield}
      </span>
      <p className="mt-[6cqw] text-[5cqw] leading-snug text-muted-foreground">
        Norte Bikes asks for
      </p>
      <p className="mt-[1cqw] text-[15cqw] leading-none font-medium tracking-[-0.05em] tabular-nums">
        €249.00
      </p>
      <p className="mt-[4cqw] text-[4.300cqw] leading-snug text-muted-foreground">
        Online, just now
      </p>
      <dl className="mt-[9cqw] flex flex-col gap-[3cqw] text-[4.300cqw] leading-snug tabular-nums">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Card</dt>
          <dd className="font-medium">•••• 4821</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Daily limit</dt>
          <dd className="font-medium">{formatEuros(limit)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Left after this</dt>
          <dd className="font-medium">
            {formatEuros(Math.max(0, limit - PRICE))}
          </dd>
        </div>
      </dl>
      <div className="mt-auto flex min-h-[4.500rem] flex-col items-center justify-end gap-(--density-gap-8)">
        {reason ? (
          <p
            role="status"
            className="flex animate-in items-center gap-(--density-gap-8) pb-3 font-medium text-destructive-text duration-sheet ease-enter fade-in-0 [&>svg]:size-4 [&>svg]:shrink-0"
          >
            {alderIcons.lock}
            {reason}
          </p>
        ) : (
          <>
            {isPaid && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPaid(false)
                  setRound((current) => current + 1)
                }}
              >
                Try it again
              </Button>
            )}
            <SlideToConfirm
              key={round}
              className="w-full"
              confirmingLabel="Approving"
              confirmedLabel="Approved"
              onConfirm={async () => {
                await new Promise((resolve) => window.setTimeout(resolve, 900))
                setPaid(true)
              }}
            >
              Slide to approve
            </SlideToConfirm>
          </>
        )}
      </div>
    </div>
  )
}
