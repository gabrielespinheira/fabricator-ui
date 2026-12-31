// Motion by role, never milliseconds: the same tokens as the website, read
// from the theme, so `applyLook` and a scoped speed reach every surface.

import * as React from "react"
import { Animated, Easing as NativeEasing } from "react-native"
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  DEFAULT_MOTION_SPEED,
  getSpringSamples,
  MOTION_SPEED_NAMES,
  MOTION_SPEEDS,
  MOTION_SPRING_NAMES,
  type MotionSpeedName,
  type MotionSpringName,
} from "@/registry/fabricator/motion"
import {
  retimeSpring,
  type SpringConfig,
} from "@/registry/fabricator/shared/lib/spring-model"
import { useReducedMotion } from "@/registry/native/lib/motion-policy"
import {
  getSurfaceFrom,
  getSurfaceOrigin,
  getSurfaceTravel,
  parseBezier,
  parseNumber,
  type SurfaceAlign,
  type SurfaceSide,
} from "@/registry/native/lib/motion-tokens"

// Nevery timing here and in the components says `ReduceMotion.Never`: the policy
// has already answered with no time at all, and Reanimated's own answer is the
// setting as it was when the app launched.

type MotionRole =
  | "feedback"
  | "glide"
  | "move"
  | "theme"
  | "tooltip"
  | "popup"
  | "dialog"
  | "sheet"
  | "disclosure"
  | "bounce"
  | "settle"
  | "toast"
  | "reveal"

// The website's `linear()` spring: the same samples, joined by straight lines.
function createSampledEasing(samples: number[]) {
  const segments = samples.length - 1
  return (progress: number) => {
    "worklet"
    if (progress <= 0) return samples[0]!
    if (progress >= 1) return samples[segments]!
    const position = progress * segments
    const index = Math.floor(position)
    const from = samples[index]!
    return from + (samples[index + 1]! - from) * (position - index)
  }
}

function buildEasings(name: MotionSpeedName) {
  const { easings, bounce, settle } = MOTION_SPEEDS[name]
  return {
    bounceEasing: createSampledEasing(getSpringSamples(bounce)),
    settleEasing: createSampledEasing(getSpringSamples(settle)),
    enterEasing: Easing.bezier(...parseBezier(easings.enter)),
    exitEasing: Easing.bezier(...parseBezier(easings.exit)),
    moveEasing: Easing.bezier(...parseBezier(easings.move)),
    drawerEasing: Easing.bezier(...parseBezier(easings.drawer)),
    themeEasing: Easing.bezier(...parseBezier(easings.theme)),
    feedbackEasing: Easing.bezier(...parseBezier(easings.feedback)),
  }
}

const speedEasings = new Map<MotionSpeedName, ReturnType<typeof buildEasings>>()

// One set per speed: a screen can hold hundreds of controls that read them.
function getEasings(name: MotionSpeedName) {
  const existing = speedEasings.get(name)
  if (existing) return existing
  const built = buildEasings(name)
  speedEasings.set(name, built)
  return built
}

/**
 * A role's timings and curves, scaled and zeroed the way the website does.
 * Reduce Motion is motion off: `isOff` and no time, so a caller's own off path
 * covers both. `isLoaderOff` is for what only says that work is going on (a
 * spinner, an indeterminate bar): still means stuck there, so it stops only
 * when the app itself turns motion off.
 */
function useMotion(role: MotionRole) {
  const [enter, exit, scale, speed] = useCSSVariable([
    `--motion-${role}`,
    `--motion-${role}-exit`,
    "--motion-scale",
    "--motion-speed",
  ])
  const isReduced = useReducedMotion()
  return React.useMemo(() => {
    const appScale = parseNumber(scale, 1)
    const multiplier = isReduced ? 0 : appScale
    const name = MOTION_SPEED_NAMES[parseNumber(speed, 1)]
    return {
      isOff: multiplier === 0,
      isLoaderOff: appScale === 0,
      isReduced,
      enterMs: parseNumber(enter, 0) * multiplier,
      exitMs: parseNumber(exit, 0) * multiplier,
      ...getEasings(name ?? DEFAULT_MOTION_SPEED),
    }
  }, [enter, exit, scale, speed, isReduced])
}

