import * as React from "react"
import * as HoverCardPrimitive from "@rn-primitives/hover-card"
import { cn } from "cn"
import { Pressable } from "react-native"
import Animated from "react-native-reanimated"

import { useMountFeedback } from "@/registry/native/lib/feedback"
import { useSurfaceAnimation } from "@/registry/native/lib/motion"
import {
  COLLISION_INSETS,
  getVerticalSide,
  useTriggerOpen,
} from "@/registry/native/lib/overlay-model"
import { PortalScope, usePortalScope } from "@/registry/native/lib/portal-scope"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

type HoverCardTriggerRef = React.RefObject<HoverCardPrimitive.TriggerRef | null>

const HoverCardContext = React.createContext<HoverCardTriggerRef | null>(null)

function HoverCard({
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: Omit<HoverCardPrimitive.RootProps, "onOpenChange"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const trigger = useTriggerOpen<HoverCardPrimitive.TriggerRef>({
    open,
    defaultOpen,
    onOpenChange,
  })
  return (
    <HoverCardContext value={trigger.triggerRef}>
      <HoverCardPrimitive.Root
        data-slot="hover-card"
        onOpenChange={trigger.onOpenChange}
        {...props}
      />
    </HoverCardContext>
  )
}

type HoverCardTriggerProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> &
  RenderProps & { children?: React.ReactNode }

// The primitive's trigger toggles on press. Here a tap goes through to the
// trigger's own action and a long press opens, so the toggle it passes down is
// dropped.
function LongPressTarget({
  onPress: _toggle,
  onTap,
  render,
  asChild,
  children,
  ...props
}: HoverCardTriggerProps & { onTap: HoverCardTriggerProps["onPress"] }) {
  const shared = { ...props, onPress: onTap }
  return (
    renderSlot({ render, asChild }, shared, children) ?? (
      <Pressable {...shared}>{renderTextChildren(children)}</Pressable>
    )
  )
}

function HoverCardTrigger({
  delay,
  closeDelay: _closeDelay,
  onPress,
  onLongPress,
  disabled,
  ...props
}: HoverCardTriggerProps & {
  /** How long the press lasts before it opens. */
  delay?: number
  /** Kept so code from the website compiles: a press outside closes it. */
  closeDelay?: number
}) {
  const triggerRef = React.use(HoverCardContext)
  return (
    <HoverCardPrimitive.Trigger ref={triggerRef} asChild disabled={disabled}>
      <LongPressTarget
        data-slot="hover-card-trigger"
        delayLongPress={delay}
        onTap={onPress}
        onLongPress={(event) => {
          triggerRef?.current?.open()
          onLongPress?.(event)
        }}
        {...props}
      />
    </HoverCardPrimitive.Trigger>
  )
}

// The primitive's portal renders this only while the card is open.
function HoverCardFeedback() {
  useMountFeedback("popup")
  return null
}

function HoverCardContent({
  className,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 4,
  insets = COLLISION_INSETS,
  children,
  ...props
}: Omit<HoverCardPrimitive.ContentProps, "side"> & {
  side?: "top" | "right" | "bottom" | "left"
}) {
  const scope = usePortalScope()
  // The primitive clamps to the screen and never flips, so this is what renders.
  const renderedSide = getVerticalSide(side)
  const { entering, exiting, origin } = useSurfaceAnimation("popup", {
    side: renderedSide,
    align,
  })
  return (
    <HoverCardPrimitive.Portal
      data-slot="hover-card-portal"
      hostName={scope.hostName}
    >
      <PortalScope {...scope}>
        <HoverCardFeedback />
        <HoverCardPrimitive.Overlay aria-modal className="absolute inset-0">
          <HoverCardPrimitive.Content
            side={renderedSide}
            sideOffset={sideOffset}
            align={align}
            alignOffset={alignOffset}
            insets={insets}
            {...props}
          >
            <Animated.View
              data-slot="hover-card-content"
              entering={entering}
              exiting={exiting}
              style={origin}
              className={cn(
                "cn-hover-card-content cn-hover-card-content-logical",
                className
              )}
            >
              <TextStyle className="cn-hover-card-text">
                {renderTextChildren(children)}
              </TextStyle>
            </Animated.View>
          </HoverCardPrimitive.Content>
        </HoverCardPrimitive.Overlay>
      </PortalScope>
    </HoverCardPrimitive.Portal>
  )
}

export { HoverCard, HoverCardContent, HoverCardTrigger }
