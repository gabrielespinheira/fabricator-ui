"use client"

import * as React from "react"
import { cn } from "cn"

import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/bases/__base__/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The assistant's controls whose API differs between Base UI, Radix and React
// Aria: tooltips, the title's menu, the sources' popover, disclosures and
// toasts. This is Base UI's; the rest of the block is shared.

/** An icon button named by a tooltip; `isPressed` makes it a toggle. */
export function AssistantIconButton({
  label,
  isPressed,
  onClick,
  children,
}: {
  label: string
  isPressed?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={isPressed ? "secondary" : "ghost"}
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            onClick={onClick}
            className="pointer-coarse:size-11"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** The chat's name, opening its menu. */
export function AssistantTitleMenu({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="min-w-0 shrink px-(--density-8) text-foreground pointer-coarse:min-h-11"
          />
        }
      >
        <span className="truncate weight-semibold">{title}</span>
        <IconPlaceholder
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
          data-icon="inline-end"
          className="text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A quiet button that opens a titled popover above it. */
export function AssistantPopover({
  title,
  trigger,
  children,
}: {
  title: string
  trigger: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="px-(--density-6) pointer-coarse:min-h-11"
          />
        }
      >
        {trigger}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-110 max-w-[calc(100vw-var(--density-32))] gap-(--density-4) p-(--density-8)"
      >
        <PopoverTitle className="px-(--density-8) pt-(--density-4)">
          {title}
        </PopoverTitle>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A line of text that opens to what is under it. */
export function AssistantDisclosure({
  isOpen,
  onOpenChange,
  trigger,
  triggerClassName,
  children,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  trigger: React.ReactNode
  triggerClassName?: string
  children: React.ReactNode
}) {
  return (
    <Collapsible open={isOpen} onOpenChange={(next) => onOpenChange(next)}>
      <CollapsibleTrigger
        className={cn(
          // The hover wash reaches past the text by its padding, so the text
          // stays on the message's start edge.
          "group/disclosure -mx-(--density-8) w-fit max-w-[calc(100%+var(--density-16))] rounded-(--radius-control) px-(--density-8) text-start outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11",
          triggerClassName
        )}
      >
        {trigger}
        <IconPlaceholder
          lucide="ChevronRightIcon"
          tabler="IconChevronRight"
          hugeicons="ArrowRight01Icon"
          phosphor="CaretRightIcon"
          remixicon="RiArrowRightSLine"
          className="size-(--density-icon-14) shrink-0 [stroke-width:var(--density-icon-stroke-14)] text-muted-foreground transition-transform duration-move ease-move group-aria-expanded/disclosure:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  )
}

/** A short report of what just happened. */
export function notifyAssistant(message: string) {
  toast.add({ title: message })
}
