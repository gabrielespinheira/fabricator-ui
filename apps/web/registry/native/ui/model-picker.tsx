import * as React from "react"
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  IconProvider,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { LinearGradient } from "expo-linear-gradient"
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getEffortEnergy,
  getEffortHueShift,
  getEffortIndexAtPoint,
  getEffortKeyIndex,
  getEffortOffset,
  getEffortState,
} from "@/registry/fabricator/shared/lib/model-picker-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  shiftHue,
  toEffortFill,
} from "@/registry/native/lib/model-picker-color"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  PressEffect,
  StateFill,
  usePress,
} from "@/registry/native/lib/press-wash"
import { getNotchPitch } from "@/registry/native/lib/slider-model"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// The model switcher's panel: an effort slider for the model in use, Auto and
// other routing tiles, and the models grouped by provider. It is the content of
// a Popover of your own, as on the website. A finger takes the pointer's place:
// rows and tiles light while pressed, and the effort slider takes a tap or a
// drag along its rail.

// The website's `max-h-[min(32rem,60dvh)]`.
const PANEL_MAX_HEIGHT = 512
const PANEL_VIEW_SHARE = 0.6

// A vertical scroll over the effort rail stays a scroll.
const ACTIVE_OFFSET = 8
const FAIL_OFFSET = 12
// The 24pt rail keeps a finger-sized target. Not with the gesture's hitSlop: on
// iOS a touch outside the view's bounds never reaches its recognizer.
const MIN_TARGET = 44
// The thumb under a finger, as the website's `active:scale-95`.
const THUMB_HELD_SCALE = 0.95

// The website's `size-3` for icons among a row's facts, which doesn't follow
// the density there either.
const META_ICON_SIZE = 12

const EFFORT_ACTIONS = [{ name: "increment" }, { name: "decrement" }]

// Each energy's loop, in reveal timings, as the website's
// --model-picker-effort-pace: the sheen's, then the trigger meter's ripple.
const EFFORT_PACE = [0, 4, 2.6, 1.7] as const
const METER_PACE = [0, 0, 3, 1.8] as const
// The glow breathes between two opacities, wider at the top level.
const GLOW_OPACITY = [
  [0, 0],
  [0, 0],
  [0.2, 0.5],
  [0.45, 0.9],
] as const
const GLOW_RADIUS = [0, 0, 8, 10] as const
// The halo pulses every two reveal timings; a spark crosses the fill in 1.6.
const HALO_PACE = 2
const SPARK_PACE = 1.6
// Where each spark runs along the fill, from its top, and its bright tail.
const SPARK_HEIGHTS = ["35%", "62%", "45%", "70%", "28%"] as const
const SPARK_COLORS = ["rgba(255,255,255,0)", "rgba(255,255,255,0.9)"] as const
// A bright band across the fill, as the website's linear gradient.
const SHEEN_COLORS = [
  "rgba(255,255,255,0)",
  "rgba(255,255,255,0.45)",
  "rgba(255,255,255,0)",
] as const
const SHEEN_LOCATIONS = [0.25, 0.5, 0.75] as const

/**
 * The effort's colours: the fill and the level's name turned from the info
 * role, or the neutral fill before a level is chosen.
 */
function useEffortTint(shift: number, isChosen: boolean) {
  const { backgroundColor: restColor } =
    useResolveClassNames(effortFillVariants())
  const { backgroundColor: infoColor } =
    useResolveClassNames(effortTintVariants())
  const { color: infoTextColor } = useResolveClassNames(
    effortLabelTintVariants()
  )
  const info = typeof infoColor === "string" ? infoColor : null
  const tint = info ? toEffortFill(info, shift) : null
  return {
    fill: isChosen
      ? (tint ?? undefined)
      : typeof restColor === "string"
        ? restColor
        : undefined,
    label:
      isChosen && typeof infoTextColor === "string"
        ? (shiftHue(infoTextColor, shift) ?? undefined)
        : undefined,
  }
}

