import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native"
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
  canSelectStep,
  getStepGrow,
  getStepMark,
  getStepState,
  getStepStatusLabel,
  type StepMark,
  type StepState,
} from "@/registry/fabricator/shared/lib/stepper-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  useMotion,
  useMotionSprings,
  usePressScale,
} from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { PressWash, StateFill } from "@/registry/native/lib/press-wash"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// Stepper: the steps of a flow (checkout, onboarding, a setup) and where the
// person is in it. No line joins the steps: progress reads from each step's
// mark (a check when finished, solid when current, a ring ahead, the error
// mark) and the colour of its words. With `track`, each step also draws a
// bar, filled up to the current step. With `onValueChange`, a StepperTrigger
// makes a step a button that moves there.
// The website's stepper is a container: under 36rem (576pt) a horizontal one
// keeps only the current step's words, which on a phone is nearly always.

/** The website's `@max-xl/stepper` container width. */
const NARROW_WIDTH = 576

type StepperOrientation = "horizontal" | "vertical"

const StepperContext = React.createContext<{
  current: number
  orientation: StepperOrientation
  isNarrow: boolean
  track: boolean
  onValueChange?: (value: number) => void
}>({ current: 1, orientation: "horizontal", isNarrow: false, track: false })
const StepperItemContext = React.createContext<{
  step: number
  state: StepState
  disabled: boolean
  invalid: boolean
  setHasContent: (hasContent: boolean) => void
}>({
  step: 1,
  state: "upcoming",
  disabled: false,
  invalid: false,
  setHasContent: () => undefined,
})

type StepperProps = React.ComponentProps<typeof View> & {
  className?: string
  /** The current step, counting from 1. Past the last, every step is done. */
  value: number
  /** Called with a step's number when its StepperTrigger is pressed. */
  onValueChange?: (value: number) => void
  /** Steps in a row, or stacked in a column. */
  orientation?: StepperOrientation
  /** Draws a bar in each step, filled up to the current one. */
  track?: boolean
}

