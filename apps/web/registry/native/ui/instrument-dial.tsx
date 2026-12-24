import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { type LayoutChangeEvent, View, type ViewProps } from "react-native"
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  type DialPart,
  type DialShape,
  getAwaitedDialParts,
  getDialColumnWidth,
  getDialFraction,
  getDialLayout,
  getDialNeedle,
  getDialParts,
  getDialReading,
  getDialReadout,
  getDialShapeDefaults,
  getDialTickPaths,
  getDialValueText,
  getLiveDialValue,
  getSteppedDialFraction,
} from "@/registry/fabricator/shared/lib/chart-dial-model"
import {
  type ChartConfig,
  type ChartDatum,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  isSpringAtRest,
  stepSpring,
} from "@/registry/fabricator/shared/lib/spring-model"
import { useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  ChartEmpty,
  getChartColor,
  useChartColors,
  useChartSize,
} from "@/registry/native/ui/chart-kit"
import { Text } from "@/registry/native/ui/text"

// Readings on hairline dials, from the website's model: a ring of ticks over
// a 270° arc, a full circle or a half circle, lit up to the reading and
// fading toward the start, with a needle that swings in on the trail spring
// once the dial has a size and on to each new reading. Each dial is an
// accessible progress bar with its reading as its value.

// Read as styles and drawn into SVG: the track, the needle, the numerals.
const dialTrackStyle = cva("cn-instrument-dial-track")
const dialNeedleStyle = cva("cn-instrument-dial-needle")
const dialNumeralStyle = cva("cn-instrument-dial-numeral")
// The row, and numbers read from it and the column: the gap, and how narrow
// and wide a dial may be, which size equal columns as the website's grid.
const dialRowStyle = cva("cn-instrument-dial")
const dialColumnStyle = cva("cn-instrument-dial-column")

type InstrumentDialProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  nameKey?: keyof TDatum & string
  valueKey?: keyof TDatum & string
  min?: number
  max?: number
  minKey?: keyof TDatum & string
  maxKey?: keyof TDatum & string
  config?: ChartConfig
  label: string
  shape?: DialShape
  ticks?: number
  majorEvery?: number
  numerals?: boolean
  needle?: boolean
  trail?: number
  stepped?: boolean
  live?: boolean
  formatValue?: (value: number, key: string) => string
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
} & Omit<ViewProps, "children">

const NO_CONFIG: ChartConfig = {}
/** A dial's spring runs in hundredths of its scale. */
const SCALE_UNITS = 100

function readColor(style: { color?: unknown }) {
  return typeof style.color === "string" ? style.color : undefined
}

function readNumber(value: unknown, fallback: number) {
  return typeof value === "number" ? value : fallback
}

/** Each dial's width once the row has one, in equal columns. */
function useDialColumnWidth(count: number) {
  const [rowWidth, setRowWidth] = React.useState<number | null>(null)
  const row = useResolveClassNames(dialRowStyle())
  const column = useResolveClassNames(dialColumnStyle())
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    setRowWidth(event.nativeEvent.layout.width)
  }, [])
  const width =
    rowWidth === null
      ? undefined
      : getDialColumnWidth({
          width: rowWidth,
          count,
          min: readNumber(column.minWidth, 144),
          max: readNumber(column.maxWidth, 240),
          gap: readNumber(row.columnGap ?? row.gap, 16),
        })
  return { onLayout, width }
}

/**
 * The needle's place in scale units, pulled to the reading by the trail
 * spring on the JS thread: from the start once the dial has a size, after
 * its place in the stagger, and on from where it is for a new reading.
 * Reduce Motion, motion off and `animate={false}` rest it on the reading.
 */
