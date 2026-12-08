"use client"

import * as React from "react"
import { cn } from "cn"
import { Tooltip as TooltipPrimitive } from "radix-ui"

import { useTooltipTravel } from "@/registry/bases/radix/hooks/use-tooltip-travel"
import { useMergedRef } from "@/registry/bases/radix/lib/fluid-hover"
import { useDensity } from "@/registry/bases/radix/ui/density"

// Fabricator override of the upstream tooltip: the content takes the density of
// the nearest DensityProvider, which its portal would otherwise lose
// (registry/fabricator/density.ts).

// A first tooltip waits a moment, so passing over a toolbar doesn't flash
// one on every control; once one is open, its neighbours open at once (the
// primitive's group timeout). A tooltip names a control; help that matters
// on touch goes in a toggletip (a Popover).
const TOOLTIP_DELAY = 400

function TooltipProvider({
  delayDuration = TOOLTIP_DELAY,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ref,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  const density = useDensity()
  // Moving between triggers, the tooltip travels instead of reappearing.
  const travelRef = useTooltipTravel()
  const mergedRef = useMergedRef(travelRef, ref)

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={mergedRef}
        data-slot="tooltip-content"
        data-density={density}
        sideOffset={sideOffset}
        className={cn(
          "cn-tooltip-content z-50 w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) bg-foreground text-background",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="cn-tooltip-arrow z-50 translate-y-[calc(-50%_-_2px)] bg-foreground fill-foreground" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
