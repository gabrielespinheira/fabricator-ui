"use client"

import * as React from "react"
import {
  Menu as MenuPrimitive,
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuContent as MenuContentPrimitive,
  MenuGroup as MenuGroupPrimitive,
  MenuGroupLabel as MenuGroupLabelPrimitive,
  MenuItem as MenuItemPrimitive,
  MenuItemIndicator as MenuItemIndicatorPrimitive,
  MenuRadioGroup as MenuRadioGroupPrimitive,
  MenuRadioItem as MenuRadioItemPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuSub as MenuSubPrimitive,
  MenuSubContent as MenuSubContentPrimitive,
  MenuSubTrigger as MenuSubTriggerPrimitive,
  MenuTrigger as MenuTriggerPrimitive,
} from "@ui-sdk/react/menu"
import { cn } from "cn"

import { useSubmenuAim } from "@/registry/bases/ui-sdk/hooks/use-submenu-aim"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/ui-sdk/lib/fluid-hover"
import {
  toFinalFocus,
  toInitialFocus,
  type WithPopupDialect,
} from "@/registry/bases/ui-sdk/lib/popup-dialect"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream dropdown menu: the content is a fluid
// hover container, so one highlight glides between items (keyboard
// navigation from the primitive moves the same highlight).
//
// Heading for an open submenu, the pointer can cross the rows below its
// trigger without them taking over (submenu-aim).
//
// Its popups take the density of the nearest DensityProvider
// (registry/fabricator/density.ts). UI SDK opens them in the browser's top
// layer, so there is no portal, positioner or z-index.
const MENU_ITEMS =
  '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'

function DropdownMenu({
  ...props
}: React.ComponentProps<typeof MenuPrimitive>) {
  return <MenuPrimitive {...props} />
}

// Base UI's API (contract 1). The content renders in place, in the top layer.
function DropdownMenuPortal({ children }: { children?: React.ReactNode }) {
  return children
}

function DropdownMenuTrigger({
  ...props
}: React.ComponentProps<typeof MenuTriggerPrimitive>) {
  return <MenuTriggerPrimitive {...props} />
}

type DropdownMenuPopupProps = WithPopupDialect<
  Omit<React.ComponentProps<typeof MenuContentPrimitive>, "children">,
  "initialFocus" | "finalFocus"
> & {
  children?: React.ReactNode
}

// The content and the submenu content: UI SDK gives a submenu its own part.
function DropdownMenuPopup({
  isSubmenu = false,
  className,
  children,
  ref,
  initialFocus,
  finalFocus,
  ...props
}: DropdownMenuPopupProps & {
  isSubmenu?: boolean
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: MENU_ITEMS,
    highlighted: "[data-highlighted]",
  })
  const submenuAim = useSubmenuAim()
  const mergedRef = useMergedRef(fluid.attach, submenuAim, ref)
  const density = useDensity()

  const popupProps = {
    ...props,
    ...fluid.props,
    initialFocus: toInitialFocus(initialFocus),
    finalFocus: toFinalFocus(finalFocus),
    ref: mergedRef,
    "data-density": density,
    className: cn(
      "cn-dropdown-menu-content cn-dropdown-menu-content-logical cn-menu-target cn-menu-translucent max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto outline-none data-closed:overflow-hidden",
      className
    ),
  }
  const content = (
    <>
      <FluidHoverHighlight hover={fluid.hover} />
      {children}
    </>
  )
  return isSubmenu ? (
    <MenuSubContentPrimitive {...popupProps}>{content}</MenuSubContentPrimitive>
  ) : (
    <MenuContentPrimitive {...popupProps}>{content}</MenuContentPrimitive>
  )
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  ...props
}: DropdownMenuPopupProps) {
  return (
    <DropdownMenuPopup
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  )
}

function DropdownMenuGroup({
  ...props
}: React.ComponentProps<typeof MenuGroupPrimitive>) {
  return <MenuGroupPrimitive {...props} />
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof MenuGroupLabelPrimitive> & {
  inset?: boolean
}) {
  return (
    <MenuGroupLabelPrimitive
      data-inset={inset}
      className={cn("cn-dropdown-menu-label", className)}
      {...props}
    />
  )
}

