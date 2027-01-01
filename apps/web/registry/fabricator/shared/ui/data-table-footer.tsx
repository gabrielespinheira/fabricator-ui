"use client"

// The Data Table's footer: a calculation under each column, or what the
// column says goes there.
import * as React from "react"
import { FlexRender, type Header, type RowData } from "@tanstack/react-table"

import {
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  DATA_TABLE_LABELS,
  type DataTableLabels,
} from "@/registry/bases/__base__/lib/data-table-labels"
import {
  DATA_TABLE_AGGREGATE_LABELS,
  type DataTableAggregate,
  formatDataTableAggregate,
  getAggregateOptions,
  getAggregateValue,
} from "@/registry/bases/__base__/lib/data-table-model"
import { getColumnLabel } from "@/registry/bases/__base__/ui/data-table-cells"
import {
  type DataTableColumn,
  DataTableContextError,
  DataTableLine,
  DataTableMemo,
  type DataTableTable,
  getColumnAlign,
  getPinColumn,
  getPinEdge,
} from "@/registry/bases/__base__/ui/data-table-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"

/** The calculation of each column, by its id. */
type DataTableAggregateState = Readonly<
  Record<string, DataTableAggregate | undefined>
>

type DataTableFooterScope = {
  labels: DataTableLabels
  headers: readonly Header<DataTableFeatures, RowData, unknown>[]
  aggregates: DataTableAggregateState
  /** What each one comes to: short in its cell, exact in the title. */
  values: Record<string, { short: string; full: string }>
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
    const values: DataTableFooterScope["values"] = {}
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
      const format = { ...column.columnDef.meta?.format, locale, now }
      // Totals of money and counts outgrow their column: 2.2B, with the
      // exact figure in the title.
      const compact = type === "currency" || type === "number"
      values[column.id] = {
        short: formatDataTableAggregate(
          type,
          aggregate,
          value,
          compact ? { ...format, fractionDigits: undefined, compact } : format
        ),
        full: formatDataTableAggregate(type, aggregate, value, format),
      }
    }
    return values
  }, [aggregates, columns, counted, isOff, locale, now, remote, total])

  return { labels, aggregates, values, onChange }
}

/** A column's calculation, and the menu that changes it. */
function DataTableAggregateMenu<TData extends RowData>({
  column,
}: {
  column: DataTableColumn<TData>
}) {
  const scope = useDataTableFooter("<DataTableAggregateMenu>")
  const { labels } = scope
  const aggregate = scope.aggregates[column.id]
  const value = scope.values[column.id]
  const type = column.columnDef.meta?.type
  if (!type) return null
  const options = getAggregateOptions(type)
  const label = getColumnLabel(column)
  const getName = (id: DataTableAggregate) =>
    labels.aggregate(id, DATA_TABLE_AGGREGATE_LABELS[id])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-slot="data-table-aggregate"
        data-empty={aggregate ? undefined : ""}
        aria-label={aggregate ? undefined : labels.calculateColumn(label)}
        title={value?.full}
        className="cn-data-table-aggregate flex w-full min-w-0 items-center outline-none"
      >
        {aggregate ? (
          <>
            <span className="cn-data-table-aggregate-label">
              {getName(aggregate)}
            </span>
            <span className="cn-data-table-aggregate-value truncate">
              {value?.short}
            </span>
            <span className="sr-only">
              {" "}
              {label}
              {value && value.full !== value.short ? `, ${value.full}` : ""}
            </span>
          </>
        ) : (
          <span className="cn-data-table-aggregate-label">
            {labels.calculate}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="cn-data-table-menu w-44">
        <DropdownMenuRadioGroup
          value={aggregate ?? "none"}
          onValueChange={(next) =>
            scope.onChange(
              column.id,
              options.find((option) => option === next)
            )
          }
        >
          <DropdownMenuRadioItem value="none">
            {labels.none}
          </DropdownMenuRadioItem>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {getName(option)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The footer's row: a calculation under each column, or the column's own
 * `footer`. Cells of yours after it, or a row beside it, go in `renderFooter`.
 */
function DataTableFooterRow(
  props: Omit<React.ComponentProps<"tr">, "children">
) {
  const scope = useDataTableFooter("<DataTableFooterRow>")
  return (
    <tr {...props}>
      <DataTableLine>
        {(column, index, cellProps) => {
          const header = scope.headers[index]
          return (
            <td
              data-slot="data-table-footer-cell"
              data-pinned={column.getIsPinned() || undefined}
              data-kind={column.columnDef.meta?.kind}
              data-align={getColumnAlign(column)}
              data-pin-column={getPinColumn(column)}
              data-pin-edge={getPinEdge(column)}
              {...cellProps}
              className="cn-data-table-footer-cell"
            >
              {/* Its menu stays as it is while columns come into view. */}
              <DataTableMemo deps={[column, header, scope]}>
                {() =>
                  column.columnDef.footer === undefined || !header ? (
                    <DataTableAggregateMenu column={column} />
                  ) : (
                    <FlexRender footer={header} />
                  )
                }
              </DataTableMemo>
            </td>
          )
        }}
      </DataTableLine>
    </tr>
  )
}

export {
  DataTableAggregateMenu,
  DataTableFooterContext,
  DataTableFooterRow,
  useDataTableAggregates,
  type DataTableAggregateState,
  type DataTableFooterScope,
}
