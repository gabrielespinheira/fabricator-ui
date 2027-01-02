import * as React from "react"
import { useControllableState } from "@rn-primitives/hooks"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import { useChangeFeedback } from "@/registry/native/lib/feedback"
import { useFieldControl } from "@/registry/native/lib/field-model"
import { useMotion } from "@/registry/native/lib/motion"
import {
  PressEffect,
  StateFill,
  usePress,
} from "@/registry/native/lib/press-wash"

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
const AnimatedPath = Animated.createAnimatedComponent(Path)

// The press gives more than a button's: the website's `active:scale-90`.
const PRESS_GIVE = 0.1
// The website's mark, in a 24-unit box: the check starts at its short leg.
// react-native-svg has no `pathLength`, so each path carries its own length.
const CHECK = { d: "M4 12l5 5L20 6", length: 16 * Math.SQRT2 }
const MINUS = { d: "M5 12h14", length: 14 }
const MARK_STROKE = 3

// Resolved for each stroke's colour: an SVG path takes no class.
const checkboxCheckVariants = cva("cn-checkbox-check")
const checkboxInvalidVariants = cva("cn-checkbox-stroke-invalid")
const checkboxMinusVariants = cva("cn-checkbox-minus")

/** A path that draws itself from its start as `progress` goes 0 → 1. */
function MarkPath({
  d,
  length,
  progress,
  className,
}: {
  d: string
  length: number
  progress: SharedValue<number>
  className: string
}) {
  const { color } = useResolveClassNames(className)
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
  }))
  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={typeof color === "string" ? color : "white"}
      strokeWidth={MARK_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[length, length * 2]}
      animatedProps={animatedProps}
    />
  )
}

type CheckboxState = "checked" | "unchecked" | "indeterminate"

/** The check or the minus, from what the box showed when it mounted to what it shows now. */
function CheckboxMark({
  state,
  startsAt,
  isInvalid,
}: {
  state: CheckboxState
  startsAt: CheckboxState
  isInvalid: boolean
}) {
  const isOn = state !== "unchecked"

  // It fades in from 0.6 on the feedback timing while its stroke draws
  // on the move timing, both on the entrance curve; it shrinks and fades on
  // the feedback exit. Indeterminate draws a minus.
  const feedbackMotion = useMotion("feedback")
  const drawMotion = useMotion("move")
  const visible = useSharedValue(startsAt === "unchecked" ? 0 : 1)
  const checkDraw = useSharedValue(startsAt === "checked" ? 1 : 0)
  const minusDraw = useSharedValue(startsAt === "indeterminate" ? 1 : 0)
  // It mounts as the box stood, so only a change animates.
  const drawnState = React.useRef(startsAt)
  React.useEffect(() => {
    if (drawnState.current === state) return
    drawnState.current = state
    const exit = {
      duration: feedbackMotion.exitMs,
      easing: feedbackMotion.exitEasing,
    }
    // A drawn stroke stays while the mark fades out, then resets; between
    // checked and indeterminate the mark stays, so the outgoing one retracts.
    const draw = (isDrawn: boolean) => {
      if (isDrawn) {
        return withTiming(1, {
          duration: drawMotion.enterMs,
          easing: drawMotion.enterEasing,
        })
      }
      if (isOn) return withTiming(0, exit)
      return withDelay(exit.duration, withTiming(0, { duration: 0 }))
    }
    visible.set(
      withTiming(
        isOn ? 1 : 0,
        isOn
          ? {
              duration: feedbackMotion.enterMs,
              easing: feedbackMotion.enterEasing,
            }
          : exit
      )
    )
    checkDraw.set(draw(state === "checked"))
    minusDraw.set(draw(state === "indeterminate"))
  }, [checkDraw, drawMotion, feedbackMotion, isOn, minusDraw, state, visible])
  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: visible.value,
    transform: [{ scale: 0.6 + 0.4 * visible.value }],
  }))
  return (
    <Animated.View
      data-slot="checkbox-indicator"
      className="cn-checkbox-indicator items-center justify-center"
      style={indicatorStyle}
    >
      <Animated.View data-slot="checkbox-mark" className="cn-checkbox-mark">
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <MarkPath
            {...CHECK}
            progress={checkDraw}
            className={
              isInvalid ? checkboxInvalidVariants() : checkboxCheckVariants()
            }
          />
          <MarkPath
            {...MINUS}
            progress={minusDraw}
            className={
              isInvalid ? checkboxInvalidVariants() : checkboxMinusVariants()
            }
          />
        </Svg>
      </Animated.View>
    </Animated.View>
  )
}

function Checkbox({
  className,
  checked,
  defaultChecked = false,
  onCheckedChange,
  indeterminate = false,
  disabled,
  "aria-invalid": isInvalid,
  onPress,
  onPressIn,
  onPressOut,
  style,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  indeterminate?: boolean
  "aria-invalid"?: boolean
}) {
  const [isChecked = false, setIsChecked] = useControllableState({
    prop: checked,
    defaultProp: defaultChecked,
    onChange: onCheckedChange,
  })
  const request = useChangeFeedback(isChecked)
  const toggle = () => {
    request(!isChecked, isChecked ? "uncheck" : "check")
    setIsChecked(!isChecked)
  }
  const field = useFieldControl({
    activate: () => {
      if (!isDisabled) toggle()
    },
    isChecked: isChecked || indeterminate,
  })
  const isDisabled = disabled ?? field.isDisabled
  const isFieldInvalid = isInvalid ?? field.isInvalid
  const isOn = isChecked || indeterminate
  const state: CheckboxState = indeterminate
    ? "indeterminate"
    : isChecked
      ? "checked"
      : "unchecked"

  // An empty box has no mark to draw, and most boxes on a screen stay as they are.
  const [startsAt] = React.useState(state)
  const [hasMark, setHasMark] = React.useState(isOn)
  if (isOn && !hasMark) setHasMark(true)
  const feedbackMotion = useMotion("feedback")
  // Letting go pops the box back on the pop spring, as on the website.
  const press = usePress({
    releaseSpring: "pop",
    isStill: feedbackMotion.isReduced || feedbackMotion.isOff,
    give: PRESS_GIVE,
  })

  return (
    <AnimatedPressable
      data-slot="checkbox"
      data-state={state}
      data-invalid={Boolean(isFieldInvalid)}
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : isChecked}
      aria-disabled={isDisabled ?? undefined}
      aria-invalid={isFieldInvalid}
      disabled={isDisabled}
      hitSlop={14}
      className={cn(
        "cn-checkbox shrink-0 items-center justify-center disabled:opacity-50",
        className
      )}
      style={[press.style, style]}
      onPress={(event) => {
        toggle()
        onPress?.(event)
      }}
      onPressIn={(event) => {
        press.onPressIn()
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        press.onPressOut()
        onPressOut?.(event)
      }}
      {...props}
    >
      <PressEffect press={press} />
      <StateFill
        isOn={isOn}
        data-invalid={Boolean(isFieldInvalid)}
        className="cn-checkbox-fill"
      />
      {hasMark || isOn ? (
        <CheckboxMark
          state={state}
          startsAt={startsAt}
          isInvalid={Boolean(isFieldInvalid)}
        />
      ) : null}
    </AnimatedPressable>
  )
}

export { Checkbox }
