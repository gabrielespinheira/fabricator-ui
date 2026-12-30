// The Data Table's settings, a sheet of parts: the switches, density, what
// rows group by, the columns and the commands at its end.
import * as React from "react"
import {
  Rows3Icon,
  SlidersHorizontalIcon,
} from "@fabricator-ui/icons-react-native"
import { type RowData } from "@tanstack/react-table"

import { getDataTableRows } from "@/registry/fabricator/shared/hooks/use-data-table"
import { canMoveColumn } from "@/registry/fabricator/shared/hooks/use-data-table-commands"
import { type ControlMenuGroup } from "@/registry/native/lib/control-sheet"
import {
  DataTableSheet,
  DataTableSheetPage,
  DataTableSheetRows,
  DataTableSheetTitle,
} from "@/registry/native/lib/data-table-sheet"
import { Button } from "@/registry/native/ui/button"
import {
  DataTableColumnIcon,
  getColumnLabel,
} from "@/registry/native/ui/data-table-cells"
import { getDataTableMenu } from "@/registry/native/ui/data-table-commands"
import {
  type DataTableTable,
  getLabels,
  useDataTableContext,
  useDataTablePart,
  useDataTableView,
} from "@/registry/native/ui/data-table-context"
import { DropdownMenuCheckboxItem } from "@/registry/native/ui/dropdown-menu"
import { Text } from "@/registry/native/ui/text"

const SIZES = [
  { value: "sm", label: "compact" },
  { value: "default", label: "default" },
  { value: "lg", label: "comfortable" },
] as const

/**
 * The table's settings: lines, footer, row numbers, density, grouping and
 * columns. It sits at the end of the header by itself. With `settings: false`
 * on the table, place it inside `DataTable` where you want it. `children`
 * replace what it holds, with our parts or yours.
 */
function DataTableSettings<TData extends RowData>({
  table: ownTable,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onPress"> & {
  table?: DataTableTable<TData>
}) {
  const table = useDataTablePart("DataTableSettings", ownTable)
  const { settings } = getLabels(table)
  const [isOpen, setOpen] = React.useState(false)
  const [isMounted, setMounted] = React.useState(false)
  return (
    <>
      <Button
        data-slot="data-table-settings-trigger"
        size="icon-sm"
        variant="ghost"
        accessibilityLabel={settings}
        {...props}
        onPress={() => {
          setMounted(true)
          setOpen(true)
        }}
      >
        <SlidersHorizontalIcon />
      </Button>
      {isMounted ? (
        <DataTableSheet
          open={isOpen}
          onOpenChange={setOpen}
          label={settings}
          table={table}
        >
          <DataTableSheetTitle>{settings}</DataTableSheetTitle>
          {children ?? (
            <>
              <DataTableSettingsLayout />
              <DataTableSettingsDensity />
              <DataTableSettingsGrouping />
              <DataTableSettingsColumns />
              <DataTableSettingsActions />
            </>
          )}
        </DataTableSheet>
      ) : null}
    </>
  )
}

/** Compact, default or comfortable. */
function DataTableSettingsDensity() {
  const { view, setView } = useDataTableView("DataTableSettingsDensity")
  const labels = getLabels(useDataTableContext())
  return (
    <DataTableSheetRows
      groups={[
        {
          id: "density",
          label: labels.density,
          items: SIZES.map(({ value, label }) => ({
            type: "check",
            id: value,
            label: labels[label],
            isChecked: (view.size ?? "default") === value,
            staysOpen: true,
            onSelect: () => setView({ size: value }),
          })),
        },
      ]}
    />
  )
}

