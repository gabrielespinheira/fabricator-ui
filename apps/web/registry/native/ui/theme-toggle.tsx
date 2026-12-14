import * as React from "react"
import { MoonIcon, SunIcon } from "@fabricator-ui/icons-react-native"
import { Portal } from "@rn-primitives/portal"
import { cn } from "cn"
import { BlurTargetView, BlurView } from "expo-blur"
import { StyleSheet, useWindowDimensions, View } from "react-native"
import Animated, {
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { ScopedTheme, useCSSVariable } from "uniwind"

import {
  getThemeToggleGeometry,
  getThemeTogglePath,
  getThemeToggleTransition,
  type ThemeToggleGeometry,
  type ThemeToggleStart,
  type ThemeToggleTheme,
  type ThemeToggleTransition,
  type ThemeToggleVariant,
} from "@/registry/fabricator/shared/lib/theme-toggle-model"
import { useMotion } from "@/registry/native/lib/motion"
import { Button } from "@/registry/native/ui/button"

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView)
const AnimatedPath = Animated.createAnimatedComponent(Path)

type ThemeToggleOptions = {
  theme: ThemeToggleTheme | undefined
  onThemeChange: (theme: ThemeToggleTheme) => void
  /** The reveal's shape. Defaults to a circle from the pressed button. */
  transition?: ThemeToggleTransition
  /** Blurs the screen while the new theme sweeps over it. */
  blur?: boolean
  /** The older name for `transition`; `circle-blur` also turns `blur` on. */
  variant?: ThemeToggleVariant
  start?: ThemeToggleStart
}

type ThemeToggleRevealState = {
  id: number
  next: ThemeToggleTheme
  geometry: ThemeToggleGeometry
  isFade: boolean
  blur: boolean
}

/**
 * React Native can't snapshot the screen, so the reveal paints the next
 * theme's background in the transition's shape over the old screen, switches
 * the app's theme once it covers everything, then fades away.
 */
function useThemeToggle({
  theme,
  onThemeChange,
  transition,
  blur,
  variant,
  start = "trigger",
}: ThemeToggleOptions) {
  const latest = React.useRef(theme)
  const motion = useMotion("theme")
  const window = useWindowDimensions()
  const [reveal, setReveal] = React.useState<ThemeToggleRevealState>()
  React.useEffect(() => {
    latest.current = theme
  }, [theme])
  const toggle = (trigger?: React.ComponentRef<typeof View> | null) => {
    if (latest.current === undefined) return
    const next = latest.current === "dark" ? "light" : "dark"
    latest.current = next
    const resolved = getThemeToggleTransition({ transition, variant, blur })
    if (
      resolved.transition === "none" ||
      motion.isOff ||
      motion.isReduced ||
      !(motion.enterMs > 0)
    ) {
      setReveal(undefined)
      onThemeChange(next)
      return
    }
    const begin = (rectangle?: {
      left: number
      top: number
      width: number
      height: number
    }) =>
      setReveal((current) => ({
        id: (current?.id ?? 0) + 1,
        next,
        geometry: getThemeToggleGeometry(
          resolved.transition,
          start,
          window.width,
          window.height,
          rectangle
        ),
        isFade: resolved.transition === "fade",
        blur: resolved.blur,
      }))
    if (!trigger || start !== "trigger") {
      begin()
      return
    }
    trigger.measureInWindow((left, top, width, height) =>
      begin({ left, top, width, height })
    )
  }
  const revealElement = reveal && (
    <ThemeToggleReveal
      key={reveal.id}
      reveal={reveal}
      onCovered={() => onThemeChange(reveal.next)}
      onDone={() =>
        setReveal((current) =>
          current?.id === reveal.id ? undefined : current
        )
      }
    />
  )
  return {
    isDark: theme === "dark",
    mounted: true,
    toggle,
    reveal: revealElement,
  }
}

function ThemeToggleRevealFill({
  geometry,
  progress,
  isFade,
}: {
  geometry: ThemeToggleGeometry
  progress: { value: number }
  isFade: boolean
}) {
  // Read inside ScopedTheme, so it is the next theme's colour.
  const background = useCSSVariable("--background")
  const window = useWindowDimensions()
  const animatedProps = useAnimatedProps(() => ({
    d: getThemeTogglePath(geometry, isFade ? 1 : progress.value),
  }))
  const style = useAnimatedStyle(() => ({
    opacity: isFade ? progress.value : 1,
  }))
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={window.width} height={window.height}>
        <AnimatedPath
          d={getThemeTogglePath(geometry, 0)}
          animatedProps={animatedProps}
          fill={typeof background === "string" ? background : undefined}
        />
      </Svg>
    </Animated.View>
  )
}

