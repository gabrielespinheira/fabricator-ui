// The Data Table's header: a head is one button that opens its column's
// sheet, which sorts, filters, moves, pins and hides it.
import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  IconProvider,
} from "@fabricator-ui/icons-react-native"
import { FlexRender, type Header, type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { I18nManager, Pressable, View } from "react-native"

import { type DataTableFeatures } from "@/registry/fabricator/shared/hooks/use-data-table"
import { isOptionsColumn } from "@/registry/fabricator/shared/lib/data-table-features"
import {
  DataTableCellFrame,
  useDataTableIconSizes,
} from "@/registry/native/lib/data-table-frame"
import {
  DataTableSheet,
  DataTableSheetRows,
  DataTableSheetTitle,
} from "@/registry/native/lib/data-table-sheet"
import {
  DataTableColumnIcon,
  getColumnLabel,
  hasOwnHeader,
} from "@/registry/native/ui/data-table-cells"
import { getDataTableMenu } from "@/registry/native/ui/data-table-commands"
import {
  type DataTableColumn,
  DataTableColumnContext,
  type DataTableTable,
  getColumnAlign,
  getLabels,
  useDataTableColumn,
  useDataTableContext,
  useDataTablePart,
} from "@/registry/native/ui/data-table-context"
import {
  describeFilter,
  getFilterGroup,
} from "@/registry/native/ui/data-table-filters"
import { DataTableSettings } from "@/registry/native/ui/data-table-settings"
import { Text, TextStyle } from "@/registry/native/ui/text"

// MARK: The menu

/** Opens the field a text's or a number's filter is typed into. */
const DataTableTypeFilterContext = React.createContext<
  ((columnId: string) => void) | null
>(null)

function hasColumnMenu<TData extends RowData>(
  table: DataTableTable<TData>,
  column: DataTableColumn<TData>
) {
  return (
    table.canRunCommand("filter", { column }) ||
    table.getCommands("column-menu", { column }).length > 0
  )
}

/** Sort, filter, move, pin and hide for one column, in a sheet. */
function DataTableColumnMenu<TData extends RowData>({
  column,
  table: ownTable,
  open,
  onOpenChange,
  children,
}: {
  column: DataTableColumn<TData>
  table?: DataTableTable<TData>
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Replaces what the menu holds, with our parts or yours. */
  children?: React.ReactNode
}) {
  const table = useDataTablePart("DataTableColumnMenu", ownTable)
  const onType = React.use(DataTableTypeFilterContext)
  return (
    <DataTableSheet
      open={open}
      onOpenChange={onOpenChange}
      label={getLabels(table).columnOptions(getColumnLabel(column))}
      table={table}
    >
      <DataTableTypeFilterContext value={onType}>
        <DataTableColumnContext value={column}>
          {children ?? (
            <>
              <DataTableColumnMenuTitle />
              <DataTableColumnMenuSort />
              <DataTableColumnMenuFilter />
              <DataTableColumnMenuActions />
            </>
          )}
        </DataTableColumnContext>
      </DataTableTypeFilterContext>
    </DataTableSheet>
  )
}

/** The column's name. */
function DataTableColumnMenuTitle() {
  return (
    <DataTableSheetTitle>
      {getColumnLabel(useDataTableColumn())}
    </DataTableSheetTitle>
  )
}

function useColumnCommands() {
  const table = useDataTableContext()
  const column = useDataTableColumn()
  const details = {
    column,
    direction: I18nManager.isRTL ? "rtl" : "ltr",
    source: "menu",
    surface: "column-menu",
  } as const
  return { table, column, details }
}

/** The commands of the column's menu in the group `sort`. */
function DataTableColumnMenuSort() {
  const { table, details } = useColumnCommands()
  const views = table
    .getCommands("column-menu", details)
    .filter(({ group }) => group === "sort")
    // The order it has is checked; running it again takes it off.
    .map((view) => ({ ...view, isToggle: true }))
  return (
    <DataTableSheetRows
      isFirst
      groups={getDataTableMenu(views, (id) => table.runCommand(id, details))}
    />
  )
}

/** The column's filter, while the `filter` command is on for it. */
function DataTableColumnMenuFilter() {
  const { table, column } = useColumnCommands()
  const onType = React.use(DataTableTypeFilterContext)
  if (!table.canRunCommand("filter", { column })) return null
  return (
    <DataTableSheetRows
      groups={[
        getFilterGroup(
          column,
          table,
          onType ? () => onType(column.id) : undefined
        ),
      ]}
    />
  )
}

/** Every other command of the column's menu: move, pin, hide and yours. */
function DataTableColumnMenuActions() {
  const { table, column, details } = useColumnCommands()
  const views = table
    .getCommands("column-menu", details)
    .filter(({ group }) => group !== "sort")
  return (
    <DataTableSheetRows
      groups={getDataTableMenu(
        views,
        (id) => table.runCommand(id, details),
        (id) => id === "pin" && column.getIsPinned() !== false
      )}
    />
  )
}

// MARK: A head

/** What a head says beside its name: its order and its filter. */
function describeHead<TData extends RowData>(
  table: DataTableTable<TData>,
  column: DataTableColumn<TData>
) {
  const labels = getLabels(table)
  const sorted = column.getIsSorted()
  const filter = column.getIsFiltered() ? describeFilter(column, table) : null
  return [
    sorted ? (sorted === "asc" ? labels.ascending : labels.descending) : "",
    filter ? `${filter.operator} ${filter.value}`.trim() : "",
  ]
    .filter(Boolean)
    .join(", ")
}

/**
 * A head as one button: the type's icon (an arrow once sorted), the name and
 * a dot while it filters. A press opens the column's sheet. Select and
 * actions columns draw their own.
 */
function DataTableColumnHeader<TData extends RowData>({
  header,
  table: ownTable,
  onPress,
  renderMenu,
  renderSettings,
}: {
  header: Header<DataTableFeatures, TData, unknown>
  table?: DataTableTable<TData>
  /** Runs in place of opening the column's sheet. */
  onPress?: () => void
  /** What the column's menu holds, in place of ours. */
  renderMenu?: (column: DataTableColumn<TData>) => React.ReactNode
  /** What the settings hold, in place of ours. */
  renderSettings?: () => React.ReactNode
}) {
  const table = useDataTablePart("DataTableColumnHeader", ownTable)
  const labels = getLabels(table)
  const sizes = useDataTableIconSizes()
  const [isOpen, setOpen] = React.useState(false)
  const [isMounted, setMounted] = React.useState(false)
  const { column } = header
  const { meta } = column.columnDef
  if (meta?.kind) {
    if (meta.kind !== "actions") return <FlexRender header={header} />
    if (table.options.meta?.settings !== false)
      return (
        <View className="cn-data-table-options items-center">
          <DataTableSettings table={table}>
            {renderSettings?.()}
          </DataTableSettings>
        </View>
      )
    return hasOwnHeader(column) && !isOptionsColumn(column) ? (
      <FlexRender header={header} />
    ) : null
  }

  const label = getColumnLabel(column)
  const align = getColumnAlign(column)
  const sorted = column.getIsSorted()
  const isFiltered = column.getIsFiltered()
  const sortIndex = table.state.sorting.length > 1 ? column.getSortIndex() : -1
  const hasMenu = renderMenu !== undefined || hasColumnMenu(table, column)
  // Without a type icon the name starts the head, and the arrow follows it.
  const isBare = meta?.icon === null
  const sortIcon = (
    <TextStyle className="cn-data-table-sort-icon">
      <IconProvider size={sizes.small}>
        {sorted ? (
          <View className="cn-data-table-sort-arrow">
            {sorted === "asc" ? <ArrowUpIcon /> : <ArrowDownIcon />}
          </View>
        ) : (
          <DataTableColumnIcon meta={meta} size={sizes.small} />
        )}
      </IconProvider>
    </TextStyle>
  )
  return (
    <View
      data-slot="data-table-head-content"
      className="cn-data-table-head-content min-w-0 flex-row items-center"
    >
      <Pressable
        data-slot="data-table-sort"
        data-direction={sorted || undefined}
        role="button"
        disabled={!hasMenu && !onPress}
        accessibilityLabel={label}
        accessibilityValue={{ text: describeHead(table, column) }}
        accessibilityHint={hasMenu ? labels.headHint : undefined}
        onPress={() => {
          if (onPress) return onPress()
          setMounted(true)
          setOpen(true)
        }}
        className={cn(
          "cn-data-table-sort flex-row items-center",
          align === "end" && "justify-end",
          align === "center" && "justify-center"
        )}
      >
        {isBare ? null : sortIcon}
        {hasOwnHeader(column) ? (
          <FlexRender header={header} />
        ) : (
          <Text
            numberOfLines={1}
            data-active={Boolean(sorted) || isFiltered}
            className="cn-data-table-sort-label"
          >
            {label}
          </Text>
        )}
        {isBare && sorted ? sortIcon : null}
        {sortIndex >= 0 ? (
          <Text className="cn-data-table-sort-index">{sortIndex + 1}</Text>
        ) : null}
        {isFiltered ? (
          <View
            aria-hidden
            data-slot="data-table-filter-dot"
            className="cn-data-table-filter-dot"
          />
        ) : null}
      </Pressable>
      {isMounted ? (
        <DataTableColumnMenu
          column={column}
          table={table}
          open={isOpen}
          onOpenChange={setOpen}
        >
          {renderMenu?.(column)}
        </DataTableColumnMenu>
      ) : null}
    </View>
  )
}

/** A column's head at its width, pinned with it. */
function DataTableHead<TData extends RowData>({
  header,
  table,
  ...props
}: Omit<
  React.ComponentProps<typeof DataTableColumnHeader<TData>>,
  "header" | "table"
> & {
  header: Header<DataTableFeatures, TData, unknown>
  table: DataTableTable<TData>
}) {
  const { column } = header
  return (
    <DataTableCellFrame
      column={column}
      data-slot="data-table-head"
      role="columnheader"
      className="cn-data-table-head"
    >
      <DataTableColumnHeader header={header} table={table} {...props} />
    </DataTableCellFrame>
  )
}

/** Says the new order once a sort settles. */
function DataTableSortStatus<TData extends RowData>({
  table,
}: {
  table: DataTableTable<TData>
}) {
  const { sorting } = table.state
  const labels = getLabels(table)
  return (
    <Text
      accessibilityLiveRegion="polite"
      className="absolute h-px w-px overflow-hidden opacity-0"
    >
      {sorting.length === 0
        ? labels.notSorted
        : labels.sortedBy(
            sorting.map(({ id, desc }) => {
              const column = table.getColumn(id)
              return {
                name: column ? getColumnLabel(column) : id,
                isDescending: desc,
              }
            })
          )}
    </Text>
  )
}

export {
  DataTableColumnHeader,
  DataTableColumnMenu,
  DataTableColumnMenuActions,
  DataTableColumnMenuFilter,
  DataTableColumnMenuSort,
  DataTableColumnMenuTitle,
  DataTableHead,
  DataTableSortStatus,
  DataTableTypeFilterContext,
}
