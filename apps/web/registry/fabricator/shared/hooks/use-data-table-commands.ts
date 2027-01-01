"use client"

// What a person can do in a Data Table, as one list of commands. A column's
// menu, the settings, a drag, a key, a checkbox and an app's own buttons all
// run them, so turning one off or replacing it changes every route.
import * as React from "react"
import {
  type Column,
  type Row,
  type RowData,
  type Table,
} from "@tanstack/react-table"

import {
  type CommandApi,
  useCommandList,
} from "@/registry/bases/__base__/hooks/use-command-list"
import {
  type Command,
  type CommandChanges,
  type CommandPatch,
} from "@/registry/bases/__base__/lib/command-set"
import {
  type DataTableColumnPath,
  getColumnMoveTarget,
} from "@/registry/bases/__base__/lib/data-table-column-model"
import {
  canGroupColumn,
  type DataTableFeatures,
  type DataTableGrouping,
  getDataTableRows,
} from "@/registry/bases/__base__/lib/data-table-features"
import {
  type DataTableGroupPlace,
  toggleGroup,
} from "@/registry/bases/__base__/lib/data-table-group-model"
import { type DataTableLabels } from "@/registry/bases/__base__/lib/data-table-labels"
import { getMovedColumnLayout } from "@/registry/bases/__base__/lib/data-table-model"
import {
  flattenRows,
  pickTreeRows,
  toggleRowOpen,
} from "@/registry/bases/__base__/lib/data-table-tree-model"

type DataTableCoreTable<TData extends RowData> = Table<DataTableFeatures, TData>
type DataTableCommandColumn<TData extends RowData> = Column<
  DataTableFeatures,
  TData,
  unknown
>

/** What asked for it: a press or a drag, a key, a menu, a button or code. */
export type DataTableCommandSource =
  "pointer" | "key" | "menu" | "button" | "code"

/**
 * Where a command shows, by the names in its `surfaces`. A name of your own
 * works too, read with `getCommands`.
 */
export type DataTableCommandSurface =
  "column-menu" | "group-menu" | "row-menu" | "selection-bar" | "table-settings"

export type DataTableCommandContext<TData extends RowData = RowData> = {
  /** The table, with everything it can do and its other commands. */
  table: DataTableCoreTable<TData> & DataTableCommandApi<TData>
  /** The column it's about, from its menu, its head or a cell. */
  column?: DataTableCommandColumn<TData>
  /** The row it's about, from its menu, a press or a cell. */
  row?: Row<DataTableFeatures, TData>
  /**
   * Every row it would act on: the picked ones when `row` is one of them or
   * there is none, else `row` alone.
   */
  rows: readonly Row<DataTableFeatures, TData>[]
  group?: DataTableGroupPlace
  /**
   * The new value: a column's filter for `filter`, an edge or `false` for
   * `pin`, whether to check for `select` and `select-all`, whether to open for
   * `toggle-row`, and `true` to bring something back with `hide` and
   * `hide-group`.
   */
  value?: unknown
  /** The column whose place it takes, for `reorder`. */
  targetId?: string
  /** Adds to the columns already sorted, as a Shift-click does. */
  isMulti?: boolean
  /** Which way the table reads, for `move-left` and `move-right`. */
  direction?: "ltr" | "rtl"
  /** What our `open-row` does: the content's `onRowClick`. */
  openRow?: () => void
  /** What our `edit-cell` does: opens the cell's editor. */
  startEditing?: () => void
  source: DataTableCommandSource
  surface?: string
}

/** What `runCommand` takes beside an id. */
export type DataTableCommandDetails<TData extends RowData = RowData> = Partial<
  Omit<DataTableCommandContext<TData>, "table">
>

export type DataTableCommand<TData extends RowData = RowData> = Command<
  DataTableCommandContext<TData>
>

type Context<TData extends RowData> = DataTableCommandContext<TData>
type On<TData extends RowData, Key extends keyof Context<TData>> =
  | false
  | CommandPatch<
      Context<TData> & {
        [Name in Key]-?: NonNullable<Context<TData>[Name]>
      }
    >
type OnColumn<TData extends RowData> = On<TData, "column">
type OnGroup<TData extends RowData> = On<TData, "group">
type OnTable<TData extends RowData> = false | CommandPatch<Context<TData>>

/**
 * `false` and the named commands, as an index signature needs them: it has to
 * take every named id too. Written this way and not as a union of their types,
 * TypeScript still knows what an added command is told without an annotation.
 */
