"use client"

import * as React from "react"
import {
  TooltipArrow as TooltipArrowPrimitive,
  TooltipContent as TooltipContentPrimitive,
  Tooltip as TooltipPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "@ui-sdk/react/tooltip"
import { cn } from "cn"

import { useTooltipTravel } from "@/registry/bases/ui-sdk/hooks/use-tooltip-travel"
import { useMergedRef } from "@/registry/bases/ui-sdk/lib/fluid-hover"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"

// Fabricator override of the upstream tooltip: the content takes the density of
// the nearest DensityProvider (registry/fabricator/density.ts). UI SDK opens it
// in the browser's top layer, so there is no portal, positioner or z-index.

// A first tooltip waits a moment, so passing over a toolbar doesn't flash
// one on every control; once one is open, its neighbours open at once (UI
// SDK groups tooltips without a provider). A tooltip names a control; help
// that matters on touch goes in a toggletip (a Popover).
const TOOLTIP_DELAY = 400

type TooltipDelay = { delay?: number; closeDelay?: number }

// Base UI's API (contract 1): the provider sets the group's delay and a
// trigger its own; UI SDK reads both from the tooltip.
const TooltipProviderContext = React.createContext<TooltipDelay>({})
const TooltipTriggerDelayContext = React.createContext<
  ((delay: TooltipDelay) => void) | null
>(null)

function TooltipProvider({
  delay = TOOLTIP_DELAY,
  closeDelay,
  children,
}: TooltipDelay & { children?: React.ReactNode }) {
  const value = React.useMemo(
    () => ({ delay, closeDelay }),
    [delay, closeDelay]
  )
  return (
    <TooltipProviderContext value={value}>{children}</TooltipProviderContext>
  )
}

// Base UI's API (contract 1): `trackCursorAxis` makes the tooltip follow the
// pointer there. UI SDK keeps it on the trigger, so it's dropped
// (parity-exceptions.json).
function Tooltip({
  delay,
  closeDelay,
  trackCursorAxis: _trackCursorAxis,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive> & {
  trackCursorAxis?: "none" | "x" | "y" | "both"
}) {
  const provider = React.use(TooltipProviderContext)
  const [trigger, setTrigger] = React.useState<TooltipDelay>({})

  return (
    <TooltipTriggerDelayContext value={setTrigger}>
      <TooltipPrimitive
        delay={delay ?? trigger.delay ?? provider.delay ?? TOOLTIP_DELAY}
        closeDelay={closeDelay ?? trigger.closeDelay ?? provider.closeDelay}
        {...props}
      />
    </TooltipTriggerDelayContext>
  )
}

function TooltipTrigger({
  delay,
  closeDelay,
  ...props
}: React.ComponentProps<typeof TooltipTriggerPrimitive> & TooltipDelay) {
  const declare = React.use(TooltipTriggerDelayContext)
  React.useLayoutEffect(() => {
    if (delay === undefined && closeDelay === undefined) return
    declare?.({ delay, closeDelay })
  }, [declare, delay, closeDelay])

  return <TooltipTriggerPrimitive {...props} />
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ref,
  ...props
}: Omit<React.ComponentProps<typeof TooltipContentPrimitive>, "children"> & {
  children?: React.ReactNode
}) {
  const density = useDensity()
  // Moving between triggers, the tooltip travels instead of reappearing.
  const travelRef = useTooltipTravel()
  const mergedRef = useMergedRef(travelRef, ref)

  return (
    <TooltipContentPrimitive
      ref={mergedRef}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      data-density={density}
      className={cn(
        "cn-tooltip-content cn-tooltip-content-logical w-fit max-w-xs origin-(--transform-origin) bg-foreground text-background",
        className
      )}
      {...props}
    >
      {children}
      <TooltipArrowPrimitive className="cn-tooltip-arrow cn-tooltip-arrow-logical bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5" />
    </TooltipContentPrimitive>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