function ThemeToggleReveal({
  reveal,
  onCovered,
  onDone,
}: {
  reveal: ThemeToggleRevealState
  onCovered: () => void
  onDone: () => void
}) {
  const name = React.useId()
  const theme = useMotion("theme")
  const move = useMotion("move")
  const progress = useSharedValue(0)
  const opacity = useSharedValue(1)
  const latest = React.useRef({ onCovered, onDone })
  React.useEffect(() => {
    latest.current = { onCovered, onDone }
  })
  React.useEffect(() => {
    const covered = () => latest.current.onCovered()
    const done = () => latest.current.onDone()
    progress.set(
      withTiming(
        1,
        { duration: theme.enterMs, easing: theme.themeEasing },
        (finished) => {
          if (!finished) return
          runOnJS(covered)()
          opacity.set(
            withTiming(
              0,
              { duration: move.exitMs, easing: move.exitEasing },
              (faded) => {
                if (faded) runOnJS(done)()
              }
            )
          )
        }
      )
    )
    // One run per reveal: a new press mounts a new reveal under a new key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }))
  // iOS draws a blur view at partial opacity wrongly, so the blur grows instead.
  const blurProps = useAnimatedProps(() => ({
    intensity: Math.min(1, progress.value * 1.5) * 32,
  }))
  return (
    <Portal name={name}>
      <Animated.View
        data-slot="theme-toggle-reveal"
        pointerEvents="none"
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, style]}
      >
        {reveal.blur ? (
          <AnimatedBlurView
            intensity={0}
            animatedProps={blurProps}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <ScopedTheme theme={reveal.next}>
          <ThemeToggleRevealFill
            geometry={reveal.geometry}
            progress={progress}
            isFade={reveal.isFade}
          />
        </ScopedTheme>
      </Animated.View>
    </Portal>
  )
}

type ThemeToggleProps = Omit<
  React.ComponentProps<typeof Button>,
  "variant" | "children"
> &
  ThemeToggleOptions & {
    disabled?: boolean
    buttonVariant?: React.ComponentProps<typeof Button>["variant"]
    labels?: { switchToLight?: string; switchToDark?: string }
  }

function ThemeToggle({
  theme,
  onThemeChange,
  transition,
  blur,
  variant,
  start = "trigger",
  buttonVariant = "ghost",
  size = "icon",
  labels,
  className,
  disabled,
  onPress,
  ...props
}: ThemeToggleProps) {
  const { isDark, mounted, toggle, reveal } = useThemeToggle({
    theme,
    onThemeChange,
    transition,
    blur,
    variant,
    start,
  })
  const iconRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const blurTarget = React.useRef<React.ComponentRef<typeof View>>(null)
  const motion = useMotion("move")
  const progress = useSharedValue(isDark ? 1 : 0)
  React.useEffect(() => {
    progress.set(
      withTiming(isDark ? 1 : 0, {
        duration: motion.isOff || motion.isReduced ? 0 : motion.enterMs,
        easing: motion.enterEasing,
      })
    )
  }, [isDark, motion, progress])
  const sunStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { rotate: `${progress.value * 90}deg` },
      { scale: 1 - progress.value * 0.5 },
    ],
  }))
  const blurStyle = useAnimatedStyle(() => ({
    opacity: Math.sin(progress.value * Math.PI),
  }))
  const moonStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { rotate: `${(progress.value - 1) * 90}deg` },
      { scale: 0.5 + progress.value * 0.5 },
    ],
  }))
  return (
    <>
      {reveal}
      <Button
        {...props}
        data-slot="theme-toggle"
        data-theme={isDark ? "dark" : "light"}
        data-ready={mounted && theme !== undefined}
        variant={buttonVariant}
        size={size}
        disabled={disabled || theme === undefined}
        accessibilityLabel={
          props.accessibilityLabel ??
          props["aria-label"] ??
          (isDark
            ? (labels?.switchToLight ?? "Switch to light theme")
            : (labels?.switchToDark ?? "Switch to dark theme"))
        }
        data-sound="tick"
        className={cn(className)}
        onPress={(event) => {
          onPress?.(event)
          if (event.isDefaultPrevented() || disabled) return
          toggle(iconRef.current)
        }}
      >
        <View
          ref={iconRef}
          data-slot="theme-toggle-icon"
          aria-hidden
          className="cn-theme-toggle-icon relative items-center justify-center"
          style={{ opacity: theme === undefined ? 0 : 1 }}
        >
          <BlurTargetView
            ref={blurTarget}
            style={[
              StyleSheet.absoluteFill,
              { alignItems: "center", justifyContent: "center" },
            ]}
          >
            <Animated.View
              data-slot="theme-toggle-sun"
              className="cn-theme-toggle-sun absolute"
              style={sunStyle}
            >
              <SunIcon />
            </Animated.View>
            <Animated.View
              data-slot="theme-toggle-moon"
              className="cn-theme-toggle-moon absolute"
              style={moonStyle}
            >
              <MoonIcon />
            </Animated.View>
          </BlurTargetView>
          <AnimatedBlurView
            data-slot="theme-toggle-blur"
            pointerEvents="none"
            blurTarget={blurTarget}
            blurMethod="dimezisBlurView"
            intensity={20}
            style={[StyleSheet.absoluteFill, blurStyle]}
          />
        </View>
      </Button>
    </>
  )
}

export {
  ThemeToggle,
  useThemeToggle,
  type ThemeToggleOptions,
  type ThemeToggleProps,
  type ThemeToggleStart,
  type ThemeToggleTheme,
  type ThemeToggleTransition,
  type ThemeToggleVariant,
}
