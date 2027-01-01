"use client"

import * as React from "react"
import { cn } from "cn"

import {
  CHART_LABEL_GAP,
  type ChartTick,
} from "@/registry/bases/__base__/lib/chart-cartesian-model"
import {
  CHART_LABELS,
  type ChartLabels,
} from "@/registry/bases/__base__/lib/chart-labels"
import {
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
  type ChartDomain,
  type ChartPoint,
  type ChartSeries,
  type ChartSize,
  type ChartTableData,
  type ChartTooltipContent,
  type ChartTooltipState,
  formatChartNumber,
  formatChartPercent,
  getChartSeries,
  getCubicBezier,
  getNearestIndex,
  getScaledDuration,
  getSteadyDrawOrder,
  getSteppedIndex,
  getTooltipPosition,
  getTooltipText,
  parseCubicBezier,
} from "@/registry/bases/__base__/lib/chart-model"
import {
  type ChartScale,
  type ChartStack,
  getChartRows,
  getLineChartModel,
  getLineTable,
  getLineTooltip,
  getSeriesCover,
  interpolateLineSeries,
  type LineSeriesGeometry,
} from "@/registry/bases/__base__/lib/chart-plot-model"
import {
  getWeekStart,
  useLabels,
  useLocale,
} from "@/registry/bases/__base__/lib/locale"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  ChartLayers,
  ChartLayersProvider,
  type ChartPlotFrame,
  ChartReferences,
  getChartColor,
} from "@/registry/bases/__base__/ui/chart-layers"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

// The parts every chart is drawn with: its measured plot, the motion it reads
// from the theme, the tooltip, the legend, the axes and gridlines, the
// keyboard inspector and the hidden data table. Chart Plot puts them together
// around marks of an app's own, and the line and area charts around theirs.
// The geometry comes from the shared models in lib/, which React Native draws
// from too.

// --- Size ----------------------------------------------------------------------

/**
 * The plot's size and font size, measured. Charts draw nothing until both
 * are known, so the server renders an empty frame of the right height.
 */
function useChartSize<TElement extends HTMLElement>() {
  const ref = React.useRef<TElement>(null)
  const [measure, setMeasure] = React.useState<{
    size: ChartSize
    fontSize: number
  } | null>(null)

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    // The observer reports the first size as soon as it starts observing.
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect()
      const fontSize = Number.parseFloat(getComputedStyle(element).fontSize)
      setMeasure((current) =>
        current &&
        current.size.width === width &&
        current.size.height === height &&
        current.fontSize === fontSize
          ? current
          : { size: { width, height }, fontSize }
      )
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, size: measure?.size ?? null, fontSize: measure?.fontSize ?? 12 }
}

// --- Motion --------------------------------------------------------------------

type ChartMotionRole = "reveal" | "move"

type ChartTiming = { duration: number; easing: (progress: number) => number }

const EASE_FALLBACK = getCubicBezier([0.23, 1, 0.32, 1])

/**
 * A role's timing as the theme sets it on this element: `data-motion` on any
 * ancestor retimes it, `--motion-scale` stretches it, and Reduce Motion
 * turns it off.
 */
function readChartTiming(element: Element, role: ChartMotionRole): ChartTiming {
  if (isMotionReduced()) {
    return { duration: 0, easing: EASE_FALLBACK }
  }
  const style = getComputedStyle(element)
  const curve = parseCubicBezier(
    style.getPropertyValue(
      role === "reveal" ? "--motion-ease-enter" : "--motion-ease-move"
    )
  )
  return {
    // The minified stylesheet writes 250ms as .25s, so the unit is read.
    duration: getScaledDuration(
      style.getPropertyValue(`--motion-${role}`),
      style.getPropertyValue("--motion-scale")
    ),
    easing: curve ? getCubicBezier(curve) : EASE_FALLBACK,
  }
}

