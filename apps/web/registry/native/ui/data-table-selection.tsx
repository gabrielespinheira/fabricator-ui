// Picking rows: the checkbox column, and the bar that floats over the table
// while some are picked, with the commands on them.
import * as React from "react"
import { IconProvider, XIcon } from "@fabricator-ui/icons-react-native"
import {
  type Row,
  type RowData,
  type RowSelectionState,
  Subscribe,
} from "@tanstack/react-table"
import { cn } from "cn"
import { Animated, Pressable, View } from "react-native"
import { ScopedVariables, useCSSVariable } from "uniwind"

import {
  createDataTableColumnHelper,
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import { getPickedUnder } from "@/registry/fabricator/shared/lib/data-table-tree-model"
import { useDataTableIconSizes } from "@/registry/native/lib/data-table-frame"
import { Button } from "@/registry/native/ui/button"
import { DataTableCheckbox } from "@/registry/native/ui/data-table-cells"
import {
  type DataTableCoreTable,
  DataTablePickingContext,
  type DataTableTable,
  formatCount,
  getLabels,
  getRowName,
  useDataTableLine,
  useDataTablePart,
  useDataTableRowScope,
  useDataTableView,
  useOptionalDataTable,
} from "@/registry/native/ui/data-table-context"
import { Text, TextStyle } from "@/registry/native/ui/text"

// MARK: The checkbox column

/** Whether all or some of what "all" means are picked. */
function getPicked<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  selection: RowSelectionState
) {
  // It walks every row; with nothing picked, there's no need.
  if (Object.keys(selection).length === 0) return { all: false, some: false }
  const rows = getDataTableRows(table).selectable.filter((row) =>
    row.getCanSelect()
  )
  const some = rows.some((row) => selection[row.id])
  return { all: some && rows.every((row) => selection[row.id]), some }
}

/** Selects every row in view (the page, when paginated). */
function DataTableSelectAll<TData extends RowData>({
  table,
}: {
  table: DataTableCoreTable<TData>
}) {
  const canPick = useOptionalDataTable()?.canRunCommand("select-all") ?? true
  return (
    <Subscribe source={table.store} selector={(state) => state.rowSelection}>
      {(selection) => {
        const { all, some } = getPicked(table, selection)
        return (
          <DataTableCheckbox
            checked={all}
            indeterminate={some && !all}
            disabled={!canPick}
            onCheckedChange={(checked) =>
              table.options.meta?.runCommand("select-all", { value: checked })
            }
            accessibilityLabel={getLabels(table).selectAll}
          />
        )
      }}
    </Subscribe>
  )
}

function DataTableSelectRow<TData extends RowData>({
  row,
  table,
}: {
  row: Row<DataTableFeatures, TData>
  table: DataTableCoreTable<TData>
}) {
  const { view } = useDataTableView("DataTableContent")
  const { state, isPickable } = useDataTableRowScope("The checkbox column")
  const isPicking = React.use(DataTablePickingContext)
  const { columns, treeColumnId } = useDataTableLine<TData>(
    "The checkbox column"
  )
  const isUnder = state.depth > 0
  const number = formatCount(table, state.number)
  const canPick = isPickable && row.getCanSelect()
  // A row under another has no number of its own.
  const label = getLabels(table).selectRow(
    isUnder ? getRowName(row, columns, treeColumnId) : number
  )
  const select = (value: boolean) =>
    table.options.meta?.runCommand("select", {
      rowId: row.id,
      rowIds: [row.id],
      value,
    })
  // The figure is the checkbox until someone starts picking.
  if (view.numbered && !isPicking && !isUnder)
    return (
      <Pressable
        role="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked: false, disabled: !canPick }}
        disabled={!canPick}
        hitSlop={8}
        onPress={() => select(true)}
      >
        <Text className="cn-data-table-row-number">{number}</Text>
      </Pressable>
    )
  const isSelected = row.getIsSelected()
  const checkbox = { accessibilityLabel: label, disabled: !canPick }
  const isAlone = table.options.enableSubRowSelection === false
  if (row.subRows.length === 0 || isAlone)
    return (
      <DataTableCheckbox
        {...checkbox}
        checked={isSelected}
        onCheckedChange={select}
      />
    )
  // With rows under it, it also says how many of those are picked.
  return (
    <Subscribe
      source={table.store}
      selector={({ rowSelection }) => {
        const { all, some } = getPickedUnder(row, rowSelection)
        return all ? "all" : some ? "some" : "none"
      }}
    >
      {(under) => (
        <DataTableCheckbox
          {...checkbox}
          checked={isSelected}
          indeterminate={!isSelected && under !== "none"}
          onCheckedChange={() => select(!isSelected && under !== "all")}
        />
      )}
    </Subscribe>
  )
}

