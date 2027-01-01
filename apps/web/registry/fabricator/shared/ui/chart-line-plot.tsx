"use client"

import * as React from "react"

import {
  type ChartCurve,
  type ChartStack,
  getAreaPath,
  getLinePath,
} from "@/registry/bases/__base__/lib/chart-line-model"
import { type ChartDatum } from "@/registry/bases/__base__/lib/chart-model"
import {
  type ChartMarks,
  type ChartPlotProps,
  ChartSeriesPlot,
  getChartColor,
} from "@/registry/bases/__base__/ui/chart-kit"

// What Area Chart and Line Chart draw in the plot they share: a line per
// series, with a fading wash under it for areas.

type ChartLinePlotProps<TDatum extends ChartDatum> = ChartPlotProps<TDatum> & {
  variant: "area" | "line"
  curve?: ChartCurve
  stack?: ChartStack
  animate?: boolean
  plotClassName?: string
}

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

/** Every series' wash and line. Memoized: the crosshair, dots and tooltip
 * moving don't rebuild every path. */
const ChartLineSeries = React.memo(function ChartLineSeries({
  id,
  variant,
  series,
  positions,
  curve,
  stack,
  spotlight,
}: ChartMarks & {
  variant: "area" | "line"
  curve: ChartCurve
  stack: ChartStack
}) {
  return (
    <>
      {variant === "area" && (
        <defs>
          {series.map((item) => (
            <linearGradient
              key={item.key}
              id={`${id}-fill-${toSvgId(item.key)}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0"
                stopColor={getChartColor(item.paint)}
                stopOpacity={stack === "none" ? 0.24 : 0.34}
              />
              <stop
                offset="1"
                stopColor={getChartColor(item.paint)}
                stopOpacity={stack === "none" ? 0 : 0.14}
              />
            </linearGradient>
          ))}
        </defs>
      )}
      {/* Every wash first, then every line, so no wash covers a line. */}
      {variant === "area" &&
        series.map((item) => (
          <path
            key={item.key}
            data-slot="chart-area"
            data-leaving={item.isLeaving || undefined}
            data-dimmed={
              (!item.isLeaving &&
                spotlight !== null &&
                spotlight !== item.key) ||
              undefined
            }
            className="cn-chart-series"
            d={getAreaPath(positions, item.top, item.bottom, curve)}
            fill={`url(#${id}-fill-${toSvgId(item.key)})`}
          />
        ))}
      {series.map((item) => (
        <path
          key={item.key}
          data-slot="chart-series"
          data-leaving={item.isLeaving || undefined}
          data-dimmed={
            (!item.isLeaving && spotlight !== null && spotlight !== item.key) ||
            undefined
          }
          className="cn-chart-series"
          d={getLinePath(positions, item.top, curve)}
          fill="none"
          stroke={getChartColor(item.paint)}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={item.dashed ? "4 4" : undefined}
        />
      ))}
    </>
  )
})

function ChartLinePlot<TDatum extends ChartDatum>({
  variant,
  curve = "smooth",
  stack = "none",
  ...props
}: ChartLinePlotProps<TDatum>) {
  return (
    <ChartSeriesPlot
      stack={stack}
      legendShape={variant === "area" ? "square" : "line"}
      renderMarks={(marks) => (
        <ChartLineSeries
          variant={variant}
          curve={curve}
          stack={stack}
          {...marks}
        />
      )}
      {...props}
    />
  )
}

export { ChartLinePlot, type ChartLinePlotProps }
