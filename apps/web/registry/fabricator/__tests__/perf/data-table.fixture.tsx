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

const STAGES = ["Lead", "Qualified", "Proposal", "Won", "Lost"]
const TONES = ["neutral", "info", "warning", "success", "destructive"] as const
const PEOPLE = ["Maya Chen", "Leo Park", "Ana Souza", "Omar Haddad"]
const data = Array.from({ length: 10_000 }, (_, index) => ({
  id: `deal-${index}`,
  name: `Deal ${String(index + 1).padStart(5, "0")}`,
  stage: STAGES[(index * 7) % STAGES.length] ?? "",
  owner: PEOPLE[(index * 3) % PEOPLE.length] ?? "",
  value: ((index * 7919) % 90_000) + 1000,
  done: (index * 13) % 100,
  due: `2026-${String((index % 12) + 1).padStart(2, "0")}-15`,
  isHot: index % 3 === 0,
}))
type Deal = (typeof data)[number]

const helper = createDataTableColumnHelper<Deal>()
const toOption = (value: string) => ({ value, label: value })
const columns = [
  createDataTableSelectColumn<Deal>(),
  ...helper.columns([
    helper.accessor("name", {
      meta: { type: "text", label: "Name", primary: true, editable: true },
    }),
    helper.accessor("stage", {
      meta: {
        type: "status",
        label: "Stage",
        editable: true,
        options: STAGES.map((stage, index) => ({
          ...toOption(stage),
          tone: TONES[index],
        })),
      },
    }),
    helper.accessor("owner", {
      meta: { type: "person", label: "Owner", options: PEOPLE.map(toOption) },
    }),
    helper.accessor("value", {
      meta: { type: "currency", label: "Value", aggregate: "sum" },
    }),
    helper.accessor("done", { meta: { type: "progress", label: "Done" } }),
    helper.accessor("due", { meta: { type: "date", label: "Due" } }),
    helper.accessor("isHot", { meta: { type: "boolean", label: "Hot" } }),
  ]),
]
const getId = (deal: Deal) => deal.id
const ignore = () => {}

function Table({ by }: { by?: string }) {
  const table = useDataTable({
    data,
    columns,
    getRowId: getId,
    onCellChange: ignore,
    ...(by ? { defaultGrouping: { by } } : {}),
  })
  return (
    <DataTable style={{ height: 720, width: 1200 }}>
      <DataTableContent table={table} onRowClick={ignore} />
    </DataTable>
  )
}

mountFixture({
  table: () => <Table />,
  grouped: () => <Table by="stage" />,
})
