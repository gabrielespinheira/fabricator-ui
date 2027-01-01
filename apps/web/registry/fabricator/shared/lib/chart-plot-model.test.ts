import { describe, expect, it } from "vitest"

import { CHART_TABLE_ROWS } from "./chart-model"
import {
  getChartRows,
  getLineChartModel,
  getLineTable,
  getLineTooltip,
  getSeriesCover,
} from "./chart-plot-model"

const config = { latency: { label: "Latency" } }
const size = { width: 400, height: 200 }

function timeModel(
  data: readonly Record<string, unknown>[],
  options: Partial<Parameters<typeof getLineChartModel>[0]> = {}
) {
  const rows = getChartRows(data, "date", "time")
  return {
    rows,
    model: getLineChartModel({
      data: rows.data,
      time: rows.time,
      config,
      index: "date",
      size,
      fontSize: 12,
      ...options,
    }),
  }
}

const yearData = [
  { date: "2026-01-01", latency: 40 },
  { date: "2026-01-02", latency: 60 },
  { date: "2026-12-31", latency: 50 },
]

describe("a time axis", () => {
  it("places 1 January, 2 January and 31 December by their dates", () => {
    const { model } = timeModel(yearData)
    const { plot } = model.layout
    const [first = 0, second = 0, last = 0] = model.positions
    expect(first).toBe(plot.x)
    expect(last).toBeCloseTo(plot.x + plot.width)
    // One day of the 364 between the ends, not half of the plot.
    expect((second - first) / plot.width).toBeCloseTo(1 / 364)
  })

  it("spaces the same rows evenly when the scale is even", () => {
    const rows = getChartRows(yearData, "date", "even")
    expect(rows).toEqual({ data: yearData, order: null, time: null })
    const model = getLineChartModel({
      data: yearData,
      config,
      index: "date",
      size,
      fontSize: 12,
    })
    const [first = 0, second = 0, last = 0] = model.positions
    expect(second - first).toBeCloseTo(last - second)
  })

  it("puts its labels on round dates, not on the rows", () => {
    const { model } = timeModel(yearData)
    const labels = model.indexTicks.map((tick) => tick.label)
    expect(labels).toContain("Apr")
    expect(model.labelIndices).toEqual([])
  })

  it("keeps every label inside the frame", () => {
    for (const width of [180, 260, 400, 720]) {
      const { model } = timeModel(yearData, { size: { width, height: 200 } })
      for (const tick of model.indexTicks) {
        const half = tick.label.length * 12 * 0.3
        expect(tick.position - half).toBeGreaterThanOrEqual(0)
        expect(tick.position + half).toBeLessThanOrEqual(width)
      }
    }
  })

  it("draws unsorted rows in order and remembers where each came from", () => {
    const [first, second, last] = yearData
    const { rows, model } = timeModel([last, { date: "soon" }, first, second])
    expect(rows.order).toEqual([2, 3, 0])
    expect(model.series[0]?.values).toEqual([40, 60, 50])
  })

  it("writes the title as a date, or as formatIndex says", () => {
    expect(getLineTooltip(timeModel(yearData).model, 1).title).toBe(
      "Jan 2, 2026"
    )
    const { model } = timeModel(yearData, {
      formatIndex: (value) => `Day ${value}`,
    })
    expect(getLineTooltip(model, 1).title).toBe("Day 2026-01-02")
  })

  it("leaves a local time as it came until the viewer's zone is known", () => {
    const data = [
      { date: "2026-01-01T10:00:00Z", latency: 1 },
      { date: "2026-01-01T12:00:00Z", latency: 2 },
    ]
    const { model } = timeModel(data, { isZoneKnown: false })
    expect(model.getLabel(0)).toBe("2026-01-01T10:00:00Z")
    expect(timeModel(data).model.getLabel(0)).not.toBe("2026-01-01T10:00:00Z")
  })

  it("finds the place of any date between its ends", () => {
    const { model } = timeModel(yearData)
    const { plot } = model.layout
    const at = model.indexAxis.toPosition("2026-07-02")
    expect(((at ?? 0) - plot.x) / plot.width).toBeCloseTo(182 / 364)
    expect(model.indexAxis.toPosition("not a date")).toBeNull()
    expect(model.indexAxis.toLabel("2026-07-02")).toBe("Jul 2, 2026")
  })
})

