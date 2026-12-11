"use client"

import * as React from "react"
import {
  HoverCardContent as HoverCardContentPrimitive,
  HoverCard as HoverCardPrimitive,
  HoverCardTrigger as HoverCardTriggerPrimitive,
} from "@ui-sdk/react/hover-card"
import { cn } from "cn"

import { useDensity } from "@/registry/bases/ui-sdk/ui/density"

// Fabricator override of the upstream hover card: the content takes the density
// of the nearest DensityProvider (registry/fabricator/density.ts). UI SDK opens
// it in the browser's top layer, so there is no portal, positioner or z-index.

type HoverCardDelay = { delay?: number; closeDelay?: number }

// Base UI's API (contract 1): the trigger sets the delays; UI SDK reads them
// from the hover card.
const HoverCardTriggerDelayContext = React.createContext<
  ((delay: HoverCardDelay) => void) | null
>(null)

function HoverCard({
  delay,
  closeDelay,
  ...props
}: React.ComponentProps<typeof HoverCardPrimitive>) {
  const [trigger, setTrigger] = React.useState<HoverCardDelay>({})

  return (
    <HoverCardTriggerDelayContext value={setTrigger}>
      <HoverCardPrimitive
        delay={delay ?? trigger.delay}
        closeDelay={closeDelay ?? trigger.closeDelay}
        {...props}
      />
    </HoverCardTriggerDelayContext>
  )
}

function HoverCardTrigger({
  delay,
  closeDelay,
  ...props
}: React.ComponentProps<typeof HoverCardTriggerPrimitive> & HoverCardDelay) {
  const declare = React.use(HoverCardTriggerDelayContext)
  React.useLayoutEffect(() => {
    if (delay === undefined && closeDelay === undefined) return
    declare?.({ delay, closeDelay })
  }, [declare, delay, closeDelay])

  return <HoverCardTriggerPrimitive {...props} />
}

function HoverCardContent({
  className,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 4,
  ...props
}: React.ComponentProps<typeof HoverCardContentPrimitive>) {
  const density = useDensity()

  return (
    <HoverCardContentPrimitive
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      data-density={density}
      className={cn(
        "cn-hover-card-content cn-hover-card-content-logical origin-(--transform-origin) outline-hidden",
        className
      )}
      {...props}
    />
  )
}

export { HoverCard, HoverCardTrigger, HoverCardContent }
