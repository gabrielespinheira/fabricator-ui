import * as React from "react"
import * as TooltipPrimitive from "@rn-primitives/tooltip"
import { cn } from "cn"
import { Pressable, useWindowDimensions, View } from "react-native"
import Animated from "react-native-reanimated"

import { useSurfaceAnimation } from "@/registry/native/lib/motion"
import {
  COLLISION_INSETS,
  getTextContent,
  useTriggerOpen,
} from "@/registry/native/lib/overlay-model"
import { PortalScope, usePortalScope } from "@/registry/native/lib/portal-scope"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import {
  getTooltipPlacement,
  TOOLTIP_ARROW_SIDE_OFFSET,
  TOOLTIP_ARROW_SIZE,
  TOOLTIP_SIDE_OFFSET,
} from "@/registry/native/lib/tooltip-model"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

type TooltipContextValue = {
  triggerRef: React.RefObject<TooltipPrimitive.TriggerRef | null>
  isOpen: boolean
  hint: string | undefined
  setHint: (hint: string | undefined) => void
}

const TooltipContext = React.createContext<TooltipContextValue | null>(null)
const TooltipDelayContext = React.createContext(0)

function useTooltip() {
  const context = React.use(TooltipContext)
  if (!context) throw new Error("useTooltip must be used within a Tooltip.")
  return context
}

/**
 * On the website this sets how long a pointer rests before tooltips show. Here it
 * sets how long a press has to last, and 0 leaves the platform's long press.
 */
function TooltipProvider({
  delay = 0,
  children,
}: {
  delay?: number
  children?: React.ReactNode
}) {
  return <TooltipDelayContext value={delay}>{children}</TooltipDelayContext>
}

function Tooltip({
  open,
  defaultOpen,
  onOpenChange,
  children,
  ...props
}: Omit<TooltipPrimitive.RootProps, "onOpenChange"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const trigger = useTriggerOpen<TooltipPrimitive.TriggerRef>({
    open,
    defaultOpen,
    onOpenChange,
  })
  const [hint, setHint] = React.useState<string>()
  const context = React.useMemo(
    () => ({
      triggerRef: trigger.triggerRef,
      isOpen: trigger.isOpen,
      hint,
      setHint,
    }),
    [hint, trigger.isOpen, trigger.triggerRef]
  )
  return (
    <TooltipContext value={context}>
      <TooltipPrimitive.Root
        data-slot="tooltip"
        onOpenChange={trigger.onOpenChange}
        {...props}
      >
        {children}
      </TooltipPrimitive.Root>
    </TooltipContext>
  )
}

type TooltipTriggerProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> &
  RenderProps & { children?: React.ReactNode }

// The primitive's trigger toggles on press. Here a press stays the trigger's own
// action and a long press opens, so the toggle it passes down is dropped.
function LongPressTarget({
  onPress: _toggle,
  onTap,
  render,
  asChild,
  children,
  ...props
}: TooltipTriggerProps & { onTap: TooltipTriggerProps["onPress"] }) {
  const shared = { ...props, onPress: onTap }
  return (
    renderSlot({ render, asChild }, shared, children) ?? (
      <Pressable {...shared}>{renderTextChildren(children)}</Pressable>
    )
  )
}

function TooltipTrigger({
  delay,
  closeDelay: _closeDelay,
  onPress,
  onLongPress,
  disabled,
  ...props
}: TooltipTriggerProps & {
  /** How long the press lasts before it shows. */
  delay?: number
  /** Kept so code from the website compiles: a press outside closes it. */
  closeDelay?: number
}) {
  const { triggerRef, hint } = useTooltip()
  const providerDelay = React.use(TooltipDelayContext)
  return (
    <TooltipPrimitive.Trigger ref={triggerRef} asChild disabled={disabled}>
      <LongPressTarget
        data-slot="tooltip-trigger"
        accessibilityHint={hint}
        delayLongPress={delay || providerDelay || undefined}
        onTap={onPress}
        onLongPress={(event) => {
          triggerRef.current?.open()
          onLongPress?.(event)
        }}
        {...props}
      />
    </TooltipPrimitive.Trigger>
  )
}