/** One switch of the settings, for one of your own too. */
function DataTableSettingsSwitch({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return (
    <DropdownMenuCheckboxItem
      checked={checked}
      closeOnClick={false}
      onCheckedChange={onCheckedChange}
    >
      {typeof children === "string" ? (
        <Text numberOfLines={1} className="shrink">
          {children}
        </Text>
      ) : (
        children
      )}
    </DropdownMenuCheckboxItem>
  )
}

/** Stripes, lines between columns, row numbers and the footer. */
function DataTableSettingsLayout({
  children,
}: {
  /** Switches of yours, after ours. */
  children?: React.ReactNode
}) {
  const { view, setView } = useDataTableView("DataTableSettingsLayout")
  const table = useDataTableContext()
  const labels = getLabels(table)
  const isNumberable = table
    .getAllLeafColumns()
    .some((column) => column.columnDef.meta?.kind === "select")
  return (
    <DataTableSheetPage>
      <DataTableSettingsSwitch
        checked={view.striped}
        onCheckedChange={(striped) => setView({ striped })}
      >
        {labels.stripedRows}
      </DataTableSettingsSwitch>
      <DataTableSettingsSwitch
        checked={view.lines === "grid"}
        onCheckedChange={(checked) =>
          setView({ lines: checked ? "grid" : "rows" })
        }
      >
        {labels.columnLines}
      </DataTableSettingsSwitch>
      {isNumberable ? (
        <DataTableSettingsSwitch
          checked={view.numbered}
          onCheckedChange={(numbered) => setView({ numbered })}
        >
          {labels.rowNumbers}
        </DataTableSettingsSwitch>
      ) : null}
      <DataTableSettingsSwitch
        checked={view.footer}
        onCheckedChange={(footer) => setView({ footer })}
      >
        {labels.calculations}
      </DataTableSettingsSwitch>
      {children}
    </DataTableSheetPage>
  )
}

/** What rows group by, and the groups hidden; only for a table that groups. */
function DataTableSettingsGrouping() {
  const table = useDataTableContext()
  const labels = getLabels(table)
  const { grouping } = table.options.meta ?? {}
  if (!grouping || !table.canRunCommand("group")) return null
  const columns = table
    .getAllLeafColumns()
    .filter((column) => table.canRunCommand("group", { column }))
  // An app can group by a name of its own, which isn't one of the columns.
  const current = columns.find(({ id }) => id === grouping.state.by)
  const hidden = getDataTableRows(table).groups.filter(
    ({ isHidden }) => isHidden
  )
  const groupBy = (columnId: string | null) =>
    table.runCommand("group", {
      value: columnId,
      source: "menu",
      surface: "table-settings",
    })
  const groups: ControlMenuGroup[] = [
    {
      id: "group",
      items: [
        {
          type: "submenu",
          id: "group-by",
          label: current
            ? `${labels.groupBy} · ${getColumnLabel(current)}`
            : labels.groupBy,
          icon: <Rows3Icon />,
          groups: [
            {
              id: "columns",
              items: [
                {
                  type: "check",
                  id: "none",
                  label: labels.noGrouping,
                  isChecked: !current,
                  onSelect: () => groupBy(null),
                },
                ...columns.map((column) => ({
                  type: "check" as const,
                  id: `by-${column.id}`,
                  label: getColumnLabel(column),
                  icon: <DataTableColumnIcon meta={column.columnDef.meta} />,
                  isChecked: column === current,
                  onSelect: () => groupBy(column.id),
                })),
              ],
            },
          ],
        },
      ],
    },
    {
      id: "hidden-groups",
      label: labels.hiddenGroups,
      items: hidden.map(({ isHidden: _, ...group }) => ({
        type: "check",
        id: group.id,
        label: group.label,
        isChecked: false,
        staysOpen: true,
        onSelect: () =>
          table.runCommand("hide-group", {
            group: { ...group, isCollapsed: false, isContinued: false },
            value: true,
            source: "button",
            surface: "table-settings",
          }),
      })),
    },
  ]
  return <DataTableSheetRows groups={groups} />
}

/** The columns, and which ones show. Their own sheets move them. */
function DataTableSettingsColumns() {
  const table = useDataTableContext()
  const labels = getLabels(table)
  const listed = table
    .getAllLeafColumns()
    .filter(
      (column) =>
        canMoveColumn(column) && table.canRunCommand("hide", { column })
    )
  return (
    <DataTableSheetRows
      groups={[
        {
          id: "columns",
          label: labels.columns,
          items: listed.map((column) => {
            const isVisible = column.getIsVisible()
            const details = {
              column,
              value: !isVisible,
              source: "button",
              surface: "table-settings",
            } as const
            return {
              type: "check",
              id: column.id,
              label: getColumnLabel(column),
              icon: <DataTableColumnIcon meta={column.columnDef.meta} />,
              isChecked: isVisible,
              staysOpen: true,
              onSelect: () => table.runCommand("hide", details),
            }
          }),
        },
      ]}
    />
  )
}

/** The commands on the `table-settings` surface: clear, reset and yours. */
function DataTableSettingsActions() {
  const table = useDataTableContext()
  const details = { source: "menu", surface: "table-settings" } as const
  return (
    <DataTableSheetRows
      groups={getDataTableMenu(
        table.getCommands("table-settings", details),
        (id) => table.runCommand(id, details)
      )}
    />
  )
}

export {
  DataTableSettings,
  DataTableSettingsActions,
  DataTableSettingsColumns,
  DataTableSettingsDensity,
  DataTableSettingsGrouping,
  DataTableSettingsLayout,
  DataTableSettingsSwitch,
}
