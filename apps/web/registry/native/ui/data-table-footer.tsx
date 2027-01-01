// The Data Table's footer: a calculation under each column, or what the
// column says goes there.
import * as React from "react"
import { FlexRender, type Header, type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import {
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  DATA_TABLE_LABELS,
  type DataTableLabels,
} from "@/registry/fabricator/shared/lib/data-table-labels"
import {
  DATA_TABLE_AGGREGATE_LABELS,
  type DataTableAggregate,
  formatDataTableAggregate,
  getAggregateOptions,
  getAggregateValue,
} from "@/registry/fabricator/shared/lib/data-table-model"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import {
  DataTableCellFrame,
  DataTableLine,
} from "@/registry/native/lib/data-table-frame"
import { getColumnLabel } from "@/registry/native/ui/data-table-cells"
import {
  type DataTableColumn,
  DataTableContextError,
  type DataTableTable,
} from "@/registry/native/ui/data-table-context"
import { Text } from "@/registry/native/ui/text"

/** The calculation of each column, by its id. */
type DataTableAggregateState = Readonly<
  Record<string, DataTableAggregate | undefined>
>

type DataTableFooterScope = {
  labels: DataTableLabels
  headers: readonly Header<DataTableFeatures, RowData, unknown>[]
  aggregates: DataTableAggregateState
  /** What each one comes to. */
  values: Readonly<Record<string, string>>
  onChange: (
    columnId: string,
    aggregate: DataTableAggregate | undefined
  ) => void
}

const DataTableFooterContext = React.createContext<DataTableFooterScope | null>(
  null
)

function useDataTableFooter(part: string) {
  const scope = React.use(DataTableFooterContext)
  if (!scope)
    throw new DataTableContextError(part, "the footer of <DataTableContent>")
  return scope
}

/** The calculations people picked, or the app's, and what they come to. */
function useDataTableAggregates<TData extends RowData>({
  table,
  aggregates: aggregatesProp,
  onAggregatesChange,
  isOff,
}: {
  table: DataTableTable<TData>
  aggregates?: DataTableAggregateState
  onAggregatesChange?: (aggregates: DataTableAggregateState) => void
  /** Without a footer, or before the first rows, there's nothing to count. */
  isOff: boolean
}) {
  const [uncontrolled, setUncontrolled] =
    React.useState<DataTableAggregateState>(() =>
      Object.fromEntries(
        table
          .getAllLeafColumns()
          .map((column) => [column.id, column.columnDef.meta?.aggregate])
      )
    )
  const aggregates = aggregatesProp ?? uncontrolled
  const latest = React.useRef({ aggregates, onAggregatesChange })
  React.useLayoutEffect(() => {
    latest.current = { aggregates, onAggregatesChange }
  })
  const onChange = React.useCallback<DataTableFooterScope["onChange"]>(
    (columnId, aggregate) => {
      const next = { ...latest.current.aggregates, [columnId]: aggregate }
      setUncontrolled(next)
      latest.current.onAggregatesChange?.(next)
    },
    []
  )

  const {
    locale,
    now,
    loader,
    labels = DATA_TABLE_LABELS,
  } = table.options.meta ?? {}
  const remote = loader?.aggregates
  const columns = table.getAllLeafColumns()
  const { counted } = getDataTableRows(table)
  const isWhole = counted === table.getFilteredRowModel().rows
  const total = isWhole ? table.getRowCount() : counted.length
  const values = React.useMemo(() => {
    const values: Record<string, string> = {}
    if (isOff) return values
    for (const column of columns) {
      const aggregate = aggregates[column.id]
      const type = column.columnDef.meta?.type
      if (!aggregate || !type) continue
      // A server's figures cover every matching row; rows here cover what
      // loaded, so the count comes from the row count.
      const value =
        remote?.[column.id]?.[aggregate] ??
        (aggregate === "count"
          ? total
          : getAggregateValue(
              aggregate,
              counted.map((row) => row.getValue(column.id)),
              type
            ))
      values[column.id] = formatDataTableAggregate(type, aggregate, value, {
        ...column.columnDef.meta?.format,
        locale,
        now,
      })
    }
    return values
  }, [aggregates, columns, counted, isOff, locale, now, remote, total])

  return { labels, aggregates, values, onChange }
}

/** Whether a column has anything to say in the footer. */
function hasDataTableTotal<TData extends RowData>(
  column: DataTableColumn<TData>,
  aggregates: DataTableAggregateState
) {
  const { footer, meta } = column.columnDef
  return (
    footer !== undefined ||
    meta?.aggregate !== undefined ||
    aggregates[column.id] !== undefined
  )
}

/** A column's calculation, and the sheet that changes it. */
function DataTableAggregateMenu<TData extends RowData>({
  column,
}: {
  column: DataTableColumn<TData>
}) {
  const scope = useDataTableFooter("<DataTableAggregateMenu>")
  const { labels } = scope
  const [isOpen, setOpen] = React.useState(false)
  const [isMounted, setMounted] = React.useState(false)
  const type = column.columnDef.meta?.type
  if (!type) return null
  const aggregate = scope.aggregates[column.id]
  const label = getColumnLabel(column)
  const getName = (id: DataTableAggregate) =>
    labels.aggregate(id, DATA_TABLE_AGGREGATE_LABELS[id])
  return (
    <>
      <Pressable
        data-slot="data-table-aggregate"
        role="button"
        accessibilityLabel={
          aggregate
            ? `${label}, ${getName(aggregate)}, ${scope.values[column.id] ?? ""}`
            : labels.calculateColumn(label)
        }
        accessibilityHint={labels.calculationHint}
        className="cn-data-table-aggregate flex-row items-center"
        onPress={() => {
          setMounted(true)
          setOpen(true)
        }}
      >
        {aggregate ? (
          <>
            <Text className="cn-data-table-aggregate-label">
              {getName(aggregate)}
            </Text>
            <Text numberOfLines={1} className="cn-data-table-aggregate-value">
              {scope.values[column.id]}
            </Text>
          </>
        ) : hasDataTableTotal(column, scope.aggregates) ? (
          <Text className="cn-data-table-aggregate-label">
            {labels.calculate}
          </Text>
        ) : null}
      </Pressable>
      {isMounted ? (
        <ControlSheet
          open={isOpen}
          onOpenChange={setOpen}
          label={labels.total(label)}
          groups={[
            {
              id: "aggregate",
              items: [undefined, ...getAggregateOptions(type)].map(
                (option) => ({
                  type: "check",
                  id: option ?? "none",
                  label: option ? getName(option) : labels.none,
                  isChecked: aggregate === option,
                  onSelect: () => scope.onChange(column.id, option),
                })
              ),
            },
          ]}
        />
      ) : null}
    </>
  )
}

/**
 * The footer's row: a calculation under each column, or the column's own
 * `footer`. A row of yours beside it goes in `renderFooter`.
 */
function DataTableFooterRow({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children">) {
  const { headers } = useDataTableFooter("<DataTableFooterRow>")
  return (
    <View role="row" className={cn("flex-row", className)} {...props}>
      <DataTableLine>
        {(column) => {
          const header = headers.find((other) => other.column.id === column.id)
          return (
            <DataTableCellFrame
              column={column}
              data-slot="data-table-footer-cell"
              className="cn-data-table-footer-cell"
            >
              {header && column.columnDef.footer !== undefined ? (
                <FlexRender footer={header} />
              ) : (
                <DataTableAggregateMenu column={column} />
              )}
            </DataTableCellFrame>
          )
        }}
      </DataTableLine>
    </View>
  )
}

export {
  DataTableAggregateMenu,
  DataTableFooterContext,
  DataTableFooterRow,
  hasDataTableTotal,
  useDataTableAggregates,
  type DataTableAggregateState,
  type DataTableFooterScope,
}
