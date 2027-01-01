import * as React from "react"
import { flushSync } from "react-dom"

import { AreaChart } from "@/styles/base-fabricator/ui/area-chart"
import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { LineChart } from "@/styles/base-fabricator/ui/line-chart"

import { mountFixture } from "./mount"

const config = {
  latency: { label: "p95 latency" },
} satisfies ChartConfig

function createRows(count: number, seed: number) {
  return Array.from({ length: count }, (_, index) => ({
    second: `${index}`,
    latency:
      180 +
      Math.round(Math.sin((index + seed) / 90) * 60) +
      ((index * 7919 + seed * 104_729) % 97),
  }))
}

let update: () => void = () => {}

function Chart({
  type: Type,
  count,
  animate = false,
}: {
  type: typeof LineChart | typeof AreaChart
  count: number
  animate?: boolean
}) {
  const sets = React.useMemo(
    () => [createRows(count, 1), createRows(count, 2)],
    [count]
  )
  const [shown, setShown] = React.useState(0)
  update = () => setShown((current) => (current + 1) % 2)
  return (
    <div style={{ width: 900 }}>
      <Type
        data={sets[shown] ?? []}
        index="second"
        config={config}
        label="Checkout latency"
        animate={animate}
      />
    </div>
  )
}

/** New data, its render and the layout it causes, each on its own, in ms. */
window.__perf.update = (times: number) =>
  Array.from({ length: times }, () => {
    const start = performance.now()
    flushSync(update)
    document.body.getBoundingClientRect()
    return performance.now() - start
  })

window.__perf.morph = () => flushSync(update)

mountFixture({
  // A day of readings every few seconds, and a chart as dashboards hold them.
  "line 20,000": () => <Chart type={LineChart} count={20_000} />,
  "area 20,000": () => <Chart type={AreaChart} count={20_000} />,
  "line 200": () => <Chart type={LineChart} count={200} />,
  "area 200": () => <Chart type={AreaChart} count={200} />,
  "morph 20,000": () => <Chart type={LineChart} count={20_000} animate />,
  "morph 200": () => <Chart type={LineChart} count={200} animate />,
})
