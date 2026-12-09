"use client"

import * as React from "react"
import { cn } from "cn"

import {
  getScaledDuration,
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
} from "@/registry/bases/__base__/lib/chart-model"
import {
  burstGrains,
  createGrainMotion,
  getParticleBarAt,
  getParticleCounts,
  getParticleFrame,
  getParticleLayout,
  getParticleParts,
  getParticleReadout,
  getParticleTable,
  getParticleTransition,
  getParticleValueAt,
  isGrainMotionAtRest,
  pushGrains,
  stepGrainMotion,
  type GrainMotion,
  type ParticleGrain,
  type ParticleLayout,
  type ParticlePour,
  type ParticleTransition,
} from "@/registry/bases/__base__/lib/chart-particle-model"
import {
  ChartDataTable,
  ChartEmpty,
  ChartInspector,
  getChartColor,
  useChartSize,
} from "@/registry/bases/__base__/ui/chart-kit"

// A bar chart of sand. Each bar is a glass of loosely packed grains with a
// mounded top; the first time the chart is on screen the grains pour in,
// and when the data changes they fly from the piles that shrink to the
// piles that grow, the values counting with them. A pointer moving through
// a pile sloshes its grains and a press bursts its top. Grains are drawn on
// a canvas, since a chart holds thousands; values and names are text.

type ParticleChartProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  /** The field naming each bar. */
  nameKey?: keyof TDatum & string
  /** The field holding each bar's value. */
  valueKey?: keyof TDatum & string
  /** The value at the top of the glass; the largest value by default. */
  max?: number
  /** Labels and colours, keyed by the bars' names. One hue by default. */
  config?: ChartConfig
  /** The chart's accessible name. */
  label: string
  grain?: ParticleGrain
  /** Grains fall from a column over each bar, or straight down as rain. */
  pour?: ParticlePour
  /** Each bar's empty glass, drawn in faint grains. */
  track?: boolean
  /** Each bar's value over its pile. */
  values?: boolean
  /** A pointer sloshes the sand; a press bursts a pile's top. */
  interactive?: boolean
  formatValue?: (value: number, key: string) => string
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
} & Omit<React.ComponentProps<"div">, "children">

const NO_CONFIG: ChartConfig = {}
/** Pixels between grain centres on the web. */
const GRAIN_SPACING = 3
/** How long a pour and a transfer take, in reveal roles. */
const POUR_REVEALS = 1.8
const TRANSFER_REVEALS = 1.5

type Run = {
  transition: ParticleTransition
  start: number
  duration: number
  /** Values to count from, per bar. */
  fromValues: number[]
}

function readRevealDuration(element: Element) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0
  const style = getComputedStyle(element)
  return getScaledDuration(
    style.getPropertyValue("--motion-reveal"),
    style.getPropertyValue("--motion-scale")
  )
}

function getLayoutKey(layout: ParticleLayout) {
  return `${layout.size.width}x${layout.size.height}:${layout.bars
    .map((bar) => `${bar.id}/${bar.capacity}`)
    .join(",")}`
}

function drawGrain(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  grain: ParticleGrain
) {
  if (grain === "square") {
    context.rect(x - radius, y - radius, radius * 2, radius * 2)
    return
  }
  context.moveTo(x + radius, y)
  context.arc(x, y, radius, 0, Math.PI * 2)
}

