import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { View, type LayoutChangeEvent } from "react-native"
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getStepState,
  type StepState,
} from "@/registry/fabricator/shared/lib/stepper-model"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { StateFill } from "@/registry/native/lib/press-wash"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Stepper: the steps of a flow (checkout, onboarding, a setup) and where the
// person is in it. Finished steps draw a check, the current one pops up in
// the primary fill, and the line between steps fills as each is finished.
// The website's stepper is a container: under 36rem (576pt) only the current
// step keeps its words, which on a phone is nearly always.

/** The website's `@max-xl/stepper` container width. */
const NARROW_WIDTH = 576

const StepperContext = React.createContext<{
  current: number
  count: number
  isNarrow: boolean
}>({ current: 1, count: 0, isNarrow: false })
const StepperItemContext = React.createContext<{
  step: number
  state: StepState
  setHasContent: (hasContent: boolean) => void
}>({ step: 1, state: "upcoming", setHasContent: () => undefined })

type StepperProps = React.ComponentProps<typeof View> & {
  className?: string
  /** The current step, counting from 1. Past the last, every step is done. */
  value: number
}

function Stepper({
  value,
  className,
  children,
  onLayout,
  ...props
}: StepperProps) {
  const [width, setWidth] = React.useState(0)
  // The last step takes only its own width; it is the one with the highest
  // number, so the stepper counts its steps.
  const count = React.Children.toArray(children).filter(
    React.isValidElement
  ).length
  const isNarrow = width > 0 && width < NARROW_WIDTH
  const context = React.useMemo(
    () => ({ current: value, count, isNarrow }),
    [count, isNarrow, value]
  )
  return (
    <StepperContext.Provider value={context}>
      <View
        data-slot="stepper"
        role="list"
        className={cn("cn-stepper flex-row self-stretch", className)}
        onLayout={(event: LayoutChangeEvent) => {
          setWidth(event.nativeEvent.layout.width)
          onLayout?.(event)
        }}
        {...props}
      >
        {children}
      </View>
    </StepperContext.Provider>
  )
}

/**
 * How a step shares the row. Yoga sizes an auto-width step from its line's
 * grown width, so a narrow stepper overflowed; steps share it in fixed parts
 * instead, the current one taking two so its words fit.
 */
function getItemLayout({
  isLast,
  isNarrowCurrent,
}: {
  isLast: boolean
  isNarrowCurrent: boolean
}) {
  if (isLast) return "last"
  return isNarrowCurrent ? "current" : "fill"
}

function StepperItem({
  step,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  /** This step's place in the flow, counting from 1. */
  step: number
}) {
  const { current, count, isNarrow } = React.useContext(StepperContext)
  const state = getStepState(step, current)
  const [hasContent, setHasContent] = React.useState(false)
  const context = React.useMemo(
    () => ({ step, state, setHasContent }),
    [step, state]
  )
  return (
    <StepperItemContext.Provider value={context}>
      <View
        data-slot="stepper-item"
        data-state={state}
        data-layout={getItemLayout({
          isLast: step === count,
          // Two parts only make room for words; a step without them keeps one.
          isNarrowCurrent: isNarrow && state === "current" && hasContent,
        })}
        role="listitem"
        accessibilityState={{ selected: state === "current" }}
        className={cn(
          "cn-stepper-item relative min-w-0 flex-row items-center",
          className
        )}
        {...props}
      />
    </StepperItemContext.Provider>
  )
}

// Resolved for the check's stroke: an SVG part takes no class.
const stepperCheckVariants = cva("cn-stepper-check")

/** M5 12.5 l4.5 4.5 L19 7.5: the check's two strokes, end to end. */
const CHECK_LENGTH = Math.hypot(4.5, 4.5) + Math.hypot(9.5, 9.5)

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** A check drawn along its path, so finishing a step reads as ticking it off. */
function StepperCheck({ isDrawn }: { isDrawn: boolean }) {
  const move = useMotion("move")
  const feedback = useMotion("feedback")
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const { color } = useResolveClassNames(stepperCheckVariants())
  const drawn = useSharedValue(isDrawn ? 1 : 0)
  React.useEffect(() => {
    const target = isDrawn ? 1 : 0
    if (move.isReduced || move.isOff) {
      drawn.set(target)
      return
    }
    const timing = withTiming(target, {
      duration: move.enterMs,
      easing: move.enterEasing,
    })
    // It draws just after the fill lands, and goes at once.
    drawn.set(isDrawn ? withDelay(feedback.enterMs, timing) : target)
  }, [drawn, feedback.enterMs, isDrawn, move])
  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LENGTH * (1 - drawn.value),
  }))
  return (
    <Svg
      width={iconSize}
      height={iconSize}
      viewBox="0 0 24 24"
      fill="none"
      stroke={typeof color === "string" ? color : undefined}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <AnimatedPath
        d="M5 12.5l4.5 4.5L19 7.5"
        strokeDasharray={[CHECK_LENGTH, CHECK_LENGTH * 2]}
        animatedProps={pathProps}
      />
    </Svg>
  )
}

