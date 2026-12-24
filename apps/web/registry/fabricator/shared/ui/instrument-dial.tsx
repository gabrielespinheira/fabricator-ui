"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type DialPart,
  type DialShape,
  getAwaitedDialParts,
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
  TRAIL_STEPS,
} from "@/registry/bases/__base__/lib/chart-dial-model"
import {
  type ChartConfig,
  type ChartDatum,
  parseCssDuration,
} from "@/registry/bases/__base__/lib/chart-model"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  isSpringAtRest,
  resolveSpring,
  stepSpring,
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

function readNeedleTiming(element: HTMLElement) {
  const style = getComputedStyle(element)
  const scale = style.getPropertyValue("--motion-scale")
  return {
    spring: isMotionReduced()
      ? null
      : resolveSpring(style.getPropertyValue("--motion-spring-trail"), scale),
    stagger:
      parseCssDuration(style.getPropertyValue("--motion-stagger")) *
      (Number.parseFloat(scale) || 1),
  }
}

/**
 * Swings the needle to the reading on a spring and hands each place on the
 * scale to `draw`: from the start the first time the dial is on screen, after
 * its place in the row's stagger, and on from wherever it is when the reading
 * changes. Live readings keep retargeting. Nothing runs while the dial is off
 * screen or the page is in the background. Without motion the needle rests on
 * the reading. `origin` is where it set off for this reading, so the readout
 * can stop at the reading while the needle overshoots it.
 */
