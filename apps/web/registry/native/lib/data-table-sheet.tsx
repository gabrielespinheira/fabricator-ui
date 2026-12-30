// The Data Table's menus on a phone: a sheet of parts, ours or an app's. A
// sheet leaves the React tree, so it hands its parts the table, the view and
// the column again; one submenu at a time takes the sheet, with a way back.
import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@fabricator-ui/icons-react-native"
import { type RowData } from "@tanstack/react-table"
import { View } from "react-native"

import { CONTROL_LABELS } from "@/registry/fabricator/shared/lib/control-labels"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  type ControlMenuGroup,
  type ControlMenuItem,
} from "@/registry/native/lib/control-sheet"
import { MenuSheet } from "@/registry/native/lib/menu-sheet"
import {
  type DataTableTable,
  DataTableTableScope,
  DataTableViewContext,
} from "@/registry/native/ui/data-table-context"
import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { Text } from "@/registry/native/ui/text"

type DataTableSheetScope = {
  /** The submenu that has the sheet. */
  path: string | null
  setPath: (path: string | null) => void
}

const DataTableSheetContext = React.createContext<DataTableSheetScope | null>(
  null
)

type DataTableSheetProps<TData extends RowData> = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Names the sheet for screen readers. */
  label: string
  table: DataTableTable<TData>
  children: React.ReactNode
}

function DataTableSheet<TData extends RowData>({
  open,
  onOpenChange,
  label,
  table,
  children,
}: DataTableSheetProps<TData>) {
  const view = React.use(DataTableViewContext)
  const [path, setPath] = React.useState<string | null>(null)
  const scope = React.useMemo(() => ({ path, setPath }), [path])
  return (
    <MenuSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setPath(null)
        onOpenChange(next)
      }}
      label={label}
      contentKey={path ?? "root"}
    >
      <DataTableViewContext value={view}>
        <DataTableTableScope table={table}>
          <DataTableSheetContext value={scope}>
            {children}
          </DataTableSheetContext>
        </DataTableTableScope>
      </DataTableViewContext>
    </MenuSheet>
  )
}

/** The sheet's name at its top, while no submenu has it. */
function DataTableSheetTitle({ children }: { children: React.ReactNode }) {
  const scope = React.use(DataTableSheetContext)
  if (scope?.path) return null
  return <DropdownMenuLabel numberOfLines={1}>{children}</DropdownMenuLabel>
}

/** Rows drawn one by one, which leave while a submenu has the sheet. */
function DataTableSheetPage({ children }: { children: React.ReactNode }) {
  const scope = React.use(DataTableSheetContext)
  if (scope?.path) return null
  return <DropdownMenuGroup>{children}</DropdownMenuGroup>
}

function DataTableSheetItem({ item }: { item: ControlMenuItem }) {
  const scope = React.use(DataTableSheetContext)
  const content = (
    <>
      {item.icon}
      <Text numberOfLines={1} className="shrink">
        {item.label}
      </Text>
    </>
  )
  if (item.type === "check")
    return (
      <DropdownMenuCheckboxItem
        checked={item.isChecked}
        disabled={item.isDisabled}
        closeOnClick={!item.staysOpen}
        onCheckedChange={item.onSelect}
      >
        {content}
      </DropdownMenuCheckboxItem>
    )
  if (item.type === "submenu")
    return (
      <DropdownMenuItem
        closeOnClick={false}
        onPress={() => scope?.setPath(item.id)}
      >
        {content}
        <View className="flex-1 items-end">
          <ChevronRightIcon />
        </View>
      </DropdownMenuItem>
    )
  return (
    <DropdownMenuItem
      variant={item.variant}
      disabled={item.isDisabled}
      onPress={item.onSelect}
    >
      {content}
    </DropdownMenuItem>
  )
}

function findSubmenu(groups: readonly ControlMenuGroup[], path: string) {
  for (const { items } of groups)
    for (const item of items)
      if (item.type === "submenu" && item.id === path) return item
  return undefined
}

/**
 * Rows of a part of the sheet, a line above each group. A submenu of its own
 * takes the whole sheet; while another part's has it, these leave.
 */
function DataTableSheetRows({
  groups,
  isFirst = false,
}: {
  groups: readonly ControlMenuGroup[]
  /** Right under the sheet's name: no line above. */
  isFirst?: boolean
}) {
  const labels = useLabels(CONTROL_LABELS)
  const scope = React.use(DataTableSheetContext)
  const path = scope?.path ?? null
  const submenu = path === null ? undefined : findSubmenu(groups, path)
  if (path !== null && !submenu) return null
  const shown = (submenu?.groups ?? groups).filter(
    ({ items }) => items.length > 0
  )
  return (
    <>
      {submenu && (
        <DropdownMenuItem
          accessibilityLabel={labels.back}
          closeOnClick={false}
          onPress={() => scope?.setPath(null)}
        >
          <ChevronLeftIcon />
          {submenu.label}
        </DropdownMenuItem>
      )}
      {shown.map(({ id, label, items }, index) => (
        <React.Fragment key={id}>
          {(index > 0 || submenu || !isFirst) && <DropdownMenuSeparator />}
          <DropdownMenuGroup>
            {label && <DropdownMenuLabel>{label}</DropdownMenuLabel>}
            {items.map((item) => (
              <DataTableSheetItem key={item.id} item={item} />
            ))}
          </DropdownMenuGroup>
        </React.Fragment>
      ))}
    </>
  )
}

export {
  DataTableSheet,
  DataTableSheetPage,
  DataTableSheetRows,
  DataTableSheetTitle,
}