function ParticleChart<TDatum extends ChartDatum>({
  data,
  nameKey = "name",
  valueKey = "value",
  max,
  config = NO_CONFIG,
  label,
  grain = "circle",
  pour = "stream",
  track = true,
  values = true,
  interactive = true,
  formatValue,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  className,
  ...props
}: ParticleChartProps<TDatum>) {
  const { ref: plotRef, size, fontSize } = useChartSize<HTMLDivElement>()
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const probesRef = React.useRef<HTMLDivElement>(null)
  const [active, setActive] = React.useState<number | null>(null)

  const parts = React.useMemo(
    () => getParticleParts({ data, nameKey, valueKey, config }),
    [data, nameKey, valueKey, config]
  )
  const layout = React.useMemo(
    () =>
      size
        ? getParticleLayout({
            parts,
            size,
            spacing: GRAIN_SPACING,
            max,
            fontSize,
          })
        : null,
    [parts, size, max, fontSize]
  )
  const table = React.useMemo(
    () => getParticleTable(parts, formatValue),
    [parts, formatValue]
  )

  // What the canvas shows: the counts resting in each pile and the values
  // they read, updated each frame while grains move.
  const [shown, setShown] = React.useState<{
    counts: number[]
    values: (number | null)[]
  }>({ counts: [], values: [] })
  // The values last drawn, for a transfer to count on from.
  const shownValues = React.useRef<(number | null)[]>([])
  const run = React.useRef<Run | null>(null)
  const motions = React.useRef<GrainMotion[]>([])
  const drawn = React.useRef<{ key: string; counts: number[] } | null>(null)
  const frame = React.useRef(0)
  const [isVisible, setIsVisible] = React.useState(false)
  const activeRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    const element = plotRef.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => setIsVisible(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.25 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [plotRef])

  const draw = React.useCallback(
    (
      counts: readonly number[],
      flying: ReturnType<typeof getParticleFrame>["flying"]
    ) => {
      const canvas = canvasRef.current
      const probes = probesRef.current
      if (!canvas || !probes || !layout) return
      const ratio = window.devicePixelRatio || 1
      const width = Math.round(layout.size.width * ratio)
      const height = Math.round(layout.size.height * ratio)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      const context = canvas.getContext("2d")
      if (!context) return
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, layout.size.width, layout.size.height)
      const colors = [...probes.children].map(
        (probe) => getComputedStyle(probe).color
      )
      // The track probe always renders first.
      const [trackColor] = colors
      if (trackColor === undefined) return
      const radius = layout.grainRadius
      const highlighted = activeRef.current

      layout.bars.forEach((bar, index) => {
        const count = Math.min(bar.capacity, counts[index] ?? 0)
        const motion = motions.current[index]
        context.globalAlpha =
          highlighted !== null && highlighted !== index ? 0.4 : 1
        if (track) {
          context.beginPath()
          for (let slot = count; slot < bar.capacity; slot++) {
            const x = bar.slots[slot * 2]
            const y = bar.slots[slot * 2 + 1]
            if (x === undefined || y === undefined) continue
            drawGrain(context, x, y, radius, grain)
          }
          context.fillStyle = trackColor
          context.fill()
        }
        context.beginPath()
        for (let slot = 0; slot < count; slot++) {
          const x = bar.slots[slot * 2]
          const y = bar.slots[slot * 2 + 1]
          if (x === undefined || y === undefined) continue
          drawGrain(
            context,
            x + (motion?.offsetX[slot] ?? 0),
            y + (motion?.offsetY[slot] ?? 0),
            radius,
            grain
          )
        }
        context.fillStyle = colors[index + 1] ?? trackColor
        context.fill()
      })
      for (const grainInFlight of flying) {
        context.globalAlpha = grainInFlight.opacity
        context.beginPath()
        drawGrain(context, grainInFlight.x, grainInFlight.y, radius, grain)
        context.fillStyle = colors[grainInFlight.bar + 1] ?? trackColor
        context.fill()
      }
      context.globalAlpha = 1
    },
    [layout, track, grain]
  )

  // The frame loop: runs while a transition plays or grains still slosh,
  // then stops until something moves them again.
  const play = React.useCallback(() => {
    cancelAnimationFrame(frame.current)
    if (!layout) return
    let last = 0
    const tick = (now: number) => {
      const current = run.current
      const progress = current
        ? Math.min(1, (now - current.start) / Math.max(1, current.duration))
        : 1
      const transitionFrame = current
        ? getParticleFrame(layout, current.transition, progress)
        : {
            counts: drawn.current?.counts ?? getParticleCounts(layout),
            flying: [],
          }
      const elapsed = last ? (now - last) / 1000 : 0
      last = now
      let isResting = true
      for (const motion of motions.current) {
        stepGrainMotion(motion, elapsed)
        if (!isGrainMotionAtRest(motion)) isResting = false
      }
      draw(transitionFrame.counts, transitionFrame.flying)
      const values = layout.bars.map((bar, index) => {
        if (bar.value === null) return null
        if (!current) return bar.value
        return getParticleValueAt({
          from: current.fromValues[index] ?? 0,
          to: bar.value,
          fromCount: current.transition.from[index] ?? 0,
          toCount: current.transition.to[index] ?? 0,
          count: transitionFrame.counts[index] ?? 0,
        })
      })
      shownValues.current = values
      setShown({ counts: transitionFrame.counts, values })
      if (progress >= 1) run.current = null
      if (progress < 1 || !isResting) {
        frame.current = requestAnimationFrame(tick)
      }
    }
    frame.current = requestAnimationFrame(tick)
  }, [layout, draw])

  // A new layout or new data: pour in the first time, then move grains
  // between piles. A new size redraws in place.
  React.useEffect(() => {
    const element = plotRef.current
    if (!layout || !element || !isVisible) return
    const key = getLayoutKey(layout)
    const target = getParticleCounts(layout)
    const previous = drawn.current
    const duration = animate ? readRevealDuration(element) : 0
    if (previous?.key !== key) {
      motions.current = layout.bars.map((bar) =>
        createGrainMotion(bar.capacity)
      )
    }
    const isFirst = previous === null
    const isSameGlass = previous?.key === key
    if (duration > 0 && (isFirst || isSameGlass)) {
      const from = isFirst ? target.map(() => 0) : previous.counts
      const fromValues = layout.bars.map((_, index) =>
        isFirst ? 0 : (shownValues.current[index] ?? 0)
      )
      run.current = {
        transition: getParticleTransition({ layout, from, to: target, pour }),
        start: performance.now(),
        duration: duration * (isFirst ? POUR_REVEALS : TRANSFER_REVEALS),
        fromValues,
      }
    } else {
      run.current = null
    }
    drawn.current = { key, counts: target }
    play()
  }, [layout, isVisible, animate, pour, play, plotRef])

  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // Redraw when the theme changes, since canvas colours are resolved once.
  React.useEffect(() => {
    const observer = new MutationObserver(() => {
      if (!run.current) play()
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    })
    return () => observer.disconnect()
  }, [play])

  // Redraw on inspection, so the other piles dim.
  React.useEffect(() => {
    activeRef.current = active
    if (!run.current) play()
  }, [active, play])

  // --- Pointer -------------------------------------------------------------

  const pointer = React.useRef<{ x: number; y: number; time: number } | null>(
    null
  )
  const canMove = () =>
    interactive &&
    animate &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const slosh = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!layout || !canMove()) return
    const box = event.currentTarget.getBoundingClientRect()
    const point = { x: event.clientX - box.left, y: event.clientY - box.top }
    const previous = pointer.current
    pointer.current = { ...point, time: event.timeStamp }
    if (!previous) return
    const elapsed = Math.max(1, event.timeStamp - previous.time) / 1000
    const index = getParticleBarAt(layout, point)
    const bar = layout.bars[index]
    const motion = motions.current[index]
    if (!bar || !motion) return
    pushGrains({
      motion,
      bar,
      count: shown.counts[index] ?? bar.count,
      pointer: point,
      velocity: {
        x: (point.x - previous.x) / elapsed,
        y: (point.y - previous.y) / elapsed,
      },
      reach: layout.spacing * 6,
    })
    if (!run.current) play()
  }

  const burst = (index: number) => {
    const bar = layout?.bars[index]
    const motion = motions.current[index]
    if (!layout || !bar || !motion || !canMove()) return
    burstGrains({
      motion,
      count: shown.counts[index] ?? bar.count,
      layer: Math.max(4, Math.round((bar.width / layout.spacing) * 2)),
      random: Math.random,
    })
    if (!run.current) play()
  }

  // --- Inspection ----------------------------------------------------------

  const activeIndex =
    active !== null && layout && active < layout.bars.length ? active : null
  const inspect = (next: number | null) => {
    setActive(next)
    if (!onActiveChange) return
    const part = next === null ? undefined : parts[next]
    const datum = part === undefined ? undefined : data[part.row]
    onActiveChange(
      part && datum !== undefined
        ? { index: part.row, datum, key: part.id }
        : null
    )
  }
  const activePart = activeIndex === null ? undefined : parts[activeIndex]
  const valueText =
    activePart === undefined
      ? undefined
      : `${activePart.label}: ${getParticleReadout(activePart, activePart.value, formatValue)}`

  const isEmpty = parts.length === 0
  const band =
    layout && layout.bars.length > 0
      ? layout.size.width / layout.bars.length
      : 0

  return (
    <div
      data-slot="particle-chart"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cn("cn-particle-chart flex flex-col", className)}
      {...props}
    >
      <div
        ref={plotRef}
        data-slot="chart-plot"
        data-interactive={interactive || undefined}
        className="cn-chart-plot cn-particle-chart-plot relative w-full"
        onPointerMove={slosh}
        onPointerLeave={() => {
          pointer.current = null
        }}
        onClick={(event) => {
          if (!layout) return
          const box = event.currentTarget.getBoundingClientRect()
          const index = getParticleBarAt(layout, {
            x: event.clientX - box.left,
            y: event.clientY - box.top,
          })
          if (index >= 0) burst(index)
        }}
        onKeyDown={(event) => {
          if (activeIndex === null) return
          if (event.key !== "Enter" && event.key !== " ") return
          event.preventDefault()
          burst(activeIndex)
        }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          data-slot="particle-chart-canvas"
          className="absolute inset-0 size-full"
        />
        {/* Colours the canvas reads: the track first, then each bar's. */}
        <div ref={probesRef} aria-hidden hidden>
          <span className="cn-particle-chart-track" />
          {parts.map((part) => (
            <span key={part.id} style={{ color: getChartColor(part.paint) }} />
          ))}
        </div>
        {layout &&
          layout.bars.map((bar, index) => {
            const count = shown.counts[index] ?? 0
            const crest = bar.crest[Math.min(bar.capacity, count)]
            const isShowing =
              (values || index === activeIndex) &&
              bar.value !== null &&
              crest !== undefined
            return (
              <React.Fragment key={bar.id}>
                {isShowing && (
                  <div
                    aria-hidden
                    data-slot="particle-chart-value"
                    data-dimmed={
                      (activeIndex !== null && activeIndex !== index) ||
                      undefined
                    }
                    className="cn-particle-chart-value pointer-events-none absolute -translate-x-1/2 -translate-y-full text-center whitespace-nowrap"
                    style={{
                      left: bar.x + bar.width / 2,
                      top: crest - 4,
                    }}
                  >
                    {getParticleReadout(
                      bar,
                      shown.values[index] ?? bar.value,
                      formatValue
                    )}
                  </div>
                )}
                <div
                  aria-hidden
                  data-slot="particle-chart-name"
                  data-active={index === activeIndex || undefined}
                  className="cn-particle-chart-name pointer-events-none absolute -translate-x-1/2 truncate text-center"
                  style={{
                    left: bar.x + bar.width / 2,
                    top: layout.baseline + 6,
                    maxWidth: band - 4,
                  }}
                >
                  {bar.label}
                </div>
              </React.Fragment>
            )
          })}
        {isEmpty && !loading && <ChartEmpty>{empty}</ChartEmpty>}
        {!isEmpty && layout && (
          <ChartInspector
            label={label}
            count={layout.bars.length}
            active={activeIndex}
            onActiveChange={inspect}
            getIndexAt={(point) => getParticleBarAt(layout, point)}
            valueText={valueText}
          />
        )}
      </div>
      <ChartDataTable label={label} table={table} />
    </div>
  )
}

export { ParticleChart, type ParticleChartProps }