function useNeedle({
  ref,
  part,
  order,
  live,
  enabled,
  draw,
}: {
  ref: React.RefObject<HTMLElement | null>
  part: DialPart
  order: number
  live: boolean
  enabled: boolean
  draw: (needle: number, origin: number) => void
}) {
  const { min, max, value } = part
  const target =
    value === null ? 0 : getDialFraction(value, min, max) * SCALE_UNITS
  const state = React.useRef({ value: enabled ? 0 : target, velocity: 0 })
  const origin = React.useRef(state.current.value)
  const hasStarted = React.useRef(!enabled)
  const [hasShown, setHasShown] = React.useState(false)
  const show = React.useEffectEvent(() =>
    draw(state.current.value, origin.current)
  )

  // A new size, format or reading redraws the needle where it is.
  React.useLayoutEffect(() => draw(state.current.value, origin.current), [draw])

  React.useEffect(() => {
    const element = ref.current
    if (!element || hasShown) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setHasShown(true)
      },
      { threshold: 0.25 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, hasShown])

  React.useEffect(() => {
    const element = ref.current
    if (!element || !hasShown) return
    const { spring, stagger } = readNeedleTiming(element)
    if (!enabled || !spring || value === null) {
      state.current = { value: target, velocity: 0 }
      hasStarted.current = true
      show()
      return
    }
    origin.current = state.current.value
    const delay = hasStarted.current ? 0 : order * stagger
    hasStarted.current = true
    return startFrames(
      {
        write: ({ delta, elapsed }) => {
          if (elapsed < delay) return
          const goal = live
            ? getDialFraction(
                getLiveDialValue({
                  value,
                  min,
                  max,
                  seconds: (elapsed - delay) / 1000,
                  seed: order,
                }),
                min,
                max
              ) * SCALE_UNITS
            : target
          state.current = stepSpring(state.current, goal, spring, delta / 1000)
          const isResting = !live && isSpringAtRest(state.current, goal)
          if (isResting) state.current = { value: goal, velocity: 0 }
          show()
          return !isResting
        },
      },
      element
    )
  }, [ref, hasShown, enabled, live, target, value, min, max, order])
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
  /** Stands in for a dial on its way: a blank scale, without a reading. */
  isAwaiting: boolean
}) {
  const { ref, size, fontSize } = useChartSize<HTMLDivElement>()
  const layout = React.useMemo(
    () =>
      size
        ? getDialLayout({ size, shape, ticks, majorEvery, numerals, fontSize })
        : null,
    [size, shape, ticks, majorEvery, numerals, fontSize]
  )
  const tickCount = ticks ?? getDialShapeDefaults(shape).ticks
  const color = getChartColor(part.paint)
  const trackRef = React.useRef<SVGPathElement>(null)
  const litRef = React.useRef<SVGGElement>(null)
  const pointerRef = React.useRef<SVGLineElement>(null)
  const readoutRef = React.useRef<HTMLDivElement>(null)
  const lit = React.useRef<string | null>(null)

  // Written straight to the DOM: a live dial draws sixty times a second.
  const draw = React.useCallback(
    (needle: number, origin: number) => {
      if (!layout) return
      const swept = Math.min(1, Math.max(0, needle / SCALE_UNITS))
      const fraction =
        part.value === null
          ? 0
          : stepped
            ? getSteppedDialFraction(swept, tickCount, shape)
            : swept
      const paths = getDialTickPaths(layout, fraction, trail)
      const drawn = JSON.stringify(paths)
      if (drawn !== lit.current) {
        lit.current = drawn
        trackRef.current?.setAttribute("d", paths.track)
        Array.from(litRef.current?.children ?? []).forEach((path, index) => {
          const layer = paths.lit[index]
          path.setAttribute("d", layer?.d ?? "")
          path.setAttribute("stroke-opacity", String(layer?.opacity ?? 0))
        })
      }
      const pointer = pointerRef.current
      if (pointer) {
        const { tail, tip } = getDialNeedle(layout, fraction)
        pointer.setAttribute("x1", String(tail.x))
        pointer.setAttribute("y1", String(tail.y))
        pointer.setAttribute("x2", String(tip.x))
        pointer.setAttribute("y2", String(tip.y))
      }
      const readout = getDialReadout(
        part,
        getDialReading({
          part,
          needle: needle / SCALE_UNITS,
          origin: origin / SCALE_UNITS,
          live,
        }),
        formatValue
      )
      const text = readoutRef.current
      if (text && text.textContent !== readout) text.textContent = readout
    },
    [layout, part, stepped, tickCount, shape, trail, live, formatValue]
  )
  useNeedle({ ref, part, order, live, enabled: animate, draw })
  const scaleSpan = part.max - part.min

  return (
    <div
      {...(isAwaiting
        ? { "aria-hidden": true }
        : {
            role: "meter",
            "aria-label": part.label,
            "aria-valuemin": part.min,
            "aria-valuemax": part.max,
            "aria-valuenow": part.value ?? undefined,
            "aria-valuetext": getDialValueText(part, formatValue),
          })}
      data-slot="instrument-dial-item"
      className="cn-instrument-dial-item flex min-w-0 flex-col items-center"
    >
      <div
        ref={ref}
        data-slot="chart-plot"
        data-shape={shape}
        data-awaiting={isAwaiting || undefined}
        className="cn-chart-plot cn-instrument-dial-plot relative"
      >
        {layout && (
          <svg
            aria-hidden
            width={layout.center.x * 2}
            height={size?.height}
            className="absolute inset-0 overflow-visible"
          >
            <path
              ref={trackRef}
              data-slot="instrument-dial-track"
              className="cn-instrument-dial-track"
            />
            <g ref={litRef} stroke={color}>
              {Array.from({ length: TRAIL_STEPS }, (_, step) => (
                <path
                  key={step}
                  data-slot="instrument-dial-tick"
                  className="cn-instrument-dial-tick"
                />
              ))}
            </g>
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
            {hasNeedle && part.value !== null && (
              <g
                data-slot="instrument-dial-needle"
                className="cn-instrument-dial-needle"
              >
                <line ref={pointerRef} />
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
        {layout && !isAwaiting && (
          <div
            ref={readoutRef}
            aria-hidden
            data-slot="instrument-dial-value"
            className="cn-instrument-dial-value pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap"
            style={{
              left: layout.readout.position.x,
              top: layout.readout.position.y,
              fontSize: layout.readout.fontSize,
            }}
          />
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
  const isAwaiting = isEmpty && loading
  const dials = isAwaiting
    ? getAwaitedDialParts({ valueKey, min, max, config })
    : parts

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
          isAwaiting={isAwaiting}
        />
      ))}
      {isEmpty && !isAwaiting && (
        <div className="cn-instrument-dial-empty relative">
          <ChartEmpty>{empty}</ChartEmpty>
        </div>
      )}
    </div>
  )
}

export { InstrumentDial, type InstrumentDialProps }