function Stepper({
  value,
  onValueChange,
  orientation = "horizontal",
  track = false,
  className,
  children,
  onLayout,
  ...props
}: StepperProps) {
  const [width, setWidth] = React.useState(0)
  const isNarrow =
    orientation === "horizontal" && width > 0 && width < NARROW_WIDTH
  const context = React.useMemo(
    () => ({ current: value, orientation, isNarrow, track, onValueChange }),
    [isNarrow, onValueChange, orientation, track, value]
  )
  return (
    <StepperContext.Provider value={context}>
      <View
        data-slot="stepper"
        data-orientation={orientation}
        data-track={track ? "true" : "false"}
        role="list"
        className={cn(
          "cn-stepper self-stretch data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col",
          className
        )}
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
 * The step's bar. Reached steps fill from their start on the soft spring, so
 * moving on sweeps the next bar in and going back draws it out.
 */
function StepperTrack({
  orientation,
  isFilled,
  invalid,
}: {
  orientation: StepperOrientation
  isFilled: boolean
  invalid: boolean
}) {
  const { springs } = useMotionSprings()
  const fill = useSharedValue(isFilled ? 1 : 0)
  React.useEffect(() => {
    const target = isFilled ? 1 : 0
    fill.set(
      springs ? withSpring(target, { ...springs.soft, mass: 1 }) : target
    )
  }, [fill, isFilled, springs])
  const isVertical = orientation === "vertical"
  const fillStyle = useAnimatedStyle(() => {
    const scale = Math.max(fill.value, 0)
    return {
      transform: isVertical ? [{ scaleY: scale }] : [{ scaleX: scale }],
    }
  })
  return (
    <View
      data-slot="stepper-track"
      data-orientation={orientation}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="cn-stepper-track absolute overflow-hidden"
    >
      <Animated.View
        data-invalid={invalid ? "true" : "false"}
        className="cn-stepper-track-fill absolute inset-0"
        style={[{ transformOrigin: isVertical ? "top" : "left" }, fillStyle]}
      />
    </View>
  )
}

function StepperItem({
  step,
  disabled = false,
  invalid = false,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  /** This step's place in the flow, counting from 1. */
  step: number
  /** The step can't be reached; its title is muted and its trigger is disabled. */
  disabled?: boolean
  /** The step has an error: its mark, words and any bar turn destructive. */
  invalid?: boolean
}) {
  const { current, orientation, isNarrow, track } =
    React.useContext(StepperContext)
  const state = getStepState(step, current)
  const [hasContent, setHasContent] = React.useState(false)
  const context = React.useMemo(
    () => ({ step, state, disabled, invalid, setHasContent }),
    [disabled, invalid, state, step]
  )
  // Yoga sizes an auto-width step from its content, so a narrow row would
  // overflow; steps share it in fixed parts, the current one taking three.
  const grow = getStepGrow({ state, isNarrow, hasContent })
  return (
    <StepperItemContext.Provider value={context}>
      <View
        data-slot="stepper-item"
        data-state={state}
        data-orientation={orientation}
        data-layout={
          orientation === "vertical" ? "stack" : grow > 1 ? "current" : "fill"
        }
        data-disabled={disabled ? "true" : "false"}
        // Where the step leaves room for its bar: above it, or at its start.
        data-track={
          track ? (orientation === "vertical" ? "start" : "top") : "none"
        }
        role="listitem"
        accessibilityState={{ selected: state === "current", disabled }}
        className={cn(
          "cn-stepper-item relative min-w-0 flex-row items-start",
          className
        )}
        {...props}
      >
        {track ? (
          <StepperTrack
            orientation={orientation}
            isFilled={invalid || state !== "upcoming"}
            invalid={invalid}
          />
        ) : null}
        {children}
      </View>
    </StepperItemContext.Provider>
  )
}

/**
 * Makes a step a button that moves the stepper to it through the Stepper's
 * `onValueChange`. Wrap the step's indicator and content in it.
 */
function StepperTrigger({
  className,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  children,
  ...props
}: React.ComponentProps<typeof Pressable> & { className?: string }) {
  const { current, onValueChange } = React.useContext(StepperContext)
  const item = React.useContext(StepperItemContext)
  const isDisabled = Boolean(disabled) || item.disabled
  const feedback = useFeedback()
  const press = usePressScale()
  const height = parseNumber(useCSSVariable("--density-36"), 36)
  return (
    <Pressable
      data-slot="stepper-trigger"
      role="button"
      disabled={isDisabled}
      accessibilityState={{
        selected: item.state === "current",
        disabled: isDisabled,
      }}
      hitSlop={getTouchSlop(height)}
      className={cn(
        "cn-stepper-trigger relative min-w-0 flex-1 flex-row items-start",
        className
      )}
      onPressIn={(event: GestureResponderEvent) => {
        press.onPressIn()
        onPressIn?.(event)
      }}
      onPressOut={(event: GestureResponderEvent) => {
        press.onPressOut()
        onPressOut?.(event)
      }}
      onPress={(event: GestureResponderEvent) => {
        onPress?.(event)
        if (
          canSelectStep({
            step: item.step,
            current,
            disabled: isDisabled,
          })
        ) {
          feedback("tap")
          onValueChange?.(item.step)
        }
      }}
      {...props}
    >
      {(state) => (
        <>
          <PressWash press={press} className="cn-stepper-trigger-wash" />
          {typeof children === "function" ? children(state) : children}
        </>
      )}
    </Pressable>
  )
}

/** How a step's mark and words are coloured: its place, or its error. */
type StepTone = StepState | "error"

function getStepTone(state: StepState, invalid: boolean): StepTone {
  return invalid ? "error" : state
}

// The number's colour, which an icon given as children takes too. One
// resolver per tone: the tone is internal, so it isn't a variant axis.
const stepperNumberVariants = cva("cn-stepper-number")
const stepperNumberTones: Record<StepTone, () => string> = {
  upcoming: cva("cn-stepper-number-upcoming"),
  current: cva("cn-stepper-number-current"),
  complete: cva("cn-stepper-number-complete"),
  error: cva("cn-stepper-number-error"),
}

// Resolved for the marks' strokes: an SVG part takes no class.
const stepperCheckVariants = cva("cn-stepper-check")
const stepperErrorMarkVariants = cva("cn-stepper-error-mark")

/** M5 12.5 l4.5 4.5 L19 7.5: the check's two strokes, end to end. */
const CHECK_LENGTH = Math.hypot(4.5, 4.5) + Math.hypot(9.5, 9.5)

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** A check drawn along its path, so finishing a step reads as ticking it off. */
function StepperCheck({ isDrawn, size }: { isDrawn: boolean; size: number }) {
  const move = useMotion("move")
  const feedback = useMotion("feedback")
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
    // It draws just after the colour lands, and goes at once.
    drawn.set(isDrawn ? withDelay(feedback.enterMs, timing) : target)
  }, [drawn, feedback.enterMs, isDrawn, move])
  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LENGTH * (1 - drawn.value),
  }))
  return (
    <Svg
      width={size}
      height={size}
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

function StepperErrorMark({ size }: { size: number }) {
  const { color } = useResolveClassNames(stepperErrorMarkVariants())
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={typeof color === "string" ? color : undefined}
      strokeWidth={3}
      strokeLinecap="round"
    >
      <Path d="M12 5.5v8.5M12 18.5v.01" />
    </Svg>
  )
}