/** A 0 to 1 loop while `isRunning`, at rest at 0 otherwise. */
function useLoop(isRunning: boolean, duration: number) {
  const progress = useSharedValue(0)
  React.useEffect(() => {
    cancelAnimation(progress)
    progress.set(0)
    if (!isRunning || duration <= 0) return
    progress.set(
      withRepeat(
        withTiming(1, {
          duration,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        }),
        -1
      )
    )
    return () => cancelAnimation(progress)
  }, [duration, isRunning, progress])
  return progress
}

/**
 * One comet at the top level, streaming along the fill into the thumb on the
 * shared loop at its own phase.
 */
function EffortSpark({
  loop,
  at,
  width,
}: {
  loop: SharedValue<number>
  at: number
  width: SharedValue<number>
}) {
  const phase = at / SPARK_HEIGHTS.length
  const style = useAnimatedStyle(() => {
    const t = (loop.value + phase) % 1
    // Faster as it goes, as the website's ease-in.
    const travel = t * t
    return {
      opacity: t < 0.2 ? t / 0.2 : t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1,
      transform: [{ translateX: travel * width.value }],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="model-picker-effort-spark"
      className="cn-model-picker-effort-spark absolute start-0"
      style={[{ top: SPARK_HEIGHTS[at] }, style]}
    >
      <LinearGradient
        colors={SPARK_COLORS}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  )
}

/**
 * The header of a view you can leave: the whole row is the back button, its
 * chevron in the icon column and the view's name beside it.
 */
function ModelPickerBack({
  className,
  children,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  children?: React.ReactNode
}) {
  const press = usePress()
  const feedback = useFeedback()
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  return (
    <Pressable
      data-slot="model-picker-back"
      role="button"
      accessibilityLabel={
        typeof children === "string" ? `Back, ${children}` : "Back"
      }
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      className={cn(
        "cn-model-picker-back relative min-w-0 flex-1 flex-row items-center self-stretch overflow-hidden",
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
        feedback("tap")
        onPress?.(event)
      }}
      {...props}
    >
      <PressEffect press={press} className="cn-model-picker-back-wash" />
      <View data-slot="model-picker-back-icon" className="shrink-0">
        <TextStyle className="cn-model-picker-back-icon">
          <ChevronLeftIcon size={size} />
        </TextStyle>
      </View>
      <TextStyle className="cn-model-picker-back-text">
        <Text numberOfLines={1} className="min-w-0 flex-1">
          {children}
        </Text>
      </TextStyle>
    </Pressable>
  )
}

/**
 * A button that opens another view of the picker (the models, permissions),
 * a chevron at its end.
 */
function ModelPickerViewTrigger({
  className,
  children,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  children?: React.ReactNode
}) {
  const press = usePress()
  const feedback = useFeedback()
  const [icon, chevron] = useCSSVariable([
    "--density-icon-16",
    "--density-icon-14",
  ])
  return (
    <Pressable
      data-slot="model-picker-view-trigger"
      role="button"
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      className={cn(
        "cn-model-picker-view-trigger relative min-w-0 shrink-0 flex-row items-center overflow-hidden",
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
        feedback("tap")
        onPress?.(event)
      }}
      {...props}
    >
      <PressEffect
        press={press}
        className="cn-model-picker-view-trigger-wash"
      />
      <TextStyle className="cn-model-picker-view-trigger-text">
        <IconProvider size={parseNumber(icon, 16)}>
          {renderTextChildren(children)}
        </IconProvider>
      </TextStyle>
      <View data-slot="model-picker-view-trigger-icon" className="shrink-0">
        <TextStyle className="cn-model-picker-view-trigger-icon">
          <ChevronRightIcon size={parseNumber(chevron, 14)} />
        </TextStyle>
      </View>
    </Pressable>
  )
}

// Muted until lit: pressed, selected or switched on.
const routeTextVariants = cva("cn-model-picker-route-text")
const routeLitTextVariants = cva("cn-model-picker-route-text-lit")
const itemTextVariants = cva("cn-model-picker-item-text")
const itemLitTextVariants = cva("cn-model-picker-item-text-lit")

// Read for their colours: the fill's at rest, and the info role the chosen
// effort turns from.
const effortFillVariants = cva("cn-model-picker-effort-fill")
const effortTintVariants = cva("cn-model-picker-effort-tint")
const effortLabelTintVariants = cva("cn-model-picker-effort-label-tint")

/**
 * Classes for the Popover the picker sits in: a corner a step rounder than a
 * popover's, an inset the rows' corners are concentric with, and no gap.
 */
const modelPickerContentVariants = cva("cn-model-picker-content")

/**
 * The panel, inside a popover's content: scrolls past its max height. A
 * ModelPickerFooter among its children stays under the scroll, since a
 * ScrollView can't pin a footer the way the website's sticky one sits.
 */
function ModelPicker({
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof ScrollView>) {
  const { height } = useWindowDimensions()
  const maxHeight = Math.min(PANEL_MAX_HEIGHT, height * PANEL_VIEW_SHARE)
  const footers: React.ReactNode[] = []
  const rows: React.ReactNode[] = []
  for (const child of React.Children.toArray(children)) {
    if (React.isValidElement(child) && child.type === ModelPickerFooter)
      footers.push(child)
    else rows.push(child)
  }
  const scroll = (
    <ScrollView
      data-slot="model-picker"
      alwaysBounceVertical={false}
      keyboardShouldPersistTaps="handled"
      className={cn("cn-model-picker relative", className)}
      style={[footers.length > 0 ? { flexShrink: 1 } : { maxHeight }, style]}
      {...props}
    >
      <TextStyle className="cn-model-picker-text">
        {renderTextChildren(rows)}
      </TextStyle>
    </ScrollView>
  )
  if (footers.length === 0) return scroll
  return (
    <View className="flex-col" style={{ maxHeight }}>
      {scroll}
      {footers}
    </View>
  )
}

/**
 * A footer under the list, ruled off from it and kept in view while the list
 * scrolls: the place for the effort when the models share its view.
 */
function ModelPickerFooter({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="model-picker-footer"
      className={cn("cn-model-picker-footer shrink-0 flex-col", className)}
      {...props}
    >
      <TextStyle className="cn-model-picker-text">
        {renderTextChildren(children)}
      </TextStyle>
    </View>
  )
}

/** A caption row at the top, such as "Select model" with a back button. */
function ModelPickerHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="model-picker-header"
      className={cn(
        "cn-model-picker-header shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-model-picker-header-text">
        {renderTextChildren(children)}
      </TextStyle>
    </View>
  )
}

/** Routing choices side by side above the models, such as Auto. */
function ModelPickerRoutes({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="model-picker-routes"
      className={cn("cn-model-picker-routes shrink-0 flex-row", className)}
      {...props}
    />
  )
}

/** The check at the end of a selected row or tile. */
function ModelPickerCheck({ selected }: { selected: boolean }) {
  const size = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return (
    <View
      aria-hidden
      data-slot="model-picker-check"
      data-selected={selected}
      className="cn-model-picker-check shrink-0"
    >
      <TextStyle className="cn-model-picker-check-text">
        <CheckIcon size={size} />
      </TextStyle>
    </View>
  )
}

/**
 * A routing tile: its icon and label (the children), then a caption. Picked in
 * place of a model (`selected`), or checked on top of one with `aria-pressed`.
 */
function ModelPickerRoute({
  className,
  selected = false,
  caption,
  children,
  disabled,
  "aria-pressed": isPressed,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  /** Picked in place of a model. */
  selected?: boolean
  /** What the route does, under its label. */
  caption?: React.ReactNode
  /** Switched on beside a model, as an orchestrator is. */
  "aria-pressed"?: boolean
  children?: React.ReactNode
}) {
  const press = usePress()
  const [isPressedIn, setIsPressedIn] = React.useState(false)
  const feedback = useFeedback()
  const isToggle = isPressed !== undefined
  const isOn = selected || isPressed === true
  return (
    <Pressable
      data-slot="model-picker-route"
      data-selected={selected}
      data-pressed={isPressed === true}
      accessibilityRole={isToggle ? "togglebutton" : "button"}
      aria-selected={selected}
      aria-checked={isToggle ? isPressed : undefined}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      className={cn(
        "cn-model-picker-route relative flex-1 basis-0 overflow-hidden",
        className
      )}
      onPressIn={(event: GestureResponderEvent) => {
        press.onPressIn()
        setIsPressedIn(true)
        onPressIn?.(event)
      }}
      onPressOut={(event: GestureResponderEvent) => {
        press.onPressOut()
        setIsPressedIn(false)
        onPressOut?.(event)
      }}
      onPress={(event: GestureResponderEvent) => {
        if (isToggle) feedback(isPressed ? "unlatch" : "latch")
        else feedback("tap")
        onPress?.(event)
      }}
      {...props}
    >
      <StateFill isOn={isOn} className="cn-model-picker-route-fill" />
      <PressEffect press={press} className="cn-model-picker-route-wash" />
      <TextStyle
        eases
        className={cn(
          routeTextVariants(),
          (isOn || isPressedIn) && routeLitTextVariants()
        )}
      >
        <View className="cn-model-picker-route-label min-w-0 flex-row items-center">
          {renderTextChildren(children)}
          {selected ? (
            <View className="ms-auto">
              <ModelPickerCheck selected />
            </View>
          ) : null}
        </View>
        {caption ? (
          <Text
            data-slot="model-picker-route-caption"
            className="cn-model-picker-route-caption"
          >
            {caption}
          </Text>
        ) : null}
      </TextStyle>
    </Pressable>
  )
}

/** One provider's models, under its label. */
function ModelPickerGroup({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="model-picker-group"
      role="group"
      className={cn("cn-model-picker-group flex-col", className)}
      {...props}
    />
  )
}

function ModelPickerGroupLabel({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="model-picker-group-label"
      role="heading"
      className={cn(
        "cn-model-picker-group-label shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-model-picker-group-label-text">
        {renderTextChildren(children)}
      </TextStyle>
    </View>
  )
}

/** One model: its name, then `ModelPickerItemMeta`, then the check. */
function ModelPickerItem({
  className,
  selected = false,
  children,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  /** The model in use: tinted, with a check at the end. */
  selected?: boolean
  children?: React.ReactNode
}) {
  const press = usePress()
  const [isPressedIn, setIsPressedIn] = React.useState(false)
  const feedback = useFeedback()
  return (
    <Pressable
      data-slot="model-picker-item"
      data-selected={selected}
      role="button"
      aria-selected={selected}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      className={cn(
        "cn-model-picker-item relative min-h-11 w-full flex-row items-center overflow-hidden",
        className
      )}
      onPressIn={(event: GestureResponderEvent) => {
        press.onPressIn()
        setIsPressedIn(true)
        onPressIn?.(event)
      }}
      onPressOut={(event: GestureResponderEvent) => {
        press.onPressOut()
        setIsPressedIn(false)
        onPressOut?.(event)
      }}
      onPress={(event: GestureResponderEvent) => {
        feedback("tap")
        onPress?.(event)
      }}
      {...props}
    >
      <StateFill isOn={selected} className="cn-model-picker-item-fill" />
      <PressEffect press={press} className="cn-model-picker-item-wash" />
      <TextStyle
        eases
        className={cn(
          itemTextVariants(),
          (selected || isPressedIn) && itemLitTextVariants()
        )}
      >
        {renderTextChildren(children)}
        <ModelPickerCheck selected={selected} />
      </TextStyle>
    </Pressable>
  )
}

/** The model's name, cut to the room it has. */
function ModelPickerItemName({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="model-picker-item-name"
      numberOfLines={1}
      className={cn("min-w-0 flex-1", className)}
      {...props}
    />
  )
}

/** Quiet facts at the end of a row: Default, the context window, a fast speed. */
function ModelPickerItemMeta({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="model-picker-item-meta"
      className={cn(
        "cn-model-picker-item-meta shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-model-picker-item-meta-text">
        <IconProvider size={META_ICON_SIZE}>
          {renderTextChildren(children)}
        </IconProvider>
      </TextStyle>
    </View>
  )
}

type ModelPickerEffortLevel = { value: string; label: string }

/**
 * Reasoning effort for the model in use: a slider whose fill warms from blue
 * toward violet as the effort rises, the top level glowing. The model's button
 * sits above it, with the level's name across from it. A tap picks the nearest
 * level and a drag previews each one it crosses, taken when the finger lifts.
 */
function ModelPickerEffort({
  className,
  levels,
  value,
  onValueChange,
  children,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The model's levels, lowest first. */
  levels: readonly ModelPickerEffortLevel[]
  /** The level in use. Without one, the slider rests in the middle and reads "Default". */
  value?: string | null
  onValueChange?: (value: string) => void
  /** The model button over the slider, which opens the model list. */
  children?: React.ReactNode
}) {
  const [preview, setPreview] = React.useState<number | null>(null)
  const [isHeld, setIsHeld] = React.useState(false)
  const [width, setWidth] = React.useState(0)
  const count = levels.length
  const { index, isChosen, isPeak } = getEffortState({
    count,
    chosenIndex: levels.findIndex((level) => level.value === value),
    preview,
  })
  const level = levels[index]
  const label = isChosen ? level?.label : "Default"
  const shift = getEffortHueShift(index, count)
  const feedback = useFeedback()

  const thumb = parseNumber(useCSSVariable("--density-24"), 24)
  const slop = Math.max((MIN_TARGET - thumb) / 2, 0)

  // The website turns the info colours' hue in CSS; here it's done on the
  // colours the theme resolves.
  const { fill: fillColor, label: labelColor } = useEffortTint(shift, isChosen)

  // The upper levels' energy, on the reveal timing: a sheen across the fill,
  // a glow breathing under it, and at the top a halo round the thumb and
  // sparks streaming along the fill into it.
  // Reduce Motion keeps the glow still and drops the rest.
  const energy = isChosen ? getEffortEnergy(index, count) : 0
  const reveal = useMotion("reveal")
  const isAlive = !reveal.isReduced && !reveal.isOff
  const sweep = useLoop(
    isAlive && energy > 0,
    reveal.enterMs * EFFORT_PACE[energy]!
  )
  const breath = useLoop(
    isAlive && energy >= 2,
    reveal.enterMs * EFFORT_PACE[energy]! * 1.5
  )
  const halo = useLoop(isAlive && energy === 3, reveal.enterMs * HALO_PACE)
  const ember = useLoop(isAlive && energy === 3, reveal.enterMs * SPARK_PACE)
  const [glowFrom, glowTo] = GLOW_OPACITY[energy]!

  // The thumb steps between levels on the feedback timing; with Reduce Motion
  // it moves at once, as on the website. The colours still fade.
  const motion = useMotion("feedback")
  const stepMs = motion.isReduced ? 0 : motion.enterMs
  const offset = useSharedValue(0)
  const scale = useSharedValue(1)
  const isMeasured = React.useRef(false)
  React.useEffect(() => {
    const target = getEffortOffset({ index, count, width, thumb })
    if (!isMeasured.current) {
      if (width > 0) isMeasured.current = true
      offset.set(target)
      return
    }
    offset.set(
      withTiming(target, {
        duration: stepMs,
        easing: motion.feedbackEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [count, index, motion.feedbackEasing, offset, stepMs, thumb, width])
  React.useEffect(() => {
    scale.set(
      withTiming(isHeld && !motion.isReduced ? THUMB_HELD_SCALE : 1, {
        duration: motion.enterMs,
        easing: motion.feedbackEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [isHeld, motion.enterMs, motion.feedbackEasing, motion.isReduced, scale])

  const colorConfig = React.useMemo(
    () => ({
      duration: motion.enterMs,
      easing: motion.feedbackEasing,
      reduceMotion: ReduceMotion.Never,
    }),
    [motion.enterMs, motion.feedbackEasing]
  )
  const fillStyle = useAnimatedStyle(() => ({
    width: offset.value + thumb,
    ...(fillColor === undefined
      ? {}
      : { backgroundColor: withTiming(fillColor, colorConfig) }),
  }))
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }, { scale: scale.value }],
  }))
  const fillWidth = useDerivedValue(() => offset.value + thumb)
  const sheenStyle = useAnimatedStyle(() => ({
    width: offset.value + thumb,
    transform: [{ translateX: (sweep.value * 2 - 1) * (offset.value + thumb) }],
  }))
  const glowStyle = useAnimatedStyle(() => ({
    width: offset.value + thumb,
    opacity: isAlive
      ? glowFrom +
        (glowTo - glowFrom) * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2))
      : glowFrom,
  }))
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - halo.value),
    transform: [{ scale: 1 + 0.5 * halo.value }],
  }))

  // Each level the shown one reaches plays a notch, rising with the effort.
  const shown = React.useRef(index)
  React.useEffect(() => {
    shown.current = index
  }, [index])

  const latest = React.useRef({
    show: (_next: number) => {},
    commit: (_next: number) => {},
  })
  React.useEffect(() => {
    const notch = (next: number) => {
      if (next === shown.current) return false
      shown.current = next
      feedback("notch", {
        pitch: getNotchPitch(next, { min: 0, max: count - 1 }),
      })
      return true
    }
    latest.current = {
      // A drag renders only when it crosses into another level.
      show: (next) => {
        if (notch(next)) setPreview(next)
      },
      commit: (next) => {
        notch(next)
        setPreview(null)
        const picked = levels[next]
        if (picked && picked.value !== value) onValueChange?.(picked.value)
      },
    }
  })

  const gesture = React.useMemo(() => {
    const indexAt = (x: number) =>
      getEffortIndexAtPoint({ x, left: 0, width, thumb, count })
    const pan = Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-ACTIVE_OFFSET, ACTIVE_OFFSET])
      .failOffsetY([-FAIL_OFFSET, FAIL_OFFSET])
      .onBegin(() => setIsHeld(true))
      .onStart((event) => latest.current.show(indexAt(event.x)))
      .onUpdate((event) => latest.current.show(indexAt(event.x)))
      .onEnd((event, isSuccess) => {
        if (isSuccess) latest.current.commit(indexAt(event.x))
      })
      .onFinalize((_event, isSuccess) => {
        setIsHeld(false)
        if (!isSuccess) setPreview(null)
      })
    const tap = Gesture.Tap()
      .runOnJS(true)
      .onBegin(() => setIsHeld(true))
      .onEnd((event, isSuccess) => {
        if (isSuccess) latest.current.commit(indexAt(event.x))
      })
      .onFinalize(() => setIsHeld(false))
    return Gesture.Race(pan, tap)
  }, [count, thumb, width])

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const key =
      event.nativeEvent.actionName === "increment" ? "ArrowRight" : "ArrowLeft"
    const next = getEffortKeyIndex(key, index, count)
    if (next !== null) latest.current.commit(next)
  }

  if (count === 0) return null

  return (
    <View
      data-slot="model-picker-effort"
      data-chosen={isChosen}
      data-peak={isPeak}
      data-energy={energy}
      className={cn("cn-model-picker-effort flex-col", className)}
      {...props}
    >
      <View className="flex-row items-center justify-between gap-2">
        {renderTextChildren(children)}
        <TextStyle eases>
          <Text
            data-slot="model-picker-effort-label"
            data-chosen={isChosen}
            className="cn-model-picker-effort-label shrink-0"
            style={labelColor === undefined ? undefined : { color: labelColor }}
          >
            {label}
          </Text>
        </TextStyle>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Reasoning effort"
          accessibilityValue={{
            min: 0,
            max: count - 1,
            now: index,
            text: label,
          }}
          accessibilityActions={EFFORT_ACTIONS}
          onAccessibilityAction={onAccessibilityAction}
          style={{ marginVertical: -slop, paddingVertical: slop }}
        >
          <View
            data-slot="model-picker-effort-track"
            className="cn-model-picker-effort-track relative flex-row items-center"
            onLayout={(event: LayoutChangeEvent) => {
              setWidth(event.nativeEvent.layout.width)
            }}
          >
            {energy >= 2 ? (
              <Animated.View
                pointerEvents="none"
                data-slot="model-picker-effort-glow"
                className="cn-model-picker-effort-glow absolute start-0"
                style={[
                  fillColor === undefined
                    ? null
                    : {
                        backgroundColor: fillColor,
                        boxShadow: `0 0 ${GLOW_RADIUS[energy]}px ${GLOW_RADIUS[energy]! / 4}px ${fillColor}`,
                      },
                  glowStyle,
                ]}
              />
            ) : null}
            <View
              aria-hidden
              data-slot="model-picker-effort-rail"
              className="cn-model-picker-effort-rail absolute inset-x-0 overflow-hidden"
            >
              <Animated.View
                data-slot="model-picker-effort-fill"
                className={cn(
                  effortFillVariants(),
                  "absolute inset-y-0 start-0 overflow-hidden"
                )}
                style={fillStyle}
              >
                {energy > 0 ? (
                  <Animated.View
                    data-slot="model-picker-effort-sheen"
                    className="cn-model-picker-effort-sheen absolute inset-y-0 start-0"
                    style={sheenStyle}
                  >
                    <LinearGradient
                      colors={SHEEN_COLORS}
                      locations={SHEEN_LOCATIONS}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={{ flex: 1 }}
                    />
                  </Animated.View>
                ) : null}
                {energy === 3 && isAlive
                  ? SPARK_HEIGHTS.map((_, at) => (
                      <EffortSpark
                        key={at}
                        loop={ember}
                        at={at}
                        width={fillWidth}
                      />
                    ))
                  : null}
              </Animated.View>
              {levels.map((step, at) => (
                <View
                  key={step.value}
                  data-slot="model-picker-effort-step"
                  data-reached={at <= index}
                  className="cn-model-picker-effort-step absolute top-1/2 overflow-hidden"
                  style={{
                    left:
                      getEffortOffset({ index: at, count, width, thumb }) +
                      thumb / 2,
                  }}
                >
                  <StateFill
                    isOn={at <= index}
                    data-chosen={isChosen}
                    className="cn-model-picker-effort-step-reached"
                  />
                </View>
              ))}
            </View>
            <Animated.View
              aria-hidden
              data-slot="model-picker-effort-thumb"
              className="cn-model-picker-effort-thumb absolute start-0 z-10"
              style={thumbStyle}
            >
              {energy === 3 ? (
                <Animated.View
                  pointerEvents="none"
                  className="cn-model-picker-effort-halo absolute inset-0"
                  style={[
                    fillColor === undefined ? null : { borderColor: fillColor },
                    haloStyle,
                  ]}
                />
              ) : null}
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
    </View>
  )
}

/** One of the meter's bars, rippling on the shared loop at its own phase. */
function EffortMeterBar({
  ratio,
  at,
  isReached,
  color,
  loop,
  low,
}: {
  ratio: number
  at: number
  isReached: boolean
  color: string | undefined
  loop: SharedValue<number>
  low: number
}) {
  const style = useAnimatedStyle(() => {
    const t = (loop.value - at * 0.12 + 1) % 1
    const dip = isReached && low < 1 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 2) : 0
    return { transform: [{ scaleY: 1 - (1 - low) * dip }] }
  })
  return (
    <Animated.View
      data-slot="model-picker-effort-meter-bar"
      data-reached={isReached}
      className="cn-model-picker-effort-meter-bar"
      style={[
        {
          height: `${(0.35 + 0.65 * ratio) * 100}%`,
          transformOrigin: "bottom",
        },
        isReached && color !== undefined ? { backgroundColor: color } : null,
        style,
      ]}
    />
  )
}

