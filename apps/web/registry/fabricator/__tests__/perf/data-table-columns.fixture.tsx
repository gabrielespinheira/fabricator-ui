import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
} from "@/registry/bases/__base__/ui/data-table"

import { mountFixture } from "./mount"

// A wide table: 10,000 rows of a name and as many figures as asked for.
type Line = { id: string; name: string } & Record<`m${number}`, number>

const MOST = 200
const data = Array.from({ length: 10_000 }, (_, index): Line => {
  const line: Line = { id: `line-${index}`, name: `Account ${index + 1}` }
  for (let column = 0; column < MOST; column += 1)
    line[`m${column}`] = ((index + 1) * (column + 7) * 7919) % 90_000
  return line
})

const helper = createDataTableColumnHelper<Line>()
const getId = (line: Line) => line.id
const makeColumns = (count: number) => [
  createDataTableSelectColumn<Line>(),
  ...helper.columns([
    helper.accessor("name", {
      meta: { type: "text", label: "Account", primary: true, pin: "start" },
    }),
  ]),
  ...helper.columns(
    Array.from({ length: count - 2 }, (_, index) =>
      helper.accessor((line: Line) => line[`m${index}`], {
        id: `m${index}`,
        meta: { type: "number", label: `Metric ${index + 1}` },
      })
    )
  ),
]
const COLUMNS = {
  12: makeColumns(12),
  60: makeColumns(60),
  200: makeColumns(MOST),
}

function Table({ count }: { count: keyof typeof COLUMNS }) {
  const table = useDataTable({ data, columns: COLUMNS[count], getRowId: getId })
  return (
    <DataTable style={{ height: 720, width: 1200 }}>
      <DataTableContent table={table} />
    </DataTable>
  )
}

mountFixture({
  12: () => <Table count={12} />,
  60: () => <Table count={60} />,
  200: () => <Table count={200} />,
})
