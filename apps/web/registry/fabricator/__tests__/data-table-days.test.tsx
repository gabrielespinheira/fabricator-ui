import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/registry/bases/base/hooks/use-data-table"
import {
  type DataTableFilter,
  formatDataTableAggregate,
  formatDataTableValue,
  getDateAttribute,
  matchesFilter,
  queryRows,
  resolveDateFilter,
  summarizeRows,
  toDateCellValue,
  toTimestamp,
} from "@/registry/bases/base/lib/data-table-model"
import {
  DataTable,
  DataTableContent,
} from "@/registry/bases/base/ui/data-table"

const DAY = "2026-12-29"
const due = { type: "date", label: "Due" } as const
const original = process.env.TZ

// A day is the same day in every zone. UTC alone would hide a shift either way.
describe.each(["America/Sao_Paulo", "UTC", "Asia/Tokyo"])(
  "days in %s",
  (zone) => {
    beforeAll(() => {
      process.env.TZ = zone
    })
    afterAll(() => {
      if (original === undefined) delete process.env.TZ
      else process.env.TZ = original
    })

    const midnight = () => new Date(2026, 11, 29).getTime()

    it("shows the stored day", () => {
      expect(new Date(toTimestamp(DAY) ?? 0).getDate()).toBe(29)
      expect(formatDataTableValue("date", DAY)).toBe("Dec 29, 2026")
      expect(getDateAttribute(DAY)).toBe(DAY)
      expect(getDateAttribute(new Date(midnight()))).toBe(
        new Date(midnight()).toISOString()
      )
      expect(toTimestamp("2026-02-30")).toBeNull()
    })

    it("counts a day in days, never in hours", () => {
      const format = (value: string) =>
        formatDataTableValue("date", value, {
          relative: true,
          now: new Date(2026, 11, 29, 15).getTime(),
        })
      expect(format(DAY)).toBe("today")
      expect(format("2026-12-28")).toBe("yesterday")
      expect(format("2026-12-30")).toBe("tomorrow")
    })

    it("renders the day in a cell", () => {
      const helper = createDataTableColumnHelper<{ due: string }>()
      const columns = helper.columns([helper.accessor("due", { meta: due })])
      function Table() {
        const table = useDataTable({ data: [{ due: DAY }], columns })
        const [cell] = table.getRowModel().rows[0]?.getVisibleCells() ?? []
        return (
          <DataTable>
            <DataTableContent table={table} />
            {cell && <table.FlexRender cell={cell} />}
          </DataTable>
        )
      }
      const html = renderToStaticMarkup(<Table />)
      expect(html).toContain("Dec 29, 2026")
      expect(html).toContain(`dateTime="${DAY}"`)
    })

    it("saves a day in the form the value had", () => {
      const picked = new Date(2026, 11, 30)
      expect(toDateCellValue(picked, DAY)).toBe("2026-12-30")
      expect(toDateCellValue(picked, midnight())).toBe(picked.getTime())
      expect(toDateCellValue(picked, new Date(midnight()))).toEqual(picked)
      expect(toDateCellValue(undefined, DAY)).toBeNull()
    })

    it("keeps the time of a stored moment", () => {
      const picked = new Date(2026, 11, 30)
      const stored = new Date(2026, 11, 29, 14, 30)
      const moved = new Date(2026, 11, 30, 14, 30)
      expect(toDateCellValue(picked, stored)).toEqual(moved)
      expect(toDateCellValue(picked, stored.getTime())).toBe(moved.getTime())
      expect(toDateCellValue(picked, stored.toISOString())).toBe(
        moved.toISOString()
      )
      expect(toDateCellValue(picked, "2026-12-29T14:30")).toBe(
        "2026-12-30T14:30"
      )
    })

    it("fills an empty cell in the form of the rest of its column", () => {
      const picked = new Date(2026, 11, 30)
      expect(toDateCellValue(picked, null)).toBe("2026-12-30")
      expect(toDateCellValue(picked, null, [null, "", DAY])).toBe("2026-12-30")
      expect(toDateCellValue(picked, "", [midnight()])).toBe(picked.getTime())
      // Another row's time isn't this one's.
      expect(
        toDateCellValue(picked, null, [new Date(2026, 11, 29, 14, 30)])
      ).toEqual(picked)
      expect(
        toDateCellValue(picked, null, [
          new Date(2026, 11, 29, 14).toISOString(),
        ])
      ).toBe(picked.toISOString())
    })

    it("filters by the day, whichever way the filter says it", () => {
      const matches = (filter: DataTableFilter, cell: unknown = DAY) =>
        matchesFilter("date", cell, filter)
      // As 0.14 saved it.
      expect(matches({ operator: "on", value: midnight() })).toBe(true)
      expect(matches({ operator: "before", value: midnight() })).toBe(false)
      expect(matches({ operator: "after", value: midnight() })).toBe(false)
      expect(matches({ operator: "on", day: DAY })).toBe(true)
      expect(matches({ operator: "on", day: DAY }, midnight())).toBe(true)
      expect(matches({ operator: "on", day: "2026-12-28" })).toBe(false)
      expect(
        matches({ operator: "between", day: DAY, toDay: "2026-12-31" })
      ).toBe(true)
      // Another zone's milliseconds lose to the day itself.
      expect(matches({ operator: "on", value: 0, day: DAY })).toBe(true)
    })

    it("sorts days with moments", () => {
      const rows = [
        { due: "2026-12-30" },
        { due: new Date(2026, 11, 29, 9).toISOString() },
        { due: DAY },
      ]
      const sorted = queryRows(
        rows,
        { sorting: [{ id: "due", desc: false }] },
        { due },
        (row) => row.due
      )
      expect(sorted.map((row) => rows.indexOf(row))).toEqual([2, 1, 0])
    })

    it("turns a relative range into days before a request", () => {
      const now = new Date(2026, 11, 29, 15).getTime()
      expect(
        resolveDateFilter({ operator: "within", preset: "nextWeek" }, now)
      ).toEqual({ operator: "between", day: DAY, toDay: "2027-01-04" })
      expect(
        resolveDateFilter(
          { propertyId: "due", operator: "within", preset: "today" },
          now
        )
      ).toEqual({
        propertyId: "due",
        operator: "between",
        day: DAY,
        toDay: DAY,
      })
      expect(resolveDateFilter({ operator: "on", day: DAY }, now)).toEqual({
        operator: "on",
        day: DAY,
      })
      expect(
        resolveDateFilter({ operator: "on", value: midnight() }, now)
      ).toEqual({ operator: "on", value: midnight(), day: DAY })
    })

    it("keeps the first and last day of a column as days", () => {
      const rows = [{ due: DAY }, { due: "2026-12-31" }, { due: "" }]
      const { due: totals } = summarizeRows(rows, { due }, (row) => row.due)
      expect(totals).toMatchObject({ min: DAY, max: "2026-12-31" })
      expect(formatDataTableAggregate("date", "min", DAY)).toBe("Dec 29, 2026")
    })
  }
)