function DropdownMenuItem({
  className,
  closeOnClick,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof MenuItemPrimitive> & {
  /** Base UI's name for `closeOnSelect` (contract 1). */
  closeOnClick?: boolean
  inset?: boolean
  variant?: "default" | "destructive"
}) {
  return (
    <MenuItemPrimitive
      closeOnSelect={closeOnClick}
      data-inset={inset}
      data-variant={variant}
      // A destructive item waits for the person when an agent bridge asks to
      // choose it. Pass a sentence to say what it does.
      data-agent-confirm={variant === "destructive" ? "" : undefined}
      className={cn(
        "cn-dropdown-menu-item group/dropdown-menu-item relative flex items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuSub({
  ...props
}: React.ComponentProps<typeof MenuSubPrimitive>) {
  return <MenuSubPrimitive {...props} />
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: Omit<React.ComponentProps<typeof MenuSubTriggerPrimitive>, "children"> & {
  children?: React.ReactNode
} & {
  inset?: boolean
}) {
  return (
    <MenuSubTriggerPrimitive
      data-inset={inset}
      className={cn(
        "cn-dropdown-menu-sub-trigger flex items-center outline-hidden select-none data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      <IconPlaceholder
        lucide="ChevronRightIcon"
        tabler="IconChevronRight"
        hugeicons="ArrowRight01Icon"
        phosphor="CaretRightIcon"
        remixicon="RiArrowRightSLine"
        className="cn-rtl-flip ml-auto"
      />
    </MenuSubTriggerPrimitive>
  )
}

function DropdownMenuSubContent({
  align = "start",
  alignOffset = -3,
  side = "right",
  sideOffset = 0,
  className,
  ...props
}: DropdownMenuPopupProps) {
  return (
    <DropdownMenuPopup
      isSubmenu
      className={cn(
        "cn-dropdown-menu-sub-content cn-menu-target cn-menu-translucent w-auto",
        className
      )}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  )
}

// Base UI's API (contract 1): `value` is optional. UI SDK keys checkbox
// items by it, so one without gets its own.
function DropdownMenuCheckboxItem({
  className,
  closeOnClick,
  children,
  checked,
  inset,
  value,
  ...props
}: Omit<
  React.ComponentProps<typeof MenuCheckboxItemPrimitive>,
  "value" | "children"
> & {
  /** Base UI's name for `closeOnSelect` (contract 1). */
  closeOnClick?: boolean
  children?: React.ReactNode
  inset?: boolean
  value?: string
}) {
  const id = React.useId()

  return (
    <MenuCheckboxItemPrimitive
      closeOnSelect={closeOnClick}
      value={value ?? id}
      data-inset={inset}
      className={cn(
        "cn-dropdown-menu-checkbox-item relative flex items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      checked={checked}
      {...props}
    >
      <span
        className="cn-dropdown-menu-item-indicator pointer-events-none"
        data-slot="dropdown-menu-checkbox-item-indicator"
      >
        <MenuItemIndicatorPrimitive>
          <IconPlaceholder
            lucide="CheckIcon"
            tabler="IconCheck"
            hugeicons="Tick02Icon"
            phosphor="CheckIcon"
            remixicon="RiCheckLine"
          />
        </MenuItemIndicatorPrimitive>
      </span>
      {children}
    </MenuCheckboxItemPrimitive>
  )
}

function DropdownMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof MenuRadioGroupPrimitive>) {
  return <MenuRadioGroupPrimitive {...props} />
}

function DropdownMenuRadioItem({
  className,
  closeOnClick,
  children,
  inset,
  ...props
}: Omit<React.ComponentProps<typeof MenuRadioItemPrimitive>, "children"> & {
  /** Base UI's name for `closeOnSelect` (contract 1). */
  closeOnClick?: boolean
  children?: React.ReactNode
} & {
  inset?: boolean
}) {
  return (
    <MenuRadioItemPrimitive
      closeOnSelect={closeOnClick}
      data-inset={inset}
      className={cn(
        "cn-dropdown-menu-radio-item relative flex items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      <span
        className="cn-dropdown-menu-item-indicator pointer-events-none"
        data-slot="dropdown-menu-radio-item-indicator"
      >
        <MenuItemIndicatorPrimitive>
          <IconPlaceholder
            lucide="CheckIcon"
            tabler="IconCheck"
            hugeicons="Tick02Icon"
            phosphor="CheckIcon"
            remixicon="RiCheckLine"
          />
        </MenuItemIndicatorPrimitive>
      </span>
      {children}
    </MenuRadioItemPrimitive>
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof MenuSeparatorPrimitive>) {
  return (
    <MenuSeparatorPrimitive
      className={cn("cn-dropdown-menu-separator", className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn("cn-dropdown-menu-shortcut", className)}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
