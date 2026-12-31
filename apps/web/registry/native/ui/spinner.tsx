import * as React from "react"
import { createIcon, type IconProps } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Animated, View } from "react-native"
import Svg, { Polygon } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getSpinnerDots,
  getSpinnerDuration,
  getSpinnerMotion,
  getSpinnerOpacity,
  getSpinnerPolygonPoints,
  getSpinnerStroke,
  getSpinnerTimeline,
  SPINNER_ARC,
  SPINNER_DETAIL_SIZE,
  SPINNER_VALUES,
  type SpinnerFrame,
  type SpinnerMotion,
  type SpinnerVariant,
} from "@/registry/fabricator/shared/lib/spinner-model"
import { useMotion, useNativeLoop } from "@/registry/native/lib/motion"
import { TextClassContext } from "@/registry/native/ui/text"

const spinnerVariants = cva("cn-spinner")

const RingIcon = createIcon({
  name: "spinner-ring",
  node: [
    ["circle", { cx: "12", cy: "12", r: "9", opacity: "0.22" }],
    ["path", { d: SPINNER_ARC }],
  ],
})

type SpinnerProps = IconProps & {
  className?: string
  variant?: SpinnerVariant
  speed?: number
  animated?: boolean
}

type DotProps = {
  dot: ReturnType<typeof getSpinnerDots>[number]
  variant: SpinnerVariant
  motion: SpinnerMotion
  clock: Animated.Value
  dimension: number
  color: string | undefined
  isAnimated: boolean
}

function getDotStyle({
  dot,
  motion,
  clock,
  dimension,
}: Pick<DotProps, "dot" | "motion" | "clock" | "dimension">) {
  const frames = getSpinnerTimeline(motion, dot.phase)
  const inputRange = frames.map((state) => state.at)
  // What a pattern holds still stays a plain number, off the driver.
  const isMoving = (key: Exclude<keyof SpinnerFrame, "at">) =>
    motion.some((state) => state[key] !== motion[0][key])
  const track = (key: Exclude<keyof SpinnerFrame, "at">, factor = 1) =>
    isMoving(key)
      ? clock.interpolate({
          inputRange,
          outputRange: frames.map((state) => state[key] * factor),
        })
      : motion[0][key] * factor
  return {
    opacity: track("opacity", dot.opacity),
    transform: [
      { translateX: track("translateX", (dot.travelX * dimension) / 24) },
      { translateY: track("translateY", (dot.travelY * dimension) / 24) },
      {
        rotate: isMoving("rotation")
          ? clock.interpolate({
              inputRange,
              outputRange: frames.map((state) => `${state.rotation}deg`),
            })
          : `${motion[0].rotation}deg`,
      },
      { scaleX: track("scaleX") },
      { scaleY: track("scaleY") },
    ],
  }
}

function SpinnerDot({
  dot,
  variant,
  motion,
  clock,
  dimension,
  color,
  isAnimated,
}: DotProps) {
  const style = React.useMemo(
    () =>
      isAnimated
        ? getDotStyle({ dot, motion, clock, dimension })
        : { opacity: dot.opacity * getSpinnerOpacity(dot) },
    [clock, dimension, dot, isAnimated, motion]
  )
  const width = (dimension * dot.width) / 24
  const height = (dimension * dot.height) / 24
  return (
    <Animated.View
      data-slot="spinner-dot"
      style={[
        {
          position: "absolute",
          // All four tiles turn about the centre of the spinner.
          transformOrigin:
            variant === "quad-swap"
              ? [
                  width / 2 + ((12 - dot.x) * dimension) / 24,
                  height / 2 + ((12 - dot.y) * dimension) / 24,
                  0,
                ]
              : undefined,
          left: (dot.x / 24) * dimension - width / 2,
          top: (dot.y / 24) * dimension - height / 2,
          width,
          height,
          borderRadius:
            dot.shape === "circle" || variant === "equalizer"
              ? width / 2
              : (dimension * 0.8) / 24,
          backgroundColor:
            dot.shape === "triangle" || dot.shape === "hexagon"
              ? undefined
              : color,
        },
        style,
      ]}
    >
      {dot.shape === "triangle" || dot.shape === "hexagon" ? (
        <Svg
          width={width}
          height={height}
          viewBox={`0 0 ${dot.width} ${dot.height}`}
        >
          <Polygon
            points={getSpinnerPolygonPoints(dot.shape, dot.width, dot.height)}
            fill={color}
          />
        </Svg>
      ) : null}
    </Animated.View>
  )
}

function Spinner({
  className,
  size,
  color,
  variant,
  speed = 1,
  animated = true,
  "aria-label": ariaLabel = "Loading",
  "aria-hidden": ariaHidden,
  ...props
}: SpinnerProps) {
  const inherited = React.use(TextClassContext)
  const classes = cn(spinnerVariants(), "text-foreground", inherited, className)
  const resolved = useResolveClassNames(classes)
  const dimension =
    size ?? (typeof resolved.width === "number" ? resolved.width : 16)
  const dotColor =
    color ?? (typeof resolved.color === "string" ? resolved.color : undefined)
  const storedVariant = useCSSVariable("--spinner-variant")
  const selected =
    variant ?? SPINNER_VALUES[Number(storedVariant ?? 0)] ?? "orbit"
  const { isLoaderOff } = useMotion("move")
  const isAnimated = animated && !isLoaderOff
  const clock = useNativeLoop({
    duration: getSpinnerDuration(speed),
    isRunning: isAnimated,
  })
  const ringStyle = React.useMemo(
    () => ({
      transform: [
        {
          rotate: clock.interpolate({
            inputRange: [0, 1],
            outputRange: ["0deg", "360deg"],
          }),
        },
      ],
    }),
    [clock]
  )
  const motion = selected === "ring" ? null : getSpinnerMotion(selected)
  const compact = dimension < SPINNER_DETAIL_SIZE
  const dots = React.useMemo(
    () => (selected === "ring" ? [] : getSpinnerDots(selected, compact)),
    [selected, compact]
  )
  return (
    <View
      data-slot="spinner"
      data-animated={isAnimated}
      role="status"
      accessible
      aria-label={ariaLabel}
      aria-hidden={ariaHidden}
      className={classes}
      style={{ width: dimension, height: dimension }}
    >
      <Animated.View
        data-slot="spinner-pattern"
        data-variant={selected}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          { width: dimension, height: dimension },
          selected === "ring" ? ringStyle : undefined,
        ]}
      >
        {selected === "ring" ? (
          <RingIcon
            strokeWidth={getSpinnerStroke(compact)}
            size={dimension}
            color={dotColor}
            {...props}
          />
        ) : (
          motion &&
          dots.map((dot) => (
            <SpinnerDot
              key={`${dot.x},${dot.y},${dot.phase}`}
              variant={selected}
              dot={dot}
              motion={motion}
              clock={clock}
              dimension={dimension}
              color={dotColor}
              isAnimated={isAnimated}
            />
          ))
        )}
      </Animated.View>
    </View>
  )
}

export { Spinner, type SpinnerProps, type SpinnerVariant }
