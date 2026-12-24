"use client"

import * as React from "react"
import { cn } from "cn"

import { CHART_LABEL_GAP } from "@/registry/bases/__base__/lib/chart-cartesian-model"
import {
  getHeatCalendarIndexAt,
  getHeatCalendarModel,
  getHeatCalendarRoom,
  getHeatCalendarStep,
  getHeatCalendarTable,
  getHeatCalendarTooltip,
  type HeatCalendarRange,
  type HeatCell,
  interpolateHeatCells,
  readHeatCalendarDate,
} from "@/registry/bases/__base__/lib/chart-heat-calendar-model"
import {
  type ChartActive,
  type ChartColor,
  type ChartDatum,
  getStaggeredProgress,
} from "@/registry/bases/__base__/lib/chart-model"
import {
  ChartAxis,
  ChartDataTable,
  ChartEmpty,
  ChartInspector,
  ChartTooltip,
  getChartColor,
  useChartPresence,
  useChartReveal,
  useChartSize,
  useChartTween,
} from "@/registry/bases/__base__/ui/chart-kit"

// A value per day over months, as a grid of weeks by weekdays in five
// levels: a contribution graph. Cells are square and sized to the width,
// between a minimum and a maximum; past the minimum the grid scrolls,
// starting at the latest week. A lifted copy of the cell under the pointer
// glides from day to day with the tooltip.

/** The inspected day: its row in the data when it has one. */
type HeatCalendarActive<TDatum extends ChartDatum> = Omit<
  ChartActive<TDatum>,
  "datum"
> & {
  /** The day as `yyyy-MM-dd`. */
  date: string
  value: number | null
  /** The first row on the day, if any. */
  datum?: TDatum
}

type HeatCalendarProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  /** The field holding each row's day: an ISO date string or a Date. */
  dateKey?: string
  /** The field holding each row's value; rows on one day add up. */
  valueKey?: string
  /** The chart's accessible name. */
  label: string
  /** The days to draw. Default: the 52 weeks ending at the latest date. */
  range?: HeatCalendarRange
  /** The weekday each column starts on: 0 Sunday, 1 Monday. */
  weekStartsOn?: 0 | 1
  /** The most levels 1, 2 and 3 hold. Default: the data's quartiles. */
  thresholds?: number[]
  /** The hue every level is painted in. Default: the first palette slot. */
  color?: ChartColor
  formatValue?: (value: number, key: string) => string
  /** The "Less … More" key under the grid. */
  legend?: boolean
  tooltip?: boolean
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: HeatCalendarActive<TDatum> | null) => void
} & Omit<React.ComponentProps<"div">, "children" | "color">

const FALLBACK_SIZE = { width: 720, height: 0 }
const NO_CELLS: HeatCell[] = []
const KEY_CELL = 10
/** How far cells grow from as they fade in, as a share of their size. */
const REVEAL_SCALE = 0.4

