// The words of the charts. An app changes any of them for everything below its
// root, `translate(CHART_LABELS, { empty: "Sem dados" })`, or on one chart with
// `labels`.

import { formatChartNumber } from "./chart-model"

/** From one value to another; a side left out has no end. */
type ChartRange = { from?: string; to?: string }

type ChartLabels = {
  /** Names the legend. */
  series: string
  /** What a chart with no data shows. */
  empty: string
  /** Names the plot a pointer or the arrow keys read values from. */
  inspect(chart: string): string
  /** Ends the hidden table's caption when it lists some of the rows. */
  rows(shown: number, total: number): string
  /** Reads a reference line to a screen reader. */
  referenceLine(value: string, label?: string): string
  /** Reads a reference area: its values, its span of the index, or both. */
  referenceArea(ranges: readonly ChartRange[], label?: string): string
}

function getRangeText({ from, to }: ChartRange) {
  if (from === undefined) return `up to ${to}`
  // One category, or one day.
  if (from === to) return from
  return to === undefined ? `from ${from}` : `${from} to ${to}`
}

const CHART_LABELS: ChartLabels = {
  series: "Series",
  empty: "No data",
  inspect: (chart) => `${chart}: inspect values`,
  rows: (shown, total) =>
    `${formatChartNumber(shown)} of ${formatChartNumber(total)} rows, evenly spaced`,
  referenceLine: (value, label = "Line") => `${label}: ${value}`,
  referenceArea: (ranges, label = "Area") =>
    `${label}: ${ranges.map(getRangeText).join(", ")}`,
}

export { CHART_LABELS, type ChartLabels, type ChartRange }
