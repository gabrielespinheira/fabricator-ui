"use client"

import * as React from "react"
import { cn } from "cn"

import {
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
  type DialPart,
  type DialShape,
} from "@/registry/bases/__base__/lib/chart-dial-model"
import {
  parseCssDuration,
  type ChartConfig,
  type ChartDatum,
} from "@/registry/bases/__base__/lib/chart-model"
import {
  isSpringAtRest,
  resolveSpring,
  stepSpring,
  type SpringConfig,
} from "@/registry/bases/__base__/lib/spring-model"
import {
  ChartEmpty,
  getChartColor,
  useChartSize,
} from "@/registry/bases/__base__/ui/chart-kit"

// Readings on hairline dials, as a mechanical gauge draws them: a ring of
// ticks, every nth one longer, over a 270° arc, a full circle or a half
// circle. The ticks up to the reading light in the dial's colour and fade
// toward the start; a needle swings to the reading on the trail spring,
// overshooting a little and settling, the first time the dials are on
// screen and whenever a reading changes. Each dial is a WAI-ARIA meter.

type InstrumentDialProps<TDatum extends ChartDatum> = {
  /** One dial per row. */
  data: readonly TDatum[]
  /** The field naming each dial. */
  nameKey?: keyof TDatum & string
  /** The field holding each dial's reading. */
  valueKey?: keyof TDatum & string
  /** The scale's start for every dial. */
  min?: number
  /** The scale's end for every dial. */
  max?: number
  /** The field holding each dial's own scale start. */
  minKey?: keyof TDatum & string
  /** The field holding each dial's own scale end. */
  maxKey?: keyof TDatum & string
  /** Labels and colours, keyed by the dials' names. */
  config?: ChartConfig
  /** The group's accessible name. */
  label: string
  /** A 270° arc, a full circle or a half circle. */
  shape?: DialShape
  /** How many ticks the scale has; 101, 60 or 51 by shape. */
  ticks?: number
  /** Every nth tick is longer; 10, 5 or 10 by shape. */
  majorEvery?: number
  /** Print the scale's values outside the long ticks. */
  numerals?: boolean
  /** Draw the needle. */
  needle?: boolean
  /** How far lit ticks fade toward the start, 0 to 1; 0 lights evenly. */
  trail?: number
  /** The needle ratchets from tick to tick instead of gliding. */
  stepped?: boolean
  /** Readings drift slightly round their values, like a live instrument. */
  live?: boolean
  formatValue?: (value: number, key: string) => string
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
} & Omit<React.ComponentProps<"div">, "children">

const NO_CONFIG: ChartConfig = {}
/** A dial's spring runs in hundredths of its scale. */
const SCALE_UNITS = 100

function getIsStill() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function readNeedleTiming(element: HTMLElement) {
  const style = getComputedStyle(element)
  const scale = style.getPropertyValue("--motion-scale")
  return {
    spring: getIsStill()
      ? null
      : resolveSpring(style.getPropertyValue("--motion-spring-trail"), scale),
    stagger:
      parseCssDuration(style.getPropertyValue("--motion-stagger")) *
      (Number.parseFloat(scale) || 1),
  }
}

/**
 * The needle's place on the scale, in scale units, as a spring pulls it to
 * the reading: from the start the first time the dial is on screen, after
 * its place in the row's stagger, and on from wherever it is when the
 * reading changes. Live readings keep retargeting while the dial is on
 * screen. Without motion the needle rests on the reading.
 */
