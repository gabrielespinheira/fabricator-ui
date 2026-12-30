// The two motions of the flow, on the move timing: what arrives fades in, from
// the side it comes from when it has one, and a colour eases to the next.
import * as React from "react"
import Animated, { Keyframe, ReduceMotion } from "react-native-reanimated"

import { useMotion } from "@/registry/native/lib/motion"

type AnimatedViewProps = React.ComponentProps<typeof Animated.View>

export function OnboardingArrival({
  from = 0,
  ...props
}: AnimatedViewProps & {
  /** How far off it starts: positive from the right, negative from the left. */
  from?: number
}) {
  const { isOff, enterMs, moveEasing } = useMotion("move")
  const entering = React.useMemo(
    () =>
      isOff
        ? undefined
        : new Keyframe({
            0: { opacity: 0, transform: [{ translateX: from }] },
            100: {
              opacity: 1,
              transform: [{ translateX: 0 }],
              easing: moveEasing,
            },
          })
            .duration(enterMs)
            .reduceMotion(ReduceMotion.Never),
    [enterMs, from, isOff, moveEasing]
  )
  return <Animated.View entering={entering} {...props} />
}

export function OnboardingFill({
  color,
  style,
  ...props
}: AnimatedViewProps & { color: string }) {
  const { enterMs } = useMotion("move")
  return (
    <Animated.View
      style={[
        {
          backgroundColor: color,
          transitionProperty: "backgroundColor",
          transitionDuration: enterMs,
          transitionTimingFunction: "ease-in-out",
        },
        style,
      ]}
      {...props}
    />
  )
}
