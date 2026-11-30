import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import Svg, { Circle, Path } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getPasswordScore,
  PASSWORD_SCORE_LABELS,
} from "@/registry/fabricator/shared/lib/password-strength-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text } from "@/registry/native/ui/text"

// Password Strength: four bars under a password field that fill one after
// another as the password gets stronger, turning from the destructive role to
// success, with a word that says how strong it is. The score comes from length
// and the kinds of character used (password-strength-model). Put it under the
// field, in the same Field. PasswordToggle shows and hides the password: its
// eye draws a slash across itself while the text is hidden.

const BARS = [1, 2, 3, 4] as const

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const AnimatedPath = Animated.createAnimatedComponent(Path)

/** One bar: its fill grows from the start edge on the soft spring. */
function PasswordStrengthBar({
  index,
  score,
}: {
  index: number
  score: number
}) {
  const isFilled = index + 1 <= score
  const { springs } = useMotionSprings()
  const stagger = parseNumber(useCSSVariable("--motion-stagger"), 0)
  const fill = useSharedValue(isFilled ? 1 : 0)
  React.useEffect(() => {
    const target = isFilled ? 1 : 0
    if (!springs) {
      fill.set(target)
      return
    }
    // Filling waits for the bars before it; emptying runs at once.
    const spring = withSpring(target, { ...springs.soft, mass: 1 })
    fill.set(isFilled ? withDelay(index * stagger, spring) : spring)
  }, [fill, index, isFilled, springs, stagger])
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(fill.value, 0) }],
  }))
  return (
    <View
      data-slot="password-strength-bar"
      data-filled={isFilled}
      className="cn-password-strength-bar relative flex-1 overflow-hidden"
    >
      <Animated.View
        data-score={String(score)}
        className="cn-password-strength-bar-fill absolute inset-0"
        style={[{ transformOrigin: "left" }, fillStyle]}
      />
    </View>
  )
}

/** A new word rises in on the fade spring. */
function PasswordStrengthWord({
  score,
  children,
}: {
  score: number
  children: string
}) {
  const { springs, isReduced } = useMotionSprings()
  const shown = useSharedValue(springs ? 0 : 1)
  React.useEffect(() => {
    if (springs) shown.set(withSpring(1, { ...springs.fade, mass: 1 }))
  }, [shown, springs])
  const rise = isReduced ? 0 : 4
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(shown.value, 1),
    transform: [{ translateY: (1 - shown.value) * rise }],
  }))
  return (
    <Animated.View style={style}>
      <Text
        data-score={String(score)}
        className="cn-password-strength-word cn-password-strength-label-text"
      >
        {children}
      </Text>
    </Animated.View>
  )
}

function PasswordStrength({
  value,
  labels = PASSWORD_SCORE_LABELS,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  className?: string
  /** The password as typed. */
  value: string
  /** The word for each score, from nothing typed to strong. */
  labels?: readonly [string, string, string, string, string]
}) {
  const score = getPasswordScore(value)
  const word = labels[score]
  return (
    <View
      data-slot="password-strength"
      data-score={String(score)}
      className={cn("cn-password-strength flex-col", className)}
      {...props}
    >
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="cn-password-strength-bars flex-row"
      >
        {BARS.map((bar) => (
          <PasswordStrengthBar key={bar} index={bar - 1} score={score} />
        ))}
      </View>
      <View
        data-slot="password-strength-label"
        data-score={String(score)}
        accessible={score > 0}
        accessibilityLabel={
          score > 0 ? `Password strength: ${word}` : undefined
        }
        accessibilityLiveRegion="polite"
        className="cn-password-strength-label"
      >
        {score > 0 ? (
          <PasswordStrengthWord key={score} score={score}>
            {word}
          </PasswordStrengthWord>
        ) : null}
      </View>
    </View>
  )
}

