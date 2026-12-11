"use client"

import * as React from "react"
import {
  PopoverContent as PopoverContentPrimitive,
  PopoverDescription as PopoverDescriptionPrimitive,
  Popover as PopoverPrimitive,
  PopoverTitle as PopoverTitlePrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from "@ui-sdk/react/popover"
import { cn } from "cn"

import {
  toFinalFocus,
  toInitialFocus,
  toOffset,
  useAnchor,
  type WithPopupDialect,
} from "@/registry/bases/ui-sdk/lib/popup-dialect"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"

// Fabricator override of the upstream popover: the content takes the density of
// the nearest DensityProvider (registry/fabricator/density.ts). UI SDK opens it
// in the browser's top layer, so there is no portal, positioner or z-index.

function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive>) {
  return <PopoverPrimitive {...props} />
}

// Base UI's API (contract 1): `nativeButton` says whether `render` keeps a
// <button>. UI SDK reads that from the rendered element, so it's dropped.
function PopoverTrigger({
  nativeButton: _nativeButton,
  ...props
}: React.ComponentProps<typeof PopoverTriggerPrimitive> & {
  nativeButton?: boolean
}) {
  return <PopoverTriggerPrimitive {...props} />
}

function PopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  anchor,
  initialFocus,
  finalFocus,
  ...props
}: WithPopupDialect<
  React.ComponentProps<typeof PopoverContentPrimitive>,
  "anchor" | "sideOffset" | "alignOffset" | "initialFocus" | "finalFocus"
>) {
  const density = useDensity()
  const resolvedAnchor = useAnchor(anchor)

  return (
    <PopoverContentPrimitive
      align={align}
      alignOffset={toOffset(alignOffset)}
      side={side}
      sideOffset={toOffset(sideOffset)}
      anchor={resolvedAnchor}
      initialFocus={toInitialFocus(initialFocus)}
      finalFocus={toFinalFocus(finalFocus)}
      data-density={density}
      className={cn(
        "cn-popover-content cn-popover-content-logical w-72 origin-(--transform-origin) outline-hidden",
        className
      )}
      {...props}
    />
  )
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("cn-popover-header", className)}
      {...props}
    />
  )
}

function PopoverTitle({
  className,
  ...props
}: React.ComponentProps<typeof PopoverTitlePrimitive>) {
  return (
    <PopoverTitlePrimitive
      className={cn("cn-popover-title", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<typeof PopoverDescriptionPrimitive>) {
  return (
    <PopoverDescriptionPrimitive
      className={cn("cn-popover-description", className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