type NamedPatch = {
  label?: string | object
  items?: object
  isShown?: object
  canRun?: object
  isActive?: object
  run?: object
  valueOf(): boolean | object
}

type DataTableCommandPatches<TData extends RowData> = {
  readonly "sort-ascending"?: OnColumn<TData>
  readonly "sort-descending"?: OnColumn<TData>
  readonly "clear-sort"?: OnTable<TData>
  readonly filter?: OnColumn<TData>
  readonly "clear-filter"?: OnColumn<TData>
  readonly "clear-filters"?: OnTable<TData>
  readonly reorder?: OnColumn<TData>
  readonly "move-left"?: OnColumn<TData>
  readonly "move-right"?: OnColumn<TData>
  readonly pin?: OnColumn<TData>
  readonly hide?: OnColumn<TData>
  readonly "reset-columns"?: OnTable<TData>
  readonly group?: OnTable<TData>
  readonly collapse?: OnGroup<TData>
  readonly "collapse-all"?: OnTable<TData>
  readonly "expand-all"?: OnTable<TData>
  readonly "hide-group"?: OnGroup<TData>
  readonly "select-group"?: OnGroup<TData>
  readonly "toggle-row"?: On<TData, "row">
  readonly "expand-rows"?: OnTable<TData>
  readonly "collapse-rows"?: OnTable<TData>
  readonly "open-row"?: On<TData, "row">
  readonly "edit-cell"?: On<TData, "row" | "column">
  readonly select?: OnTable<TData>
  readonly "select-all"?: OnTable<TData>
  readonly "clear-selection"?: OnTable<TData>
} & {
  /** A command of the app's own. */
  readonly [id: string]: CommandPatch<Context<TData>> | NamedPatch
}

/**
 * Changes what people can do. By id: `false` turns a command off, an object
 * changes part of it, and an id we don't have adds one. A function gets the
 * whole list, to reorder it.
 */
export type DataTableCommands<TData extends RowData = RowData> =
  | ((
      defaults: DataTableCommand<TData>[]
    ) => readonly DataTableCommand<TData>[])
  | DataTableCommandPatches<TData>

export type DataTableCommandApi<TData extends RowData = RowData> = CommandApi<
  DataTableCommandContext<TData>,
  DataTableCommandDetails<TData>
>

// MARK: What they do

/** Columns that move: every one but the checkbox and settings columns. */
export function canMoveColumn<TData extends RowData>(
  column: DataTableCommandColumn<TData>
) {
  return !column.columnDef.meta?.kind
}

/** The columns a column trades places with: on its pinned side, in order. */
export function getSideColumns<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  side: "start" | "end" | false,
  visibleOnly = true
) {
  const columns =
    side === "start"
      ? visibleOnly
        ? table.getStartVisibleLeafColumns()
        : table.getStartLeafColumns()
      : side === "end"
        ? visibleOnly
          ? table.getEndVisibleLeafColumns()
          : table.getEndLeafColumns()
        : visibleOnly
          ? table.getCenterVisibleLeafColumns()
          : table.getCenterLeafColumns()
  return columns.filter(canMoveColumn)
}

/** The groups over a column, by id, from the outermost. */
export function getColumnPath<TData extends RowData>(
  column: DataTableCommandColumn<TData>
): DataTableColumnPath {
  return column.parent
    ? [...getColumnPath(column.parent), column.parent.id]
    : []
}

/** The column a move goes to, so it splits no group; none when it can't. */
function getMoveTarget<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  column: DataTableCommandColumn<TData>,
  targetId: string
) {
  const columns = getSideColumns(table, column.getIsPinned(), false)
  const paths = new Map(columns.map((side) => [side.id, getColumnPath(side)]))
  return getColumnMoveTarget({
    ids: [...paths.keys()],
    id: column.id,
    targetId,
    pathOf: (id) => paths.get(id) ?? [],
  })
}

/** Moves column `id` to `targetId`'s place, inside its pinned side. */
function moveColumn<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  id: string,
  targetId: string
) {
  const layout = getMovedColumnLayout({
    order: table.getAllLeafColumns().map((column) => column.id),
    pinning: table.atoms.columnPinning.get(),
    id,
    targetId,
  })
  if (layout?.columnOrder) table.setColumnOrder(layout.columnOrder)
  if (layout?.columnPinning) table.setColumnPinning(layout.columnPinning)
}

