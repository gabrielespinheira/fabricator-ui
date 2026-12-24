import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { formatPropertyDateValue } from "@/registry/bases/__base__/lib/property-model"

import { mountFixture } from "./mount"

const options = Array.from({ length: 1000 }, (_, i) => ({
  value: String(i),
  label: "Owner " + (1000 - i),
}))
const data = Array.from({ length: 10000 }, (_, i) => ({
  owner: String((i * 317) % 1000),
}))
const helper = createDataTableColumnHelper<(typeof data)[number]>()
const columns = helper.columns([
  helper.accessor("owner", {
    meta: { type: "person", label: "Owner", options },
  }),
])
function Table() {
  const table = useDataTable({ data, columns })
  const rows = table.getRowModel().rows
  return (
    <button onClick={() => table.setSorting([{ id: "owner", desc: false }])}>
      {rows[0]?.original.owner} / {rows.at(-1)?.original.owner}
    </button>
  )
}

const values = Array.from({ length: 1000 }, (_, i) =>
  new Date(Date.UTC(2026, 0, 1, 0, 17 * i)).toISOString()
)
function Times() {
  return (
    <>
      {values.map((value) => (
        <time key={value}>
          {formatPropertyDateValue(
            {
              id: "due",
              name: "Due",
              type: "date",
              settings: { hourCycle: "24" },
            },
            value,
            null
          )}
        </time>
      ))}
    </>
  )
}
mountFixture({ table: Table, times: Times })
