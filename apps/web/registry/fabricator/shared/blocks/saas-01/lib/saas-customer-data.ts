import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import { type SaasCustomer } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  createDataTableColumnHelper,
  type DataTableOption,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-model"

// A customer's fields, as the table's columns and as the open record's rows.

const OWNERS: DataTableOption[] = TEAM.map((id) => ({
  value: id,
  label: PEOPLE[id].name,
  image: PEOPLE[id].image,
}))
const PLANS: DataTableOption[] = ["Enterprise", "Team", "Starter"].map(
  (plan) => ({ value: plan, label: plan })
)
const HEALTH: DataTableOption[] = [
  { value: "risk", label: "At risk", tone: "destructive" },
  { value: "watch", label: "Watch", tone: "warning" },
  { value: "healthy", label: "Healthy", tone: "success" },
]

const column = createDataTableColumnHelper<SaasCustomer>()

export const CUSTOMER_COLUMNS = [
  column.accessor("name", {
    meta: {
      type: "text",
      label: "Customer",
      primary: true,
      pin: "start",
      aggregate: "count",
    },
    size: 220,
  }),
  column.accessor("owner", {
    meta: { type: "person", label: "Owner", options: OWNERS, editable: true },
    size: 160,
  }),
  column.accessor("plan", {
    meta: { type: "status", label: "Plan", options: PLANS, editable: true },
    size: 130,
  }),
  column.accessor("health", {
    meta: { type: "status", label: "Health", options: HEALTH, editable: true },
    size: 130,
  }),
  column.accessor("renews", {
    meta: { type: "date", label: "Renews", editable: true },
    size: 140,
  }),
  column.accessor("value", {
    meta: {
      type: "currency",
      label: "Yearly value",
      format: { fractionDigits: 0 },
      aggregate: "sum",
      editable: true,
    },
    size: 170,
  }),
]

export const CUSTOMER_PROPERTIES: PropertyDefinition[] = [
  { id: "owner", name: "Owner", type: "person", options: OWNERS },
  { id: "plan", name: "Plan", type: "select", options: PLANS },
  {
    id: "health",
    name: "Health",
    type: "select",
    options: [
      { value: "risk", label: "At risk", color: "red" },
      { value: "watch", label: "Watch", color: "yellow" },
      { value: "healthy", label: "Healthy", color: "green" },
    ],
  },
  { id: "renews", name: "Renews", type: "date" },
  { id: "value", name: "Yearly value", type: "number" },
]

export const setCustomerValue = (
  customer: SaasCustomer,
  id: string,
  value: unknown
) => ({ ...customer, [id]: value }) as SaasCustomer