function useNeedle({
  part,
  order,
  live,
  enabled,
  isReady,
}: {
  part: DialPart
  order: number
  live: boolean
  enabled: boolean
  isReady: boolean
}) {
  const { springs, isReduced } = useMotionSprings()
  const stagger = parseNumber(useCSSVariable("--motion-stagger"), 0)
  const spring = enabled && !isReduced ? (springs?.trail ?? null) : null
  const target =
    part.value === null
      ? 0
      : getDialFraction(part.value, part.min, part.max) * SCALE_UNITS
  const [needle, setNeedle] = React.useState(spring ? 0 : target)
  const [origin, setOrigin] = React.useState(needle)
  const state = React.useRef({ value: spring ? 0 : target, velocity: 0 })
  const hasStarted = React.useRef(false)

  const { min, max, value } = part
  React.useEffect(() => {
    if (!isReady) return
    if (!spring || value === null) {
      state.current = { value: target, velocity: 0 }
      hasStarted.current = true
      setNeedle(target)
      return
    }
    setOrigin(state.current.value)
    let frame = 0
    let last = 0
    let startedAt = 0
    const tick = (now: number) => {
      if (!startedAt) startedAt = now
      const elapsed = last ? (now - last) / 1000 : 0
      last = now
      const goal = live
        ? getDialFraction(
            getLiveDialValue({
              value,
              min,
              max,
              seconds: (now - startedAt) / 1000,
              seed: order,
            }),
            min,
            max
          ) * SCALE_UNITS
        : target
      state.current = stepSpring(state.current, goal, spring, elapsed)
      const isResting = !live && isSpringAtRest(state.current, goal)
      if (isResting) state.current = { value: goal, velocity: 0 }
      setNeedle(state.current.value)
      if (!isResting) frame = requestAnimationFrame(tick)
    }
    const delay = hasStarted.current ? 0 : order * stagger
    hasStarted.current = true
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(tick)
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [isReady, spring, live, target, value, min, max, order, stagger])

  return { needle, origin }
}

function InstrumentDialItem({
  part,
  order,
  shape,
  ticks,
  majorEvery,
  numerals,
  needle: hasNeedle,
  trail,
  stepped,
  live,
  formatValue,
  animate,
  colors,
  width,
  isLoading,
  isAwaiting,
}: {
  part: DialPart
  order: number
  shape: DialShape
  ticks?: number
  majorEvery?: number
  numerals: boolean
  needle: boolean
  trail: number
  stepped: boolean
  live: boolean
  formatValue?: (value: number, key: string) => string
  animate: boolean
  colors: Record<string, string>
  width: number | undefined
  isLoading: boolean
  /** Stands in for a dial on its way: a blank scale, without a reading. */
  isAwaiting: boolean
}) {
  const { fontFamily } = useResolveClassNames("font-sans")
  const { onLayout, size, fontSize } = useChartSize()
  const track = useResolveClassNames(dialTrackStyle())
  const needleStyle = useResolveClassNames(dialNeedleStyle())
  const numeralStyle = useResolveClassNames(dialNumeralStyle())
  const { needle, origin } = useNeedle({
    part,
    order,
    live,
    enabled: animate,
    isReady: size !== null,
  })
  const layout = React.useMemo(
    () =>
      size
        ? getDialLayout({ size, shape, ticks, majorEvery, numerals, fontSize })
        : null,
    [size, shape, ticks, majorEvery, numerals, fontSize]
  )
  const tickCount = ticks ?? getDialShapeDefaults(shape).ticks
  const swept = Math.min(1, Math.max(0, needle / SCALE_UNITS))
  const fraction =
    part.value === null
      ? 0
      : stepped
        ? getSteppedDialFraction(swept, tickCount, shape)
        : swept
  const paths = layout ? getDialTickPaths(layout, fraction, trail) : null
  const pointer = layout ? getDialNeedle(layout, fraction) : null
  const color = getChartColor(part.paint, colors)
  const ink = readColor(needleStyle)
  const reading = getDialReading({
    part,
    needle: needle / SCALE_UNITS,
    origin: origin / SCALE_UNITS,
    live,
  })
  const readoutSize = layout?.readout.fontSize ?? 16
  const readoutHeight = readoutSize * 1.3

  return (
    <View
      data-slot="instrument-dial-item"
      accessible={!isAwaiting}
      accessibilityElementsHidden={isAwaiting}
      importantForAccessibility={isAwaiting ? "no-hide-descendants" : "auto"}
      accessibilityRole="progressbar"
      accessibilityLabel={part.label}
      accessibilityValue={{
        min: part.min,
        max: part.max,
        now: part.value ?? undefined,
        text: getDialValueText(part, formatValue),
      }}
      className="cn-instrument-dial-item flex-col items-center"
      style={{ width }}
    >
      <View
        data-slot="chart-plot"
        data-shape={shape}
        data-loading={isLoading && !isAwaiting}
        onLayout={onLayout}
        className="cn-chart-plot cn-instrument-dial-plot relative"
      >
        {layout && paths && (
          <Svg
            width={size?.width}
            height={size?.height}
            style={{ position: "absolute" }}
            importantForAccessibility="no-hide-descendants"
          >
            <Path
              data-slot="instrument-dial-track"
              d={paths.track}
              stroke={readColor(track)}
              strokeWidth={1.5}
              strokeLinecap="round"
              fill="none"
            />
            {paths.lit.map((layer) => (
              <Path
                key={layer.opacity}
                data-slot="instrument-dial-tick"
                d={layer.d}
                stroke={color}
                strokeOpacity={layer.opacity}
                strokeWidth={1.5}
                strokeLinecap="round"
                fill="none"
              />
            ))}
            {layout.numerals.map((numeral) => (
              <SvgText
                key={numeral.fraction}
                data-slot="instrument-dial-numeral"
                x={numeral.position.x}
                y={numeral.position.y + fontSize * 0.35}
                textAnchor="middle"
                fill={readColor(numeralStyle)}
                fontSize={fontSize}
                fontFamily={fontFamily}
              >
                {getDialReadout(
                  part,
                  part.min + numeral.fraction * (part.max - part.min),
                  formatValue
                )}
              </SvgText>
            ))}
            {hasNeedle && pointer && part.value !== null && (
              <G data-slot="instrument-dial-needle">
                <Line
                  x1={pointer.tail.x}
                  y1={pointer.tail.y}
                  x2={pointer.tip.x}
                  y2={pointer.tip.y}
                  stroke={ink}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
                {layout.hubRadius > 0 && (
                  <Circle
                    cx={layout.center.x}
                    cy={layout.center.y}
                    r={layout.hubRadius}
                    fill={ink}
                  />
                )}
              </G>
            )}
          </Svg>
        )}
        {layout && !isAwaiting && (
          <View
            data-slot="instrument-dial-value"
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            className="absolute items-center justify-center"
            style={{
              left: 0,
              width: size?.width,
              top: layout.readout.position.y - readoutHeight / 2,
              height: readoutHeight,
            }}
          >
            <Text
              numberOfLines={1}
              className="cn-instrument-dial-value"
              style={{ fontSize: readoutSize, lineHeight: readoutHeight }}
            >
              {getDialReadout(part, reading, formatValue)}
            </Text>
          </View>
        )}
      </View>
      <Text
        data-slot="instrument-dial-label"
        numberOfLines={1}
        importantForAccessibility="no"
        accessibilityElementsHidden
        className="cn-instrument-dial-label"
      >
        {part.label}
      </Text>
    </View>
  )
}

function InstrumentDial<TDatum extends ChartDatum>({
  data,
  nameKey = "name",
  valueKey = "value",
  min = 0,
  max = 100,
  minKey,
  maxKey,
  config = NO_CONFIG,
  label,
  shape = "arc",
  ticks,
  majorEvery,
  numerals = false,
  needle = true,
  trail = 0.55,
  stepped = false,
  live = false,
  formatValue,
  animate = true,
  loading = false,
  empty,
  className,
  onLayout,
  ...props
}: InstrumentDialProps<TDatum>) {
  const parts = React.useMemo(
    () =>
      getDialParts({
        data,
        nameKey,
        valueKey,
        min,
        max,
        minKey,
        maxKey,
        config,
      }),
    [data, nameKey, valueKey, min, max, minKey, maxKey, config]
  )
  const isEmpty = parts.length === 0
  const isAwaiting = isEmpty && loading
  const dials = isAwaiting
    ? getAwaitedDialParts({ valueKey, min, max, config })
    : parts
  const colors = useChartColors(dials.map((part) => part.paint))
  const column = useDialColumnWidth(dials.length)

  return (
    <View
      data-slot="instrument-dial"
      data-shape={shape}
      data-loading={loading}
      aria-busy={loading}
      accessibilityLabel={label}
      className={cn(dialRowStyle(), className)}
      onLayout={(event) => {
        column.onLayout(event)
        onLayout?.(event)
      }}
      {...props}
    >
      {dials.map((part, order) => (
        <InstrumentDialItem
          key={part.id}
          part={part}
          order={order}
          shape={shape}
          ticks={ticks}
          majorEvery={majorEvery}
          numerals={numerals}
          needle={needle}
          trail={trail}
          stepped={stepped}
          live={live}
          formatValue={formatValue}
          animate={animate}
          colors={colors}
          width={column.width}
          isLoading={loading}
          isAwaiting={isAwaiting}
        />
      ))}
      {isEmpty && !isAwaiting && (
        <View className="cn-instrument-dial-empty relative">
          <ChartEmpty>{empty}</ChartEmpty>
        </View>
      )}
    </View>
  )
}

export { InstrumentDial, type InstrumentDialProps }