function StepperIndicator({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { className?: string }) {
  const { step, state } = React.useContext(StepperItemContext)
  const isComplete = state === "complete"
  const { springs } = useMotionSprings()
  const feedback = useMotion("feedback")
  // Upcoming steps sit a little smaller; the current and finished ones pop
  // up to size on the pop spring.
  const scale = useSharedValue(state === "upcoming" ? 0.9 : 1)
  const numberOpacity = useSharedValue(isComplete ? 0 : 1)
  React.useEffect(() => {
    const target = state === "upcoming" ? 0.9 : 1
    scale.set(springs ? withSpring(target, { ...springs.pop, mass: 1 }) : 1)
    numberOpacity.set(
      withTiming(isComplete ? 0 : 1, {
        duration: feedback.enterMs,
        easing: feedback.feedbackEasing,
      })
    )
  }, [feedback, isComplete, numberOpacity, scale, springs, state])
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))
  const numberStyle = useAnimatedStyle(() => ({
    opacity: numberOpacity.value,
  }))
  return (
    <Animated.View
      data-slot="stepper-indicator"
      data-state={state}
      className={cn(
        "cn-stepper-indicator relative shrink-0 items-center justify-center overflow-hidden",
        className
      )}
      style={style}
      {...props}
    >
      <StateFill isOn={isComplete} className="cn-stepper-indicator-fill" />
      <Animated.View style={numberStyle}>
        <TextStyle eases className="cn-stepper-number">
          <Text
            data-state={state}
            accessibilityLabel={isComplete ? `${step}, done` : undefined}
            className="cn-stepper-number-text tabular-nums"
          >
            {children ?? step}
          </Text>
        </TextStyle>
      </Animated.View>
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="cn-stepper-check-frame absolute inset-0 items-center justify-center"
      >
        <StepperCheck isDrawn={isComplete} />
      </View>
    </Animated.View>
  )
}

/** Holds a step's title and description, stacked. */
function StepperContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { className?: string }) {
  const { isNarrow } = React.useContext(StepperContext)
  const { state, setHasContent } = React.useContext(StepperItemContext)
  const feedback = useMotion("feedback")
  React.useLayoutEffect(() => {
    setHasContent(true)
    return () => setHasContent(false)
  }, [setHasContent])
  // On a narrow stepper only the current step keeps its words, and they fade
  // in as the step moves.
  const isHidden = isNarrow && state !== "current"
  const shown = useSharedValue(isNarrow ? 0 : 1)
  React.useEffect(() => {
    if (isHidden) return
    shown.set(
      withTiming(1, {
        duration: feedback.enterMs,
        easing: feedback.feedbackEasing,
      })
    )
  }, [feedback, isHidden, shown])
  const style = useAnimatedStyle(() => ({ opacity: shown.value }))
  if (isHidden) return null
  return (
    <Animated.View
      data-slot="stepper-content"
      className={cn("cn-stepper-content min-w-0 shrink flex-col", className)}
      style={style}
      {...props}
    >
      {children}
    </Animated.View>
  )
}

function StepperTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { state } = React.useContext(StepperItemContext)
  return (
    <TextStyle eases>
      <Text
        data-slot="stepper-title"
        data-state={state}
        numberOfLines={1}
        className={cn("cn-stepper-title", className)}
        {...props}
      >
        {children}
      </Text>
    </TextStyle>
  )
}

function StepperDescription({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="stepper-description"
      numberOfLines={1}
      className={cn("cn-stepper-description", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

function StepperSeparator({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  className?: string
}) {
  const { state } = React.useContext(StepperItemContext)
  const isComplete = state === "complete"
  const { springs } = useMotionSprings()
  // The line to the next step fills from its start on the soft spring once
  // the step is complete.
  const fill = useSharedValue(isComplete ? 1 : 0)
  React.useEffect(() => {
    const target = isComplete ? 1 : 0
    fill.set(
      springs ? withSpring(target, { ...springs.soft, mass: 1 }) : target
    )
  }, [fill, isComplete, springs])
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(fill.value, 0) }],
  }))
  return (
    <View
      data-slot="stepper-separator"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn("cn-stepper-separator relative overflow-hidden", className)}
      {...props}
    >
      <Animated.View
        className="cn-stepper-separator-fill absolute inset-0"
        style={[{ transformOrigin: "left" }, fillStyle]}
      />
    </View>
  )
}

export {
  Stepper,
  StepperItem,
  StepperIndicator,
  StepperContent,
  StepperTitle,
  StepperDescription,
  StepperSeparator,
}
