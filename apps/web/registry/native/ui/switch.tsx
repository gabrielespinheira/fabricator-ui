import * as React from "react"
import { useControllableState } from "@rn-primitives/hooks"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { useChangeFeedback } from "@/registry/native/lib/feedback"
import { useFieldControl } from "@/registry/native/lib/field-model"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"

// Three sizes of one shape, as on the website. The default is the 24 density
// step tall and 20 wider, sm the midpoint of 16 and 20 (18 tall) and 14 wider,
// lg the control height (Input's) and 30 wider.
// sm and default keep 2pt around the knob, lg 3pt. A press stretches the knob
// toward the centre and squashes it top and bottom.
const GEOMETRY = {
  sm: {
    height: ["--density-16", "--density-20"],
    travel: "--density-14",
    fallback: [16, 20, 14],
    inset: 2,
    stretch: 3,
    squash: 2,
  },
  default: {
    height: ["--density-24", "--density-24"],
    travel: "--density-20",
    fallback: [24, 24, 20],
    inset: 2,
    stretch: 4,
    squash: 2,
  },
  lg: {
    height: ["--density-36", "--density-36"],
    travel: "--density-30",
    fallback: [36, 36, 30],
    inset: 3,
    stretch: 7,
    squash: 4,
  },
} as const

type SwitchSize = keyof typeof GEOMETRY

function SwitchControl({
  className,
  size,
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  readOnly = false,
  "aria-invalid": isInvalid,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  size: SwitchSize
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  readOnly?: boolean
  "aria-invalid"?: boolean
}) {
  const [isChecked = false, setIsChecked] = useControllableState({
    prop: checked,
    defaultProp: defaultChecked,
    onChange: onCheckedChange,
  })
  const request = useChangeFeedback(isChecked)
  const toggle = () => {
    request(!isChecked, isChecked ? "toggle-off" : "toggle-on")
    setIsChecked(!isChecked)
  }
  const field = useFieldControl({
    activate: () => {
      if (!isDisabled && !readOnly) toggle()
    },
    isChecked,
  })
  const isDisabled = disabled ?? field.isDisabled
  const isFieldInvalid = isInvalid ?? field.isInvalid
  const state = isChecked ? "checked" : "unchecked"

  // Height and travel read the density this switch is in, for the knob's numbers.
  const geometry = GEOMETRY[size]
  const [low, high, travelToken] = useCSSVariable([
    ...geometry.height,
    geometry.travel,
  ])
  const height =
    (parseNumber(low, geometry.fallback[0]) +
      parseNumber(high, geometry.fallback[1])) /
    2
  const knob = height - geometry.inset * 2
  const travel = parseNumber(travelToken, geometry.fallback[2])
  const { stretch, squash } = geometry

  const slideMotion = useMotion("move")
  const colorMotion = useMotion("feedback")
  const slide = useSharedValue(isChecked ? 1 : 0)
  const fill = useSharedValue(isChecked ? 1 : 0)
  const press = useSharedValue(0)
  // The thumb lands on the settle spring and the knob rounds back up on the
  // pop spring, as on the website; motion off jumps.
  const { springs } = useMotionSprings()
  // The thumb mounts where it stands, so only a change animates.
  const shownChecked = React.useRef(isChecked)
  React.useEffect(() => {
    if (shownChecked.current === isChecked) return
    shownChecked.current = isChecked
    const target = isChecked ? 1 : 0
    slide.value = springs
      ? withSpring(target, { ...springs.settle, mass: 1 })
      : target
    // A fade: Reduce Motion keeps it, and Reanimated would jump it to the end.
    fill.value = withTiming(isChecked ? 1 : 0, {
      duration: colorMotion.enterMs,
      easing: colorMotion.feedbackEasing,
      reduceMotion: ReduceMotion.Never,
    })
  }, [colorMotion, fill, isChecked, slide, springs])

  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.value }))
  // The knob's colour turns as it travels, on the move timing.
  const knobStyle = useAnimatedStyle(() => ({ opacity: slide.value }))
  const canStretch = !slideMotion.isReduced && !slideMotion.isOff
  const thumbStyle = useAnimatedStyle(() => ({
    width: knob + press.value * stretch,
    height: knob - press.value * squash,
    transform: [
      {
        translateX: slide.value * (travel - press.value * stretch),
      },
    ],
  }))

  return (
    <Pressable
      data-slot="switch"
      data-size={size}
      data-state={state}
      data-invalid={isFieldInvalid}
      role="switch"
      aria-checked={isChecked}
      aria-disabled={isDisabled}
      aria-invalid={isFieldInvalid}
      disabled={isDisabled}
      hitSlop={14}
      className={cn(
        "cn-switch relative flex-row items-center disabled:opacity-50",
        className
      )}
      onPress={(event) => {
        if (!readOnly) toggle()
        onPress?.(event)
      }}
      onPressIn={(event) => {
        if (canStretch) {
          press.value = withTiming(1, {
            duration: slideMotion.enterMs,
            easing: slideMotion.moveEasing,
          })
        }
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        press.value = springs ? withSpring(0, { ...springs.pop, mass: 1 }) : 0
        onPressOut?.(event)
      }}
      {...props}
    >
      <View pointerEvents="none" className="cn-switch-edge absolute inset-0" />
      <Animated.View
        pointerEvents="none"
        className="cn-switch-fill absolute inset-0"
        style={fillStyle}
      />
      <Animated.View
        data-slot="switch-thumb"
        data-state={state}
        pointerEvents="none"
        className="cn-switch-thumb"
        style={thumbStyle}
      >
        <Animated.View
          className="cn-switch-thumb-on absolute inset-0"
          style={knobStyle}
        />
      </Animated.View>
    </Pressable>
  )
}

function Switch({
  size = "default",
  ...props
}: Omit<React.ComponentProps<typeof SwitchControl>, "size"> & {
  size?: SwitchSize
}) {
  return <SwitchControl size={size} {...props} />
}

export { Switch }
