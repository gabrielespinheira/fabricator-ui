import * as React from "react"
import {
  useComposedRefs,
  useControllableState,
  useRestoreAccessibilityFocus,
} from "@rn-primitives/hooks"
import { Portal } from "@rn-primitives/portal"
import { cn } from "cn"
import {
  type GestureResponderEvent,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native"
import type Animated from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { CONTROL_LABELS } from "@/registry/fabricator/shared/lib/control-labels"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { NO_LAYOUT } from "@/registry/native/lib/overlay-model"
import { usePortalHost } from "@/registry/native/lib/portal-scope"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import {
  type DrawerOverlay,
  getDrawerOverlay,
  getDrawerSnapSizes,
  getFloatingFrame,
  getSideForSwipe,
  getSnapSize,
  getSwipeAxis,
  type SnapPoint,
  type SwipeDirection,
} from "@/registry/native/lib/sheet-model"
import {
  SheetSurface,
  SheetSurfaceOverlay,
} from "@/registry/native/lib/sheet-surface"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

type DrawerContextProps = {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  modal: boolean
  overlay: DrawerOverlay
  disablePointerDismissal: boolean
  showSwipeHandle: boolean
  swipeDirection: SwipeDirection
  swipeAxis: "x" | "y"
  snapSizes: number[]
  snapSize: number | undefined
  onSnap: (size: number) => void
}

const DrawerContext = React.createContext<DrawerContextProps | null>(null)

function useDrawer() {
  const context = React.use(DrawerContext)
  if (!context) throw new Error("useDrawer must be used within a Drawer.")
  return context
}

type PressablePartProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> &
  RenderProps & { children?: React.ReactNode }

function Drawer({
  open,
  defaultOpen = false,
  onOpenChange,
  modal = true,
  overlay,
  disablePointerDismissal = false,
  showSwipeHandle = false,
  snapPoints,
  snapPoint,
  defaultSnapPoint,
  onSnapPointChange,
  swipeDirection = "down",
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  modal?: boolean
  /**
   * What covers the screen: a scrim that fades with the drawer, one that shows
   * and hides at once, or none. Defaults to `fade` when modal and `none`
   * otherwise. Modality stays `modal`'s.
   */
  overlay?: DrawerOverlay
  disablePointerDismissal?: boolean
  showSwipeHandle?: boolean
  snapPoint?: SnapPoint
  defaultSnapPoint?: SnapPoint
  onSnapPointChange?: (point: SnapPoint) => void
  snapPoints?: readonly (number | string)[]
  swipeDirection?: SwipeDirection
}) {
  const [isOpen = false, setIsOpen] = useControllableState({
    prop: open,
    defaultProp: defaultOpen,
    onChange: onOpenChange,
  })
  const { height } = useWindowDimensions()
  const [point, setPoint] = useControllableState({
    prop: snapPoint,
    defaultProp: defaultSnapPoint,
    onChange: onSnapPointChange,
  })
  const snapSizes = React.useMemo(
    () =>
      getDrawerSnapSizes(
        swipeDirection === "down" || swipeDirection === "up"
          ? (snapPoints ?? [])
          : [],
        height
      ),
    [snapPoints, swipeDirection, height]
  )
  const requested = point === undefined ? undefined : getSnapSize(point, height)
  const snapSize =
    requested !== undefined && snapSizes.includes(requested)
      ? requested
      : snapSizes[0]
  const onSnap = React.useCallback(
    (size: number) => {
      const next = snapPoints?.find(
        (value) => getSnapSize(value, height) === size
      )
      if (next !== undefined) setPoint(next)
    },
    [height, setPoint, snapPoints]
  )
  const context = React.useMemo(
    () => ({
      isOpen,
      setIsOpen,
      modal,
      overlay: getDrawerOverlay(overlay, modal),
      disablePointerDismissal,
      showSwipeHandle,
      swipeDirection,
      snapSizes,
      snapSize,
      onSnap,
      swipeAxis: getSwipeAxis(getSideForSwipe(swipeDirection)),
    }),
    [
      snapSizes,
      snapSize,
      onSnap,
      disablePointerDismissal,
      isOpen,
      modal,
      overlay,
      setIsOpen,
      showSwipeHandle,
      swipeDirection,
    ]
  )
  return (
    <DrawerContext value={context}>
      <View data-slot="drawer" style={NO_LAYOUT} {...props}>
        {children}
      </View>
    </DrawerContext>
  )
}

function DrawerTrigger({
  render,
  asChild,
  children,
  onPress,
  ref,
  ...props
}: PressablePartProps) {
  const { isOpen, setIsOpen } = useDrawer()
  const triggerRef = React.useRef<React.ComponentRef<typeof View>>(null)
  useRestoreAccessibilityFocus(isOpen, triggerRef)
  const composedRef = useComposedRefs(triggerRef, ref)
  const shared = {
    "data-slot": "drawer-trigger",
    role: "button" as const,
    "aria-expanded": isOpen,
    ref: composedRef,
    onPress: (event: GestureResponderEvent) => {
      setIsOpen(!isOpen)
      onPress?.(event)
    },
    ...props,
  }
  return (
    renderSlot({ render, asChild }, shared, children) ?? (
      <Pressable {...shared}>{renderTextChildren(children)}</Pressable>
    )
  )
}

function DrawerPortal({
  hostName,
  children,
}: {
  hostName?: string
  children?: React.ReactNode
}) {
  const name = React.useId()
  const around = usePortalHost()
  return (
    <Portal data-slot="drawer-portal" name={name} hostName={hostName ?? around}>
      <React.Fragment key={name}>{children}</React.Fragment>
    </Portal>
  )
}

function DrawerClose({
  render,
  asChild,
  children,
  onPress,
  ...props
}: PressablePartProps) {
  const { setIsOpen } = useDrawer()
  const shared = {
    "data-slot": "drawer-close",
    role: "button" as const,
    onPress: (event: GestureResponderEvent) => {
      setIsOpen(false)
      onPress?.(event)
    },
    ...props,
  }
  return (
    renderSlot({ render, asChild }, shared, children) ?? (
      <Pressable {...shared}>{renderTextChildren(children)}</Pressable>
    )
  )
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof Animated.View>) {
  return (
    <SheetSurfaceOverlay
      data-slot="drawer-overlay"
      className={cn("cn-drawer-overlay", className)}
      {...props}
    />
  )
}

function DrawerSwipeHandle({
  className,
  ...props
}: React.ComponentProps<typeof Pressable>) {
  const { swipeAxis, setIsOpen, disablePointerDismissal } = useDrawer()
  const labels = useLabels(CONTROL_LABELS)
  return (
    // A button too: a drawer may have no other control that closes it.
    <Pressable
      data-slot="drawer-swipe-handle"
      data-swipe-axis={swipeAxis}
      role="button"
      accessibilityLabel={labels.close}
      aria-hidden={disablePointerDismissal}
      disabled={disablePointerDismissal}
      onPress={() => setIsOpen(false)}
      className={cn(
        "cn-drawer-swipe-handle shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      <View
        data-swipe-axis={swipeAxis}
        className="cn-drawer-swipe-handle-bar shrink-0"
      />
    </Pressable>
  )
}

// The website's --drawer-inset fallback, 8px.
const DRAWER_INSET = 8

function DrawerContent({
  className,
  style,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof SheetSurface>,
  "open" | "onOpenChange" | "side" | "snapSizes" | "snapSize" | "onSnap"
>) {
  const drawer = useDrawer()
  const { swipeAxis, swipeDirection } = drawer
  const side = getSideForSwipe(swipeDirection)
  const safeArea = useSafeAreaInsets()
  const screen = useWindowDimensions()
  const inset = parseNumber(useCSSVariable("--drawer-inset"), DRAWER_INSET)
  const frame = getFloatingFrame(side, inset, safeArea)
  // The panel spans the edges it meets less the inset: a top or bottom drawer
  // the window's width (capped from md up), a side one the height left.
  const span =
    swipeAxis === "y"
      ? { width: screen.width - frame.marginLeft - frame.marginRight }
      : { height: "auto" as const, flexGrow: 1, flexShrink: 1 }
  const handle = drawer.showSwipeHandle ? <DrawerSwipeHandle /> : null
  // The handle sits on the edge away from the one it swipes toward.
  const isHandleLast = swipeDirection === "up" || swipeDirection === "left"
  return (
    <SheetSurface
      data-slot="drawer-popup"
      data-swipe-axis={swipeAxis}
      data-swipe-direction={swipeDirection}
      rootProps={{ "data-slot": "drawer-portal" }}
      viewportProps={{ "data-slot": "drawer-viewport" }}
      open={drawer.isOpen}
      onOpenChange={drawer.setIsOpen}
      side={side}
      snapSizes={drawer.snapSizes}
      snapSize={drawer.snapSize}
      onSnap={drawer.onSnap}
      modal={drawer.modal}
      overlayMode={drawer.overlay}
      bleed={inset === 0}
      dismissible={!drawer.disablePointerDismissal}
      overlay={<DrawerOverlay data-overlay={drawer.overlay} />}
      data-inset={inset === 0 ? "none" : "float"}
      className={cn("cn-drawer-popup", className)}
      style={[frame, span, style]}
      {...props}
    >
      <DrawerContext value={drawer}>
        <TextStyle className="cn-drawer-text">
          {isHandleLast ? null : handle}
          <View
            data-slot="drawer-content"
            data-swipe-axis={swipeAxis}
            className="cn-drawer-content-base shrink grow flex-col overflow-hidden"
          >
            {renderTextChildren(children)}
          </View>
          {isHandleLast ? handle : null}
        </TextStyle>
      </DrawerContext>
    </SheetSurface>
  )
}

function DrawerHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="drawer-header"
      className={cn("cn-drawer-header-base shrink-0 flex-col", className)}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function DrawerFooter({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="drawer-footer"
      className={cn(
        "cn-drawer-footer-base mt-auto shrink-0 flex-col",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { swipeAxis } = useDrawer()
  return (
    <Text
      data-slot="drawer-title"
      data-swipe-axis={swipeAxis}
      role="heading"
      className={cn("cn-drawer-title", className)}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { swipeAxis } = useDrawer()
  return (
    <Text
      data-slot="drawer-description"
      data-swipe-axis={swipeAxis}
      className={cn("cn-drawer-description", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerSwipeHandle,
  DrawerTitle,
  DrawerTrigger,
}
