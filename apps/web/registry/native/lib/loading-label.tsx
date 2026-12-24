import * as React from "react"
import { type StyleProp, View, type ViewStyle } from "react-native"
import Animated, { FadeIn } from "react-native-reanimated"

import { useMotion } from "@/registry/native/lib/motion"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

// A control that shows its work where its label was keeps the label in the
// layout, without its ink, so it's one size before, during and after.
const HIDDEN = { opacity: 0 }

/** A child that keeps its room but not its ink. A bare string has no style of its own. */
function hideChild(child: React.ReactNode) {
  return React.isValidElement<{ style?: StyleProp<ViewStyle> }>(child)
    ? React.cloneElement(child, { style: [child.props.style, HIDDEN] })
    : child
}

/** One of several labels in the room the longest takes, so a button that renames itself keeps its width. */
function SwapLabel<Label extends string>({
  labels,
  value,
}: {
  labels: readonly Label[]
  value: Label
}) {
  return (
    <View className="items-center">
      {labels.map((label) =>
        label === value ? (
          <Text key={label}>{label}</Text>
        ) : (
          <Text key={label} aria-hidden className="h-0 opacity-0">
            {label}
          </Text>
        )
      )}
    </View>
  )
}

/** The spinner on the centre of a hidden label, in its colour. */
function LabelSpinner({ size }: { size?: number }) {
  const motion = useMotion("feedback")
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="button-spinner"
      entering={motion.isOff ? undefined : FadeIn.duration(motion.enterMs)}
      className="absolute inset-0 items-center justify-center"
    >
      <Spinner size={size} />
    </Animated.View>
  )
}

export { hideChild, LabelSpinner, SwapLabel }