function animateProgress(
  timing: ChartTiming,
  onFrame: (progress: number) => void
) {
  if (timing.duration <= 0) {
    onFrame(1)
    return () => {}
  }
  let frame = 0
  const start = performance.now()
  const tick = (now: number) => {
    const linear = Math.min(1, (now - start) / timing.duration)
    onFrame(timing.easing(linear))
    if (linear < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

/**
 * The draw-in: 0 until the chart is first on screen, then 1 over the reveal
 * role's duration. Once per mount; 1 straight away when `enabled` is off,
 * and on mount under Reduce Motion, where the plot fades in instead.
 */
function useChartReveal(
  ref: React.RefObject<Element | null>,
  enabled: boolean,
  onFrame?: (progress: number) => void
) {
  const [progress, setProgress] = React.useState(enabled ? 0 : 1)
  const onProgress = onFrame ?? setProgress
  const hasStarted = React.useRef(!enabled)

  React.useEffect(() => {
    const element = ref.current
    if (!element || hasStarted.current) return
    // Reduce Motion: no sweep or growth. The chart is drawn at once and the
    // plot's SVG fades in instead (cn-chart-plot's motion-reduce rule).
    if (isMotionReduced()) {
      hasStarted.current = true
      onProgress(1)
      return
    }
    let cancel = () => {}
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        hasStarted.current = true
        cancel = animateProgress(readChartTiming(element, "reveal"), onProgress)
      },
      { threshold: 0.25 }
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      cancel()
    }
  }, [onProgress, ref])

  return progress
}

/**
 * A value that morphs to each new target on the move role. `animateKey`
 * says when a change is the data's (morph) rather than the size's (jump);
 * `interpolate` returns null when two values can't morph, and the chart
 * jumps to the new one.
 */
function useChartTween<TValue>(
  ref: React.RefObject<Element | null>,
  target: TValue,
  interpolate: (from: TValue, to: TValue, progress: number) => TValue | null,
  animateKey: unknown
) {
  const [tween, setTween] = React.useState({
    from: target,
    to: target,
    key: animateKey,
    progress: 1,
    run: 0,
  })

  const blend = (from: TValue, to: TValue, progress: number) =>
    progress >= 1 ? to : (interpolate(from, to, progress) ?? to)

  if (tween.to !== target) {
    const isDataChange = tween.key !== animateKey
    setTween({
      from: isDataChange ? blend(tween.from, tween.to, tween.progress) : target,
      to: target,
      key: animateKey,
      progress: isDataChange ? 0 : 1,
      run: tween.run + (isDataChange ? 1 : 0),
    })
  }

  const { run } = tween
  React.useEffect(() => {
    const element = ref.current
    if (run === 0 || !element) return
    return animateProgress(readChartTiming(element, "move"), (progress) =>
      setTween((current) =>
        current.run === run ? { ...current, progress } : current
      )
    )
  }, [run, ref])

  return blend(tween.from, target, tween.progress)
}

/** The tooltip role's exit, as the theme sets it on this element. */
function readChartExitDuration(element: Element) {
  const style = getComputedStyle(element)
  return getScaledDuration(
    style.getPropertyValue("--motion-tooltip-exit"),
    style.getPropertyValue("--motion-scale")
  )
}

/**
 * The inspected mark, held for the tooltip role's exit after inspection
 * ends, so the readout fades out instead of vanishing. Pass a number or a
 * string, never an object: a new object every render would never settle.
 */
function useChartPresence<TValue extends number | string>(
  ref: React.RefObject<Element | null>,
  value: TValue | null
) {
  const [held, setHeld] = React.useState<TValue | null>(value)
  if (value !== null && held !== value) setHeld(value)
  const isLeaving = value === null && held !== null

  React.useEffect(() => {
    if (!isLeaving) return
    const element = ref.current
    const duration = element ? readChartExitDuration(element) : 0
    if (duration <= 0) {
      setHeld(null)
      return
    }
    const timer = window.setTimeout(() => setHeld(null), duration)
    return () => window.clearTimeout(timer)
  }, [isLeaving, ref])

  return { value: value ?? held, isLeaving }
}

/**
 * Tweened marks in a steady drawing order, so a mark that starts leaving
 * keeps its place in the DOM and its fade runs: the tweens list leaving
 * marks last, and moving an element drops its CSS transitions. Pass a
 * `getKey` defined outside the component, so the result stays memoized.
 */
function useChartDrawOrder<TItem>(
  items: readonly TItem[],
  getKey: (item: TItem) => string
): readonly TItem[] {
  const keys = items.map(getKey)
  const [order, setOrder] = React.useState<readonly string[]>(keys)
  const nextOrder = getSteadyDrawOrder(order, keys)
  if (nextOrder !== order) setOrder(nextOrder)

  return React.useMemo(() => {
    const byKey = new Map(items.map((item) => [getKey(item), item]))
    const ordered = nextOrder.flatMap((key) => {
      const item = byKey.get(key)
      return item === undefined ? [] : [item]
    })
    const isInOrder = ordered.every(
      (item, position) => item === items[position]
    )
    return isInOrder ? items : ordered
  }, [items, nextOrder, getKey])
}

// --- State ---------------------------------------------------------------------

/**
 * Which series the legend has hidden, and the one it spotlights. The last
 * visible series can't be hidden, so the chart never goes blank.
 */
function useChartLegendState(config: ChartConfig) {
  const [hidden, setHidden] = React.useState<ReadonlySet<string>>(new Set())
  const [spotlight, setSpotlight] = React.useState<string | null>(null)
  const count = Object.keys(config).length

  const toggle = React.useCallback(
    (key: string) => {
      // A press ends the spotlight: a hidden series has nothing to light, and
      // the rest shouldn't stay dimmed until the pointer leaves.
      setSpotlight(null)
      setHidden((current) => {
        const next = new Set(current)
        if (next.has(key)) next.delete(key)
        else if (count - next.size > 1) next.add(key)
        return next
      })
    },
    [count]
  )

  return { hidden, toggle, spotlight, setSpotlight }
}

/**
 * The value axis's ends as one object while they stay the same: an app writes
 * them in place, `domain={[0, 100]}`, which is a new list every render.
 */
function useChartDomain(domain: ChartDomain | undefined) {
  const low = domain?.[0]
  const high = domain?.[1]
  return React.useMemo<ChartDomain | undefined>(
    () => (low === undefined || high === undefined ? undefined : [low, high]),
    [low, high]
  )
}

// --- SVG parts -----------------------------------------------------------------

function ChartGrid({
  ticks,
  orientation = "horizontal",
  start,
  end,
  className,
}: {
  ticks: readonly ChartTick[]
  /** Horizontal lines across a vertical chart; vertical for a horizontal one. */
  orientation?: "horizontal" | "vertical"
  start: number
  end: number
  className?: string
}) {
  return (
    <g data-slot="chart-grid" className={cn("cn-chart-grid", className)}>
      {ticks.map((tick) =>
        orientation === "horizontal" ? (
          <line
            key={tick.value}
            x1={start}
            x2={end}
            y1={Math.round(tick.position) + 0.5}
            y2={Math.round(tick.position) + 0.5}
          />
        ) : (
          <line
            key={tick.value}
            y1={start}
            y2={end}
            x1={Math.round(tick.position) + 0.5}
            x2={Math.round(tick.position) + 0.5}
          />
        )
      )}
    </g>
  )
}

/**
 * Labels along an axis. `side` is where they sit: `start` before the plot
 * (end-aligned), `bottom` under it (centred).
 */
function ChartAxis({
  ticks,
  side,
  offset,
  className,
}: {
  ticks: readonly { position: number; label: string }[]
  side: "start" | "bottom"
  /** The x the start labels end at, or the y the bottom labels sit on. */
  offset: number
  className?: string
}) {
  return (
    <g
      data-slot="chart-axis"
      className={cn("cn-chart-axis", className)}
      textAnchor={side === "start" ? "end" : "middle"}
    >
      {ticks.map((tick, index) =>
        side === "start" ? (
          <text
            key={`${tick.label}-${index}`}
            x={offset}
            y={tick.position}
            dominantBaseline="central"
          >
            {tick.label}
          </text>
        ) : (
          <text
            key={`${tick.label}-${index}`}
            x={tick.position}
            y={offset}
            dominantBaseline="hanging"
          >
            {tick.label}
          </text>
        )
      )}
    </g>
  )
}

/**
 * The vertical hairline that finds the inspected index. It mounts when a
 * mark is inspected and fades in, then glides from index to index: the group
 * moves, the line inside it fades.
 */
function ChartCrosshair({
  x,
  top,
  bottom,
  leaving,
  className,
}: {
  x: number
  top: number
  bottom: number
  /** Inspection has ended: the line fades out on the tooltip role's exit. */
  leaving?: boolean
  className?: string
}) {
  return (
    <g
      data-slot="chart-crosshair"
      data-leaving={leaving || undefined}
      className={cn("cn-chart-crosshair", className)}
      style={{ transform: `translateX(${Math.round(x) + 0.5}px)` }}
    >
      <line
        className="cn-chart-crosshair-line"
        x1={0}
        x2={0}
        y1={top}
        y2={bottom}
      />
    </g>
  )
}

/** A series' dot at the inspected index, ringed in the surface. */
function ChartDot({
  point,
  color,
  leaving,
  className,
}: {
  point: ChartPoint
  color: string
  /** Inspection has ended: the dot fades out on the tooltip role's exit. */
  leaving?: boolean
  className?: string
}) {
  return (
    <g
      data-slot="chart-dot"
      data-leaving={leaving || undefined}
      className={cn("cn-chart-dot", className)}
      style={{ transform: `translate(${point.x}px, ${point.y}px)` }}
    >
      <circle className="cn-chart-dot-mark" r={4} cx={0} cy={0} fill={color} />
    </g>
  )
}

/**
 * The category under the pointer on bar charts: a faint wash behind its
 * bars that glides to the next category, Fluid Hover's highlight for charts.
 */
function ChartBand({
  rect,
  leaving,
  className,
}: {
  rect: { x: number; y: number; width: number; height: number }
  /** Inspection has ended: the wash fades out on the tooltip role's exit. */
  leaving?: boolean
  className?: string
}) {
  return (
    <g
      data-slot="chart-band"
      data-leaving={leaving || undefined}
      className={cn("cn-chart-band", className)}
      style={{ transform: `translate(${rect.x}px, ${rect.y}px)` }}
    >
      <rect
        className="cn-chart-band-mark"
        width={rect.width}
        height={rect.height}
        rx={6}
      />
    </g>
  )
}

// --- Tooltip -------------------------------------------------------------------

/**
 * The readout for the inspected mark: its title, then a row per series with
 * the value first in weight. It is placed before its first paint, fades in,
 * and from the next frame on glides with the highlight.
 */
function ChartTooltip({
  content,
  anchor,
  frame,
  side = "end",
  leaving,
  className,
  children,
}: {
  content: ChartTooltipContent
  anchor: ChartPoint
  frame: ChartSize
  side?: "end" | "top"
  /** Inspection has ended: the tooltip fades out on its role's exit. */
  leaving?: boolean
  className?: string
  /** Replaces the title, the rows and the note inside the surface. */
  children?: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [size, setSize] = React.useState<ChartSize | null>(null)
  const [isGliding, setIsGliding] = React.useState(false)

  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setSize((current) =>
        current?.width === element.offsetWidth &&
        current.height === element.offsetHeight
          ? current
          : { width: element.offsetWidth, height: element.offsetHeight }
      )
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    const frame = requestAnimationFrame(() => setIsGliding(true))
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  const position = size
    ? getTooltipPosition({ anchor, frame, tooltip: size, side })
    : null
  const x = position?.x ?? anchor.x
  const y = position?.y ?? anchor.y

  return (
    <div
      ref={ref}
      data-slot="chart-tooltip"
      data-leaving={leaving || undefined}
      data-placed={size !== null || undefined}
      data-placement={position?.placement}
      data-gliding={isGliding || undefined}
      aria-hidden
      className={cn(
        "cn-chart-tooltip-positioner pointer-events-none absolute top-0 left-0 z-10",
        className
      )}
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <div
        data-slot="chart-tooltip-content"
        className="cn-chart-tooltip-content"
      >
        {children ?? <ChartTooltipRows content={content} />}
      </div>
    </div>
  )
}

/** The tooltip's own content: a title, a row per series and a note. */
function ChartTooltipRows({ content }: { content: ChartTooltipContent }) {
  return (
    <>
      <div data-slot="chart-tooltip-title" className="cn-chart-tooltip-title">
        {content.title}
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] items-center">
        {content.rows.map((row) => (
          <div
            key={row.key}
            data-slot="chart-tooltip-row"
            className="cn-chart-tooltip-row col-span-3 grid grid-cols-subgrid items-center"
          >
            <span
              data-slot="chart-tooltip-key"
              data-dashed={row.dashed || undefined}
              className="cn-chart-tooltip-key"
              style={{ color: getChartColor(row.paint) }}
            />
            <span
              data-slot="chart-tooltip-label"
              className="cn-chart-tooltip-label truncate"
            >
              {row.label}
            </span>
            <span
              data-slot="chart-tooltip-value"
              className="cn-chart-tooltip-value"
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
      {/* Always mounted and hidden without a note: on a page with ancestor
          `:has()` rules every DOM insertion restyles the whole page, and
          the pointer crosses marks with and without notes. */}
      <div
        data-slot="chart-tooltip-note"
        hidden={!content.note}
        className="cn-chart-tooltip-note"
      >
        {content.note}
      </div>
    </>
  )
}

/** The tooltip, with an app's own content when it draws some. */
function ChartReadout<TDatum extends ChartDatum>({
  index,
  datum,
  content,
  renderTooltip,
  ...props
}: Omit<React.ComponentProps<typeof ChartTooltip>, "children"> & {
  index: number
  datum: TDatum
  renderTooltip?: (state: ChartTooltipState<TDatum>) => React.ReactNode
}) {
  if (!renderTooltip) return <ChartTooltip content={content} {...props} />
  const children = renderTooltip({ index, datum, content })
  // Nothing to show for this row, so no empty surface either.
  if (children === null || children === undefined || children === false) {
    return null
  }
  return (
    <ChartTooltip content={content} {...props}>
      {children}
    </ChartTooltip>
  )
}

// --- Legend --------------------------------------------------------------------

/**
 * A toggle per series: pressing hides or shows it, pointing at it
 * spotlights it. Each key mirrors the series' mark: a line for lines, a
 * square for areas and bars.
 */
function ChartLegend({
  series,
  hidden,
  onToggle,
  onSpotlight,
  shape = "square",
  labels,
  className,
}: {
  series: readonly ChartSeries[]
  hidden: ReadonlySet<string>
  onToggle: (key: string) => void
  onSpotlight: (key: string | null) => void
  shape?: "line" | "square"
  labels?: Partial<ChartLabels>
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  return (
    <ul
      data-slot="chart-legend"
      aria-label={words.series}
      className={cn("cn-chart-legend flex flex-wrap items-center", className)}
      onPointerLeave={() => onSpotlight(null)}
    >
      {series.map((item) => {
        const isHidden = hidden.has(item.key)
        return (
          <li key={item.key} className="flex">
            <button
              type="button"
              data-slot="chart-legend-item"
              aria-pressed={!isHidden}
              data-hidden={isHidden || undefined}
              className="cn-chart-legend-item inline-flex items-center outline-none select-none"
              onClick={() => onToggle(item.key)}
              onPointerEnter={() => onSpotlight(isHidden ? null : item.key)}
              onFocus={() => onSpotlight(isHidden ? null : item.key)}
              onBlur={() => onSpotlight(null)}
            >
              <span
                data-slot="chart-legend-key"
                data-shape={shape}
                data-dashed={item.dashed || undefined}
                className="cn-chart-legend-key"
                style={{ color: getChartColor(item.paint) }}
              />
              {item.label}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// --- Inspector -----------------------------------------------------------------

/**
 * The keyboard's and the pointer's way into the marks: a slider over the
 * plot. The pointer picks the nearest mark, arrows step, Home and End jump,
 * and the value text reads what the tooltip shows. `getStep` replaces the
 * steps for charts laid out in two dimensions, such as a grid of days.
 */
function ChartInspector({
  label,
  count,
  active,
  onActiveChange,
  getIndexAt,
  getStep = getSteppedIndex,
  valueText,
  labels,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  label: string
  count: number
  active: number | null
  onActiveChange: (index: number | null) => void
  getIndexAt: (point: ChartPoint) => number
  /** Where a key moves the inspected mark, or null for keys that don't. */
  getStep?: (current: number, key: string, count: number) => number | null
  valueText?: string
  labels?: Partial<ChartLabels>
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  const isFocused = React.useRef(false)
  const reported = React.useRef(active)

  // Every report re-renders the chart, so a pointer moving within one mark
  // reports nothing. `active` resets itself on data changes; the last report
  // covers charts that pass only part of their state (Sankey's nodes).
  const report = (next: number | null) => {
    if (next === active && next === reported.current) return
    reported.current = next
    onActiveChange(next)
  }

  const fromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const index = getIndexAt({
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    })
    report(index < 0 ? null : index)
  }

  return (
    <div
      role="slider"
      tabIndex={count > 0 ? 0 : -1}
      data-slot="chart-inspector"
      aria-label={words.inspect(label)}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, count - 1)}
      aria-valuenow={active ?? 0}
      aria-valuetext={valueText}
      aria-orientation="horizontal"
      className={cn(
        "cn-chart-inspector absolute inset-0 touch-pan-y outline-none",
        className
      )}
      onPointerMove={fromPointer}
      onPointerDown={fromPointer}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !isFocused.current) {
          report(null)
        }
      }}
      onKeyDown={(event) => {
        const next = getStep(active ?? -1, event.key, count)
        if (next === null) {
          if (event.key === "Escape") report(null)
          return
        }
        event.preventDefault()
        report(next)
      }}
      onFocus={() => {
        isFocused.current = true
      }}
      onBlur={() => {
        isFocused.current = false
        report(null)
      }}
      {...props}
    />
  )
}

// --- Table ---------------------------------------------------------------------

/** The values as a table, for screen readers: all of them, or an even spread
 * of long data, which the caption says. Memoized: every chart passes a
 * memoized table, so hovering doesn't rebuild hundreds of hidden rows. */
const ChartDataTable = React.memo(function ChartDataTable({
  label,
  table,
  labels,
  className,
}: {
  label: string
  table: ChartTableData
  labels?: Partial<ChartLabels>
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  return (
    // A table grows past the one pixel `sr-only` gives it, and 500 rows of it
    // made the page scroll on below its end. A box around it holds.
    <div data-slot="chart-table" className={cn("sr-only", className)}>
      <table>
        <caption>
          {table.total === undefined
            ? label
            : `${label}. ${words.rows(table.rows.length, table.total)}`}
        </caption>
        <thead>
          <tr>
            <td />
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={`${row.header}-${index}`}>
              <th scope="row">{row.header}</th>
              {row.cells.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
})

/**
 * A minimal chart's first and last labels under the plot, in place of an
 * axis: the range the marks cover, and its line before the data. Hidden from
 * screen readers, which read every label in the data table.
 */
function ChartEnds({
  labels,
  className,
}: {
  labels: readonly string[]
  className?: string
}) {
  return (
    <div
      aria-hidden
      data-slot="chart-ends"
      className={cn("cn-chart-ends flex justify-between", className)}
    >
      <span>{labels[0] ?? "\u00a0"}</span>
      {labels.length > 1 && <span>{labels.at(-1)}</span>}
    </div>
  )
}

/** A plot with nothing to draw: why, or a placeholder until its first data is in. */
function ChartEmpty({
  loading = false,
  labels,
  children,
  className,
}: {
  loading?: boolean
  labels?: Partial<ChartLabels>
  children?: React.ReactNode
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  if (loading)
    return (
      <Skeleton
        data-slot="chart-skeleton"
        className={cn("absolute inset-0", className)}
      />
    )
  return (
    <div
      data-slot="chart-empty"
      className={cn(
        "cn-chart-empty absolute inset-0 flex items-center justify-center",
        className
      )}
    >
      {children ?? words.empty}
    </div>
  )
}

// --- Plot ----------------------------------------------------------------------

type ChartPlotProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  config: ChartConfig
  /** The field each datum is placed by along the index axis. */
  index: keyof TDatum & string
  /** The chart's accessible name. */
  label: string
  /**
   * Rows side by side, or each at its date. A time axis reads a `Date`, an ISO
   * string or a timestamp, sorts the rows and leaves out dates it can't read.
   */
  scale?: ChartScale
  /** The value axis's ends. One left `"auto"` is worked out from the data. */
  domain?: ChartDomain
  formatValue?: (value: number, key: string) => string
  formatIndex?: (value: string, datum: TDatum) => string
  /** Draws what's inside the tooltip; nothing returned shows no tooltip. */
  renderTooltip?: (state: ChartTooltipState<TDatum>) => React.ReactNode
  legend?: boolean
  /**
   * No axes or gridlines, only the first and last labels under the plot: for
   * charts in small cards. Horizontal bars keep their labels.
   */
  minimal?: boolean
  tooltip?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
  /** What a time axis writes its dates in; the root's language by default. */
  locale?: string
  labels?: Partial<ChartLabels>
  /** Reference lines and areas, and layers of your own marks. */
  children?: React.ReactNode
} & Omit<React.ComponentProps<"div">, "children">

/** What a chart built on the plot draws its marks from. */
type ChartMarks = {
  /** Unique on the page, for the marks' gradients. */
  id: string
  /** Each series as drawn now: between two layouts while they morph. */
  series: readonly LineSeriesGeometry[]
  positions: readonly number[]
  spotlight: string | null
}

const FALLBACK_SIZE = { width: 480, height: 240 }
const NO_SERIES: LineSeriesGeometry[] = []

function getSeriesKey(item: LineSeriesGeometry) {
  return item.key
}

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

const subscribeToNothing = () => () => {}

/** False on the server and while hydrating, where local time isn't known. */
function useIsZoneKnown() {
  return React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )
}

/**
 * The plot Line Chart, Area Chart and Chart Plot share: gridlines and axes,
 * the crosshair, dots and tooltip at the inspected index, an app's layers,
 * the legend and the hidden table. Marks reveal from the start edge the first
 * time the chart is on screen and morph point by point when the data, the
 * stacking, the domain or the visible series change.
 */
function ChartSeriesPlot<TDatum extends ChartDatum>({
  data,
  config,
  index,
  label,
  scale = "even",
  domain: ownDomain,
  stack = "none",
  formatValue,
  formatIndex,
  renderTooltip,
  legend,
  legendShape,
  minimal = false,
  tooltip = true,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  locale: ownLocale,
  labels: ownLabels,
  renderMarks,
  children,
  className,
  plotClassName,
  ...props
}: ChartPlotProps<TDatum> & {
  stack?: ChartStack
  animate?: boolean
  legendShape?: "line" | "square"
  /** The chart's marks. A plot without them leaves every mark to the app. */
  renderMarks?: (marks: ChartMarks) => React.ReactNode
  plotClassName?: string
}) {
  const id = toSvgId(React.useId())
  const { ref: plotRef, size, fontSize } = useChartSize<HTMLDivElement>()
  const { hidden, toggle, spotlight, setSpotlight } =
    useChartLegendState(config)
  const [active, setActive] = React.useState<number | null>(null)
  const locale = useLocale(ownLocale)
  const labels = useLabels(CHART_LABELS, ownLabels)
  const domain = useChartDomain(ownDomain)
  const isZoneKnown = useIsZoneKnown()
  const weekStart = React.useMemo(
    () => (scale === "time" ? getWeekStart(locale) : undefined),
    [scale, locale]
  )

  const allSeries = React.useMemo(() => getChartSeries(config), [config])
  const rows = React.useMemo(
    () => getChartRows(data, index, scale),
    [data, index, scale]
  )
  const model = React.useMemo(
    () =>
      getLineChartModel({
        data: rows.data,
        time: rows.time,
        config,
        index,
        size: size ?? FALLBACK_SIZE,
        fontSize,
        stack,
        hidden,
        formatIndex,
        minimal,
        domain,
        locale,
        weekStart,
        isZoneKnown,
      }),
    [
      rows,
      config,
      index,
      size,
      fontSize,
      stack,
      hidden,
      formatIndex,
      minimal,
      domain,
      locale,
      weekStart,
      isZoneKnown,
    ]
  )
  // A new token whenever the data changes rather than the size: the series
  // morph on the first, and jump on the second.
  const dataVersion = React.useMemo(
    () => ({ rows, config, stack, hidden, domain }),
    [rows, config, stack, hidden, domain]
  )
  const reveal = useChartReveal(plotRef, animate)
  const series = useChartTween(
    plotRef,
    size ? model.series : NO_SERIES,
    interpolateLineSeries,
    animate ? dataVersion : null
  )
  const drawnSeries = useChartDrawOrder(series, getSeriesKey)

  const count = rows.data.length
  const activeIndex = active !== null && active < count ? active : null
  // The readout outlives inspection by the tooltip role's exit, to fade out.
  const shown = useChartPresence(plotRef, activeIndex)
  const shownIndex =
    shown.value !== null && shown.value < count ? shown.value : null
  const shownDatum = shownIndex === null ? undefined : rows.data[shownIndex]
  const content =
    shownIndex === null ? null : getLineTooltip(model, shownIndex, formatValue)
  const table = React.useMemo(
    () => getLineTable(model, formatValue),
    [model, formatValue]
  )

  /** A drawn row's place in the data given: a time axis may have sorted it. */
  const toDataIndex = (position: number) => rows.order?.[position] ?? position
  const inspect = (next: number | null) => {
    setActive(next)
    const datum = next === null ? undefined : rows.data[next]
    onActiveChange?.(
      next === null || datum === undefined
        ? null
        : { index: toDataIndex(next), datum }
    )
  }

  const hasMarks = renderMarks !== undefined
  const { plot, valueTicks } = model.layout
  const frame = React.useMemo<ChartPlotFrame>(
    () => ({
      plot: model.layout.plot,
      size: size ?? FALLBACK_SIZE,
      fontSize,
      orientation: model.layout.orientation,
      step: 0,
      toX: model.indexAxis.toPosition,
      toY: model.layout.scale.toPixel,
      formatIndex: model.indexAxis.toLabel,
      formatValue: (value) =>
        stack === "expand"
          ? formatChartPercent(value)
          : (formatValue?.(value, model.series[0]?.key ?? "") ??
            formatChartNumber(value)),
      getCover: (rect) => getSeriesCover(model, rect, hasMarks),
      positions: model.positions,
      data: rows.data,
      series: model.series.map((item) => ({
        key: item.key,
        label: item.label,
        color: getChartColor(item.paint),
      })),
      labels,
    }),
    [model, size, fontSize, stack, formatValue, hasMarks, rows, labels]
  )

  const isEmpty = count === 0
  const hasLayers =
    !isEmpty &&
    children !== undefined &&
    children !== null &&
    children !== false
  const showLegend = legend ?? allSeries.length > 1
  const revealWidth =
    reveal >= 1 ? (size?.width ?? 0) : plot.x + plot.width * reveal
  const plotEnd = plot.y + plot.height
  // A fixed domain can leave values outside, whose marks end at the plot.
  const clip = domain
    ? { y: plot.y - 1, height: plot.height + 2 }
    : { y: -8, height: (size?.height ?? 0) + 16 }
  const activeTops =
    shownIndex === null
      ? []
      : series
          .filter((item) => !item.isLeaving)
          .map((item) => ({ item, top: item.top[shownIndex] }))
          .filter(
            (entry): entry is { item: LineSeriesGeometry; top: number } =>
              entry.top !== null && entry.top !== undefined
          )
  const shownX = shownIndex === null ? undefined : model.positions[shownIndex]
  const highest = Math.min(...activeTops.map((entry) => entry.top))
  const anchor =
    shownX === undefined
      ? null
      : {
          x: shownX,
          y: activeTops.length
            ? domain
              ? Math.min(Math.max(highest, plot.y), plotEnd)
              : highest
            : plot.y + plot.height / 2,
        }
  const referencesId = `${id}-references`
  // Before the viewer's zone is known, a local time has no right label yet.
  const hasEnds = !isEmpty && (rows.time?.isCalendar !== false || isZoneKnown)
  const ends = hasEnds ? [0, count - 1].slice(0, count).map(model.getLabel) : []

  return (
    <ChartLayersProvider frame={frame} activeIndex={activeIndex}>
      <div
        data-loading={loading || undefined}
        aria-busy={loading || undefined}
        className={cn("flex flex-col", className)}
        {...props}
      >
        <div
          ref={plotRef}
          data-slot="chart-plot"
          className={cn("cn-chart-plot relative min-h-0 flex-1", plotClassName)}
        >
          {size && !isEmpty && (
            <svg
              aria-hidden
              width={size.width}
              height={size.height}
              className="absolute inset-0 overflow-visible"
            >
              {hasMarks && (
                <defs>
                  <clipPath id={`${id}-reveal`}>
                    <rect x={0} width={revealWidth} {...clip} />
                  </clipPath>
                </defs>
              )}
              <ChartGrid
                ticks={valueTicks}
                start={plot.x}
                end={plot.x + plot.width}
              />
              <ChartAxis
                side="start"
                ticks={valueTicks}
                offset={plot.x - CHART_LABEL_GAP}
              />
              <ChartAxis
                side="bottom"
                offset={plotEnd + CHART_LABEL_GAP}
                ticks={model.indexTicks}
              />
              {hasLayers && <ChartLayers pass="behind">{children}</ChartLayers>}
              {renderMarks && (
                <g clipPath={`url(#${id}-reveal)`}>
                  {renderMarks({
                    id,
                    series: drawnSeries,
                    positions: model.positions,
                    spotlight,
                  })}
                </g>
              )}
              {hasLayers && <ChartLayers pass="front">{children}</ChartLayers>}
              {shownX !== undefined && (
                <ChartCrosshair
                  x={shownX}
                  top={plot.y}
                  bottom={plotEnd}
                  leaving={shown.isLeaving}
                />
              )}
              {hasMarks &&
                shownX !== undefined &&
                activeTops
                  .filter(
                    ({ top }) =>
                      !domain || (top >= clip.y && top <= plotEnd + 1)
                  )
                  .map(({ item, top }) => (
                    <ChartDot
                      key={item.key}
                      point={{ x: shownX, y: top }}
                      color={getChartColor(item.paint)}
                      leaving={shown.isLeaving}
                    />
                  ))}
            </svg>
          )}
          {isEmpty && (
            <ChartEmpty loading={loading} labels={labels}>
              {empty}
            </ChartEmpty>
          )}
          {tooltip &&
            size &&
            content &&
            anchor &&
            shownIndex !== null &&
            shownDatum !== undefined && (
              <ChartReadout
                index={toDataIndex(shownIndex)}
                datum={shownDatum}
                content={content}
                renderTooltip={renderTooltip}
                anchor={anchor}
                frame={size}
                leaving={shown.isLeaving}
              />
            )}
          {!isEmpty && (
            <ChartInspector
              label={label}
              count={count}
              active={activeIndex}
              onActiveChange={inspect}
              getIndexAt={(point) => getNearestIndex(model.positions, point.x)}
              valueText={
                activeIndex !== null && content
                  ? getTooltipText(content)
                  : undefined
              }
              aria-describedby={hasLayers ? referencesId : undefined}
              labels={labels}
            />
          )}
        </div>
        {minimal && (!isEmpty || loading) && <ChartEnds labels={ends} />}
        {showLegend && (
          <ChartLegend
            series={allSeries}
            hidden={hidden}
            onToggle={toggle}
            onSpotlight={setSpotlight}
            shape={legendShape}
            labels={labels}
          />
        )}
        {hasLayers && (
          <ChartReferences id={referencesId}>{children}</ChartReferences>
        )}
        <ChartDataTable label={label} table={table} labels={labels} />
      </div>
    </ChartLayersProvider>
  )
}

/**
 * A chart with no marks of its own: axes, gridlines, the inspector, the
 * tooltip, the legend and the hidden table around the layers you give it.
 * Build a scatter, bubbles or error bars from `ChartLayer`.
 */
function ChartPlot<TDatum extends ChartDatum>({
  className,
  ...props
}: ChartPlotProps<TDatum>) {
  return (
    <ChartSeriesPlot
      data-slot="chart-plot-root"
      className={cn("cn-chart-plot-root", className)}
      {...props}
      animate={false}
    />
  )
}

export type {
  ChartActive,
  ChartColor,
  ChartConfig,
  ChartDatum,
  ChartDomain,
  ChartSeriesConfig,
  ChartTooltipContent,
  ChartTooltipState,
} from "@/registry/bases/__base__/lib/chart-model"
export { type ChartScale } from "@/registry/bases/__base__/lib/chart-plot-model"
export {
  ChartLayer,
  type ChartPlotState,
  ChartReferenceArea,
  type ChartReferenceAreaProps,
  ChartReferenceLine,
  type ChartReferenceLineProps,
  useChartPlot,
} from "@/registry/bases/__base__/ui/chart-layers"
export { CHART_LABELS, type ChartLabels }

export {
  ChartAxis,
  ChartBand,
  ChartCrosshair,
  ChartDataTable,
  ChartDot,
  ChartEmpty,
  ChartEnds,
  ChartGrid,
  ChartInspector,
  ChartLegend,
  type ChartMarks,
  ChartPlot,
  type ChartPlotProps,
  ChartReadout,
  ChartSeriesPlot,
  ChartTooltip,
  getChartColor,
  useChartDomain,
  useChartDrawOrder,
  useChartLegendState,
  useChartPresence,
  useChartReveal,
  useChartSize,
  useChartTween,
}
