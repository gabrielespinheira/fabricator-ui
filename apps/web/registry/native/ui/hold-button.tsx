import * as React from "react"
import { CheckIcon } from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import {
  AccessibilityInfo,
  Pressable,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
} from "react-native"
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated"

import {
  DEFAULT_HOLD_DURATION,
  getHoldOutcome,
} from "@/registry/fabricator/shared/lib/hold-button-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  useMotion,
  useMotionSprings,
  usePressScale,
} from "@/registry/native/lib/motion"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

// Hold Button: a button that confirms only when held for its whole duration,
// for an action worth a second thought (delete, publish, pay) without a dialog
// in the way. Holding fills it from the start edge, the label turning over
// under the fill; letting go early springs the fill back and shakes no;
// holding to the end calls onHoldComplete and shows a check for a moment.
// A screen reader's long press action confirms at once.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const holdButtonVariants = cva(
  "cn-hold-button relative shrink-0 flex-row items-center justify-center overflow-hidden disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "cn-hold-button-variant-default",
        destructive: "cn-hold-button-variant-destructive",
      },
      size: {
        sm: "cn-hold-button-size-sm",
        default: "cn-hold-button-size-default",
        lg: "cn-hold-button-size-lg",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

// The label's colour on the bare button.
const holdButtonTextVariants = cva("cn-hold-button-text", {
  variants: {
    variant: {
      default: "cn-hold-button-text-variant-default",
      destructive: "cn-hold-button-text-variant-destructive",
    },
  },
  defaultVariants: { variant: "default" },
})

// The fill poured over it, and the label's colour under the fill.
const holdButtonFillVariants = cva("cn-hold-button-fill", {
  variants: {
    variant: {
      default: "cn-hold-button-fill-variant-default",
      destructive: "cn-hold-button-fill-variant-destructive",
    },
  },
  defaultVariants: { variant: "default" },
})

const holdButtonFillTextVariants = cva("cn-hold-button-fill-text", {
  variants: {
    variant: {
      default: "cn-hold-button-fill-text-variant-default",
      destructive: "cn-hold-button-fill-text-variant-destructive",
    },
  },
  defaultVariants: { variant: "default" },
})

type HoldState = "idle" | "holding" | "complete"

// How long the check stays before the button is ready again.
const COMPLETE_MS = 1600
// A short sideways shake, in points: the hold didn't count.
const SHAKE = [-4, 4, -2, 1, 0] as const

const ACCESSIBILITY_ACTIONS = [{ name: "longpress", label: "Confirm" }]

type HoldButtonProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "onPress" | "children" | "className"
> &
  VariantProps<typeof holdButtonVariants> & {
    className?: string
    children?: React.ReactNode
    /** How long a press has to last, in milliseconds. */
    duration?: number
    /** Called once a press has lasted the whole duration. */
    onHoldComplete?: () => void
  }

function HoldButton({ size = "default", ...props }: HoldButtonProps) {
  // A size pins a density, as the button's do: read it outside the scope.
  const control = useControlSize(size === "default" ? undefined : size)
  return (
    <DensityScope density={control.density}>
      <HoldButtonControl size={size} height={control.height} {...props} />
    </DensityScope>
  )
}

function HoldButtonControl({
  className,
  variant = "default",
  size = "default",
  height,
  duration = DEFAULT_HOLD_DURATION,
  onHoldComplete,
  disabled,
  children,
  style,
  hitSlop,
  onPressIn,
  onPressOut,
  onLayout,
  onAccessibilityAction,
  ...props
}: HoldButtonProps & { height: number }) {
  const [state, setState] = React.useState<HoldState>("idle")
  const stateRef = React.useRef<HoldState>("idle")
  const startedAt = React.useRef(0)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )
  const feedback = useFeedback()
  const press = usePressScale()
  const { springs, isReduced } = useMotionSprings()
  const shakeMotion = useMotion("move")

  const width = useSharedValue(0)
  const fill = useSharedValue(0)
  const shake = useSharedValue(0)
  const done = useSharedValue(0)

  const moveTo = (next: HoldState) => {
    stateRef.current = next
    setState(next)
  }

  const complete = () => {
    clearTimeout(timer.current)
    cancelAnimation(fill)
    fill.set(1)
    moveTo("complete")
    feedback("success")
    AccessibilityInfo.announceForAccessibility("Confirmed")
    onHoldComplete?.()
  }

  const start = () => {
    if (disabled || stateRef.current !== "idle") return
    startedAt.current = Date.now()
    moveTo("holding")
    feedback("tick")
    // A straight line over the hold, so it reads as progress, under Reduce
    // Motion too.
    fill.set(
      withTiming(1, {
        duration,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      })
    )
    timer.current = setTimeout(complete, duration)
  }

  const release = () => {
    if (stateRef.current !== "holding") return
    if (getHoldOutcome(Date.now() - startedAt.current, duration) === "complete")
      return
    clearTimeout(timer.current)
    moveTo("idle")
    feedback("deny")
    fill.set(springs ? withSpring(0, { ...springs.settle, mass: 1 }) : 0)
    if (!springs || isReduced) return
    const step = shakeMotion.enterMs / SHAKE.length
    shake.set(
      withSequence(
        ...SHAKE.map((offset) =>
          withTiming(offset, { duration: step, easing: shakeMotion.moveEasing })
        )
      )
    )
  }

  // Complete, the check pops in on the pop spring where the label was; ready
  // again, the fill springs back on the settle spring.
  React.useEffect(() => {
    const isDone = state === "complete" ? 1 : 0
    done.set(springs ? withSpring(isDone, { ...springs.pop, mass: 1 }) : isDone)
    if (state !== "complete") return
    const reset = setTimeout(() => {
      stateRef.current = "idle"
      setState("idle")
      fill.set(springs ? withSpring(0, { ...springs.settle, mass: 1 }) : 0)
    }, COMPLETE_MS)
    return () => clearTimeout(reset)
  }, [done, fill, springs, state])

  React.useEffect(() => () => clearTimeout(timer.current), [])

  const rootStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }, { scale: press.scale.value }],
  }))
  // The fill uncovers from the start edge; its label stays the button's width,
  // so the words line up with the ones under it.
  const fillStyle = useAnimatedStyle(() => ({
    width: Math.max(0, Math.min(fill.value, 1)) * width.value,
  }))
  const fillLabelStyle = useAnimatedStyle(() => ({ width: width.value }))
  const labelStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.max(done.value, 0), 1),
  }))
  const checkStyle = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(done.value, 0), 1),
    transform: [{ scale: isReduced ? 1 : 0.5 + 0.5 * done.value }],
  }))

  return (
    <AnimatedPressable
      data-slot="hold-button"
      data-state={state}
      data-variant={variant}
      data-size={size}
      role="button"
      disabled={disabled}
      accessibilityState={{ disabled: Boolean(disabled) }}
      accessibilityHint="Press and hold to confirm"
      accessibilityActions={ACCESSIBILITY_ACTIONS}
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        onAccessibilityAction?.(event)
        if (event.nativeEvent.actionName !== "longpress") return
        if (disabled || stateRef.current === "complete") return
        complete()
      }}
      hitSlop={hitSlop ?? getTouchSlop(height)}
      className={cn(holdButtonVariants({ variant, size }), className)}
      style={[rootStyle, style]}
      onLayout={(event: LayoutChangeEvent) => {
        width.set(event.nativeEvent.layout.width)
        onLayout?.(event)
      }}
      onPressIn={(event) => {
        press.onPressIn()
        start()
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        press.onPressOut()
        release()
        onPressOut?.(event)
      }}
      {...props}
    >
      <TextStyle className={holdButtonTextVariants({ variant })}>
        <Animated.View
          data-slot="hold-button-label"
          className="cn-hold-button-label flex-row items-center"
          style={labelStyle}
        >
          {renderTextChildren(children)}
        </Animated.View>
      </TextStyle>
      <Animated.View
        data-slot="hold-button-fill"
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className={cn(
          holdButtonFillVariants({ variant }),
          "absolute start-0 top-0 bottom-0 overflow-hidden"
        )}
        style={fillStyle}
      >
        <Animated.View
          className="absolute start-0 top-0 bottom-0 flex-row items-center justify-center"
          style={fillLabelStyle}
        >
          <TextStyle className={holdButtonFillTextVariants({ variant })}>
            <Animated.View
              className="cn-hold-button-fill-label flex-row items-center"
              style={labelStyle}
            >
              {renderTextChildren(children)}
            </Animated.View>
          </TextStyle>
        </Animated.View>
      </Animated.View>
      <Animated.View
        data-slot="hold-button-check"
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="cn-hold-button-check absolute inset-0 items-center justify-center"
        style={checkStyle}
      >
        <TextStyle className={holdButtonFillTextVariants({ variant })}>
          <CheckIcon />
        </TextStyle>
      </Animated.View>
    </AnimatedPressable>
  )
}

export { HoldButton, holdButtonVariants }