/**
 * The speed's springs, stretched by `--motion-scale`, as Reanimated's
 * `withSpring` takes them (mass 1). Null when motion is off or reduced.
 */
function useMotionSprings() {
  const [scale, speed] = useCSSVariable(["--motion-scale", "--motion-speed"])
  const isReduced = useReducedMotion()
  return React.useMemo(() => {
    const multiplier = isReduced ? 0 : parseNumber(scale, 1)
    const name =
      MOTION_SPEED_NAMES[parseNumber(speed, 1)] ?? DEFAULT_MOTION_SPEED
    const springs =
      multiplier === 0
        ? null
        : (Object.fromEntries(
            MOTION_SPRING_NAMES.map((spring) => [
              spring,
              retimeSpring(MOTION_SPEEDS[name].springs[spring], multiplier),
            ])
          ) as Record<MotionSpringName, SpringConfig>)
    return { isReduced, springs }
  }, [scale, speed, isReduced])
}

type SurfaceFrom = {
  scale?: number
  translateX?: number
  translateY?: number
  /** The side the surface opens on: it grows from the edge beside its trigger. */
  side?: SurfaceSide
  align?: SurfaceAlign
  /** Off for a surface that only slides, as a toast does. */
  hasFade?: boolean
}

/**
 * `entering` and `exiting` for a surface that appears: a fade, plus the zoom
 * and slide its role allows. `origin` goes on the same view as `style`, so a
 * popup grows from its trigger. Undefined when motion is off or reduced.
 */
function useSurfaceAnimation(role: MotionRole, from: SurfaceFrom = {}) {
  const motion = useMotion(role)
  // Only these roles zoom, and only tooltips and popups travel; asking for any
  // other token warns in development.
  const hasScale = role === "tooltip" || role === "popup" || role === "dialog"
  const hasTravel = role === "tooltip" || role === "popup"
  const [scaleToken, travelToken] = useCSSVariable([
    hasScale ? `--motion-${role}-scale` : "--motion-press-scale",
    hasTravel ? `--motion-${role}-travel` : "--motion-press-scale",
  ])
  const scale = from.scale ?? (hasScale ? parseNumber(scaleToken, 1) : 1)
  const travel = getSurfaceTravel(
    from.side,
    hasTravel ? parseNumber(travelToken, 0) : 0
  )
  const translateX = from.translateX ?? travel.translateX
  const translateY = from.translateY ?? travel.translateY
  const hasFade = from.hasFade ?? true
  const transformOrigin = getSurfaceOrigin(from.side, from.align)
  return React.useMemo(() => {
    const origin = { transformOrigin }
    if (motion.isOff) return { entering: undefined, exiting: undefined, origin }
    const start = getSurfaceFrom({ scale, translateX, translateY, hasFade })
    const enter = {
      duration: motion.enterMs,
      easing: motion.enterEasing,
      reduceMotion: ReduceMotion.Never,
    }
    const exit = {
      duration: motion.exitMs,
      easing: motion.exitEasing,
      reduceMotion: ReduceMotion.Never,
    }
    return {
      origin,
      entering: () => {
        "worklet"
        return {
          initialValues: {
            opacity: start.opacity,
            transform: [
              { translateX: start.translateX },
              { translateY: start.translateY },
              { scale: start.scale },
            ],
          },
          animations: {
            opacity: withTiming(1, enter),
            transform: [
              { translateX: withTiming(0, enter) },
              { translateY: withTiming(0, enter) },
              { scale: withTiming(1, enter) },
            ],
          },
        }
      },
      exiting: () => {
        "worklet"
        return {
          initialValues: {
            opacity: 1,
            transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }],
          },
          animations: {
            opacity: withTiming(start.opacity, exit),
            transform: [
              { translateX: withTiming(start.translateX, exit) },
              { translateY: withTiming(start.translateY, exit) },
              { scale: withTiming(start.scale, exit) },
            ],
          },
        }
      },
    }
  }, [hasFade, motion, scale, transformOrigin, translateX, translateY])
}

