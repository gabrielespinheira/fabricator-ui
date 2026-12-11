"use client"

import * as React from "react"
import {
  CollapsiblePanel as CollapsiblePanelPrimitive,
  Collapsible as CollapsiblePrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from "@ui-sdk/react/collapsible"
import { cn } from "cn"

function Collapsible({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive>) {
  return <CollapsiblePrimitive {...props} />
}

function CollapsibleTrigger({
  className,
  ...props
}: React.ComponentProps<typeof CollapsibleTriggerPrimitive>) {
  return (
    <CollapsibleTriggerPrimitive
      className={cn("cn-collapsible-trigger", className)}
      {...props}
    />
  )
}

function CollapsibleContent({
  className,
  ...props
}: React.ComponentProps<typeof CollapsiblePanelPrimitive>) {
  return (
    <CollapsiblePanelPrimitive
      className={cn(
        "cn-collapsible-content overflow-hidden [--accordion-panel-height:var(--collapsible-panel-height)]",
        className
      )}
      // Closed content stays in the page as hidden="until-found": find in
      // page and #fragment links reach its text and open it.
      hiddenUntilFound
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
