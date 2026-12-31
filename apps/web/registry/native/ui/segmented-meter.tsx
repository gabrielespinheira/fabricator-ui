import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  getMeterShares,
  getMeterTotals,
} from "@/registry/fabricator/shared/lib/segmented-meter-model"
import { useMotionSprings } from "@/registry/native/lib/motion"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// Segmented Meter: parts of one total in a single bar, such as storage by
// kind or a budget by team, with a legend. Each part takes a chart series
// colour in order; when a value changes its part springs to the new size and
// the parts after it slide over. The bar is a meter for the total used; the
// legend reads every part.

export type SegmentedMeterSegment = { label: string; value: number }

type SegmentedMeterProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  className?: string
  segments: SegmentedMeterSegment[]
  max: number
  /** Names the meter, shown above the bar. */
  label: React.ReactNode
  /** Writes a value for the legend and the total, such as "31.4 GB". */
  formatValue?: (value: number) => string
}

const SERIES_TOKENS = Array.from(
  { length: 8 },
  (_, index) => `--chart-series-${index + 1}`
)

function getSeriesColor(colors: readonly unknown[], index: number) {
  const color = colors[index % colors.length]
  return typeof color === "string" ? color : undefined
}

/** A part of the bar: its share in its series colour, sprung to new sizes. */
function SegmentedMeterSegmentView({
  share,
  color,
}: {
  share: number
  color: string | undefined
}) {
  const { springs } = useMotionSprings()
  const width = useSharedValue(share)
  React.useEffect(() => {
    width.set(springs ? withSpring(share, { ...springs.soft, mass: 1 }) : share)
  }, [share, springs, width])
  const style = useAnimatedStyle(() => ({
    width: `${Math.max(width.value, 0)}%`,
  }))
  return (
    <Animated.View
      data-slot="segmented-meter-segment"
      className="cn-segmented-meter-segment shrink-0"
      style={[{ backgroundColor: color }, style]}
    />
  )
}

function SegmentedMeter({
  segments,
  max,
  label,
  formatValue = (value) => String(value),
  className,
  ...props
}: SegmentedMeterProps) {
  const shares = getMeterShares(segments, max)
  const { used } = getMeterTotals(segments, max)
  const colors = useCSSVariable(SERIES_TOKENS)
  const total = `${formatValue(used)} of ${formatValue(max)}`
  return (
    <View
      data-slot="segmented-meter"
      className={cn("cn-segmented-meter flex-col self-stretch", className)}
      {...props}
    >
      <View
        data-slot="segmented-meter-header"
        className="cn-segmented-meter-header flex-row items-baseline justify-between"
      >
        <View className="shrink">
          <TextStyle className="cn-segmented-meter-label">
            {renderTextChildren(label)}
          </TextStyle>
        </View>
        <Text className="cn-segmented-meter-total tabular-nums">{total}</Text>
      </View>
      <View
        role="progressbar"
        accessibilityLabel={typeof label === "string" ? label : undefined}
        accessibilityValue={{ min: 0, max, now: used, text: total }}
        className="cn-segmented-meter-bar flex-row overflow-hidden"
      >
        {segments.map((segment, index) => (
          <SegmentedMeterSegmentView
            key={segment.label}
            share={shares[index] ?? 0}
            color={getSeriesColor(colors, index)}
          />
        ))}
      </View>
      <View
        role="list"
        className="cn-segmented-meter-legend flex-row flex-wrap"
      >
        {segments.map((segment, index) => (
          <View
            key={segment.label}
            data-slot="segmented-meter-legend-item"
            role="listitem"
            accessible
            accessibilityLabel={`${segment.label}, ${formatValue(segment.value)}`}
            className="cn-segmented-meter-legend-item flex-row items-center"
          >
            <View
              className="cn-segmented-meter-dot shrink-0"
              style={{ backgroundColor: getSeriesColor(colors, index) }}
            />
            <Text className="cn-segmented-meter-legend-label">
              {segment.label}
            </Text>
            <Text className="cn-segmented-meter-legend-value tabular-nums">
              {formatValue(segment.value)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

export { SegmentedMeter }
