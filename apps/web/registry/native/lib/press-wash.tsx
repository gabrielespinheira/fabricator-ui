import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated, {
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { useMotion, usePressScale } from "@/registry/native/lib/motion"

/**
 * The pressed fill, as a layer under a control's content. An `active:` class can
 * only snap; this eases in and out on the feedback timing, as the website's
 * pressed step does. Render it as the Pressable's first child.
 */
function PressWash({
  press,
  className,
}: {
  press: { progress: SharedValue<number> }
  className?: string
}) {
  const style = useAnimatedStyle(() => ({ opacity: press.progress.value }))
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn("absolute inset-0", className)}
      style={style}
    />
  )
}

type PressScale = ReturnType<typeof usePressScale>
type PressOptions = NonNullable<Parameters<typeof usePressScale>[0]> & {
  /** No scale: a joined control, or one whose group draws the press. */
  isStill?: boolean
  /** Scales down by this share of the control, in place of the theme's press scale. */
  give?: number
}
type PressStyle = ReturnType<typeof usePressStyle>

function usePressStyle(
  press: PressScale,
  isStill: boolean,
  give: number | undefined
) {
  return useAnimatedStyle(() => ({
    transform: [
      {
        scale: isStill
          ? 1
          : give === undefined
            ? press.scale.value
            : 1 - give * press.progress.value,
      },
    ],
  }))
}

/**
 * A control's press, set up by the first touch. The scale and the wash are most
 * of what a control costs to mount, and a screen is full of controls nobody
 * presses. Spread `handlers` on an animated Pressable, give it `style`, and render
 * `<PressEffect press={press} />` as its first child. A control that always
 * moves, or reads the press itself, takes `usePressScale`.
 */
function usePress({ isHeld = false, ...options }: PressOptions = {}) {
  const [startsHeld] = React.useState(isHeld)
  const [isUsed, setIsUsed] = React.useState(isHeld)
  const [style, setStyle] = React.useState<PressStyle>()
  if (isHeld && !isUsed) setIsUsed(true)
  const live = React.useRef<PressScale | null>(null)
  const isDown = React.useRef(false)
  const onPressIn = React.useCallback(() => {
    isDown.current = true
    live.current?.onPressIn()
    setIsUsed(true)
  }, [])
  const onPressOut = React.useCallback(() => {
    isDown.current = false
    live.current?.onPressOut()
  }, [])
  return {
    style,
    onPressIn,
    onPressOut,
    effect: isUsed
      ? { options, isHeld, startsHeld, live, isDown, setStyle }
      : null,
  }
}

/** What a press draws: the scale it hands to `usePress`, and the wash with a `className`. */
function PressEffect({
  press,
  className,
}: {
  press: ReturnType<typeof usePress>
  className?: string
}) {
  return press.effect ? (
    <LivePress {...press.effect} className={className} />
  ) : null
}

function LivePress({
  options: { isStill = false, give, releaseSpring },
  isHeld,
  startsHeld,
  live,
  isDown,
  setStyle,
  className,
}: NonNullable<ReturnType<typeof usePress>["effect"]> & {
  className?: string
}) {
  // It can mount because its popup opened: then the wash eases in from nothing.
  const [isMounted, setIsMounted] = React.useState(false)
  const press = usePressScale({
    isHeld: isMounted ? isHeld : startsHeld,
    releaseSpring,
  })
  const style = usePressStyle(press, isStill, give)
  React.useLayoutEffect(() => setStyle(style), [setStyle, style])
  React.useLayoutEffect(() => {
    live.current = press
  })
  React.useEffect(() => {
    setIsMounted(true)
    // The touch that brought it is still down.
    if (isDown.current) live.current?.onPressIn()
    return () => {
      live.current = null
    }
  }, [isDown, live])
  return className === undefined ? null : (
    <PressWash press={press} className={className} />
  )
}

type StateFillProps = Omit<
  React.ComponentProps<typeof Animated.View>,
  "children"
> & { isOn: boolean }

/**
 * A fill that follows a control's state, as a layer under its content: a class can
 * only snap, and the website eases fills on the feedback timing. Reduce Motion
 * keeps the fade. Render it as the Pressable's first child. Until the state
 * changes it is a plain view, or nothing.
 */
function StateFill({ isOn, className, ...props }: StateFillProps) {
  const [startsOn] = React.useState(isOn)
  const [hasChanged, setHasChanged] = React.useState(false)
  if (isOn !== startsOn && !hasChanged) setHasChanged(true)
  if (hasChanged || isOn !== startsOn) {
    return (
      <MovingFill
        isOn={isOn}
        startsOn={startsOn}
        className={className}
        {...props}
      />
    )
  }
  return isOn ? (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn("absolute inset-0", className)}
      {...(props as React.ComponentProps<typeof View>)}
    />
  ) : null
}

function MovingFill({
  isOn,
  startsOn,
  className,
  ...props
}: StateFillProps & { startsOn: boolean }) {
  const motion = useMotion("feedback")
  const progress = useSharedValue(startsOn ? 1 : 0)
  React.useEffect(() => {
    progress.set(
      withTiming(isOn ? 1 : 0, {
        duration: motion.enterMs,
        easing: motion.feedbackEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [isOn, motion.enterMs, motion.feedbackEasing, progress])
  const style = useAnimatedStyle(() => ({ opacity: progress.value }))
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn("absolute inset-0", className)}
      style={style}
      {...props}
    />
  )
}

export { PressEffect, PressWash, StateFill, usePress }