type TriggerBox = {
  pageX: number
  pageY: number
  width: number
  height: number
}
type ContentBox = { width: number; height: number }

// Half the arrow sits outside the tooltip, its middle on the edge facing the trigger.
const ARROW_EDGE = -TOOLTIP_ARROW_SIZE / 2
const HIDDEN = { position: "absolute", opacity: 0, zIndex: -1 } as const

function TooltipContent({
  className,
  side = "top",
  arrow = false,
  sideOffset = arrow ? TOOLTIP_ARROW_SIDE_OFFSET : TOOLTIP_SIDE_OFFSET,
  align = "center",
  alignOffset = 0,
  insets = COLLISION_INSETS,
  children,
  onLayout,
  style,
  ...props
}: TooltipPrimitive.ContentProps & {
  /** Points at the trigger with a small arrow. */
  arrow?: boolean
}) {
  const scope = usePortalScope()
  const { setHint, triggerRef, isOpen } = useTooltip()
  const screen = useWindowDimensions()
  const [trigger, setTrigger] = React.useState<TriggerBox | null>(null)
  const [content, setContent] = React.useState<ContentBox | null>(null)
  // The primitive draws `left` and `right` on top and clamps rather than flips,
  // so the tooltip places itself, the way the website's positioner does.
  // Measured each time it opens: this part stays mounted while closed, so a
  // position taken once went stale as soon as the page scrolled, and the
  // tooltip landed at the screen's edge.
  React.useLayoutEffect(() => {
    if (!isOpen) {
      setTrigger(null)
      return
    }
    triggerRef.current?.measureInWindow((pageX, pageY, width, height) => {
      setTrigger({ pageX, pageY, width, height })
    })
  }, [isOpen, triggerRef])
  const placement =
    trigger && content
      ? getTooltipPlacement({
          side,
          align,
          sideOffset,
          alignOffset,
          trigger,
          content,
          screen,
          insets,
        })
      : null
  const { entering, exiting, origin } = useSurfaceAnimation("tooltip", {
    side: placement?.side ?? side,
    align,
  })
  const text = getTextContent(children)
  React.useEffect(() => {
    setHint(text || undefined)
  }, [setHint, text])
  const isVertical = placement?.side === "top" || placement?.side === "bottom"
  return (
    <TooltipPrimitive.Portal hostName={scope.hostName}>
      <PortalScope {...scope}>
        <TooltipPrimitive.Overlay className="absolute inset-0">
          <TooltipPrimitive.Content
            side={side}
            sideOffset={sideOffset}
            align={align}
            alignOffset={alignOffset}
            insets={insets}
            disablePositioningStyle
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout
              setContent((box) =>
                box?.width === width && box.height === height
                  ? box
                  : { width, height }
              )
              onLayout?.(event)
            }}
            style={{
              ...(placement
                ? {
                    position: "absolute",
                    top: placement.top,
                    left: placement.left,
                  }
                : HIDDEN),
              ...style,
            }}
            {...props}
          >
            {/* Measured hidden first, then mounted again where it lands, so it
                grows from the side it actually opens on. */}
            <Animated.View
              key={placement ? placement.side : "measuring"}
              data-slot="tooltip-content"
              entering={placement ? entering : undefined}
              exiting={placement ? exiting : undefined}
              style={origin}
              className={cn(
                "cn-tooltip-content cn-tooltip-content-logical max-w-xs flex-row items-center bg-foreground",
                className
              )}
            >
              <TextStyle className="cn-tooltip-text">
                {renderTextChildren(children)}
              </TextStyle>
              {arrow && placement ? (
                <View
                  pointerEvents="none"
                  className="cn-tooltip-arrow"
                  style={{
                    transform: [{ rotate: "45deg" }],
                    ...(isVertical
                      ? { left: placement.arrowOffset }
                      : { top: placement.arrowOffset }),
                    ...(placement.side === "top" && { bottom: ARROW_EDGE }),
                    ...(placement.side === "bottom" && { top: ARROW_EDGE }),
                    ...(placement.side === "left" && { right: ARROW_EDGE }),
                    ...(placement.side === "right" && { left: ARROW_EDGE }),
                  }}
                />
              ) : null}
            </Animated.View>
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Overlay>
      </PortalScope>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