/**
 * The effort at a glance, for the picker's trigger: a bar per level rising
 * left to right, the reached ones in the effort's colour. At the upper levels
 * the lit bars ripple, faster at the top, on the UI thread. Memoised: with
 * levels kept outside render, the trigger's other updates skip it.
 */
const ModelPickerEffortMeter = React.memo(function ModelPickerEffortMeter({
  className,
  levels,
  value,
  showLabel = false,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The model's levels, lowest first. */
  levels: readonly ModelPickerEffortLevel[]
  /** The level in use; without one the meter reads "Default". */
  value?: string | null
  /** Shows the level's name after the bars. */
  showLabel?: boolean
}) {
  const count = levels.length
  const { index, isChosen } = getEffortState({
    count,
    chosenIndex: levels.findIndex((level) => level.value === value),
    preview: null,
  })
  const label = isChosen ? (levels[index]?.label ?? "Default") : "Default"
  const energy = isChosen ? getEffortEnergy(index, count) : 0
  const { fill } = useEffortTint(getEffortHueShift(index, count), isChosen)
  const reveal = useMotion("reveal")
  const pace = METER_PACE[energy]!
  const loop = useLoop(
    pace > 0 && !reveal.isReduced && !reveal.isOff,
    reveal.enterMs * pace
  )
  if (count === 0) return null
  return (
    <View
      role="img"
      aria-label={`${label} effort`}
      data-slot="model-picker-effort-meter"
      data-chosen={isChosen}
      data-energy={energy}
      className={cn(
        "cn-model-picker-effort-meter shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <View
        aria-hidden
        data-slot="model-picker-effort-meter-bars"
        className="cn-model-picker-effort-meter-bars flex-row items-end"
      >
        {levels.map((step, at) => (
          <EffortMeterBar
            key={step.value}
            ratio={count > 1 ? at / (count - 1) : 1}
            at={at}
            isReached={at <= index}
            color={isChosen ? fill : undefined}
            loop={loop}
            low={energy === 3 ? 0.55 : energy === 2 ? 0.75 : 1}
          />
        ))}
      </View>
      {showLabel ? (
        <Text
          aria-hidden
          data-slot="model-picker-effort-meter-label"
          className="cn-model-picker-effort-meter-label"
        >
          {label}
        </Text>
      ) : null}
    </View>
  )
})

/** A labelled control under the panel, ruled off from what's above: speed, permissions. */
function ModelPickerSetting({
  className,
  label,
  children,
  ...props
}: React.ComponentProps<typeof View> & { label: React.ReactNode }) {
  return (
    <View
      data-slot="model-picker-setting"
      className={cn(
        "cn-model-picker-setting flex-row items-center justify-between",
        className
      )}
      {...props}
    >
      <Text className="cn-model-picker-setting-label shrink-0">{label}</Text>
      {renderTextChildren(children)}
    </View>
  )
}

export {
  ModelPicker,
  ModelPickerHeader,
  ModelPickerBack,
  ModelPickerViewTrigger,
  ModelPickerRoutes,
  ModelPickerRoute,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerItem,
  ModelPickerItemName,
  ModelPickerItemMeta,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerSetting,
  ModelPickerFooter,
  modelPickerContentVariants,
  getEffortEnergy,
  getEffortHueShift,
  getEffortKeyIndex,
  getEffortIndexAtPoint,
  type ModelPickerEffortLevel,
}
