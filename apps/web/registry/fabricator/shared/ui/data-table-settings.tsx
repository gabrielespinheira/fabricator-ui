"use client"

// The Data Table's settings, a panel of parts: density, the switches, what
// rows group by, the columns and the commands at its end.
import * as React from "react"
import { type RowData } from "@tanstack/react-table"
import { cn } from "cn"

import { getDataTableRows } from "@/registry/bases/__base__/hooks/use-data-table"
import {
  canMoveColumn,
  getSideColumns,
} from "@/registry/bases/__base__/hooks/use-data-table-commands"
import {
  type SortableMove,
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DataTableColumnIcon,
  getColumnLabel,
} from "@/registry/bases/__base__/ui/data-table-cells"
import { DataTablePanelCommand } from "@/registry/bases/__base__/ui/data-table-commands"
import {
  type DataTableColumn,
  type DataTableSize,
  type DataTableTable,
  DataTableTableScope,
  formatCount,
  getLabels,
  useDataTableContext,
  useDataTablePart,
  useDataTableView,
} from "@/registry/bases/__base__/ui/data-table-context"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Separator } from "@/registry/bases/__base__/ui/separator"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const SIZES = [
  { value: "sm", label: "compact" },
  { value: "default", label: "default" },
  { value: "lg", label: "comfortable" },
] as const

function isDataTableSize(value: unknown): value is DataTableSize {
  return SIZES.some((size) => size.value === value)
}

/**
 * The table's settings: density, lines, footer, row numbers, grouping and
 * columns. It sits at the end of the header by itself. With `settings: false`
 * on the table, place it inside `DataTable` where you want it, and give its
 * button a look with `render`. `children` replace what it holds, with our
 * parts or yours.
 */
function DataTableSettings<TData extends RowData>({
  table: ownTable,
  className,
  children,
  ...props
}: React.ComponentProps<typeof PopoverTrigger> & {
  table?: DataTableTable<TData>
}) {
  const table = useDataTablePart("DataTableSettings", ownTable)
  const labels = getLabels(table)
  return (
    <Popover>
      <PopoverTrigger
        aria-label={labels.settings}
        data-slot="data-table-settings-trigger"
        className={cn(
          !props.render && "cn-data-table-settings-trigger",
          className
        )}
        {...props}
      >
        <IconPlaceholder
          lucide="Settings2Icon"
          tabler="IconAdjustmentsHorizontal"
          hugeicons="SlidersHorizontalIcon"
          phosphor="SlidersHorizontalIcon"
          remixicon="RiEqualizerLine"
        />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={labels.settings}
        className="cn-data-table-panel cn-data-table-settings"
      >
        <DataTableTableScope table={table}>
          {children ?? (
            <>
              <DataTableSettingsDensity />
              <DataTableSettingsLayout />
              <DataTableSettingsGrouping />
              <DataTableSettingsColumns />
              <DataTableSettingsActions />
            </>
          )}
        </DataTableTableScope>
      </PopoverContent>
    </Popover>
  )
}

