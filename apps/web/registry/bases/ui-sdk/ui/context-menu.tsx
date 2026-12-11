"use client"

import * as React from "react"
import {
  Menu as MenuPrimitive,
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuContent as MenuContentPrimitive,
  MenuContextTrigger as MenuContextTriggerPrimitive,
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

// Fabricator override of the upstream context menu: the content is a fluid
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

function ContextMenu({ ...props }: React.ComponentProps<typeof MenuPrimitive>) {
  return <MenuPrimitive {...props} />
}

// Base UI's API (contract 1). The content renders in place, in the top layer.
function ContextMenuPortal({ children }: { children?: React.ReactNode }) {
  return children
}

function ContextMenuTrigger({
  className,
  ...props
}: React.ComponentProps<typeof MenuContextTriggerPrimitive>) {
  return (
    <MenuContextTriggerPrimitive
      className={cn("cn-context-menu-trigger select-none", className)}
      {...props}
    />
  )
}

type ContextMenuPopupProps = WithPopupDialect<
  Omit<React.ComponentProps<typeof MenuContentPrimitive>, "children">,
  "initialFocus" | "finalFocus"
> & {
  children?: React.ReactNode
}

// The content and the submenu content: UI SDK gives a submenu its own part.
function ContextMenuPopup({
  isSubmenu = false,
  className,
  children,
  ref,
  initialFocus,
  finalFocus,
  ...props
}: ContextMenuPopupProps & {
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
      "cn-context-menu-content cn-context-menu-content-logical cn-menu-target cn-menu-translucent max-h-(--available-height) origin-(--transform-origin) overflow-x-hidden overflow-y-auto outline-none",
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

function ContextMenuContent({
  align = "start",
  alignOffset = 4,
  side = "right",
  sideOffset = 0,
  ...props
}: ContextMenuPopupProps) {
  return (
    <ContextMenuPopup
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  )
}

function ContextMenuGroup({
  ...props
}: React.ComponentProps<typeof MenuGroupPrimitive>) {
  return <MenuGroupPrimitive {...props} />
}

function ContextMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof MenuGroupLabelPrimitive> & {
  inset?: boolean
}) {
  return (
    <MenuGroupLabelPrimitive
      data-inset={inset}
      className={cn("cn-context-menu-label", className)}
      {...props}
    />
  )
}

function ContextMenuItem({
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
        "cn-context-menu-item group/context-menu-item relative flex items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

function ContextMenuSub({
  ...props
}: React.ComponentProps<typeof MenuSubPrimitive>) {
  return <MenuSubPrimitive {...props} />
}

function ContextMenuSubTrigger({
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
        "cn-context-menu-sub-trigger flex items-center outline-hidden select-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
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

function ContextMenuSubContent({ ...props }: ContextMenuPopupProps) {
  return (
    <ContextMenuPopup
      isSubmenu
      className="cn-context-menu-subcontent cn-menu-target cn-menu-translucent"
      side="right"
      {...props}
    />
  )
}

// Base UI's API (contract 1): `value` is optional. UI SDK keys checkbox
// items by it, so one without gets its own.
function ContextMenuCheckboxItem({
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
        "cn-context-menu-checkbox-item relative flex items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      checked={checked}
      {...props}
    >
      <span className="cn-context-menu-item-indicator pointer-events-none">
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

function ContextMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof MenuRadioGroupPrimitive>) {
  return <MenuRadioGroupPrimitive {...props} />
}

function ContextMenuRadioItem({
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
        "cn-context-menu-radio-item relative flex items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      <span className="cn-context-menu-item-indicator pointer-events-none">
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

function ContextMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof MenuSeparatorPrimitive>) {
  return (
    <MenuSeparatorPrimitive
      className={cn("cn-context-menu-separator", className)}
      {...props}
    />
  )
}

function ContextMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="context-menu-shortcut"
      className={cn("cn-context-menu-shortcut", className)}
      {...props}
    />
  )
}

export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuCheckboxItem,
  ContextMenuRadioItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuGroup,
  ContextMenuPortal,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuRadioGroup,
}
