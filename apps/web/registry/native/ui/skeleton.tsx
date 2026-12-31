import * as React from "react"
import { cn } from "cn"
import { Animated, Easing as NativeEasing } from "react-native"
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated"

import { useMotion, useNativeLoop } from "@/registry/native/lib/motion"

// The website's animate-pulse: 2s there and back at every speed, on its own curve.
const PULSE_MS = 1000
const PULSE_CURVE = [0.4, 0, 0.6, 1] as const
const PULSE_EASING = Easing.bezier(...PULSE_CURVE)
const NATIVE_PULSE_EASING = NativeEasing.bezier(...PULSE_CURVE)
const PULSE_LOW = 0.5

/**
 * The website's `animate-pulse` and `shimmer` as an animated opacity. React
 * Native can't sweep a gradient through text without a mask, so both pulse. It's
 * decoration, so it holds still when motion is off or reduced, as on the website.
 */
function usePulse(isActive = true) {
  const opacity = useSharedValue(1)
  const { isOff } = useMotion("reveal")
  const isPulsing = isActive && !isOff
  React.useEffect(() => {
    if (!isPulsing) return
    opacity.value = withRepeat(
      withTiming(PULSE_LOW, {
        duration: PULSE_MS,
        easing: PULSE_EASING,
        reduceMotion: ReduceMotion.Never,
      }),
      -1,
      true,
      undefined,
      ReduceMotion.Never
    )
    return () => {
      cancelAnimation(opacity)
      opacity.value = 1
    }
  }, [isPulsing, opacity])
  return useAnimatedStyle(() => ({ opacity: opacity.value }))
}

function Skeleton({
  className,
  style,
  ...props
}: React.ComponentProps<typeof Animated.View>) {
  const { isOff } = useMotion("reveal")
  // A page of placeholders waits as long as the network does, so the pulse
  // stays off the layout tree.
  const pulse = useNativeLoop({
    duration: PULSE_MS,
    easing: NATIVE_PULSE_EASING,
    alternates: true,
    isRunning: !isOff,
  })
  const opacity = React.useMemo(
    () =>
      pulse.interpolate({ inputRange: [0, 1], outputRange: [1, PULSE_LOW] }),
    [pulse]
  )
  return (
    <Animated.View
      // Hidden from assistive tech, as on the web: the loading region names
      // the wait, not each placeholder.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      data-slot="skeleton"
      className={cn("cn-skeleton", className)}
      style={[{ opacity }, style]}
      {...props}
    />
  )
}

export { Skeleton, usePulse }
