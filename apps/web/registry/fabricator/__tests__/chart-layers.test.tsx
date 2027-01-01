import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { CHART_LABELS } from "../shared/lib/chart-labels"
import { type ChartDatum } from "../shared/lib/chart-model"
import { LocaleProvider, translate } from "../shared/lib/locale"
import { BarChart } from "../shared/ui/bar-chart"
import { CandlestickChart } from "../shared/ui/candlestick-chart"
import {
  ChartLayer,
  ChartPlot,
  ChartReadout,
  ChartReferenceArea,
  ChartReferenceLine,
  useChartPlot,
} from "../shared/ui/chart-kit"
import {
  ChartLayers,
  ChartLayersProvider,
  type ChartPlotFrame,
} from "../shared/ui/chart-layers"
import { LineChart } from "../shared/ui/line-chart"

// What an app adds to a chart: its layers in the pass they belong to, its
// references read to screen readers, and its own tooltip. The SVG waits for a
// measured plot, so the passes are drawn here from a frame, and the charts
// around them as a server renders them.

const data = [
  { day: "Mon", latency: 120 },
  { day: "Tue", latency: 340 },
]
const config = { latency: { label: "p95 latency" } }

const frame: ChartPlotFrame = {
  plot: { x: 40, y: 0, width: 300, height: 200 },
  size: { width: 360, height: 220 },
  fontSize: 12,
  orientation: "vertical",
  step: 0,
  toX: (value) => (value === "Mon" ? 40 : value === "Tue" ? 340 : null),
  toY: (value) => 200 - value / 2,
  formatIndex: String,
  formatValue: (value) => `${value} ms`,
  getCover: () => 0,
  positions: [40, 340],
  data,
  series: [{ key: "latency", label: "p95 latency", color: "red" }],
  labels: CHART_LABELS,
}

function draw(
  pass: "behind" | "front" | "text",
  children: React.ReactNode,
  activeIndex: number | null = null
) {
  return renderToStaticMarkup(
    <ChartLayersProvider frame={frame} activeIndex={activeIndex}>
      <ChartLayers pass={pass}>{children}</ChartLayers>
    </ChartLayersProvider>
  )
}

describe("the passes over a chart's children", () => {
  it("draws a line in front and reads it as text", () => {
    const line = <ChartReferenceLine y={300} label="Limit" color="warning" />
    expect(draw("behind", line)).toBe("")
    const front = draw("front", line)
    expect(front).toContain('data-slot="chart-reference-line"')
    expect(front).toContain('stroke="var(--warning)"')
    expect(front).toContain('y1="50.5"')
    expect(front).toContain(">Limit</text>")
    expect(draw("text", line)).toBe("<p>Limit: 300 ms</p>")
  })

  it("draws an area behind with its name in front", () => {
    const area = <ChartReferenceArea y={[0, 200]} label="Healthy" />
    const behind = draw("behind", area)
    expect(behind).toContain('data-slot="chart-reference-area"')
    expect(behind).not.toContain("Healthy")
    expect(draw("front", area)).toContain(">Healthy</text>")
    expect(draw("text", area)).toBe("<p>Healthy: 0 ms to 200 ms</p>")
  })

  it("draws an app's layer once, in the place it asks for", () => {
    const layer = (placement?: "behind" | "front") => (
      <ChartLayer placement={placement}>
        {({ data: rows, toX, toY }) =>
          rows.map((row) => (
            <circle
              key={String(row.day)}
              cx={toX(row.day) ?? 0}
              cy={toY(Number(row.latency))}
              r={3}
            />
          ))
        }
      </ChartLayer>
    )
    const drawn = draw("front", layer())
    expect(drawn.match(/<circle/g)).toHaveLength(2)
    expect(drawn).toContain('cx="340" cy="30"')
    expect(draw("behind", layer())).toBe("")
    expect(draw("text", layer())).toBe("")
    expect(draw("behind", layer("behind"))).toContain("<circle")
    expect(draw("front", layer("behind"))).toBe("")
  })

  it("tells a layer which row is inspected", () => {
    const marker = (
      <ChartLayer>
        {({ activeIndex, positions }) =>
          activeIndex !== null && <circle cx={positions[activeIndex]} r={6} />
        }
      </ChartLayer>
    )
    expect(draw("front", marker)).not.toContain("<circle")
    expect(draw("front", marker, 1)).toContain('cx="340"')
  })

  it("leaves out a reference the axes have no place for", () => {
    const outside = (
      <>
        <ChartReferenceLine y={900} label="Limit" />
        <ChartReferenceLine x="Sun" label="Deploy" />
      </>
    )
    expect(draw("front", outside)).toBe("")
    expect(draw("text", outside)).toBe("")
  })

  it("says so when a part is used outside a chart", () => {
    function Stray() {
      useChartPlot()
      return null
    }
    expect(() => renderToStaticMarkup(<Stray />)).toThrow(/within a chart/)
  })
})