/** Every day's cell. The reveal updates SVG marks without rendering the chart. */
const HeatCalendarCells = React.memo(function HeatCalendarCells({
  cells,
  progress,
  draw,
  columns,
  radius,
  paint,
}: {
  cells: readonly HeatCell[]
  progress: React.RefObject<number>
  draw: React.RefObject<(value: number) => void>
  columns: number
  radius: number
  paint: string
}) {
  const marksRef = React.useRef<SVGGElement>(null)

  React.useLayoutEffect(() => {
    if (progress.current === 1 || !marksRef.current) return
    const marks = marksRef.current.querySelectorAll(
      '[data-slot="heat-calendar-cell"]'
    )
    const painters = cells.map((cell, index) => {
      const base = marks.item(index)
      const fill = cell.opacity > 0 ? base.nextElementSibling : null
      let previous: number | undefined
      return (value: number) => {
        const amount = getStaggeredProgress(
          value,
          cell.week + cell.day,
          columns + 6,
          0.5
        )
        if (amount === previous) return
        previous = amount
        const scale = REVEAL_SCALE + (1 - REVEAL_SCALE) * amount
        const side = cell.size * scale
        const inset = (cell.size - side) / 2
        const shown = amount * cell.presence
        const x = String(cell.x + inset)
        const y = String(cell.y + inset)
        const size = String(side)
        const rx = String(radius * scale)
        base.setAttribute("x", x)
        base.setAttribute("y", y)
        base.setAttribute("width", size)
        base.setAttribute("height", size)
        base.setAttribute("rx", rx)
        base.setAttribute("opacity", String(shown))
        if (fill) {
          fill.setAttribute("x", x)
          fill.setAttribute("y", y)
          fill.setAttribute("width", size)
          fill.setAttribute("height", size)
          fill.setAttribute("rx", rx)
          fill.setAttribute("fill-opacity", String(cell.opacity * shown))
        }
      }
    })
    draw.current = (value) => {
      for (const paintCell of painters) paintCell(value)
    }
    draw.current(progress.current)
    return () => {
      draw.current = () => {}
    }
  }, [cells, columns, draw, progress, radius])

  return (
    <g ref={marksRef}>
      {cells.map((cell) => (
        <React.Fragment key={cell.id}>
          <rect
            data-slot="heat-calendar-cell"
            data-level={cell.level}
            className="cn-heat-calendar-cell"
            x={cell.x}
            y={cell.y}
            width={cell.size}
            height={cell.size}
            rx={radius}
            opacity={cell.presence}
          />
          {cell.opacity > 0 && (
            <rect
              data-slot="heat-calendar-level"
              x={cell.x}
              y={cell.y}
              width={cell.size}
              height={cell.size}
              rx={radius}
              fill={paint}
              fillOpacity={cell.opacity * cell.presence}
            />
          )}
        </React.Fragment>
      ))}
    </g>
  )
})

/** A stable key for a range written inline, so it doesn't redraw each render. */
function useStableRange(range: HeatCalendarRange | undefined) {
  const start = range ? readHeatCalendarDate(range.start)?.getTime() : undefined
  const end = range ? readHeatCalendarDate(range.end)?.getTime() : undefined
  return React.useMemo(
    () =>
      start === undefined || end === undefined
        ? undefined
        : { start: new Date(start), end: new Date(end) },
    [start, end]
  )
}

function useStableThresholds(thresholds: number[] | undefined) {
  const key = thresholds?.length ? thresholds.join(",") : undefined
  return React.useMemo(() => key?.split(",").map(Number), [key])
}

