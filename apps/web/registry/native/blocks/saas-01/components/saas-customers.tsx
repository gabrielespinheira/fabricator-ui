import * as React from "react"
import { View } from "react-native"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  CUSTOMER_COLUMNS,
  CUSTOMER_PROPERTIES,
  setCustomerValue,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-customer-data"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  CUSTOMER_FILTERS,
  getCustomerLinks,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-lists"
import {
  createCustomer,
  getHealthStatus,
  type SaasCustomer,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasNameDialog } from "@/registry/native/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasWaitingRows } from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  NameAvatar,
  SaasHeader,
  SaasLinkButton,
  SaasList,
  SaasRow,
  SaasStatusLabel,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  createDataTableColumnHelper,
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableToolbar,
  useDataTable,
} from "@/registry/native/ui/data-table"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { PropertyList } from "@/registry/native/ui/properties"
import {
  RecordView,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

const COLUMNS = createDataTableColumnHelper<SaasCustomer>().columns([
  createDataTableSelectColumn<SaasCustomer>(),
  ...CUSTOMER_COLUMNS,
])

export function SaasCustomers() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("customers")
  const { size } = useAppShell()
  const [filter, setFilter] = React.useState("all")
  const [isAdding, setAdding] = React.useState(false)
  const matches = CUSTOMER_FILTERS.find(
    ({ value }) => value === filter
  )?.matches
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
            entry.id === row.id
              ? setCustomerValue(entry, columnId, value)
              : entry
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
          onPress={() => {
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
      {CUSTOMER_FILTERS.map(({ value, label }) => (
        <ToggleGroupItem key={value} value={value}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )

  return (
    <>
      <SaasHeader title="Customers">
        <Button size="sm" onPress={() => setAdding(true)}>
          {saasIcons.add}
          Add customer
        </Button>
      </SaasHeader>
      {size === "phone" ? (
        <AppShellContent>
          <View className="px-(--density-8) pb-(--density-16)">
            <View className="px-(--density-8) pb-(--density-8)">{filters}</View>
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
                    onPress={() => open("customers", customer.id)}
                  />
                ))}
              </SaasList>
            )}
          </View>
        </AppShellContent>
      ) : (
        <DataTable variant="flat" className="min-h-0 flex-1">
          <DataTableToolbar className="px-(--density-16)">
            <View>{filters}</View>
            <DataTableSearch
              table={table}
              label="Search customers"
              placeholder="Search customers"
              className="ms-auto w-64"
            />
          </DataTableToolbar>
          <DataTableContent
            table={table}
            loading={isLoading}
            empty={empty}
            onRowClick={({ id }) => open("customers", id)}
          >
            <DataTableSelectionBar table={table}>
              <Button variant="ghost" size="sm" onPress={remove}>
                {saasIcons.trash}
                Remove
              </Button>
            </DataTableSelectionBar>
          </DataTableContent>
        </DataTable>
      )}
      {isLoading ? null : <CustomerRecord />}
      <SaasNameDialog
        isOpen={isAdding}
        onOpenChange={setAdding}
        title="Add customer"
        label="Name"
        placeholder="Company name"
        submitLabel="Add customer"
        onSubmit={(name) => {
          const isTaken = state.customers.some(
            (entry) => entry.name.toLowerCase() === name.toLowerCase()
          )
          if (isTaken) return `${name} is already a customer`
          const customer = createCustomer(name, state.today)
          dispatch({
            type: "customers",
            change: (list) => [customer, ...list],
          })
          setFilter("all")
          open("customers", customer.id)
          return undefined
        }}
      />
    </>
  )
}

function CustomerRecord() {
  const { state, dispatch, open } = useSaas()
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const openId = state.isDetail ? state.open.customers : undefined
  // Keeps the customer on the sheet while it slides away.
  const [lastId, setLastId] = React.useState(openId)
  if (openId !== undefined && openId !== lastId) setLastId(openId)
  const customer = state.customers.find(({ id }) => id === (openId ?? lastId))
  const links = getCustomerLinks(state, customer?.id)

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
        customer ? (
          <Text tone="muted" numberOfLines={1} className="min-w-0 shrink">
            Customer since {customer.since}
          </Text>
        ) : null
      }
      aside={
        customer ? (
          <PropertyList
            key={customer.id}
            properties={CUSTOMER_PROPERTIES}
            getValue={(id) => customer[id as keyof SaasCustomer]}
            onValueChange={(id, value) =>
              dispatch({
                type: "customers",
                change: (list) =>
                  list.map((entry) =>
                    entry.id === customer.id
                      ? setCustomerValue(entry, id, value)
                      : entry
                  ),
              })
            }
          />
        ) : null
      }
    >
      {customer ? (
        <RecordViewSection title="Linked">
          {links.length === 0 ? (
            <Text tone="muted">Nothing yet. Cases they open show up here.</Text>
          ) : (
            <View className="flex-row flex-wrap gap-(--density-gap-8)">
              {links.map((link) => (
                <SaasLinkButton key={link.app} link={link} onOpen={open} />
              ))}
            </View>
          )}
        </RecordViewSection>
      ) : null}
    </RecordView>
  )
}