describe("a chart with references", () => {
  it("describes its inspector with them before the plot is measured", () => {
    const markup = renderToStaticMarkup(
      <LineChart data={data} index="day" config={config} label="Latency">
        <ChartReferenceLine y={300} label="Limit" />
        <ChartReferenceArea x={["Mon", "Tue"]} label="Incident" />
      </LineChart>
    )
    const id = /aria-describedby="([^"]+)"/.exec(markup)?.[1]
    expect(markup).toContain(
      `data-slot="chart-references" class="sr-only" id="${id}"`
    )
    expect(markup).toContain("<p>Limit: 300</p><p>Incident: Mon to Tue</p>")
  })

  it("leaves a chart without layers as it was", () => {
    const markup = renderToStaticMarkup(
      <LineChart data={data} index="day" config={config} label="Latency" />
    )
    expect(markup).not.toContain("chart-references")
    expect(markup).not.toContain("aria-describedby")
  })

  it("reads values as the chart writes them", () => {
    const money = (value: number) => `$${value}`
    expect(
      renderToStaticMarkup(
        <BarChart
          data={data}
          index="day"
          config={config}
          label="Sales"
          formatValue={money}
        >
          <ChartReferenceLine y={200} label="Target" />
        </BarChart>
      )
    ).toContain("<p>Target: $200</p>")
    expect(
      renderToStaticMarkup(
        <CandlestickChart
          data={[{ day: "Mon", open: 10, high: 14, low: 9, close: 12 }]}
          index="day"
          label="Price"
        >
          <ChartReferenceLine y={11} label="Stop" />
        </CandlestickChart>
      )
    ).toContain("<p>Stop: 11.00</p>")
  })
})

describe("the tooltip of an app", () => {
  const content = {
    title: "Mon",
    rows: [
      {
        key: "latency",
        label: "p95 latency",
        paint: { value: "red" },
        dashed: false,
        value: "120",
      },
    ],
  }
  const draw = (renderTooltip?: () => React.ReactNode) =>
    renderToStaticMarkup(
      <ChartReadout
        index={4}
        datum={data[0] as ChartDatum}
        content={content}
        renderTooltip={renderTooltip}
        anchor={{ x: 0, y: 0 }}
        frame={{ width: 300, height: 200 }}
      />
    )

  it("replaces what's inside the surface, not the surface", () => {
    const markup = draw(() => <b>Checkout is slow</b>)
    expect(markup).toContain('data-slot="chart-tooltip-content"')
    expect(markup).toContain("<b>Checkout is slow</b>")
    expect(markup).not.toContain("p95 latency")
  })

  it("is the chart's own without one, and nothing when it draws nothing", () => {
    expect(draw()).toContain("p95 latency")
    expect(draw(() => null)).toBe("")
    expect(draw(() => false)).toBe("")
  })

  it("gets the row's place in the data, its datum and the content", () => {
    const seen: unknown[] = []
    renderToStaticMarkup(
      <ChartReadout
        index={4}
        datum={data[0] as ChartDatum}
        content={content}
        renderTooltip={(state) => {
          seen.push(state)
          return "x"
        }}
        anchor={{ x: 0, y: 0 }}
        frame={{ width: 300, height: 200 }}
      />
    )
    expect(seen).toEqual([{ index: 4, datum: data[0], content }])
  })
})

describe("a time axis", () => {
  const uneven = [
    { at: "2026-12-31", latency: 300 },
    { at: "2026-01-01", latency: 100 },
  ]

  it("reads its rows by date in the chart's language", () => {
    const markup = renderToStaticMarkup(
      <LineChart
        data={uneven}
        index="at"
        scale="time"
        locale="pt-BR"
        config={config}
        label="Latência"
      />
    )
    expect(markup.indexOf("1 de jan")).toBeGreaterThan(0)
    expect(markup.indexOf("31 de dez")).toBeGreaterThan(
      markup.indexOf("1 de jan")
    )
  })

  it("shows the empty line when it can't read any date", () => {
    const markup = renderToStaticMarkup(
      <LineChart
        data={[{ at: "soon", latency: 1 }]}
        index="at"
        scale="time"
        config={config}
        label="Latency"
      />
    )
    expect(markup).toContain('data-slot="chart-empty"')
  })
})

describe("the words of a chart", () => {
  it("come from the root or the chart", () => {
    const markup = renderToStaticMarkup(
      <LocaleProvider
        labels={[
          translate(CHART_LABELS, {
            inspect: (chart) => `${chart}: ver valores`,
            referenceLine: (value, label) => `${label} em ${value}`,
          }),
        ]}
      >
        <LineChart data={data} index="day" config={config} label="Latência">
          <ChartReferenceLine y={300} label="Limite" />
        </LineChart>
        <LineChart
          data={[]}
          index="day"
          config={config}
          label="Erros"
          labels={{ empty: "Sem dados" }}
        />
      </LocaleProvider>
    )
    expect(markup).toContain('aria-label="Latência: ver valores"')
    expect(markup).toContain("<p>Limite em 300</p>")
    expect(markup).toContain(">Sem dados</div>")
  })
})

describe("long data", () => {
  it("says how many of its rows the hidden table holds", () => {
    const rows = Array.from({ length: 20_000 }, (_, index) => ({
      second: index,
      latency: index % 90,
    }))
    const markup = renderToStaticMarkup(
      <LineChart data={rows} index="second" config={config} label="Latency" />
    )
    expect(markup).toContain(
      "<caption>Latency. 500 of 20,000 rows, evenly spaced</caption>"
    )
    expect(markup.match(/<th scope="row">/g)).toHaveLength(500)
  })
})

describe("ChartPlot", () => {
  it("is a chart with its parts and no marks", () => {
    const markup = renderToStaticMarkup(
      <ChartPlot data={data} index="day" config={config} label="Latency">
        <ChartReferenceLine y={300} label="Limit" />
      </ChartPlot>
    )
    expect(markup).toContain('data-slot="chart-plot-root"')
    expect(markup).toContain('role="slider"')
    expect(markup).toContain("<p>Limit: 300</p>")
    expect(markup).toContain('<th scope="row">Mon</th><td>120</td>')
  })
})