/**
 * The press: a scale and a pressed wash while held, on the feedback timing, one
 * duration both ways as on the website. A touch has no hover to ease into it, so
 * `progress` also fades the pressed fill out on release (see PressWash), where a
 * class could only snap. `isHeld` keeps the wash on while the control's popup is
 * open, as the website's `aria-expanded` step does.
 */
const PRESS_MOTION_TOKENS = [
  "--motion-feedback",
  "--motion-scale",
  "--motion-speed",
  "--motion-press-scale",
]

function usePressScale({
  isHeld = false,
  releaseSpring,
}: {
  isHeld?: boolean
  /** Letting go springs back on this spring instead of the feedback timing. */
  releaseSpring?: MotionSpringName
} = {}) {
  const [enter, scaleToken, speed, pressToken] =
    useCSSVariable(PRESS_MOTION_TOKENS)
  const isReduced = useReducedMotion()
  const multiplier = isReduced ? 0 : parseNumber(scaleToken, 1)
  const name = MOTION_SPEED_NAMES[parseNumber(speed, 1)] ?? DEFAULT_MOTION_SPEED
  const easing = getEasings(name).feedbackEasing
  const duration = parseNumber(enter, 0) * multiplier
  const release = React.useMemo(
    () =>
      releaseSpring && multiplier !== 0
        ? retimeSpring(MOTION_SPEEDS[name].springs[releaseSpring], multiplier)
        : null,
    [multiplier, name, releaseSpring]
  )
  const scale = useSharedValue(1)
  const progress = useSharedValue(isHeld ? 1 : 0)
  const target = multiplier === 0 ? 1 : parseNumber(pressToken, 1)
  const config = React.useMemo(
    () => ({
      duration,
      easing,
      reduceMotion: ReduceMotion.Never,
    }),
    [duration, easing]
  )
  const previous = React.useRef({ config, isHeld })
  React.useEffect(() => {
    if (
      previous.current.config === config &&
      previous.current.isHeld === isHeld
    )
      return
    previous.current = { config, isHeld }
    progress.set(withTiming(isHeld ? 1 : 0, config))
  }, [config, isHeld, progress])
  const onPressIn = React.useCallback(() => {
    scale.set(withTiming(target, config))
    progress.set(withTiming(1, config))
  }, [config, progress, scale, target])
  const onPressOut = React.useCallback(() => {
    if (release && !isHeld) {
      scale.set(withSpring(1, { ...release, mass: 1 }))
      progress.set(withSpring(0, { ...release, mass: 1 }))
      return
    }
    scale.set(withTiming(1, config))
    progress.set(withTiming(isHeld ? 1 : 0, config))
  }, [config, isHeld, progress, release, scale])
  return { scale, progress, onPressIn, onPressOut }
}

const linear = NativeEasing.linear

/**
 * A clock for what moves for as long as it's on screen, a spinner or a
 * placeholder's pulse: 0 to 1, over and over, to `interpolate` on React
 * Native's own `Animated.View`. It runs on the native driver, which leaves the
 * layout tree alone. A Reanimated loop commits that tree on every frame, and
 * every list on the screen is measured again with it.
 */
function useNativeLoop({
  duration,
  isRunning,
  easing = linear,
  alternates = false,
}: {
  /** One run, or one way when it alternates. */
  duration: number
  isRunning: boolean
  /** From a constant: a new function each render starts the loop again. */
  easing?: (value: number) => number
  /** Runs back to 0 instead of starting over. */
  alternates?: boolean
}) {
  const [clock] = React.useState(() => new Animated.Value(0))
  React.useEffect(() => {
    if (!isRunning || duration <= 0) return
    const run = (toValue: number) =>
      Animated.timing(clock, {
        toValue,
        duration,
        easing,
        // Anything waiting for interactions to end would wait forever.
        isInteraction: false,
        useNativeDriver: true,
      })
    const loop = Animated.loop(
      alternates ? Animated.sequence([run(1), run(0)]) : run(1)
    )
    loop.start()
    return () => {
      loop.stop()
      clock.setValue(0)
    }
  }, [alternates, clock, duration, easing, isRunning])
  return clock
}

export {
  useMotion,
  useMotionSprings,
  useNativeLoop,
  usePressScale,
  useSurfaceAnimation,
  type MotionRole,
}