export function hasFilters<TData extends RowData>(
  table: DataTableCoreTable<TData>
) {
  return (
    table.atoms.columnFilters.get().length > 0 ||
    String(table.atoms.globalFilter.get() ?? "").trim() !== ""
  )
}

/** Whether picking a row picks what is under it. */
function isPickingUnder<TData extends RowData>(
  table: DataTableCoreTable<TData>
) {
  const { meta, enableMultiRowSelection, enableSubRowSelection } = table.options
  return (
    meta?.tree !== undefined &&
    enableMultiRowSelection !== false &&
    enableSubRowSelection !== false
  )
}

/** Checks or unchecks rows, leaving the others as they are. */
function pickRows<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  rows: readonly Row<DataTableFeatures, TData>[],
  isPicked: boolean
) {
  if (isPickingUnder(table)) {
    const { rowsById } = table.getCoreRowModel()
    table.setRowSelection((selection) =>
      pickTreeRows({ selection, rows, isPicked, getRow: (id) => rowsById[id] })
    )
    return
  }
  table.setRowSelection((selection) => {
    const next = { ...selection }
    for (const row of rows) {
      if (!row.getCanSelect()) continue
      if (isPicked) next[row.id] = true
      else delete next[row.id]
    }
    return next
  })
}

function changeGrouping<TData extends RowData>(
  { table }: Context<TData>,
  patch: Parameters<DataTableGrouping["change"]>[0]
) {
  table.options.meta?.grouping?.change(patch)
}

/** The ids of the rows that can open, whatever the table is filtered to. */
function getOpenableIds<TData extends RowData>(
  table: DataTableCoreTable<TData>
) {
  return flattenRows(table.getCoreRowModel().rows)
    .filter((row) => row.getCanExpand())
    .map(({ id }) => id)
}