/**
 * The checkbox column, pinned to the start; the settings' Row numbers shows
 * each row's place in it. Holding a row starts picking too.
 */
function createDataTableSelectColumn<TData extends RowData>() {
  return createDataTableColumnHelper<TData>().display({
    id: "select",
    size: 44,
    meta: { kind: "select" },
    header: ({ table }) => <DataTableSelectAll table={table} />,
    cell: ({ row, table }) => <DataTableSelectRow row={row} table={table} />,
  })
}

// MARK: The bar

// Set inside DataTableContent, so a selection bar there floats over the rows
// (and over the totals, when they show).
const DataTableSelectionPlaceContext = React.createContext<
  "above-footer" | "floating" | "inline"
>("inline")

/** Floats over the bottom of the table while rows are picked. */
function DataTableSelectionBar<TData extends RowData>({
  table: ownTable,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { table?: DataTableTable<TData> }) {
  const table = useDataTablePart("DataTableSelectionBar", ownTable)
  const labels = getLabels(table)
  const place = React.use(DataTableSelectionPlaceContext)
  const [paper] = useCSSVariable(["--background"])
  // The bar is the foreground's ink: its buttons draw in the background's.
  const inverted = React.useMemo(
    () =>
      typeof paper === "string"
        ? { "--foreground": paper, "--muted-foreground": paper }
        : null,
    [paper]
  )
  const count = Object.keys(table.state.rowSelection).length
  const sizes = useDataTableIconSizes()
  const presence = React.useRef(new Animated.Value(0)).current
  // Keeps the last count while the bar fades out.
  const [shownCount, setShownCount] = React.useState(count)
  const isOpen = count > 0
  if (isOpen && count !== shownCount) setShownCount(count)
  React.useEffect(() => {
    Animated.spring(presence, {
      toValue: isOpen ? 1 : 0,
      useNativeDriver: true,
      damping: 26,
      stiffness: 380,
      mass: 1,
    }).start()
  }, [isOpen, presence])
  if (!isOpen && !shownCount) return null
  const details = { source: "button", surface: "selection-bar" } as const
  return (
    <Animated.View
      data-slot="data-table-selection-bar"
      data-state={isOpen ? "open" : "closed"}
      data-position={place}
      pointerEvents={isOpen ? "box-none" : "none"}
      accessibilityElementsHidden={!isOpen}
      importantForAccessibility={isOpen ? "auto" : "no-hide-descendants"}
      className="cn-data-table-selection-layer"
      style={{
        opacity: presence,
        transform: [
          {
            translateY: presence.interpolate({
              inputRange: [0, 1],
              outputRange: [12, 0],
            }),
          },
          {
            scale: presence.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1],
            }),
          },
        ],
      }}
    >
      <TextStyle className="cn-data-table-selection-text">
        <IconProvider size={sizes.icon}>
          <View
            role="toolbar"
            accessibilityLabel={labels.selection}
            className={cn(
              "cn-data-table-selection-bar flex-row items-center",
              className
            )}
            {...props}
          >
            <Text
              accessibilityLiveRegion="polite"
              className="cn-data-table-selection-count"
            >
              {labels.selected(formatCount(table, shownCount))}
            </Text>
            <ScopedVariables variables={inverted ?? {}}>
              <View className="cn-data-table-selection-actions flex-row items-center">
                {children}
                {table.getCommands("selection-bar", details).map((view) => (
                  <Button
                    key={view.id}
                    size={view.icon ? "icon-sm" : "sm"}
                    variant="ghost"
                    accessibilityLabel={view.label}
                    disabled={!view.canRun}
                    onPress={() => table.runCommand(view.id, details)}
                  >
                    {view.icon ?? view.label}
                  </Button>
                ))}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  accessibilityLabel={labels.clearSelection}
                  onPress={() => table.runCommand("clear-selection", details)}
                >
                  <XIcon />
                </Button>
              </View>
            </ScopedVariables>
          </View>
        </IconProvider>
      </TextStyle>
    </Animated.View>
  )
}

export {
  createDataTableSelectColumn,
  DataTableSelectionBar,
  DataTableSelectionPlaceContext,
}