function HeatCalendar<TDatum extends ChartDatum>({
  data,
  dateKey = "date",
  valueKey = "value",
  label,
  range,
  weekStartsOn = 1,
  thresholds,
  color,
  formatValue,
  legend = true,
  tooltip = true,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  className,
  ...props
}: HeatCalendarProps<TDatum>) {
  const { ref: plotRef, size, fontSize } = useChartSize<HTMLDivElement>()
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const revealProgress = React.useRef(animate ? 0 : 1)
  const drawReveal = React.useRef<(value: number) => void>(() => {})
  const reveal = React.useCallback((value: number) => {
    revealProgress.current = value
    drawReveal.current(value)
  }, [])
  useChartReveal(plotRef, animate, reveal)
  const [active, setActive] = React.useState<{
    index: number
    offset: number
  } | null>(null)

  const stableRange = useStableRange(range)
  const stableThresholds = useStableThresholds(thresholds)
  const awaits = loading && data.length === 0
  const model = React.useMemo(
    () =>
      getHeatCalendarModel({
        data,
        dateKey,
        valueKey,
        range: stableRange,
        weekStartsOn,
        thresholds: stableThresholds,
        color,
        size: size ?? FALLBACK_SIZE,
        fontSize,
        awaits,
      }),
    [
      data,
      dateKey,
      valueKey,
      stableRange,
      weekStartsOn,
      stableThresholds,
      color,
      size,
      fontSize,
      awaits,
    ]
  )
  const dataVersion = React.useMemo(
    () => ({
      data,
      dateKey,
      valueKey,
      stableRange,
      weekStartsOn,
      stableThresholds,
      color,
      awaits,
    }),
    [
      data,
      dateKey,
      valueKey,
      stableRange,
      weekStartsOn,
      stableThresholds,
      color,
      awaits,
    ]
  )
  const cells = useChartTween(
    plotRef,
    size ? model.cells : NO_CELLS,
    interpolateHeatCells,
    animate ? dataVersion : null
  )

  // The latest week is the one to see first: scroll there whenever the
  // grid's width changes.
  React.useEffect(() => {
    const scroller = scrollRef.current
    if (scroller) scroller.scrollLeft = scroller.scrollWidth
  }, [model.width])

  const activeCell =
    active !== null && active.index < model.cells.length
      ? model.cells[active.index]
      : null
  // The lift and the readout outlive inspection by the tooltip role's exit,
  // to fade out. Held as primitives: a new object would never settle.
  const shown = useChartPresence(
    plotRef,
    activeCell === null || active === null ? null : active.index
  )
  const shownOffset = useChartPresence(plotRef, active?.offset ?? null)
  const shownCell =
    (shown.value === null ? undefined : model.cells[shown.value]) ?? null
  const content =
    shownCell === null
      ? null
      : getHeatCalendarTooltip(model, shownCell.index, formatValue, valueKey)
  // The lift and the tooltip sit on the day as drawn now, so during a morph
  // they travel with it instead of arriving first.
  const drawnCell = shownCell
    ? (cells.find((cell) => cell.id === shownCell.id && !cell.isLeaving) ??
      shownCell)
    : null
  const table = React.useMemo(
    () => getHeatCalendarTable(model, formatValue, valueKey),
    [model, formatValue, valueKey]
  )

  const inspect = (next: number | null) => {
    const scroller = scrollRef.current
    const cell = next === null ? undefined : model.cells[next]
    // A day the keyboard moved out of sight scrolls into it.
    if (scroller && cell) {
      const end = cell.x + cell.size + model.gap
      if (end > scroller.scrollLeft + scroller.clientWidth) {
        scroller.scrollLeft = end - scroller.clientWidth
      } else if (cell.x - model.gap < scroller.scrollLeft) {
        scroller.scrollLeft = cell.x - model.gap
      }
    }
    const offset = scroller?.scrollLeft ?? 0
    setActive((current) => {
      if (next === null) return null
      if (current?.index === next && current.offset === offset) return current
      return { index: next, offset }
    })
    if (!onActiveChange) return
    if (!cell) {
      onActiveChange(null)
      return
    }
    onActiveChange({
      index: cell.index,
      date: cell.id,
      value: cell.value,
      datum: cell.datumIndex === null ? undefined : data[cell.datumIndex],
    })
  }

  const isEmpty = model.cells.length === 0
  const paint = getChartColor(model.paint)
  const anchor =
    drawnCell && shownOffset.value !== null
      ? {
          x:
            model.gutter + drawnCell.x + drawnCell.size / 2 - shownOffset.value,
          y: drawnCell.y,
        }
      : null
  const keyCell = Math.min(KEY_CELL, model.cellSize)

  return (
    <div
      data-slot="heat-calendar"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cn("cn-heat-calendar flex flex-col", className)}
      {...props}
    >
      <div
        ref={plotRef}
        data-slot="chart-plot"
        data-empty={isEmpty || undefined}
        data-awaiting={model.isAwaiting || undefined}
        className="cn-chart-plot cn-heat-calendar-plot relative flex"
        style={size && !isEmpty ? { height: model.height } : undefined}
      >
        {size && !isEmpty && (
          <svg
            data-slot="heat-calendar-weekdays"
            aria-hidden
            width={model.gutter}
            height={model.height}
            className="shrink-0 overflow-visible"
          >
            <ChartAxis
              side="start"
              offset={model.gutter - CHART_LABEL_GAP}
              ticks={model.weekdayLabels.map((item) => ({
                position: item.y,
                label: item.label,
              }))}
            />
          </svg>
        )}
        {!isEmpty && (
          <div
            ref={scrollRef}
            data-slot="heat-calendar-scroll"
            className="cn-heat-calendar-scroll min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
            onScroll={(event) => {
              const offset = event.currentTarget.scrollLeft
              setActive((current) =>
                current && current.offset !== offset
                  ? { ...current, offset }
                  : current
              )
            }}
          >
            <div
              className="relative"
              style={
                size
                  ? { width: model.width, height: model.height }
                  : { paddingTop: getHeatCalendarRoom(model) }
              }
            >
              {size && (
                <svg
                  aria-hidden
                  width={model.width}
                  height={model.height}
                  className="absolute inset-0 overflow-visible"
                >
                  <g data-slot="heat-calendar-months" className="cn-chart-axis">
                    {model.monthLabels.map((month) => (
                      <text
                        key={`${month.label}-${month.x}`}
                        x={month.x}
                        y={0}
                        dominantBaseline="hanging"
                      >
                        {month.label}
                      </text>
                    ))}
                  </g>
                  <HeatCalendarCells
                    cells={cells}
                    progress={revealProgress}
                    draw={drawReveal}
                    columns={model.columns}
                    radius={model.radius}
                    paint={paint}
                  />
                  {drawnCell && (
                    <g
                      data-slot="heat-calendar-lift"
                      data-leaving={shown.isLeaving || undefined}
                      className="cn-heat-calendar-lift"
                      style={{
                        transform: `translate(${drawnCell.x}px, ${drawnCell.y}px)`,
                      }}
                    >
                      <g className="cn-heat-calendar-lift-mark">
                        <rect
                          className="cn-heat-calendar-lift-ring"
                          x={-2}
                          y={-2}
                          width={drawnCell.size + 4}
                          height={drawnCell.size + 4}
                          rx={model.radius + 2}
                        />
                        <rect
                          className="cn-heat-calendar-cell"
                          width={drawnCell.size}
                          height={drawnCell.size}
                          rx={model.radius}
                        />
                        <rect
                          className="cn-heat-calendar-lift-level"
                          width={drawnCell.size}
                          height={drawnCell.size}
                          rx={model.radius}
                          fill={paint}
                          fillOpacity={drawnCell.opacity}
                        />
                      </g>
                    </g>
                  )}
                </svg>
              )}
              {!model.isAwaiting && (
                <ChartInspector
                  label={label}
                  count={model.cells.length}
                  active={activeCell?.index ?? null}
                  onActiveChange={inspect}
                  getIndexAt={(point) => getHeatCalendarIndexAt(model, point)}
                  getStep={getHeatCalendarStep}
                  valueText={activeCell ? content?.title : undefined}
                  className="touch-manipulation"
                />
              )}
            </div>
          </div>
        )}
        {isEmpty && <ChartEmpty loading={loading}>{empty}</ChartEmpty>}
        {tooltip && size && content && anchor && (
          <ChartTooltip
            content={content}
            anchor={anchor}
            frame={size}
            side="top"
            leaving={shown.isLeaving}
          />
        )}
      </div>
      {!isEmpty && (
        <div
          data-slot="heat-calendar-footer"
          className="cn-heat-calendar-footer flex flex-wrap items-center justify-between"
          style={{ maxWidth: model.gutter + model.width }}
        >
          {/* Unseen until it's true, but there: in a narrow card the key goes
              under it, and would jump down once it came. */}
          <span
            data-slot="heat-calendar-range"
            className={cn(model.isAwaiting && "invisible")}
          >
            {model.rangeLabel}
          </span>
          {legend && (
            <div
              data-slot="heat-calendar-key"
              aria-hidden
              className="cn-heat-calendar-key flex items-center"
            >
              <span>Less</span>
              <svg
                width={model.levels.length * (keyCell + model.gap) - model.gap}
                height={keyCell}
              >
                {model.levels.map((level, position) => (
                  <React.Fragment key={level.level}>
                    <rect
                      className="cn-heat-calendar-cell"
                      x={position * (keyCell + model.gap)}
                      width={keyCell}
                      height={keyCell}
                      rx={2}
                    />
                    <rect
                      x={position * (keyCell + model.gap)}
                      width={keyCell}
                      height={keyCell}
                      rx={2}
                      fill={paint}
                      fillOpacity={level.opacity}
                    />
                  </React.Fragment>
                ))}
              </svg>
              <span>More</span>
            </div>
          )}
        </div>
      )}
      <ChartDataTable label={label} table={table} />
    </div>
  )
}

export { HeatCalendar, type HeatCalendarActive, type HeatCalendarProps }