/** What a Data Table does by itself, in the order its menus show it. */
function createDataTableCommands<TData extends RowData>(
  labels: DataTableLabels
): DataTableCommand<TData>[] {
  type Own = Context<TData>
  const canSort = ({ column }: Own) => column?.getCanSort() ?? false
  const sort = (direction: "asc" | "desc") => ({
    surfaces: ["column-menu"],
    group: "sort",
    isShown: canSort,
    isActive: ({ column }: Own) => column?.getIsSorted() === direction,
    run: ({ column, isMulti }: Own) => {
      if (column?.getIsSorted() === direction) column.clearSorting()
      else column?.toggleSorting(direction === "desc", isMulti)
    },
  })
  const getNeighbour = (
    { table, column, direction }: Own,
    step: -1 | 1
  ): string | undefined => {
    if (!column) return undefined
    const columns = getSideColumns(table, column.getIsPinned())
    const place = columns.findIndex(({ id }) => id === column.id)
    const next = columns[place + (direction === "rtl" ? -step : step)]
    return next && (getMoveTarget(table, column, next.id) ?? undefined)
  }
  const moveBy = (step: -1 | 1) => ({
    surfaces: ["column-menu"],
    group: "arrange",
    isShown: ({ table, column }: Own) =>
      !!column &&
      canMoveColumn(column) &&
      table.canRunCommand("reorder", { column }),
    canRun: (context: Own) => getNeighbour(context, step) !== undefined,
    run: (context: Own) => {
      const { table, column, source } = context
      const targetId = getNeighbour(context, step)
      if (targetId) table.runCommand("reorder", { column, targetId, source })
    },
  })
  const getState = ({ table }: Own) => table.options.meta?.grouping?.state
  const isGrouped = (context: Own) => !!getState(context)?.by
  const isTree = ({ table }: Own) => table.options.meta?.tree !== undefined
  const canPick = ({ table }: Own) =>
    table.options.enableRowSelection !== false &&
    table
      .getAllLeafColumns()
      .some((column) => column.columnDef.meta?.kind === "select")

  return [
    { id: "sort-ascending", label: labels.ascending, ...sort("asc") },
    { id: "sort-descending", label: labels.descending, ...sort("desc") },
    {
      id: "filter",
      label: labels.filter,
      isShown: ({ column }) =>
        !!column &&
        column.getCanFilter() &&
        column.columnDef.meta?.type !== undefined,
      isActive: ({ column }) => column?.getIsFiltered() ?? false,
      run: ({ column, value }) => column?.setFilterValue(value),
    },
    {
      id: "reorder",
      label: labels.move,
      isShown: ({ column }) => !column || canMoveColumn(column),
      run: ({ table, column, targetId }) => {
        const target =
          column && targetId && getMoveTarget(table, column, targetId)
        if (target) moveColumn(table, column.id, target)
      },
    },
    { id: "move-left", label: labels.moveLeft, ...moveBy(-1) },
    { id: "move-right", label: labels.moveRight, ...moveBy(1) },
    {
      id: "pin",
      label: ({ column }) =>
        column?.getIsPinned() ? labels.unpin : labels.pin,
      surfaces: ["column-menu"],
      group: "arrange",
      isShown: ({ column }) => column?.getCanPin() ?? false,
      run: ({ column, value }) =>
        column?.pin(
          value === "start" || value === "end" || value === false
            ? value
            : column.getIsPinned()
              ? false
              : "start"
        ),
    },
    {
      id: "hide",
      label: labels.hideColumn,
      surfaces: ["column-menu"],
      group: "arrange",
      isShown: ({ column }) => column?.getCanHide() ?? false,
      run: ({ column, value }) => column?.toggleVisibility(value === true),
    },
    {
      id: "group",
      label: (context) =>
        context.column && getState(context)?.by === context.column.id
          ? labels.ungroup
          : labels.group,
      surfaces: ["column-menu"],
      group: "arrange",
      isShown: ({ table, column }) =>
        !!table.options.meta?.grouping &&
        (!column || canGroupColumn(column.columnDef.meta ?? {})),
      run: (context) => {
        const { column, value } = context
        const current = getState(context)?.by ?? null
        const asked = column?.id ?? (typeof value === "string" ? value : null)
        changeGrouping(context, {
          by: column && current === asked ? null : asked,
          collapsed: [],
          hidden: [],
        })
      },
    },
    {
      id: "clear-filter",
      label: labels.clearFilter,
      surfaces: ["column-menu"],
      group: "clear",
      isShown: ({ column }) => column?.getIsFiltered() ?? false,
      run: ({ table, column, source }) =>
        table.runCommand("filter", { column, value: undefined, source }),
    },

    {
      id: "clear-filters",
      label: labels.clearFilters,
      surfaces: ["table-settings"],
      isShown: ({ table }) => hasFilters(table),
      run: ({ table }) => {
        table.resetColumnFilters(true)
        table.setGlobalFilter("")
      },
    },
    {
      id: "clear-sort",
      label: labels.clearSort,
      surfaces: ["table-settings"],
      isShown: ({ table }) => table.atoms.sorting.get().length > 0,
      run: ({ table }) => table.resetSorting(true),
    },
    {
      id: "reset-columns",
      label: labels.resetColumns,
      surfaces: ["table-settings"],
      run: ({ table }) => {
        table.resetColumnVisibility()
        table.resetColumnSizing(true)
        table.resetColumnPinning()
        table.resetColumnOrder()
      },
    },

    {
      id: "collapse",
      label: ({ group }) =>
        group?.isCollapsed ? labels.expand : labels.collapse,
      surfaces: ["group-menu"],
      group: "group",
      isShown: ({ group }) => !!group,
      run: (context) => {
        const state = getState(context)
        if (state && context.group)
          changeGrouping(context, {
            collapsed: toggleGroup(state.collapsed, context.group.id),
          })
      },
    },
    {
      id: "select-group",
      label: labels.selectGroup,
      surfaces: ["group-menu"],
      group: "group",
      isShown: (context) => !!context.group && canPick(context),
      run: ({ table, group, source }) => {
        const rows = group ? getDataTableRows(table).getGroupRows(group.id) : []
        table.runCommand("select", { rows, value: true, source })
      },
    },
    {
      id: "hide-group",
      label: labels.hideGroup,
      surfaces: ["group-menu"],
      group: "group",
      isShown: ({ group }) => !!group,
      run: (context) => {
        const state = getState(context)
        if (state && context.group)
          changeGrouping(context, {
            hidden: toggleGroup(
              state.hidden,
              context.group.id,
              context.value !== true
            ),
          })
      },
    },
    {
      id: "collapse-all",
      label: labels.collapseAll,
      surfaces: ["group-menu"],
      group: "groups",
      isShown: isGrouped,
      run: (context) =>
        changeGrouping(context, {
          collapsed: getDataTableRows(context.table).groups.map(({ id }) => id),
        }),
    },
    {
      id: "expand-all",
      label: labels.expandAll,
      surfaces: ["group-menu"],
      group: "groups",
      isShown: isGrouped,
      canRun: (context) => (getState(context)?.collapsed.length ?? 0) > 0,
      run: (context) => changeGrouping(context, { collapsed: [] }),
    },

    {
      id: "toggle-row",
      label: ({ row }) =>
        row?.getIsExpanded() ? labels.collapse : labels.expand,
      isShown: ({ row }) => row?.getCanExpand() ?? false,
      isActive: ({ row }) => row?.getIsExpanded() ?? false,
      run: ({ table, row, value }) => {
        if (!row) return
        const isOpen = typeof value === "boolean" ? value : !row.getIsExpanded()
        table.setExpanded((expanded) =>
          toggleRowOpen(expanded, row.id, isOpen, () => getOpenableIds(table))
        )
      },
    },
    {
      id: "expand-rows",
      label: labels.expandRows,
      surfaces: ["table-settings"],
      isShown: isTree,
      run: ({ table }) => table.setExpanded(true),
    },
    {
      id: "collapse-rows",
      label: labels.collapseRows,
      surfaces: ["table-settings"],
      isShown: isTree,
      // By name: while the table is searched, a row not named opens itself.
      run: ({ table }) =>
        table.setExpanded(
          hasFilters(table)
            ? Object.fromEntries(getOpenableIds(table).map((id) => [id, false]))
            : {}
        ),
    },

    {
      id: "open-row",
      label: labels.open,
      surfaces: ["row-menu"],
      isShown: ({ row, openRow }) => !!row && !!openRow,
      run: ({ openRow }) => openRow?.(),
    },
    {
      id: "edit-cell",
      label: labels.edit,
      isShown: ({ table }) => table.options.meta?.editCell !== undefined,
      run: ({ startEditing }) => startEditing?.(),
    },
    {
      id: "select",
      label: labels.select,
      canRun: ({ rows }) => rows.some((row) => row.getCanSelect()),
      run: ({ table, rows, value }) => {
        // One row keeps to the table's own rule, such as a single choice.
        const [only] = rows
        if (rows.length === 1 && only && !isPickingUnder(table))
          only.toggleSelected(value !== false)
        else pickRows(table, rows, value !== false)
      },
    },
    {
      id: "select-all",
      label: labels.selectAll,
      run: ({ table, value }) =>
        pickRows(table, getDataTableRows(table).selectable, value !== false),
    },
    {
      id: "clear-selection",
      label: labels.clearSelection,
      run: ({ table }) => table.resetRowSelection(true),
    },
  ]
}