describe("a fixed domain", () => {
  const data = [
    { date: "a", latency: -40 },
    { date: "b", latency: 50 },
    { date: "c", latency: 190 },
  ]
  const model = getLineChartModel({
    data,
    config,
    index: "date",
    size,
    fontSize: 12,
    domain: [0, 103],
  })

  it("ends exactly where it says", () => {
    expect(model.layout.scale.domain).toEqual([0, 103])
  })

  it("places values past it outside the plot, where the clip hides them", () => {
    const { plot } = model.layout
    const [below = 0, , above = 0] = model.series[0]?.top ?? []
    expect(below).toBeGreaterThan(plot.y + plot.height)
    expect(above).toBeLessThan(plot.y)
  })

  it("keeps the areas' zero line on the plot's edge when zero is outside", () => {
    const raised = getLineChartModel({
      data,
      config,
      index: "date",
      size,
      fontSize: 12,
      domain: [20, 103],
    })
    const { plot } = raised.layout
    expect(raised.baseline).toBe(plot.y + plot.height)
  })

  it("still reads every value in the tooltip and the table", () => {
    expect(getLineTooltip(model, 2).rows[0]?.value).toBe("190")
    expect(getLineTable(model).rows[2]?.cells).toEqual(["190"])
  })

  it("is in shares when the stack is expanded", () => {
    const shares = getLineChartModel({
      data: [{ date: "a", latency: 1, errors: 3 }],
      config: { ...config, errors: { label: "Errors" } },
      index: "date",
      size,
      fontSize: 12,
      stack: "expand",
      domain: [0.5, 1],
    })
    expect(shares.layout.scale.domain).toEqual([0.5, 1])
  })
})

describe("long data", () => {
  const long = Array.from({ length: 150_000 }, (_, position) => ({
    date: position,
    latency: position % 97,
  }))

  it("lays out more rows than a function can take arguments", () => {
    const model = getLineChartModel({
      data: long,
      config,
      index: "date",
      size,
      fontSize: 12,
    })
    expect(model.positions).toHaveLength(long.length)
    expect(model.layout.scale.domain[1]).toBe(100)
    expect(model.labelIndices.length).toBeLessThan(12)
  })

  it("caps the table, keeps both ends and says how many rows there are", () => {
    const model = getLineChartModel({
      data: long,
      config,
      index: "date",
      size,
      fontSize: 12,
    })
    const table = getLineTable(model)
    expect(table.rows).toHaveLength(CHART_TABLE_ROWS)
    expect(table.total).toBe(long.length)
    expect(table.rows[0]?.header).toBe("0")
    expect(table.rows.at(-1)?.header).toBe(String(long.length - 1))
  })

  it("writes a label only when it is read", () => {
    let calls = 0
    const model = getLineChartModel({
      data: long,
      config,
      index: "date",
      size,
      fontSize: 12,
      formatIndex: (value) => {
        calls += 1
        return value
      },
    })
    expect(calls).toBeLessThan(600)
    expect(getLineTooltip(model, 77_777).title).toBe("77777")
  })

  it("leaves short data whole", () => {
    const model = getLineChartModel({
      data: long.slice(0, CHART_TABLE_ROWS),
      config,
      index: "date",
      size,
      fontSize: 12,
    })
    const table = getLineTable(model)
    expect(table.rows).toHaveLength(CHART_TABLE_ROWS)
    expect(table.total).toBeUndefined()
  })
})

describe("getSeriesCover", () => {
  const model = {
    positions: [0, 100, 200],
    series: [
      {
        key: "a",
        label: "A",
        paint: { value: "red" },
        dashed: false,
        values: [1, 1, null],
        top: [50, 50, null],
        bottom: [],
      },
    ],
  }

  it("measures the width a line crosses a rectangle by", () => {
    const rect = { x: 20, y: 40, width: 40, height: 20 }
    expect(getSeriesCover(model, rect, true)).toBe(40)
    expect(getSeriesCover(model, { ...rect, y: 80 }, true)).toBe(0)
  })

  it("counts only the points of a plot that joins nothing", () => {
    const between = { x: 20, y: 40, width: 40, height: 20 }
    expect(getSeriesCover(model, between, false)).toBe(0)
    expect(getSeriesCover(model, { ...between, x: 80 }, false)).toBeGreaterThan(
      0
    )
  })

  it("ends at a gap", () => {
    const rect = { x: 140, y: 40, width: 40, height: 20 }
    expect(getSeriesCover(model, rect, true)).toBe(0)
  })
})
