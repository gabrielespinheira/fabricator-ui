"use client"

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { cn } from "cn"

import { useTooltipScroll } from "@/registry/bases/base/hooks/use-tooltip-scroll"
import { useTooltipTravel } from "@/registry/bases/base/hooks/use-tooltip-travel"
import { useMergedRef } from "@/registry/bases/base/lib/fluid-hover"
import { usePortalContainer } from "@/registry/bases/base/lib/portal-scope"
import { useDensity } from "@/registry/bases/base/ui/density"

// Fabricator override of the upstream tooltip: the content takes the density of
// the nearest DensityProvider, which its portal would otherwise lose
// (registry/fabricator/density.ts).

// A first tooltip waits a moment, so passing over a toolbar doesn't flash
// one on every control; once one is open, its neighbours open at once (the
// primitive's group timeout). A tooltip names a control; help that matters
// on touch goes in a toggletip (a Popover).
const TOOLTIP_DELAY = 400
// A tooltip holds this long after the pointer leaves, so it crosses the gap
// to the next trigger instead of closing and opening again.
const TOOLTIP_CLOSE_DELAY = 100

function TooltipProvider({
  delay = TOOLTIP_DELAY,
  closeDelay = TOOLTIP_CLOSE_DELAY,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delay={delay}
      closeDelay={closeDelay}
      {...props}
    />
  )
}

function Tooltip({
  actionsRef,
  onOpenChange,
  ...props
}: TooltipPrimitive.Root.Props) {
  const scroll = useTooltipScroll({ actionsRef, onOpenChange })
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} {...scroll} />
}

function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

// The gap to the trigger on every side. An arrow sits in it, so the gap grows
// to keep its tip clear of the trigger.
const TOOLTIP_SIDE_OFFSET = 8
const TOOLTIP_ARROW_SIDE_OFFSET = 10

function TooltipContent({
  className,
  side = "top",
  arrow = false,
  sideOffset = arrow ? TOOLTIP_ARROW_SIDE_OFFSET : TOOLTIP_SIDE_OFFSET,
  align = "center",
  alignOffset = 0,
  children,
  ref,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  > & {
    /** Points at the trigger with a small arrow. */
    arrow?: boolean
  }) {
  const density = useDensity()
  const container = usePortalContainer()
  // Moving between triggers, the tooltip travels instead of reappearing.
  const travelRef = useTooltipTravel()
  const mergedRef = useMergedRef(travelRef, ref)

  return (
    <TooltipPrimitive.Portal container={container}>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className="isolate z-50 data-anchor-hidden:invisible"
      >
        <TooltipPrimitive.Popup
          ref={mergedRef}
          data-slot="tooltip-content"
          data-density={density}
          data-arrow={arrow ? "" : undefined}
          className={cn(
            "cn-tooltip-content cn-tooltip-content-logical z-50 w-fit max-w-xs origin-(--transform-origin) bg-foreground text-background",
            className
          )}
          {...props}
        >
          {children}
          <TooltipPrimitive.Arrow className="cn-tooltip-arrow cn-tooltip-arrow-logical bg-foreground" />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
