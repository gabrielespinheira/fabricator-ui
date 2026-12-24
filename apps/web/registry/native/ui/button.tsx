import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { type GestureResponderEvent, Pressable } from "react-native"
import Animated, { useAnimatedStyle } from "react-native-reanimated"

import { getTouchSlop } from "@/registry/native/lib/density-scale"
import {
  type FeedbackName,
  silenceSurfaceFeedback,
  useFeedback,
} from "@/registry/native/lib/feedback"
import { getEmphasisStroke } from "@/registry/native/lib/icon-stroke"
import { hideChild, LabelSpinner } from "@/registry/native/lib/loading-label"
import { usePressScale } from "@/registry/native/lib/motion"
import { getTextContent } from "@/registry/native/lib/overlay-model"
import { PressWash } from "@/registry/native/lib/press-wash"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const buttonVariants = cva(
  "cn-button flex-row items-center justify-center disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "cn-button-variant-default",
        outline: "cn-button-variant-outline",
        secondary: "cn-button-variant-secondary",
        ghost: "cn-button-variant-ghost",
        destructive: "cn-button-variant-destructive",
        link: "cn-button-variant-link",
      },
      size: {
        default: "cn-button-size-default",
        xs: "cn-button-size-xs",
        sm: "cn-button-size-sm",
        lg: "cn-button-size-lg",
        icon: "cn-button-size-icon",
        "icon-xs": "cn-button-size-icon-xs",
        "icon-sm": "cn-button-size-icon-sm",
        "icon-lg": "cn-button-size-icon-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const buttonTextVariants = cva("cn-button-text", {
  variants: {
    variant: {
      default: "cn-button-text-variant-default",
      outline: "cn-button-text-variant-outline",
      secondary: "cn-button-text-variant-secondary",
      ghost: "cn-button-text-variant-ghost",
      destructive: "cn-button-text-variant-destructive",
      link: "cn-button-text-variant-link",
    },
    size: {
      default: "",
      xs: "cn-button-text-size-xs",
      sm: "",
      lg: "",
      icon: "",
      "icon-xs": "",
      "icon-sm": "",
      "icon-lg": "",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
})

// Held, or with its popup open: a ghost button's label turns foreground.
const buttonLiftedTextVariants = cva("", {
  variants: {
    variant: {
      default: "",
      outline: "",
      secondary: "",
      ghost: "cn-button-text-lifted-ghost",
      destructive: "",
      link: "",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

// The pressed fill, a layer under the label that eases in and out.
const buttonWashVariants = cva("cn-button-wash", {
  variants: {
    variant: {
      default: "cn-button-wash-variant-default",
      outline: "cn-button-wash-variant-outline",
      secondary: "cn-button-wash-variant-secondary",
      ghost: "cn-button-wash-variant-ghost",
      destructive: "cn-button-wash-variant-destructive",
      link: "cn-button-wash-variant-link",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

// A joined button squares the corners it shares, and its wash follows them.
const WASH_CORNERS: Partial<Record<string, ReturnType<typeof cva>>> = {
  "horizontal-first": cva("cn-button-wash-horizontal-first"),
  "horizontal-middle": cva("cn-button-wash-horizontal-middle"),
  "horizontal-last": cva("cn-button-wash-horizontal-last"),
  "vertical-first": cva("cn-button-wash-vertical-first"),
  "vertical-middle": cva("cn-button-wash-vertical-middle"),
  "vertical-last": cva("cn-button-wash-vertical-last"),
}

type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>
type ButtonVariant = VariantProps<typeof buttonVariants>["variant"]

/**
 * Joined controls stay flat when pressed, as the website's `motion-press` has
 * them inside a button group or an input group. The pressed wash still shows.
 */
const ButtonJoinedContext = React.createContext(false)

/**
 * The label as the button draws it: every bare string in a `Text`, hidden
 * while its spinner shows. A trailing icon (`data-icon="inline-end"`) shows
 * direction or opens a menu, so it draws a step smaller than the icon that
 * names the action, as on the website.
 */
function renderLabel(
  children: React.ReactNode,
  options: { trailingIconSize: number; isLifted: boolean; isHidden: boolean }
): React.ReactNode[] {
  const { trailingIconSize, isLifted, isHidden } = options
  return renderTextChildren(
    React.Children.map(children, (child) => {
      if (
        !React.isValidElement<{
          "data-icon"?: unknown
          children?: React.ReactNode
        }>(child)
      ) {
        return child
      }
      if (child.type === React.Fragment) {
        return renderLabel(child.props.children, options)
      }
      const drawn = isHidden ? hideChild(child) : child
      return child.props["data-icon"] === "inline-end" ? (
        <IconProvider
          size={trailingIconSize}
          strokeWidth={
            isLifted ? getEmphasisStroke(trailingIconSize) : undefined
          }
        >
          {drawn}
        </IconProvider>
      ) : (
        drawn
      )
    }),
    isHidden ? { className: "opacity-0" } : undefined
  )
}

// Which step of the scale each size takes: the icon sizes match their text sizes.
const SIZE_STEP: Partial<Record<ButtonSize, "sm" | "lg">> = {
  sm: "sm",
  "icon-sm": "sm",
  lg: "lg",
  "icon-lg": "lg",
}

function getButtonFeedback(variant: ButtonVariant) {
  if (variant === "default") return "press"
  if (variant === "link") return "tick"
  return "tap"
}

function getHitSlop(slop: number, groupItem: string | undefined) {
  if (!slop || !groupItem) return slop
  // Joined buttons touch: reaching along the group would take a neighbour's press.
  return groupItem.startsWith("horizontal")
    ? { top: slop, bottom: slop }
    : { left: slop, right: slop }
}

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  render,
  asChild,
  children,
  onPress,
  onPressIn,
  onPressOut,
  style,
  hitSlop,
  washClassName,
  "data-sound": sound,
  ...props
}: React.ComponentProps<typeof Pressable> &
  VariantProps<typeof buttonVariants> &
  RenderProps & {
    className?: string
    children?: React.ReactNode
    /**
     * Its work is running: a spinner takes the label's place, the button keeps
     * its size, and a press does nothing.
     */
    loading?: boolean
    /** For a button drawn with other corners, so the pressed wash matches them. */
    washClassName?: string
    /** Another sound in place of the button's, or `none`, as on the website. */
    "data-sound"?: FeedbackName | "none"
    /** Set by ButtonGroup: where this button sits, joined to its neighbours. */
    "data-group-item"?: string
    /** The size a part draws itself, when it differs from `size`. */
    "data-size"?: string | null
  }) {
  const isExpanded = props["aria-expanded"] === true
  const press = usePressScale({ isHeld: isExpanded })
  const [isPressedIn, setIsPressedIn] = React.useState(false)
  const isLifted = isExpanded || isPressedIn
  const feedback = useFeedback()
  const isJoined = React.use(ButtonJoinedContext)
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isJoined ? 1 : press.scale.value }],
  }))
  const resolvedSize = size ?? "default"
  const groupItem = props["data-group-item"]
  const control = useControlSize(SIZE_STEP[resolvedSize])
  const isXs = resolvedSize === "xs" || resolvedSize === "icon-xs"
  const iconSize = isXs ? control.xs.icon : control.icon
  const trailingIconSize = isXs ? control.xs.smallIcon : control.smallIcon
  // The element drawn in the button's place, and the label wherever it sits:
  // `asChild` brings both as one child, and `render` can hold its own.
  const slot = asChild ? (children as RenderProps["render"]) : render
  const content = asChild
    ? slot?.props.children
    : (children ?? slot?.props.children)
  const shared = {
    "data-slot": "button",
    role: "button" as const,
    accessibilityState: { disabled: Boolean(props.disabled) },
    hitSlop:
      hitSlop ??
      getHitSlop(
        getTouchSlop(isXs ? control.xs.height : control.height),
        groupItem
      ),
    className: cn(buttonVariants({ variant, size, className })),
    onPress: (event: GestureResponderEvent) => {
      if (loading || props.disabled || props["aria-disabled"]) return
      if (sound === "none") silenceSurfaceFeedback()
      else {
        feedback(sound ?? getButtonFeedback(variant), { explicit: !!sound })
      }
      onPress?.(event)
    },
    ...props,
    // Still a press target while it loads: turned off, it would hand the press
    // to what's behind it. Screen readers skip hidden text, so it's named here.
    ...(loading
      ? {
          "data-loading": true,
          "aria-label":
            props["aria-label"] ??
            props.accessibilityLabel ??
            (getTextContent(content) || undefined),
          accessibilityState: {
            ...props.accessibilityState,
            disabled: true,
            busy: true,
          },
          disabled: false,
          onLongPress: undefined,
        }
      : undefined),
  }
  const label = renderLabel(content, {
    trailingIconSize,
    isLifted,
    isHidden: loading,
  })
  if (loading) label.push(<LabelSpinner key="spinner" size={iconSize} />)
  // `render` takes the label as its children, and a bare string can't be drawn.
  const slotted = renderSlot(
    { render: slot },
    shared,
    loading || (!asChild && children !== undefined) ? label : undefined
  )
  return (
    <DensityScope density={control.density}>
      <TextStyle
        // Changing this wrapper on a variant switch remounts the press target
        // before its delayed release, leaving the pressed wash held.
        eases
        className={cn(
          buttonTextVariants({ variant, size }),
          isLifted ? buttonLiftedTextVariants({ variant }) : undefined
        )}
      >
        <IconProvider
          strokeWidth={isLifted ? getEmphasisStroke(iconSize) : undefined}
          {...(isXs || control.density ? { size: iconSize } : {})}
        >
          {slotted ?? (
            <AnimatedPressable
              {...shared}
              style={[pressStyle, style]}
              onPressIn={(event) => {
                if (loading) return
                press.onPressIn()
                setIsPressedIn(true)
                onPressIn?.(event)
              }}
              onPressOut={(event) => {
                press.onPressOut()
                setIsPressedIn(false)
                onPressOut?.(event)
              }}
            >
              <PressWash
                press={press}
                className={cn(
                  buttonWashVariants({ variant }),
                  groupItem ? WASH_CORNERS[groupItem]?.() : undefined,
                  washClassName
                )}
              />
              {label}
            </AnimatedPressable>
          )}
        </IconProvider>
      </TextStyle>
    </DensityScope>
  )
}

export { Button, ButtonJoinedContext, buttonTextVariants, buttonVariants }
