"use client"

// The Data Table's frame and its one-line form. Each piece has a file of its
// own; this one gives them all under one name.
import * as React from "react"
import { type RowData } from "@tanstack/react-table"
import { cn } from "cn"

import {
  useDataTable,
  type UseDataTableOptions,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  DataTableContent,
  DataTableContentContext,
  type DataTableContentOptions,
} from "@/registry/bases/__base__/ui/data-table-content"
import {
  type DataTableTable,
  DataTableTableScope,
  type DataTableView,
  DataTableViewContext,
  DEFAULT_VIEW,
  SIZE_DENSITY,
} from "@/registry/bases/__base__/ui/data-table-context"
import { DataTableSearch } from "@/registry/bases/__base__/ui/data-table-filters"
import { DataTablePagination } from "@/registry/bases/__base__/ui/data-table-pagination"
import { DataTableSelectionBar } from "@/registry/bases/__base__/ui/data-table-selection"
import {
  DensityProvider,
  useDensity,
} from "@/registry/bases/__base__/ui/density"

export {
  createDataTableSelectColumn,
  DataTableSelectionBar,
} from "@/registry/bases/__base__/ui/data-table-selection"
export { DataTableRowMenuButton } from "@/registry/bases/__base__/ui/data-table-commands"
export {
  DataTableContent,
  type DataTableContentOptions,
} from "@/registry/bases/__base__/ui/data-table-content"
export {
  type DataTableRowState,
  type DataTableView,
  useDataTableContext,
  useDataTableGroup,
  useDataTableRow,
} from "@/registry/bases/__base__/ui/data-table-context"
export {
  DataTableCheckboxEditor,
  DataTableDateEditor,
  DataTableEditorPopover,
  DataTableOptionEditor,
  DataTableTextEditor,
  DataTableTypeEditor,
  useCellEditor,
} from "@/registry/bases/__base__/ui/data-table-editors"
export {
  DataTableColumnFilter,
  DataTableSearch,
} from "@/registry/bases/__base__/ui/data-table-filters"
export {
  type DataTableAggregateState,
  DataTableFooterRow,
} from "@/registry/bases/__base__/ui/data-table-footer"
export {
  DataTableColumnHeader,
  DataTableColumnMenu,
  DataTableColumnMenuActions,
  DataTableColumnMenuFilter,
  DataTableColumnMenuSort,
  DataTableColumnMenuTitle,
} from "@/registry/bases/__base__/ui/data-table-header"
export { DataTablePagination } from "@/registry/bases/__base__/ui/data-table-pagination"
export {
  DataTableEmptyState,
  DataTableErrorState,
  DataTableGroupRow,
  DataTableRow,
  DataTableRowCells,
  DataTableRowSpan,
  DataTableRowToggle,
} from "@/registry/bases/__base__/ui/data-table-rows"
export {
  DataTableSettings,
  DataTableSettingsActions,
  DataTableSettingsColumns,
  DataTableSettingsDensity,
  DataTableSettingsGrouping,
  DataTableSettingsLayout,
  DataTableSettingsSwitch,
} from "@/registry/bases/__base__/ui/data-table-settings"

// MARK: The frame

type DataTableFrameProps = React.ComponentProps<"div"> & {
  /** `card` frames the table on the card surface; `flat` leaves it on the page. */
  variant?: "card" | "flat"
  view?: Partial<DataTableView>
  defaultView?: Partial<DataTableView>
  onViewChange?: (view: DataTableView) => void
}

function DataTableFrame({
  variant = "card",
  view: viewProp,
  defaultView,
  onViewChange,
  className,
  ...props
}: DataTableFrameProps) {
  const [uncontrolled, setUncontrolled] = React.useState<DataTableView>(() => ({
    ...DEFAULT_VIEW,
    ...defaultView,
  }))
  const view = React.useMemo(
    () => ({ ...uncontrolled, ...viewProp }),
    [uncontrolled, viewProp]
  )
  const setView = React.useCallback(
    (patch: Partial<DataTableView>) => {
      const next = { ...view, ...patch }
      setUncontrolled(next)
      onViewChange?.(next)
    },
    [view, onViewChange]
  )
  const inherited = useDensity()
  const density = view.size ? SIZE_DENSITY[view.size] : undefined
  const context = React.useMemo(
    () => ({ variant, view, setView }),
    [variant, view, setView]
  )

  return (
    <DataTableViewContext value={context}>
      <DensityProvider
        density={density ?? inherited ?? "default"}
        data-density={density}
      >
        <div
          data-slot="data-table"
          data-variant={variant}
          data-lines={view.lines}
          data-striped={view.striped ? "" : undefined}
          className={cn(
            "cn-data-table relative flex min-h-0 min-w-0 flex-col",
            className
          )}
          {...props}
        />
      </DensityProvider>
    </DataTableViewContext>
  )
}