function useNeedle({
  ref,
  part,
  order,
  live,
  enabled,
}: {
  ref: React.RefObject<HTMLElement | null>
  part: DialPart
  order: number
  live: boolean
  enabled: boolean
}) {
  const target =
    part.value === null
      ? 0
      : getDialFraction(part.value, part.min, part.max) * SCALE_UNITS
  const [needle, setNeedle] = React.useState(enabled ? 0 : target)
  // Where the needle set off for this reading, so the readout can stop at
  // the reading while the needle overshoots it.
  const [origin, setOrigin] = React.useState(needle)
  const [isVisible, setIsVisible] = React.useState(false)
  const hasStarted = React.useRef(!enabled)
  const state = React.useRef({ value: enabled ? 0 : target, velocity: 0 })

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => setIsVisible(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.25 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  const { min, max, value } = part
  React.useEffect(() => {
    const element = ref.current
    if (!element || !isVisible) return
    const { spring, stagger } = readNeedleTiming(element)
    if (!enabled || !spring || value === null) {
      state.current = { value: target, velocity: 0 }
      hasStarted.current = true
      setNeedle(target)
      return
    }
    const isLive = live && !getIsStill()
    setOrigin(state.current.value)
    let frame = 0
    let last = 0
    let startedAt = 0
    const run = (config: SpringConfig) => (now: number) => {
      if (!startedAt) startedAt = now
      const elapsed = last ? (now - last) / 1000 : 0
      last = now
      const goal = isLive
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
      state.current = stepSpring(state.current, goal, config, elapsed)
      const isResting = !isLive && isSpringAtRest(state.current, goal)
      if (isResting) state.current = { value: goal, velocity: 0 }
      setNeedle(state.current.value)
      if (!isResting && !document.hidden)
        frame = requestAnimationFrame(run(config))
    }
    const delay = hasStarted.current ? 0 : order * stagger
    hasStarted.current = true
    const timer = window.setTimeout(() => {
      frame = requestAnimationFrame(run(spring))
    }, delay)
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [ref, isVisible, enabled, live, target, value, min, max, order])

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
}) {
  const { ref, size, fontSize } = useChartSize<HTMLDivElement>()
  const { needle, origin } = useNeedle({
    ref,
    part,
    order,
    live,
    enabled: animate,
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
  const color = getChartColor(part.paint)

  const reading = getDialReading({
    part,
    needle: needle / SCALE_UNITS,
    origin: origin / SCALE_UNITS,
    live,
  })
  const readout = getDialReadout(part, reading, formatValue)
  const scaleSpan = part.max - part.min

  return (
    <div
      role="meter"
      aria-label={part.label}
      aria-valuemin={part.min}
      aria-valuemax={part.max}
      aria-valuenow={part.value ?? undefined}
      aria-valuetext={getDialValueText(part, formatValue)}
      data-slot="instrument-dial-item"
      className="cn-instrument-dial-item flex min-w-0 flex-col items-center"
    >
      <div
        ref={ref}
        data-slot="chart-plot"
        data-shape={shape}
        className="cn-chart-plot cn-instrument-dial-plot relative"
      >
        {layout && paths && (
          <svg
            aria-hidden
            width={layout.center.x * 2}
            height={size?.height}
            className="absolute inset-0 overflow-visible"
          >
            <path
              data-slot="instrument-dial-track"
              className="cn-instrument-dial-track"
              d={paths.track}
            />
            {paths.lit.map((layer) => (
              <path
                key={layer.opacity}
                data-slot="instrument-dial-tick"
                className="cn-instrument-dial-tick"
                d={layer.d}
                stroke={color}
                strokeOpacity={layer.opacity}
              />
            ))}
            {layout.numerals.map((numeral) => (
              <text
                key={numeral.fraction}
                data-slot="instrument-dial-numeral"
                className="cn-instrument-dial-numeral"
                x={numeral.position.x}
                y={numeral.position.y}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {getDialReadout(
                  part,
                  part.min + numeral.fraction * scaleSpan,
                  formatValue
                )}
              </text>
            ))}
            {hasNeedle && pointer && part.value !== null && (
              <g
                data-slot="instrument-dial-needle"
                className="cn-instrument-dial-needle"
              >
                <line
                  x1={pointer.tail.x}
                  y1={pointer.tail.y}
                  x2={pointer.tip.x}
                  y2={pointer.tip.y}
                />
                {layout.hubRadius > 0 && (
                  <circle
                    cx={layout.center.x}
                    cy={layout.center.y}
                    r={layout.hubRadius}
                  />
                )}
              </g>
            )}
          </svg>
        )}
        {layout && (
          <div
            aria-hidden
            data-slot="instrument-dial-value"
            className="cn-instrument-dial-value pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap"
            style={{
              left: layout.readout.position.x,
              top: layout.readout.position.y,
              fontSize: layout.readout.fontSize,
            }}
          >
            {readout}
          </div>
        )}
      </div>
      <div
        aria-hidden
        data-slot="instrument-dial-label"
        className="cn-instrument-dial-label max-w-full truncate"
        title={part.label}
      >
        {part.label}
      </div>
    </div>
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

  return (
    <div
      role="group"
      aria-label={label}
      data-slot="instrument-dial"
      data-shape={shape}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cn("cn-instrument-dial relative", className)}
      {...props}
    >
      {parts.map((part, order) => (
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
        />
      ))}
      {isEmpty && !loading && (
        <div className="cn-instrument-dial-empty relative">
          <ChartEmpty>{empty}</ChartEmpty>
        </div>
      )}
    </div>
  )
}

export { InstrumentDial, type InstrumentDialProps }
