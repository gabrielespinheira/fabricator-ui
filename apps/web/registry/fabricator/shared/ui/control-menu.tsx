"use client"

// A menu written as data, drawn as a dropdown: from its own button, or at a
// point of the window for a menu that many things share. Boards, tables,
// calendars and properties hand it their commands as groups of items.
import * as React from "react"
import { cn } from "cn"

import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

type ControlMenuItem =
  | {
      type?: "item"
      id: string
      label: string
      icon?: React.ReactNode
      shortcut?: string
      variant?: "default" | "destructive"
      isDisabled?: boolean
      onSelect: () => void
    }
  | {
      type: "check"
      id: string
      label: string
      icon?: React.ReactNode
      isChecked: boolean
      isDisabled?: boolean
      /** Keeps the menu open, for choices made several at a time. */
      staysOpen?: boolean
      onSelect: () => void
    }
  | {
      type: "submenu"
      id: string
      label: string
      icon?: React.ReactNode
      groups: readonly ControlMenuGroup[]
    }

type ControlMenuGroup = {
  id: string
  label?: string
  items: readonly ControlMenuItem[]
}

type ControlMenuProps = {
  /** Names the trigger. */
  label: string
  groups: readonly ControlMenuGroup[]
  children?: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  align?: "start" | "end"
  className?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** On a panel or a dialog, where a popup's own level would sink into it. */
  isRaised?: boolean
  /** Opens at a point of the window instead of from the trigger, which stays hidden. */
  point?: { x: number; y: number }
  /** The trigger itself, such as a toolbar's own button, in place of a Button. */
  render?: React.ReactElement
  /** Said on hover and focus, for a trigger that shows no words. */
  tooltip?: string
}

type ControlTooltipProps = {
  label: string
  children: React.ReactElement
}

const hiddenTrigger = "pointer-events-none fixed size-0 opacity-0"

function ControlMenuEntry({ item }: { item: ControlMenuItem }) {
  if (item.type === "submenu")
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          {item.icon}
          <span className="truncate">{item.label}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="cn-properties-menu">
          <ControlMenuGroups groups={item.groups} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    )
  if (item.type === "check")
    return (
      <DropdownMenuCheckboxItem
        checked={item.isChecked}
        disabled={item.isDisabled}
        closeOnClick={!item.staysOpen}
        onCheckedChange={item.onSelect}
      >
        {item.icon}
        <span className="truncate">{item.label}</span>
      </DropdownMenuCheckboxItem>
    )
  return (
    <DropdownMenuItem
      variant={item.variant}
      disabled={item.isDisabled}
      onClick={item.onSelect}
    >
      {item.icon}
      <span className="truncate">{item.label}</span>
      {item.shortcut && (
        <DropdownMenuShortcut>{item.shortcut}</DropdownMenuShortcut>
      )}
    </DropdownMenuItem>
  )
}

function ControlMenuGroups({
  groups,
}: {
  groups: readonly ControlMenuGroup[]
}) {
  return groups
    .filter(({ items }) => items.length > 0)
    .map(({ id, label, items }, index) => (
      <React.Fragment key={id}>
        {index > 0 && <DropdownMenuSeparator />}
        <DropdownMenuGroup>
          {label && <DropdownMenuLabel>{label}</DropdownMenuLabel>}
          {items.map((item) => (
            <ControlMenuEntry key={item.id} item={item} />
          ))}
        </DropdownMenuGroup>
      </React.Fragment>
    ))
}

function ControlMenu({
  label,
  groups,
  children,
  variant = "ghost",
  size = "icon-xs",
  align = "start",
  className,
  open,
  onOpenChange,
  isRaised,
  point,
  render,
  tooltip,
}: ControlMenuProps) {
  const trigger = (
    <DropdownMenuTrigger
      render={
        render ?? (
          <Button
            aria-label={label}
            aria-hidden={point ? true : undefined}
            tabIndex={point ? -1 : undefined}
            variant={variant}
            size={size}
            className={cn(point && hiddenTrigger, className)}
            style={point ? { left: point.x, top: point.y } : undefined}
            data-sortable-ignore=""
          />
        )
      }
    >
      {children}
    </DropdownMenuTrigger>
  )
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      {tooltip ? (
        <ControlTooltip label={tooltip}>{trigger}</ControlTooltip>
      ) : (
        trigger
      )}
      <DropdownMenuContent
        align={align}
        data-raised={isRaised || undefined}
        className="cn-properties-menu"
        finalFocus={point ? false : undefined}
      >
        <ControlMenuGroups groups={groups} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ControlTooltip({ label, children }: ControlTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger delay={400} render={children} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export {
  ControlMenu,
  ControlMenuGroups,
  ControlTooltip,
  type ControlMenuGroup,
  type ControlMenuItem,
  type ControlMenuProps,
}