/** The commands of a table, with an app's changes in them. */
export function useDataTableCommands<TData extends RowData>({
  labels,
  commands,
  toContext,
}: {
  labels: DataTableLabels
  commands?: DataTableCommands<TData>
  toContext: (
    details?: DataTableCommandDetails<TData>
  ) => DataTableCommandContext<TData>
}): {
  api: DataTableCommandApi<TData>
  /**
   * Whether a command of the app's names a row's menu. Ours alone don't: a
   * table has no row menu until an app asks for one.
   */
  hasRowMenu: boolean
} {
  const defaults = React.useMemo(
    () => createDataTableCommands<TData>(labels),
    [labels]
  )
  const api = useCommandList<
    DataTableCommandContext<TData>,
    DataTableCommandDetails<TData>
  >(
    defaults,
    // Known ids have stricter contexts than the list, which asks for less.
    commands as CommandChanges<DataTableCommandContext<TData>> | undefined,
    toContext
  )
  const hasRowMenu = React.useMemo(
    () =>
      api.commands.some(
        ({ id, surfaces }) =>
          surfaces?.includes("row-menu") === true &&
          surfaces !== defaults.find((command) => command.id === id)?.surfaces
      ),
    [api.commands, defaults]
  )
  return { api, hasRowMenu }
}

/** Whether an app changed one of these parts of a command of ours. */
export function isCommandChanged<TData extends RowData>(
  table: DataTableCommandApi<TData>,
  id: string,
  parts: readonly ("run" | "canRun" | "isShown")[]
) {
  const command = table.commands.find((entry) => entry.id === id)
  return (
    command?.base !== undefined &&
    parts.some((part) => command[part] !== command.base?.[part])
  )
}
