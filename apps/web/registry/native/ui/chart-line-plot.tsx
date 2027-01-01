import * as React from "react"
import { cva } from "class-variance-authority"
import { Defs, LinearGradient, Path, Stop } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ChartCurve,
  type ChartStack,
  getAreaPath,
  getLinePath,
  type LineSeriesGeometry,
} from "@/registry/fabricator/shared/lib/chart-line-model"
import {
  areChartMarksPropsEqual,
  type ChartDatum,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  ChartDimmable,
  type ChartMarks,
  type ChartPlotProps,
  ChartSeriesPlot,
  getChartColor,
} from "@/registry/native/ui/chart-kit"

// What Area Chart and Line Chart draw in the plot they share, from the
// website's model: a line per series, with a fading wash under it for areas.

// The opacity a dimmed series takes, read from the style map.
const chartSeriesStyle = cva("cn-chart-series")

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

/**
 * The lines and their washes, memoized: a scrub only moves the overlays, so
 * an index change doesn't draw every path again.
 */
const ChartLineMarks = React.memo(function ChartLineMarks({
  variant,
  series,
  positions,
  curve,
  stack,
  id,
  colors,
  spotlight,
  dimmedOpacity,
}: ChartMarks & {
  variant: "area" | "line"
  curve: ChartCurve
  stack: ChartStack
  dimmedOpacity: number
}) {
  const isDimmed = (item: LineSeriesGeometry) =>
    (spotlight !== null && spotlight !== item.key) || item.isLeaving === true
  return (
    <>
      {variant === "area" && (
        <Defs>
          {series.map((item) => (
            <LinearGradient
              key={item.key}
              id={`${id}-fill-${toSvgId(item.key)}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <Stop
                offset="0"
                stopColor={getChartColor(item.paint, colors)}
                stopOpacity={stack === "none" ? 0.24 : 0.34}
              />
              <Stop
                offset="1"
                stopColor={getChartColor(item.paint, colors)}
                stopOpacity={stack === "none" ? 0 : 0.14}
              />
            </LinearGradient>
          ))}
        </Defs>
      )}
      {variant === "area" &&
        series.map((item) => (
          <ChartDimmable
            key={item.key}
            isDimmed={isDimmed(item)}
            dimmedOpacity={dimmedOpacity}
          >
            <Path
              data-slot="chart-area"
              d={getAreaPath(positions, item.top, item.bottom, curve)}
              fill={`url(#${id}-fill-${toSvgId(item.key)})`}
            />
          </ChartDimmable>
        ))}
      {series.map((item) => (
        <ChartDimmable
          key={item.key}
          isDimmed={isDimmed(item)}
          dimmedOpacity={dimmedOpacity}
        >
          <Path
            data-slot="chart-series"
            d={getLinePath(positions, item.top, curve)}
            fill="none"
            stroke={getChartColor(item.paint, colors)}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={item.dashed ? [4, 4] : undefined}
          />
        </ChartDimmable>
      ))}
    </>
  )
}, areChartMarksPropsEqual)

function ChartLinePlot<TDatum extends ChartDatum>({
  variant,
  curve = "smooth",
  stack = "none",
  ...props
}: ChartLinePlotProps<TDatum>) {
  const dimmed = useResolveClassNames(chartSeriesStyle())
  const dimmedOpacity =
    typeof dimmed.opacity === "number" ? dimmed.opacity : 0.4
  return (
    <ChartSeriesPlot
      stack={stack}
      legendShape={variant === "area" ? "square" : "line"}
      renderMarks={(marks) => (
        <ChartLineMarks
          variant={variant}
          curve={curve}
          stack={stack}
          dimmedOpacity={dimmedOpacity}
          {...marks}
        />
      )}
      {...props}
    />
  )
}

export { ChartLinePlot, type ChartLinePlotProps }
