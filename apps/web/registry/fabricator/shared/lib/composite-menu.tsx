"use client"

// Actions as data, for a visible trigger and for a ContextMenu.
import * as React from "react"

import { usePopupScope } from "@/registry/bases/__base__/lib/composite-frame"
import { type Glyph, Icon } from "@/registry/bases/__base__/lib/composite-icon"
import type {
  ContextMenuCheckboxItem,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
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

type Resolved<T> = T | ((id: string) => T)
type MenuItem = {
  /** A React node, or an icon component such as SearchIcon. */
  icon?: React.ReactNode | Glyph
  label: string
  onPress: (id: string) => void
  disabled?: Resolved<boolean>
  destructive?: boolean
  /** Display only, such as "⌘D". Register the key yourself. */
  shortcut?: string
  /** A checkable item. */
  checked?: Resolved<boolean>
  hidden?: Resolved<boolean>
}
type MenuSeparator = { type: "separator" }
type MenuGroup = {
  type: "group"
  label?: string
  actions: readonly MenuAction[]
  hidden?: Resolved<boolean>
}
type MenuSubmenu = {
  label: string
  icon?: MenuItem["icon"]
  actions: readonly MenuAction[]
  disabled?: Resolved<boolean>
  hidden?: Resolved<boolean>
}
export type MenuAction = MenuItem | MenuSeparator | MenuGroup | MenuSubmenu
export type MenuActions =
  readonly MenuAction[] | ((id: string) => readonly MenuAction[])

function resolve(value: Resolved<boolean> | undefined, id: string) {
  return typeof value === "function" ? value(id) : value
}

function isLine(action: MenuAction) {
  return "type" in action && action.type === "separator"
}

/** What a menu offers for this target. An empty list means no menu. */
export function getActions(
  actions: MenuActions,
  id: string
): readonly MenuAction[] {
  const list = typeof actions === "function" ? actions(id) : actions
  const offered = list.filter((action) => {
    if ("hidden" in action && resolve(action.hidden, id)) return false
    return !("actions" in action) || getActions(action.actions, id).length > 0
  })
  // With its neighbours hidden, a line has nothing to divide.
  return offered.filter((action, index) => {
    if (!isLine(action)) return true
    const previous = offered[index - 1]
    const hasMore = offered.slice(index).some((other) => !isLine(other))
    return previous !== undefined && !isLine(previous) && hasMore
  })
}

// A forwardRef or memo component is an object that is not an element.
function isGlyph(icon: MenuItem["icon"]): icon is Glyph {
  return (
    typeof icon === "function" ||
    (typeof icon === "object" &&
      icon !== null &&
      "$$typeof" in icon &&
      !React.isValidElement(icon))
  )
}

function renderIcon(icon: MenuItem["icon"]) {
  if (icon === undefined || icon === null) return null
  return isGlyph(icon) ? <Icon icon={icon} /> : icon
}

type Parts =
  | typeof dropdownParts
  | {
      Item: typeof ContextMenuItem
      CheckboxItem: typeof ContextMenuCheckboxItem
      Separator: typeof ContextMenuSeparator
      Group: typeof ContextMenuGroup
      Label: typeof ContextMenuLabel
      Shortcut: typeof ContextMenuShortcut
      Sub: typeof ContextMenuSub
      SubTrigger: typeof ContextMenuSubTrigger
      SubContent: typeof ContextMenuSubContent
    }

/** A row is one line high, so words that don't fit end in an ellipsis. */
function Label({ children }: { children: string }) {
  return <span className="truncate">{children}</span>
}

/** Draws the actions. It mounts with the open menu, so a closed one builds none. */
export function MenuItems({
  actions,
  id,
  parts: P,
}: {
  actions: MenuActions
  id: string
  parts: Parts
}) {
  const scope = usePopupScope()
  return getActions(actions, id).map((action, index) => {
    if ("type" in action && action.type === "separator")
      return <P.Separator key={"separator-" + index} />
    if ("type" in action && action.type === "group")
      return (
        <P.Group key={"group-" + index}>
          {action.label && <P.Label>{action.label}</P.Label>}
          <MenuItems actions={action.actions} id={id} parts={P} />
        </P.Group>
      )
    if (!("onPress" in action))
      return (
        <P.Sub key={action.label}>
          <P.SubTrigger disabled={resolve(action.disabled, id)}>
            {renderIcon(action.icon)}
            <Label>{action.label}</Label>
          </P.SubTrigger>
          <P.SubContent {...scope} className="max-w-(--available-width)">
            <MenuItems actions={action.actions} id={id} parts={P} />
          </P.SubContent>
        </P.Sub>
      )
    const checked = resolve(action.checked, id)
    const content = (
      <>
        {renderIcon(action.icon)}
        {/* A row to tick keeps room for the bold of its bare words. */}
        {checked === undefined ? <Label>{action.label}</Label> : action.label}
        {action.shortcut && <P.Shortcut>{action.shortcut}</P.Shortcut>}
      </>
    )
    if (checked !== undefined)
      return (
        <P.CheckboxItem
          key={action.label}
          checked={checked}
          disabled={resolve(action.disabled, id)}
          onCheckedChange={() => action.onPress(id)}
        >
          {content}
        </P.CheckboxItem>
      )
    return (
      <P.Item
        key={action.label}
        disabled={resolve(action.disabled, id)}
        variant={action.destructive ? "destructive" : "default"}
        onClick={() => action.onPress(id)}
      >
        {content}
      </P.Item>
    )
  })
}

const dropdownParts = {
  Item: DropdownMenuItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  Separator: DropdownMenuSeparator,
  Group: DropdownMenuGroup,
  Label: DropdownMenuLabel,
  Shortcut: DropdownMenuShortcut,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
}

export type MenuProps = {
  /** One element to open the menu, usually a Button. */
  children: React.ReactElement
  actions: MenuActions
  /** The ID passed to each action. */
  itemId?: string
  align?: "start" | "center" | "end"
  onOpenChange?: (open: boolean, id: string) => void
}

/** The actions of a ContextMenu from a visible trigger, such as a “More” button. */
export function Menu({
  children,
  actions,
  itemId = "",
  align = "start",
  onOpenChange,
}: MenuProps) {
  const scope = usePopupScope()
  return (
    <DropdownMenu
      onOpenChange={(open, details) => {
        // Nothing to offer, so there is no empty popup to close either.
        if (open && getActions(actions, itemId).length === 0)
          return details.cancel()
        onOpenChange?.(open, itemId)
      }}
    >
      <DropdownMenuTrigger render={children} />
      <DropdownMenuContent align={align} {...scope}>
        <MenuItems actions={actions} id={itemId} parts={dropdownParts} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