/** Fades a mark in and out on the feedback timing. */
function useMarkOpacity(isShown: boolean) {
  const feedback = useMotion("feedback")
  const opacity = useSharedValue(isShown ? 1 : 0)
  React.useEffect(() => {
    opacity.set(
      withTiming(isShown ? 1 : 0, {
        duration: feedback.enterMs,
        easing: feedback.feedbackEasing,
      })
    )
  }, [feedback, isShown, opacity])
  return useAnimatedStyle(() => ({ opacity: opacity.value }))
}

function StepperIndicator({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View> & { className?: string }) {
  const { step, state, invalid } = React.useContext(StepperItemContext)
  const mark: StepMark = getStepMark({ state, invalid })
  const status = getStepStatusLabel({ state, invalid })
  const tone = getStepTone(state, invalid)
  const [leading, size, iconStep] = useCSSVariable([
    "--type-base-leading",
    "--density-24",
    "--density-icon-12",
  ])
  const iconSize = parseNumber(iconStep, 12)
  // Centred on the title's first line, whatever the line and mark sizes.
  const offset = (parseNumber(leading, 20) - parseNumber(size, 24)) / 2
  const numberStyle = useMarkOpacity(mark === "number")
  const errorStyle = useMarkOpacity(mark === "error")
  return (
    <View
      data-slot="stepper-indicator"
      data-state={state}
      data-mark={mark}
      data-tone={tone}
      className={cn(
        "cn-stepper-indicator relative shrink-0 items-center justify-center overflow-hidden",
        className
      )}
      style={[{ marginVertical: offset }, style]}
      {...props}
    >
      <StateFill
        isOn={mark === "check"}
        className="cn-stepper-indicator-wash"
      />
      <StateFill
        isOn={state === "current" && mark === "number"}
        className="cn-stepper-indicator-fill"
      />
      <StateFill
        isOn={mark === "error"}
        className="cn-stepper-indicator-error"
      />
      <Animated.View
        style={numberStyle}
        accessible
        accessibilityLabel={status ? `${step}, ${status}` : undefined}
      >
        <TextStyle
          eases
          className={cn(stepperNumberVariants(), stepperNumberTones[tone]())}
        >
          <IconProvider size={iconSize}>
            {renderTextChildren(children ?? step)}
          </IconProvider>
        </TextStyle>
      </Animated.View>
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="cn-stepper-check-frame absolute inset-0 items-center justify-center"
      >
        <StepperCheck isDrawn={mark === "check"} size={iconSize} />
      </View>
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="cn-stepper-error-frame absolute inset-0 items-center justify-center"
        style={errorStyle}
      >
        <StepperErrorMark size={iconSize} />
      </Animated.View>
    </View>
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
  // On a narrow row only the current step keeps its words, and they fade in
  // as the step moves.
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
      className={cn("cn-stepper-content min-w-0 flex-1 flex-col", className)}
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
  const { orientation } = React.useContext(StepperContext)
  const { state, disabled, invalid } = React.useContext(StepperItemContext)
  return (
    <TextStyle eases>
      <Text
        data-slot="stepper-title"
        data-state={state}
        data-tone={getStepTone(disabled ? "upcoming" : state, invalid)}
        // In a row each step owns a column, so words wrap to two lines there.
        numberOfLines={orientation === "horizontal" ? 2 : undefined}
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
  const { orientation } = React.useContext(StepperContext)
  const { invalid } = React.useContext(StepperItemContext)
  return (
    <Text
      data-slot="stepper-description"
      data-invalid={invalid ? "true" : "false"}
      numberOfLines={orientation === "horizontal" ? 2 : undefined}
      className={cn("cn-stepper-description", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

/**
 * Kept so existing steppers still compile: the marks carry the progress now,
 * so it draws nothing.
 */
function StepperSeparator({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  className?: string
}) {
  return (
    <View
      data-slot="stepper-separator"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn("cn-stepper-separator", className)}
      {...props}
    />
  )
}

export {
  Stepper,
  StepperItem,
  StepperTrigger,
  StepperIndicator,
  StepperContent,
  StepperTitle,
  StepperDescription,
  StepperSeparator,
}
