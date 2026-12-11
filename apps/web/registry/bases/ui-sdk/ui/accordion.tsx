"use client"

import * as React from "react"
import {
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel as AccordionPanelPrimitive,
  Accordion as AccordionPrimitive,
  AccordionTrigger as AccordionTriggerPrimitive,
} from "@ui-sdk/react/accordion"
import { cn } from "cn"

import { useAccordionShape } from "@/registry/bases/ui-sdk/hooks/use-accordion-shape"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/ui-sdk/lib/fluid-hover"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream accordion: the root is a fluid hover
// container, so one highlight glides between triggers. The pointer lights a
// trigger only while it is over one; open panels switch it off (and a click
// in a panel never toggles a trigger). Items are cards that part and spring
// back together: useAccordionShape marks each item's gap and joined corners,
// and the style map springs them there.
// An open item's trigger is never lit: a row highlight inside its own card
// reads as a box in a box, so hovering it tints the whole card instead.
const TRIGGER = '[data-slot="accordion-trigger"]'
const OPEN_TRIGGER = `${TRIGGER}[aria-expanded="true"]`
const UNLIT = `${OPEN_TRIGGER}, [data-disabled], [aria-disabled="true"], :disabled`

function Accordion({
  className,
  children,
  ref,
  collapsible = true,
  ...props
}: Omit<React.ComponentProps<typeof AccordionPrimitive>, "children"> & {
  children?: React.ReactNode
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: TRIGGER,
    disabled: UNLIT,
    gapClick: false,
  })
  const shape = useAccordionShape<HTMLDivElement>()
  const mergedRef = useMergedRef(fluid.attach, shape, ref)

  return (
    <AccordionPrimitive
      collapsible={collapsible}
      className={cn("cn-accordion flex w-full flex-col", className)}
      ref={mergedRef}
      {...fluid.props}
      onPointerMove={(event: React.PointerEvent<HTMLDivElement>) => {
        const trigger = (event.target as Element).closest(TRIGGER)
        if (trigger && !trigger.matches(OPEN_TRIGGER)) {
          fluid.props.onPointerMove(event)
        } else {
          fluid.props.onPointerLeave()
        }
      }}
      {...props}
    >
      <FluidHoverHighlight
        hover={fluid.hover}
        className="cn-accordion-highlight"
      />
      {children}
    </AccordionPrimitive>
  )
}

function AccordionItem({
  className,
  ...props
}: React.ComponentProps<typeof AccordionItemPrimitive>) {
  return (
    <AccordionItemPrimitive
      className={cn("cn-accordion-item", className)}
      {...props}
    />
  )
}

function AccordionTrigger({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof AccordionTriggerPrimitive>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <AccordionHeaderPrimitive className="flex">
      <AccordionTriggerPrimitive
        className={cn(
          "cn-accordion-trigger group/accordion-trigger relative flex flex-1 items-start justify-between border border-transparent transition-all outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50",
          className
        )}
        {...props}
      >
        {children}
        <IconPlaceholder
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          data-slot="accordion-trigger-icon"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
          className="cn-accordion-trigger-icon pointer-events-none shrink-0 group-aria-expanded/accordion-trigger:hidden"
        />
        <IconPlaceholder
          lucide="ChevronUpIcon"
          tabler="IconChevronUp"
          data-slot="accordion-trigger-icon"
          hugeicons="ArrowUp01Icon"
          phosphor="CaretUpIcon"
          remixicon="RiArrowUpSLine"
          className="cn-accordion-trigger-icon pointer-events-none hidden shrink-0 group-aria-expanded/accordion-trigger:inline"
        />
      </AccordionTriggerPrimitive>
    </AccordionHeaderPrimitive>
  )
}

function AccordionContent({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof AccordionPanelPrimitive>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <AccordionPanelPrimitive
      className="cn-accordion-content overflow-hidden"
      // Closed panels stay in the page as hidden="until-found": find in page
      // and #fragment links reach their text and open the item.
      hiddenUntilFound
      {...props}
    >
      <div
        className={cn(
          "cn-accordion-content-inner h-(--accordion-panel-height) data-ending-style:h-0 data-starting-style:h-0 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4",
          className
        )}
      >
        {children}
      </div>
    </AccordionPanelPrimitive>
  )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
