"use client"

import * as React from "react"
import { ChevronDownIcon } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/styles/base-fabricator/ui/collapsible"

// Fabricator demo: the collapsible reads like an Accordion item. The title
// row lights on hover and turns its chevron down on the spring; the details
// open with the content's height animation.
const DETAILS = [
  { label: "Estimated delivery", value: "Thursday, October 8" },
  { label: "Shipping address", value: "100 Market St, San Francisco" },
  { label: "Items", value: "2x Studio Headphones" },
]

export default function CollapsibleDemo() {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="w-[350px]">
      <CollapsibleTrigger className="group/trigger flex w-full items-center gap-(--density-gap-8) rounded-lg px-3 py-2 text-start text-[13px] leading-5 text-muted-foreground transition-colors duration-fast outline-none hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring aria-expanded:font-semibold aria-expanded:text-foreground">
        Order #4189
        <span className="ms-auto type-xs font-normal text-muted-foreground">
          Shipped
        </span>
        <ChevronDownIcon className="size-(--density-icon-14) -rotate-90 [stroke-width:var(--density-icon-stroke-14)] transition-[rotate] duration-moderate ease-spring group-aria-expanded/trigger:rotate-0 motion-reduce:transition-none rtl:group-aria-[expanded=false]/trigger:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <dl className="flex flex-col gap-(--density-gap-8) px-3 pt-1 pb-3 text-[13px]">
          {DETAILS.map((detail) => (
            <div
              key={detail.label}
              className="flex justify-between gap-(--density-gap-16)"
            >
              <dt className="text-muted-foreground">{detail.label}</dt>
              <dd className="text-end text-foreground">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </CollapsibleContent>
    </Collapsible>
  )
}