/** The row above the table, for the search. */
function DataTableToolbar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="data-table-toolbar"
      className={cn(
        "cn-data-table-toolbar flex flex-wrap items-center",
        className
      )}
      {...props}
    />
  )
}

// MARK: The table

// Which props of a table go to its scroll and to its frame; what's left sets
// up the table itself.
const CONTENT_OPTIONS: ReadonlySet<string> = new Set<
  keyof DataTableContentOptions<RowData>
>([
  "aggregates",
  "empty",
  "error",
  "getCellProps",
  "hasMore",
  "loading",
  "loadingMore",
  "loadMoreThreshold",
  "onAggregatesChange",
  "onLoadMore",
  "onRowClick",
  "openId",
  "overscan",
  "renderColumnMenu",
  "renderFooter",
  "renderGroup",
  "renderRow",
  "renderSettings",
])
const FRAME_PROPS: ReadonlySet<string> = new Set<keyof DataTableFrameProps>([
  "className",
  "defaultView",
  "id",
  "onViewChange",
  "ref",
  "role",
  "style",
  "variant",
  "view",
])

function isFrameProp(name: string) {
  return FRAME_PROPS.has(name) || /^(aria|data)-/.test(name)
}

/** A `DataTable` around parts of yours. */
type DataTableFramedProps<TData extends RowData> = DataTableFrameProps &
  DataTableContentOptions<TData> & {
    /** The table of the parts inside, which then need no `table` each. */
    table?: DataTableTable<TData>
    columns?: undefined
  }

/** A `DataTable` that makes its own table: `useDataTable`'s options as props. */
type DataTableOwnProps<TData extends RowData> = Pick<
  DataTableFrameProps,
  | "variant"
  | "view"
  | "defaultView"
  | "onViewChange"
  | "className"
  | "style"
  | "id"
  | "ref"
  | "role"
> &
  React.AriaAttributes &
  UseDataTableOptions<TData> &
  DataTableContentOptions<TData> & {
    /** The parts, in place of a search, the rows, the pages and the bar. */
    children?: React.ReactNode
    table?: undefined
  }

type DataTableProps<TData extends RowData> =
  DataTableFramedProps<TData> | DataTableOwnProps<TData>

/**
 * A table from one line, `<DataTable data={deals} columns={columns} />`, or
 * the frame around the parts you place. `view` (or `defaultView`) sets the
 * density, lines, stripes, footer and row numbers; people change them from
 * the settings at the end of the header.
 */
function DataTable<TData extends RowData>(props: DataTableProps<TData>) {
  return props.columns === undefined ? (
    <DataTableFramed {...props} />
  ) : (
    <DataTableOwn {...props} />
  )
}

function DataTableFramed<TData extends RowData>({
  table,
  children,
  columns: _,
  ...props
}: DataTableFramedProps<TData>) {
  const content: Record<string, unknown> = {}
  const frame: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    if (CONTENT_OPTIONS.has(name)) content[name] = value
    else frame[name] = value
  }
  return (
    <DataTableFrame {...frame}>
      <DataTableTableScope table={table}>
        <DataTableContentContext value={content}>
          {children}
        </DataTableContentContext>
      </DataTableTableScope>
    </DataTableFrame>
  )
}

function DataTableOwn<TData extends RowData>({
  children,
  table: _,
  ...props
}: DataTableOwnProps<TData>) {
  const framed: Record<string, unknown> = {}
  const options: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    if (CONTENT_OPTIONS.has(name) || isFrameProp(name)) framed[name] = value
    else options[name] = value
  }
  // Everything that isn't the frame's or the content's is the hook's.
  const table = useDataTable(options as unknown as UseDataTableOptions<TData>)
  const canSearch = table.options.enableGlobalFilter !== false
  const canPick = table
    .getAllLeafColumns()
    .some((column) => column.columnDef.meta?.kind === "select")
  return (
    <DataTableFramed {...framed} table={table}>
      {children ?? (
        <>
          {canSearch && (
            <DataTableToolbar>
              <DataTableSearch />
            </DataTableToolbar>
          )}
          <DataTableContent>
            {canPick && <DataTableSelectionBar />}
          </DataTableContent>
          {props.paginate && <DataTablePagination />}
        </>
      )}
    </DataTableFramed>
  )
}

export { DataTable, DataTableToolbar, type DataTableProps }
