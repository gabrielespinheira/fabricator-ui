"use client"

import * as React from "react"

import { SaasNameDialog } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasWaitingRows } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  NameAvatar,
  SaasHeader,
  SaasLinkButton,
  SaasList,
  SaasRow,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  getHealthStatus,
  getLinkedRecords,
  ME,
  NORTHWIND,
  type SaasCustomer,
  type SaasLink,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  createDataTableColumnHelper,
  type DataTableOption,
  useDataTable,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableToolbar,
} from "@/registry/bases/__base__/ui/data-table"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  type PropertyDefinition,
  PropertyList,
} from "@/registry/bases/__base__/ui/properties"
import {
  RecordView,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/bases/__base__/ui/record-view"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

const FILTERS = [
  { value: "all", label: "All", matches: () => true },
  {
    value: "risk",
    label: "At risk",
    matches: ({ health }: SaasCustomer) => health === "risk",
  },
  {
    value: "enterprise",
    label: "Enterprise",
    matches: ({ plan }: SaasCustomer) => plan === "Enterprise",
  },
]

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

const COLUMNS = column.columns([
  createDataTableSelectColumn<SaasCustomer>(),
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
])

const PROPERTIES: PropertyDefinition[] = [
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

const setValue = (customer: SaasCustomer, id: string, value: unknown) =>
  ({ ...customer, [id]: value }) as SaasCustomer

export default function SaasCustomers() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("customers")
  const { size } = useAppShell()
  const [filter, setFilter] = React.useState("all")
  const [isAdding, setAdding] = React.useState(false)
  const matches = FILTERS.find(({ value }) => value === filter)?.matches
  const customers = React.useMemo(
    () => (isLoading || !matches ? [] : state.customers.filter(matches)),
    [isLoading, matches, state.customers]
  )
  const table = useDataTable({
    columns: COLUMNS,
    data: customers,
    getRowId: ({ id }) => id,
    onCellChange: ({ row, columnId, value }) =>
      dispatch({
        type: "customers",
        change: (list) =>
          list.map((entry) =>
            entry.id === row.id ? setValue(entry, columnId, value) : entry
          ),
      }),
  })

  const remove = () => {
    const ids = new Set(
      table.getSelectedRowModel().rows.map(({ original }) => original.id)
    )
    const before = state.customers
    dispatch({
      type: "customers",
      change: (list) => list.filter(({ id }) => !ids.has(id)),
    })
    table.resetRowSelection()
    notifySaas(
      ids.size === 1 ? "1 customer removed" : `${ids.size} customers removed`,
      {
        label: "Undo",
        onClick: () => dispatch({ type: "customers", change: () => before }),
      }
    )
  }

  const empty = (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>No customer matches</EmptyTitle>
        <EmptyDescription>Try another name, or show everyone.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button
          variant="outline"
          onClick={() => {
            setFilter("all")
            table.setGlobalFilter("")
          }}
        >
          Show everyone
        </Button>
      </EmptyContent>
    </Empty>
  )

  const filters = (
    <ToggleGroup
      aria-label="Show"
      size="sm"
      value={[filter]}
      onValueChange={([next]) => {
        if (next) setFilter(next)
      }}
    >
      {FILTERS.map(({ value, label }) => (
        <ToggleGroupItem key={value} value={value}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )

  return (
    <>
      <SaasHeader title="Customers">
        <Button size="sm" onClick={() => setAdding(true)}>
          {saasIcons.add}
          Add customer
        </Button>
      </SaasHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        {size === "phone" ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-(--density-8) pb-(--density-16)">
            <div className="px-(--density-8) pb-(--density-8)">{filters}</div>
            {isLoading ? (
              <SaasWaitingRows count={9} />
            ) : customers.length === 0 ? (
              empty
            ) : (
              <SaasList>
                {customers.map((customer) => (
                  <SaasRow
                    key={customer.id}
                    media={<NameAvatar name={customer.name} size="lg" />}
                    title={customer.name}
                    meta={`$${customer.value.toLocaleString("en-US")}`}
                    description={PEOPLE[customer.owner].name}
                    end={
                      <SaasStatusLabel
                        status={getHealthStatus(customer.health)}
                      />
                    }
                    onClick={() => open("customers", customer.id)}
                  />
                ))}
              </SaasList>
            )}
          </div>
        ) : (
          <DataTable variant="flat" className="min-h-0 flex-1">
            <DataTableToolbar className="px-(--density-16)">
              {filters}
              <DataTableSearch
                table={table}
                label="Search customers"
                placeholder="Search customers"
              />
            </DataTableToolbar>
            <DataTableContent
              table={table}
              loading={isLoading}
              empty={empty}
              onRowClick={({ id }) => open("customers", id)}
            >
              <DataTableSelectionBar table={table}>
                <Button variant="ghost" size="sm" onClick={remove}>
                  {saasIcons.trash}
                  Remove
                </Button>
              </DataTableSelectionBar>
            </DataTableContent>
          </DataTable>
        )}
      </AppShellContent>
      {!isLoading && <CustomerRecord />}
      <SaasNameDialog
        isOpen={isAdding}
        onOpenChange={setAdding}
        title="Add customer"
        label="Name"
        placeholder="Company name"
        submitLabel="Add customer"
        onSubmit={(name) => {
          const isTaken = state.customers.some(
            (customer) => customer.name.toLowerCase() === name.toLowerCase()
          )
          if (isTaken) return `${name} is already a customer`
          const id = crypto.randomUUID()
          dispatch({
            type: "customers",
            change: (list) => [
              {
                id,
                name,
                owner: ME,
                plan: "Starter",
                value: 0,
                health: "healthy",
                renews: `${Number(state.today.slice(0, 4)) + 1}${state.today.slice(4)}`,
                since: Number(state.today.slice(0, 4)),
              },
              ...list,
            ],
          })
          setFilter("all")
          open("customers", id)
          return undefined
        }}
      />
    </>
  )
}

function CustomerRecord() {
  const { state, dispatch } = useSaas()
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const openId = state.isDetail ? state.open.customers : undefined
  const customer = state.customers.find(({ id }) => id === openId)
  const links: SaasLink[] =
    openId === NORTHWIND.customer
      ? getLinkedRecords(state)
          .filter(({ app }) => app !== "customers")
          .map((record) => ({ ...record, detail: record.status.label }))
      : state.cases
          .filter(({ customerId }) => customerId === openId)
          .map(({ id, subject }) => ({
            app: "support",
            recordId: id,
            title: subject,
            detail: `Case ${id}`,
          }))

  return (
    <RecordView
      open={openId !== undefined}
      onOpenChange={(isOpen) => {
        if (!isOpen) dispatch({ type: "back" })
      }}
      mode={mode}
      onModeChange={setMode}
      title={customer?.name ?? "Customer"}
      state={customer ? "ready" : "missing"}
      context={
        customer && (
          <span className="truncate">Customer since {customer.since}</span>
        )
      }
      aside={
        customer && (
          <PropertyList
            key={customer.id}
            properties={PROPERTIES}
            getValue={(id) => customer[id as keyof SaasCustomer]}
            onValueChange={(id, value) =>
              dispatch({
                type: "customers",
                change: (list) =>
                  list.map((entry) =>
                    entry.id === customer.id
                      ? setValue(entry, id, value)
                      : entry
                  ),
              })
            }
          />
        )
      }
    >
      {customer && (
        <RecordViewSection title="Linked">
          {links.length === 0 ? (
            <p className="text-muted-foreground">
              Nothing yet. Cases they open show up here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-(--density-gap-8)">
              {links.map((link) => (
                <SaasLinkButton key={link.app} link={link} />
              ))}
            </div>
          )}
        </RecordViewSection>
      )}
    </RecordView>
  )
}
