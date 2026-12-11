"use client"

import * as React from "react"
import {
  NavigationMenu as NavigationMenuPrimitive,
  NavigationMenuContent as NavigationMenuContentPrimitive,
  NavigationMenuIndicator as NavigationMenuIndicatorPrimitive,
  NavigationMenuItem as NavigationMenuItemPrimitive,
  NavigationMenuLink as NavigationMenuLinkPrimitive,
  NavigationMenuList as NavigationMenuListPrimitive,
  NavigationMenuTrigger as NavigationMenuTriggerPrimitive,
  NavigationMenuViewport as NavigationMenuViewportPrimitive,
} from "@ui-sdk/react/navigation-menu"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/ui-sdk/lib/fluid-hover"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream navigation menu: the menu is a fluid
// hover strip, so one highlight glides between the top-level triggers and
// links, and each content panel is a fluid hover container for its links.
//
// The popup takes the density of the nearest DensityProvider
// (registry/fabricator/density.ts). UI SDK renders every content into one
// viewport in the browser's top layer, which moves to the open trigger and
// takes the content's size.
const CONTENT = '[data-slot="navigation-menu-content"]'
const STRIP_ITEMS = `[data-slot="navigation-menu-trigger"], [data-slot="navigation-menu-link"]:not(${CONTENT} *)`
const CONTENT_LINKS = '[data-slot="navigation-menu-link"]'

// Content panels are the menu's React children (rendered in the viewport), so their pointer and click events reach the strip too. Only
// handle the strip's own.
function isFromStrip(event: React.SyntheticEvent<HTMLElement>) {
  const target = event.target as Element
  return event.currentTarget.contains(target) && !target.closest(CONTENT)
}

function useStripFluidHover(ref: React.Ref<HTMLElement> | undefined) {
  const fluid = useFluidHover<HTMLElement>({ items: STRIP_ITEMS, axis: "x" })
  const mergedRef = useMergedRef(fluid.attach, ref)
  const { onPointerMove, onClick, ...props } = fluid.props
  return {
    hover: fluid.hover,
    props: {
      ...props,
      ref: mergedRef,
      onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
        if (isFromStrip(event)) onPointerMove(event)
      },
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        if (isFromStrip(event)) onClick(event)
      },
    },
  }
}

function NavigationMenu({
  align = "start",
  className,
  children,
  ref,
  ...props
}: Omit<React.ComponentProps<typeof NavigationMenuPrimitive>, "children"> & {
  children?: React.ReactNode
} & Pick<
    React.ComponentProps<typeof NavigationMenuViewportPrimitive>,
    "align"
  >) {
  const strip = useStripFluidHover(ref)

  return (
    <NavigationMenuPrimitive
      className={cn(
        "cn-navigation-menu group/navigation-menu relative flex max-w-max flex-1 items-center justify-center",
        className
      )}
      {...strip.props}
      {...props}
    >
      <FluidHoverHighlight hover={strip.hover} />
      {children}
      <NavigationMenuPositioner align={align} />
    </NavigationMenuPrimitive>
  )
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuListPrimitive>) {
  return (
    <NavigationMenuListPrimitive
      className={cn(
        "cn-navigation-menu-list group flex flex-1 list-none items-center justify-center",
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuItem({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuItemPrimitive>) {
  return (
    <NavigationMenuItemPrimitive
      className={cn("cn-navigation-menu-item relative", className)}
      {...props}
    />
  )
}

const navigationMenuTriggerStyle = cva(
  "cn-navigation-menu-trigger group/navigation-menu-trigger inline-flex h-9 w-max items-center justify-center outline-none disabled:pointer-events-none"
)

function NavigationMenuTrigger({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof NavigationMenuTriggerPrimitive>,
  "children"
> & {
  children?: React.ReactNode
}) {
  return (
    <NavigationMenuTriggerPrimitive
      className={cn(navigationMenuTriggerStyle(), "group", className)}
      {...props}
    >
      {children}{" "}
      <IconPlaceholder
        lucide="ChevronDownIcon"
        tabler="IconChevronDown"
        hugeicons="ArrowDown01Icon"
        phosphor="CaretDownIcon"
        remixicon="RiArrowDownSLine"
        className="cn-navigation-menu-trigger-icon"
        aria-hidden="true"
      />
    </NavigationMenuTriggerPrimitive>
  )
}

function NavigationMenuContent({
  className,
  children,
  ref,
  ...props
}: Omit<
  React.ComponentProps<typeof NavigationMenuContentPrimitive>,
  "children"
> & {
  children?: React.ReactNode
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: CONTENT_LINKS,
    axis: "xy",
  })
  const mergedRef = useMergedRef(fluid.attach, ref)

  return (
    <NavigationMenuContentPrimitive
      className={cn(
        "cn-navigation-menu-content data-ending-style:data-activation-direction=left:translate-x-[50%] data-ending-style:data-activation-direction=right:translate-x-[-50%] data-starting-style:data-activation-direction=left:translate-x-[-50%] data-starting-style:data-activation-direction=right:translate-x-[50%] h-full w-auto transition-[opacity,transform,translate] data-ending-style:opacity-0 data-starting-style:opacity-0 **:data-[slot=navigation-menu-link]:focus:ring-0 **:data-[slot=navigation-menu-link]:focus:outline-none",
        className
      )}
      ref={mergedRef}
      {...fluid.props}
      {...props}
    >
      <FluidHoverHighlight hover={fluid.hover} />
      {children}
    </NavigationMenuContentPrimitive>
  )
}

function NavigationMenuPositioner({
  className,
  side = "bottom",
  sideOffset = 8,
  align = "start",
  alignOffset = 0,
  ...props
}: React.ComponentProps<typeof NavigationMenuViewportPrimitive>) {
  const density = useDensity()

  return (
    <NavigationMenuViewportPrimitive
      data-density={density}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        "cn-navigation-menu-popup relative h-(--viewport-height) w-(--viewport-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden transition-[opacity,transform,width,height,scale,translate] data-instant:transition-none",
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuLink({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuLinkPrimitive>) {
  return (
    <NavigationMenuLinkPrimitive
      className={cn("cn-navigation-menu-link", className)}
      {...props}
    />
  )
}

function NavigationMenuIndicator({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuIndicatorPrimitive>) {
  return (
    <NavigationMenuIndicatorPrimitive
      className={cn(
        "cn-navigation-menu-indicator top-full z-1 flex h-1.5 items-end justify-center overflow-hidden",
        className
      )}
      {...props}
    >
      <div className="cn-navigation-menu-indicator-arrow relative top-[60%] h-2 w-2 rotate-45" />
    </NavigationMenuIndicatorPrimitive>
  )
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
  NavigationMenuPositioner,
}