// Resolved for each stroke's colour: an SVG part takes no class.
const passwordToggleEyeVariants = cva("cn-password-toggle-eye")
const passwordTogglePupilVariants = cva("cn-password-toggle-pupil")
const passwordToggleSlashVariants = cva("cn-password-toggle-slash")

const PUPIL_RADIUS = 3
// The slash runs corner to corner of the 15 × 15 box it crosses.
const SLASH_LENGTH = Math.hypot(15, 15)

function getStrokeColor(color: unknown) {
  return typeof color === "string" ? color : undefined
}

/** Shows or hides a password field's text. Put it in the field's end addon. */
function PasswordToggle({
  visible,
  onVisibleChange,
  className,
  onPressIn,
  onPressOut,
  ...props
}: Omit<
  React.ComponentProps<typeof Pressable>,
  "onPress" | "children" | "className"
> & {
  className?: string
  /** Whether the password shows as text. */
  visible: boolean
  onVisibleChange: (visible: boolean) => void
}) {
  const feedback = useFeedback()
  const [isPressed, setIsPressed] = React.useState(false)
  const [size, stroke, height] = useCSSVariable([
    "--density-icon-16",
    "--density-icon-stroke-16",
    "--density-24",
  ])
  const iconSize = parseNumber(size, 16)
  const strokeWidth = parseNumber(stroke, 1.75)
  // Muted until pressed, as the website's is until hovered.
  const pressed = isPressed ? "text-foreground" : undefined
  const eye = useResolveClassNames(cn(passwordToggleEyeVariants(), pressed))
  const pupil = useResolveClassNames(cn(passwordTogglePupilVariants(), pressed))
  const slashClass = useResolveClassNames(
    cn(passwordToggleSlashVariants(), pressed)
  )

  // Hidden, the pupil shrinks to half on the pop spring; shown, it opens back
  // with a small bounce. The slash draws while hidden and retracts from its
  // end as the text shows.
  const { springs } = useMotionSprings()
  const move = useMotion("move")
  const open = useSharedValue(visible ? 1 : 0)
  const slash = useSharedValue(visible ? 1 : 0)
  React.useEffect(() => {
    const target = visible ? 1 : 0
    open.set(springs ? withSpring(target, { ...springs.pop, mass: 1 }) : target)
    slash.set(
      springs
        ? withTiming(target, {
            duration: move.enterMs,
            easing: move.enterEasing,
          })
        : target
    )
  }, [move.enterEasing, move.enterMs, open, slash, springs, visible])
  const pupilProps = useAnimatedProps(() => ({
    r: PUPIL_RADIUS * (0.5 + 0.5 * open.value),
  }))
  const slashProps = useAnimatedProps(() => ({
    strokeDashoffset: SLASH_LENGTH * slash.value,
  }))

  return (
    <Pressable
      data-slot="password-toggle"
      data-visible={visible}
      role="button"
      accessibilityLabel={visible ? "Hide password" : "Show password"}
      aria-pressed={visible}
      accessibilityState={{ selected: visible }}
      hitSlop={getTouchSlop(parseNumber(height, 24))}
      className={cn(
        "cn-password-toggle shrink-0 items-center justify-center",
        className
      )}
      onPress={() => {
        feedback(visible ? "toggle-off" : "toggle-on")
        onVisibleChange(!visible)
      }}
      onPressIn={(event) => {
        setIsPressed(true)
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        setIsPressed(false)
        onPressOut?.(event)
      }}
      {...props}
    >
      <Svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke={getStrokeColor(eye.color)}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <AnimatedCircle
          cx={12}
          cy={12}
          stroke={getStrokeColor(pupil.color)}
          animatedProps={pupilProps}
        />
        <AnimatedPath
          d="M4.5 4.5l15 15"
          stroke={getStrokeColor(slashClass.color)}
          strokeDasharray={[SLASH_LENGTH, SLASH_LENGTH * 2]}
          animatedProps={slashProps}
        />
      </Svg>
    </Pressable>
  )
}

export { PasswordStrength, PasswordToggle }
