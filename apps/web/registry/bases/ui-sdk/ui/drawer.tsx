"use client"

import * as React from "react"
import * as DrawerPrimitive from "@ui-sdk/react/drawer"
import { cn } from "cn"

import { useDensity } from "@/registry/bases/ui-sdk/ui/density"

// Fabricator override of the upstream drawer: the content takes the density of
// the nearest DensityProvider (registry/fabricator/density.ts). UI SDK opens it
// in the browser's top layer, so there is no portal and no z-index. Base UI's
// API (contract 1): `swipeDirection` names the way it swipes out; UI SDK's
// `side` names the edge it comes from.

type SwipeDirection = "up" | "down" | "left" | "right"

type DrawerContextProps = {
  hasSnapPoints: boolean
  modal: React.ComponentProps<typeof DrawerPrimitive.Drawer>["modal"]
  showSwipeHandle: boolean
  swipeDirection: SwipeDirection
}

const DrawerContext = React.createContext<DrawerContextProps | null>(null)

// UI SDK names the edge a drawer comes from, not the way it swipes out.
const SIDES = {
  down: "bottom",
  up: "top",
  left: "left",
  right: "right",
} as const

function useDrawer() {
  const context = React.useContext(DrawerContext)

  if (!context) {
    throw new Error("useDrawer must be used within a Drawer.")
  }

  return context
}

// Base UI's API (contract 1): `disablePointerDismissal` keeps an outside
// press from closing it.
function Drawer({
  modal = true,
  showSwipeHandle = false,
  snapPoints,
  swipeDirection = "down",
  disablePointerDismissal,
  closeOnOutsidePress,
  ...props
}: Omit<React.ComponentProps<typeof DrawerPrimitive.Drawer>, "side"> & {
  showSwipeHandle?: boolean
  swipeDirection?: SwipeDirection
  disablePointerDismissal?: boolean
}) {
  const hasSnapPoints = snapPoints != null && snapPoints.length > 0
  const contextValue = React.useMemo(
    () => ({ hasSnapPoints, modal, showSwipeHandle, swipeDirection }),
    [hasSnapPoints, modal, showSwipeHandle, swipeDirection]
  )

  return (
    <DrawerContext.Provider value={contextValue}>
      <DrawerPrimitive.Drawer
        modal={modal}
        closeOnOutsidePress={
          closeOnOutsidePress ??
          (disablePointerDismissal === undefined
            ? undefined
            : !disablePointerDismissal)
        }
        snapPoints={snapPoints}
        side={SIDES[swipeDirection]}
        {...props}
      />
    </DrawerContext.Provider>
  )
}

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.DrawerTrigger>) {
  return <DrawerPrimitive.DrawerTrigger {...props} />
}

// Base UI's API (contract 1). The content renders in place, in the top layer.
function DrawerPortal({ children }: { children?: React.ReactNode }) {
  return children
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.DrawerClose>) {
  return <DrawerPrimitive.DrawerClose {...props} />
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.DrawerBackdrop>) {
  return (
    <DrawerPrimitive.DrawerBackdrop
      className={cn("cn-drawer-overlay fixed inset-0 select-none", className)}
      {...props}
    />
  )
}

function DrawerSwipeHandle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.DrawerHandle>) {
  return (
    <DrawerPrimitive.DrawerHandle
      aria-label="Resize"
      className={cn(
        "cn-drawer-swipe-handle relative z-10 flex shrink-0 cursor-grab group-data-[swipe-direction=left]/drawer-popup:order-last group-data-[swipe-direction=up]/drawer-popup:order-last active:cursor-grabbing",
        className
      )}
      {...props}
    />
  )
}

function DrawerContent({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof DrawerPrimitive.DrawerContent>,
  "children"
> & {
  children?: React.ReactNode
}) {
  const { hasSnapPoints, modal, showSwipeHandle, swipeDirection } = useDrawer()
  const swipeAxis =
    swipeDirection === "down" || swipeDirection === "up" ? "y" : "x"
  const density = useDensity()

  return (
    <>
      {modal === true && <DrawerOverlay />}
      <DrawerPrimitive.DrawerContent
        data-density={density}
        data-swipe-axis={swipeAxis}
        data-swipe-direction={swipeDirection}
        data-snap-points={hasSnapPoints ? "" : undefined}
        className={cn(
          "cn-drawer-popup group/drawer-popup flex max-h-(--drawer-content-max-height,none) min-h-0 flex-col outline-none data-nested-open:overflow-hidden data-nested-open:brightness-95 data-[swipe-axis=x]:h-full data-[swipe-axis=x]:w-3/4 data-[swipe-axis=x]:flex-row data-[swipe-axis=y]:w-full data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-6rem)] data-[swipe-axis=x]:sm:max-w-sm",
          className
        )}
        {...props}
      >
        {showSwipeHandle && <DrawerSwipeHandle />}
        <div
          data-slot="drawer-content"
          className="cn-drawer-content-base flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain rounded-[inherit] transition-opacity duration-sheet ease-drawer select-text group-data-dragging/drawer-popup:select-none group-data-nested-open/drawer-popup:opacity-0"
        >
          {children}
        </div>
      </DrawerPrimitive.DrawerContent>
    </>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "cn-drawer-header-base flex shrink-0 flex-col group-data-[swipe-axis=y]/drawer-popup:text-center",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn(
        "cn-drawer-footer-base mt-auto flex shrink-0 flex-col",
        className
      )}
      {...props}
    />
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.DrawerTitle>) {
  return (
    <DrawerPrimitive.DrawerTitle
      className={cn("cn-drawer-title cn-font-heading", className)}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.DrawerDescription>) {
  return (
    <DrawerPrimitive.DrawerDescription
      className={cn("cn-drawer-description text-balance", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerSwipeHandle,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