/** Compact, default or comfortable. */
function DataTableSettingsDensity() {
  const { view, setView } = useDataTableView("DataTableSettingsDensity")
  const labels = getLabels(useDataTableContext())
  return (
    <div className="cn-data-table-section flex flex-col">
      <span className="cn-data-table-section-label">{labels.density}</span>
      <ToggleGroup
        variant="outline"
        size="sm"
        aria-label={labels.density}
        value={[view.size ?? "default"]}
        onValueChange={([next]) => {
          if (isDataTableSize(next)) setView({ size: next })
        }}
        className="w-full"
      >
        {SIZES.map((size) => (
          <ToggleGroupItem
            key={size.value}
            value={size.value}
            className="flex-1"
          >
            {labels[size.label]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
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
    <label className="cn-data-table-setting flex items-center">
      <span className="flex-1">{children}</span>
      <Switch size="sm" checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  )
}

/** The footer, row numbers, stripes and lines between columns. */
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
    <div className="cn-data-table-section flex flex-col">
      <DataTableSettingsSwitch
        checked={view.footer}
        onCheckedChange={(footer) => setView({ footer })}
      >
        {labels.calculations}
      </DataTableSettingsSwitch>
      {isNumberable && (
        <DataTableSettingsSwitch
          checked={view.numbered}
          onCheckedChange={(numbered) => setView({ numbered })}
        >
          {labels.rowNumbers}
        </DataTableSettingsSwitch>
      )}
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
      {children}
    </div>
  )
}

const NO_GROUP_COLUMN = "none"

/** What rows group by, and the groups hidden; only for a table that groups. */
function DataTableSettingsGrouping() {
  const table = useDataTableContext()
  const labels = getLabels(table)
  const { grouping } = table.options.meta ?? {}
  if (!grouping || !table.canRunCommand("group")) return null
  const { by } = grouping.state
  const columns = table
    .getAllLeafColumns()
    .filter((column) => table.canRunCommand("group", { column }))
  const choices = [
    { value: NO_GROUP_COLUMN, label: labels.noGrouping },
    ...columns.map((column) => ({
      value: column.id,
      label: getColumnLabel(column),
    })),
  ]
  const hidden = getDataTableRows(table).groups.filter(
    ({ isHidden }) => isHidden
  )
  // An app can group by a name of its own, which isn't one of the columns.
  const value = columns.some(({ id }) => id === by) ? by : NO_GROUP_COLUMN
  return (
    <>
      <Separator />
      <div className="cn-data-table-section flex flex-col">
        <div className="cn-data-table-setting-row flex items-center">
          <span className="flex-1">{labels.groupBy}</span>
          <Select
            items={choices}
            value={value}
            onValueChange={(next) =>
              table.runCommand("group", {
                value: next === NO_GROUP_COLUMN ? null : next,
                source: "menu",
                surface: "table-settings",
              })
            }
          >
            <SelectTrigger
              size="sm"
              aria-label={labels.groupBy}
              className="cn-data-table-operator"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {choices.map((choice) => (
                <SelectItem key={choice.value} value={choice.value}>
                  {choice.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hidden.length > 0 && (
          <>
            <span className="cn-data-table-section-label">
              {labels.hiddenGroups}
            </span>
            {hidden.map(({ isHidden: _, ...group }) => (
              <Button
                key={group.id}
                variant="ghost"
                aria-label={labels.showGroup(group.label)}
                onClick={() =>
                  table.runCommand("hide-group", {
                    group: { ...group, isCollapsed: false, isContinued: false },
                    value: true,
                    source: "button",
                    surface: "table-settings",
                  })
                }
                className="cn-data-table-column-item"
                data-hidden=""
              >
                <span className="flex-1 truncate text-start">
                  {group.label}
                </span>
                <IconPlaceholder
                  lucide="EyeOffIcon"
                  tabler="IconEyeClosed"
                  hugeicons="ViewOffIcon"
                  phosphor="EyeSlashIcon"
                  remixicon="RiEyeOffLine"
                />
              </Button>
            ))}
          </>
        )}
      </div>
    </>
  )
}

/** The columns: their order, and which ones show. */
function DataTableSettingsColumns() {
  const table = useDataTableContext()
  const labels = getLabels(table)
  const listed = table.getAllLeafColumns().filter(canMoveColumn)
  const shown = listed.filter((column) => column.getIsVisible()).length
  const hidden = listed.filter(
    (column) =>
      !column.getIsVisible() &&
      table.canRunCommand("hide", { column, value: true })
  )
  return (
    <>
      <Separator />
      <div className="cn-data-table-section cn-data-table-columns flex min-h-0 flex-col">
        <div className="cn-data-table-columns-header flex items-center">
          <span className="cn-data-table-section-label flex-1">
            {labels.columns}
          </span>
          <span className="cn-data-table-columns-count tabular-nums">
            {labels.columnsShown(
              formatCount(table, shown),
              formatCount(table, listed.length)
            )}
          </span>
          {hidden.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                for (const column of hidden)
                  table.runCommand("hide", {
                    column,
                    value: true,
                    source: "button",
                    surface: "table-settings",
                  })
              }}
            >
              {labels.showAll}
            </Button>
          )}
        </div>
        <DataTableColumnList table={table} />
      </div>
    </>
  )
}

/** The commands on the `table-settings` surface: clear, reset and yours. */
function DataTableSettingsActions() {
  const table = useDataTableContext()
  const details = { source: "menu", surface: "table-settings" } as const
  const views = table.getCommands("table-settings", details)
  if (views.length === 0) return null
  return (
    <div className="cn-data-table-panel-actions grid grid-cols-2">
      {views.map((view) => (
        <DataTablePanelCommand
          key={view.id}
          view={view}
          onRun={(id) => table.runCommand(id, details)}
        />
      ))}
    </div>
  )
}

/**
 * The settings' columns in the table's order, each with a grip to drag it to
 * a new place and an eye to show or hide it. Columns move inside their pinned
 * side; ⌥⇧↑ and ⌥⇧↓ move the focused one.
 */
function DataTableColumnList<TData extends RowData>({
  table,
}: {
  table: DataTableTable<TData>
}) {
  const labels = getLabels(table)
  const sides = (["start", false, "end"] as const).map((side) => ({
    side,
    columns: getSideColumns(table, side, false),
  }))
  const onMove = (move: SortableMove) => {
    const group = sides.find(
      ({ side }) => String(side) === move.toGroup
    )?.columns
    const target = group?.[move.toIndex]
    const column = table.getColumn(move.id)
    if (target && column)
      table.runCommand("reorder", {
        column,
        targetId: target.id,
        source: "pointer",
      })
  }
  return (
    <SortableProvider axis="y" onMove={onMove}>
      <ul
        aria-label={labels.columns}
        className="cn-data-table-column-list flex min-h-0 flex-col overflow-y-auto"
      >
        {sides.map(({ side, columns }) =>
          columns.map((column, index) => (
            <DataTableColumnItem
              key={column.id}
              column={column}
              group={String(side)}
              index={index}
              previous={columns[index - 1]?.id}
              next={columns[index + 1]?.id}
              table={table}
            />
          ))
        )}
      </ul>
    </SortableProvider>
  )
}

function DataTableColumnItem<TData extends RowData>({
  column,
  group,
  index,
  previous,
  next,
  table,
}: {
  column: DataTableColumn<TData>
  group: string
  index: number
  /** The columns above and below it on its side, for the keyboard. */
  previous: string | undefined
  next: string | undefined
  table: DataTableTable<TData>
}) {
  const { attach, attachHandle, isDragging } = useSortableItem({
    id: column.id,
    index,
    group,
  })
  const labels = getLabels(table)
  const visible = column.getIsVisible()
  const canHide = table.canRunCommand("hide", { column, value: !visible })
  const canMove = table.canRunCommand("reorder", { column })
  const label = getColumnLabel(column)
  return (
    <li
      ref={attach}
      data-slot="data-table-column-item"
      data-dragging={isDragging ? "" : undefined}
      data-pinned={column.getIsPinned() || undefined}
      className="cn-data-table-column-row relative flex min-w-0 items-center"
    >
      {canMove && (
        <span
          ref={attachHandle}
          aria-hidden="true"
          data-slot="data-table-column-handle"
          className="cn-data-table-column-handle absolute inset-y-0 start-0 z-10 grid touch-none place-items-center"
        >
          <IconPlaceholder
            lucide="GripVerticalIcon"
            tabler="IconGripVertical"
            hugeicons="DragDropVerticalIcon"
            phosphor="DotsSixVerticalIcon"
            remixicon="RiDraggable"
          />
        </span>
      )}
      <Button
        variant="ghost"
        size="default"
        aria-pressed={visible}
        aria-label={labels.showColumn(label)}
        aria-keyshortcuts="Alt+Shift+ArrowUp Alt+Shift+ArrowDown"
        aria-disabled={canHide ? undefined : true}
        data-hidden={visible ? undefined : ""}
        onClick={() => {
          if (canHide)
            table.runCommand("hide", {
              column,
              value: !visible,
              source: "button",
            })
        }}
        onKeyDown={(event) => {
          if (!event.altKey || !event.shiftKey) return
          const target =
            event.key === "ArrowUp"
              ? previous
              : event.key === "ArrowDown"
                ? next
                : undefined
          if (!target) return
          event.preventDefault()
          table.runCommand("reorder", {
            column,
            targetId: target,
            source: "key",
          })
        }}
        className="cn-data-table-column-item min-w-0 flex-1"
      >
        <DataTableColumnIcon meta={column.columnDef.meta} />
        <span className="flex-1 truncate text-start">{label}</span>
        {column.getIsPinned() && (
          <IconPlaceholder
            lucide="PinIcon"
            tabler="IconPin"
            hugeicons="PinIcon"
            phosphor="PushPinIcon"
            remixicon="RiPushpinLine"
            data-slot="data-table-column-pin"
          />
        )}
        {visible ? (
          <IconPlaceholder
            lucide="EyeIcon"
            tabler="IconEye"
            hugeicons="EyeIcon"
            phosphor="EyeIcon"
            remixicon="RiEyeLine"
          />
        ) : (
          <IconPlaceholder
            lucide="EyeOffIcon"
            tabler="IconEyeClosed"
            hugeicons="ViewOffIcon"
            phosphor="EyeSlashIcon"
            remixicon="RiEyeOffLine"
          />
        )}
      </Button>
    </li>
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
