// Editing in a cell: the editor each column type calls for, and what one of
// yours builds on. Every one starts through the `edit-cell` command and saves
// with `commit`.
import * as React from "react"
import { ArrowUpRightIcon } from "@fabricator-ui/icons-react-native"
import { type Cell, FlexRender, type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { Linking, Pressable, View } from "react-native"

import {
  type DataTableCellEditor,
  type DataTableFeatures,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  type DataTableColumnType,
  type DataTableOption,
  formatDataTableValue,
  getEditText,
  parseEditText,
  toDateCellValue,
  toTimestamp,
} from "@/registry/fabricator/shared/lib/data-table-model"
import {
  type ControlMenuGroup,
  ControlSheet,
} from "@/registry/native/lib/control-sheet"
import { Button } from "@/registry/native/ui/button"
import { Calendar } from "@/registry/native/ui/calendar"
import {
  DataTableCheckbox,
  DataTableColorDot,
  getColumnLabel,
} from "@/registry/native/ui/data-table-cells"
import {
  DataTableContextError,
  type DataTableCoreTable,
  DataTableRowContext,
  type DataTableRowScope,
  DataTableTableScope,
  getColumnAlign,
  getFormat,
  getLabels,
  useDataTableRowScope,
  useOptionalDataTable,
} from "@/registry/native/ui/data-table-context"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import { Text, TextStyle } from "@/registry/native/ui/text"

// MARK: The cell being edited

type DataTableEditorScope = {
  editor: DataTableCellEditor
  cell: Cell<DataTableFeatures, RowData, unknown>
  /** Runs `edit-cell`, which does `begin` unless an app does something else. */
  start: (begin: () => void) => void
  /** Whether a field has the cell, which gives it its room. */
  onFieldChange: (isField: boolean) => void
}

const DataTableEditorContext = React.createContext<DataTableEditorScope | null>(
  null
)

/** What our own editors read; an app's use `useCellEditor`. */
function useEditorScope(part: string) {
  const scope = React.use(DataTableEditorContext)
  if (!scope) throw new DataTableContextError(part, "an editable cell")
  return scope
}

/**
 * The cell being edited, for an editor of yours: its value, whether it's
 * open, and `commit` to save. Name your record and value:
 * `useCellEditor<Asset, string>()`.
 */
function useCellEditor<Record = unknown, Value = unknown>() {
  // The column it's used in says what they are.
  return useEditorScope("useCellEditor()").editor as DataTableCellEditor<
    Record,
    Value
  >
}

/** An editable cell: the column's own editor over its value, or its type's. */
function DataTableEditableCell<TData extends RowData>({
  cell,
  onFieldChange,
}: {
  cell: Cell<DataTableFeatures, TData, unknown>
  /** Says when a field takes the cell, and when it leaves. */
  onFieldChange: (isField: boolean) => void
}) {
  const [isOpen, setOpen] = React.useState(false)
  const { column, row } = cell
  const { meta } = column.columnDef
  const tableMeta = cell.getContext().table.options.meta
  const value = cell.getValue()
  const start = (startEditing: () => void) =>
    tableMeta?.runCommand("edit-cell", {
      rowId: row.id,
      columnId: column.id,
      startEditing,
    })
  const editor: DataTableCellEditor = {
    row: row.original,
    rowId: row.id,
    columnId: column.id,
    label: getColumnLabel(column),
    value,
    content: <FlexRender cell={cell} />,
    isOpen,
    open: () => start(() => setOpen(true)),
    close: () => setOpen(false),
    commit: (next) => {
      if (!Array.isArray(next) && Object.is(next, value)) return
      tableMeta?.editCell?.(row.id, column.id, next)
    },
  }
  // The editors read the cell of whatever table they are in.
  const scope = {
    editor,
    cell,
    start,
    onFieldChange,
  } as unknown as DataTableEditorScope
  return (
    <DataTableEditorContext value={scope}>
      {meta?.renderEditor ? meta.renderEditor(editor) : <DataTableTypeEditor />}
    </DataTableEditorContext>
  )
}

/** The editor a column's type calls for. */
function DataTableTypeEditor() {
  const { cell } = useEditorScope("<DataTableTypeEditor>")
  switch (cell.column.columnDef.meta?.type) {
    case "boolean":
      return <DataTableCheckboxEditor />
    case "status":
    case "person":
    case "tags":
      return <DataTableOptionEditor />
    case "date":
      return <DataTableDateEditor />
    default:
      return <DataTableTextEditor />
  }
}

// MARK: The cell as a button

/** The cell's value as words: options by their names. */
function getValueText(cell: Cell<DataTableFeatures, RowData, unknown>) {
  const { column } = cell
  const { type = "text", options } = column.columnDef.meta ?? {}
  const format = getFormat(column, cell.getContext().table)
  const value = cell.getValue()
  return (Array.isArray(value) ? value : [value])
    .map(
      (item) =>
        options?.find((option) => option.value === String(item))?.label ??
        formatDataTableValue(type, item, format)
    )
    .join(", ")
}

/**
 * The cell at rest: a press edits it, or picks its row while rows are being
 * picked, and holding it does what holding the row does.
 */
function DataTableEditTrigger({
  onPress,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  onPress: () => void
  children?: React.ReactNode
}) {
  const { cell, editor } = useEditorScope("<DataTableEditorPopover>")
  const scope = useDataTableRowScope("An editable cell")
  const { state, isPicking, isPickable, hasMenu, onPick, onMenu } = scope
  const { row, number } = state
  const align = getColumnAlign(cell.column)
  const labels = getLabels(cell.getContext().table)
  return (
    <Pressable
      data-slot="data-table-edit-trigger"
      role="button"
      accessibilityLabel={labels.editOf(editor.label)}
      accessibilityValue={{ text: getValueText(cell) }}
      className={cn(
        "cn-data-table-edit-trigger flex-row items-center",
        align === "end" && "justify-end",
        align === "center" && "justify-center",
        className
      )}
      onPress={() => {
        if (isPicking() && isPickable) onPick(row, !row.getIsSelected())
        else onPress()
      }}
      onLongPress={
        isPickable
          ? () => onPick(row, true)
          : hasMenu
            ? () => onMenu(row, number)
            : undefined
      }
      {...props}
    >
      {children ?? editor.content}
    </Pressable>
  )
}

// MARK: The editors

/** A checkbox is its own editor. */
function DataTableCheckboxEditor() {
  const { editor, start } = useEditorScope("<DataTableCheckboxEditor>")
  return (
    <DataTableCheckbox
      accessibilityLabel={editor.label}
      checked={editor.value === true}
      onCheckedChange={(checked) => start(() => editor.commit(checked))}
    />
  )
}

function getKeyboard(type: DataTableColumnType) {
  switch (type) {
    case "number":
    case "currency":
    case "percent":
    case "progress":
      return "decimal-pad"
    case "email":
      return "email-address"
    case "link":
      return "url"
    default:
      return "default"
  }
}

/** Text and numbers edit in the cell: Done or leaving it saves. */
function DataTableTextEditor() {
  const { cell, editor, start, onFieldChange } = useEditorScope(
    "<DataTableTextEditor>"
  )
  const { label, value, commit } = editor
  const { table } = cell.getContext()
  const type = cell.column.columnDef.meta?.type ?? "text"
  const [draft, setDraft] = React.useState<string | null>(null)

  if (draft !== null) {
    const parsed = parseEditText(type, draft)
    const isInvalid = parsed === null && draft.trim() !== ""
    return (
      <Input
        data-slot="data-table-edit-input"
        data-align={getColumnAlign(cell.column)}
        className="cn-data-table-edit-input"
        autoFocus
        selectTextOnFocus
        accessibilityLabel={label}
        aria-invalid={isInvalid}
        keyboardType={getKeyboard(type)}
        autoCapitalize={type === "text" ? "sentences" : "none"}
        returnKeyType="done"
        value={draft}
        onChangeText={setDraft}
        onBlur={() => {
          if (!isInvalid && draft !== getEditText(type, value)) commit(parsed)
          setDraft(null)
          onFieldChange(false)
        }}
      />
    )
  }

  const edit = () =>
    start(() => {
      setDraft(getEditText(type, value))
      onFieldChange(true)
    })
  const link = type === "link" || type === "email"
  const text = link ? formatDataTableValue(type, value) : ""
  if (!text) return <DataTableEditTrigger onPress={edit} />
  return (
    <View className="min-w-0 flex-row items-center self-stretch">
      <DataTableEditTrigger className="min-w-0 flex-1" onPress={edit}>
        <Text numberOfLines={1} className="cn-data-table-text">
          {text}
        </Text>
      </DataTableEditTrigger>
      <DataTableOpenLink
        label={getLabels(table).openLink(text)}
        href={type === "email" ? `mailto:${text}` : text}
      />
    </View>
  )
}

/** The way out of a link's cell, beside the press that edits it. */
function DataTableOpenLink({ label, href }: { label: string; href: string }) {
  return (
    <Pressable
      role="link"
      hitSlop={8}
      accessibilityLabel={label}
      className="cn-data-table-edit-link items-center justify-center"
      onPress={() => void Linking.openURL(href)}
    >
      <TextStyle className="cn-data-table-link-text">
        <ArrowUpRightIcon size={12} />
      </TextStyle>
    </Pressable>
  )
}

/** What a sheet over a cell can't reach any more, handed to it again. */
function useEditorBridge() {
  const scope = useEditorScope("<DataTableEditorPopover>")
  const row = React.use(DataTableRowContext) as DataTableRowScope | null
  const table = useOptionalDataTable()
  return (children: React.ReactNode) => (
    <DataTableTableScope table={table}>
      <DataTableRowContext value={row}>
        <DataTableEditorContext value={scope}>
          {children}
        </DataTableEditorContext>
      </DataTableRowContext>
    </DataTableTableScope>
  )
}

/**
 * A cell whose editor is a panel, ours or yours: the cell as a button that
 * opens a sheet, through the `edit-cell` command. Until someone does, it's a
 * plain button: a sheet in every cell would cost each row that scrolls in.
 */
function DataTableEditorPopover({
  onLeave,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerContent> & {
  /**
   * Runs in place of closing when someone swipes the sheet away or presses
   * outside, for an editor with something to save first. `close()` closes it.
   */
  onLeave?: () => void
}) {
  const { editor } = useEditorScope("<DataTableEditorPopover>")
  const { label, isOpen, open, close } = editor
  const [isMounted, setMounted] = React.useState(false)
  if (isOpen && !isMounted) setMounted(true)
  return (
    <>
      <DataTableEditTrigger onPress={open} />
      {isMounted || isOpen ? (
        <DataTableEditorSheet
          label={label}
          open={isOpen}
          onOpenChange={(next) => {
            if (!next) (onLeave ?? close)()
          }}
          className={className}
          {...props}
        >
          {children}
        </DataTableEditorSheet>
      ) : null}
    </>
  )
}

function DataTableEditorSheet({
  label,
  open,
  onOpenChange,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerContent> & {
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const bridge = useEditorBridge()
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent {...props}>
        <View className={cn("cn-data-table-picker", className)}>
          <DrawerTitle>{label}</DrawerTitle>
          {bridge(children)}
        </View>
      </DrawerContent>
    </Drawer>
  )
}

/** The rows of a sheet that picks from a column's options. */
function getOptionGroups({
  options,
  picked,
  isMultiple,
  onPick,
}: {
  options: readonly DataTableOption[]
  picked: readonly string[]
  isMultiple: boolean
  onPick: (value: string, isPicked: boolean) => void
}): ControlMenuGroup[] {
  return [
    {
      id: "options",
      items: options.map((option) => {
        const isChecked = picked.includes(option.value)
        return {
          type: "check",
          id: option.value,
          label: option.label,
          icon: option.color ? (
            <DataTableColorDot color={option.color} />
          ) : undefined,
          isChecked,
          staysOpen: isMultiple,
          onSelect: () => onPick(option.value, !isChecked),
        }
      }),
    },
  ]
}

/** Statuses and people pick one option; tags toggle several. */
function DataTableOptionEditor() {
  const { cell, editor } = useEditorScope("<DataTableOptionEditor>")
  const { label, value, isOpen, open, close, commit } = editor
  const meta = cell.column.columnDef.meta
  const isMultiple = meta?.type === "tags"
  const [isMounted, setMounted] = React.useState(false)
  if (isOpen && !isMounted) setMounted(true)
  const picked = Array.isArray(value)
    ? value.map(String)
    : value == null || value === ""
      ? []
      : [String(value)]
  return (
    <>
      <DataTableEditTrigger onPress={open} />
      {isMounted || isOpen ? (
        <ControlSheet
          open={isOpen}
          onOpenChange={(next) => {
            if (!next) close()
          }}
          label={label}
          groups={getOptionGroups({
            options: meta?.options ?? [],
            picked,
            isMultiple,
            onPick: (option, isPicked) => {
              if (isMultiple)
                commit(
                  isPicked
                    ? [...picked, option]
                    : picked.filter((item) => item !== option)
                )
              else commit(isPicked ? option : null)
            },
          })}
        />
      ) : null}
    </>
  )
}

/** The other cells of a column, for the form an empty one takes. */
function* getColumnValues<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  columnId: string
) {
  for (const row of table.getCoreRowModel().rows) yield row.getValue(columnId)
}

/** Dates pick a day on a calendar. */
function DataTableDateEditor() {
  return (
    <DataTableEditorPopover>
      <DataTableDatePicker />
    </DataTableEditorPopover>
  )
}

function DataTableDatePicker() {
  const { cell, editor } = useEditorScope("<DataTableDateEditor>")
  const { value, commit, close } = editor
  const { table } = cell.getContext()
  const time = toTimestamp(value)
  const selected = time === null ? undefined : new Date(time)
  return (
    <>
      <Calendar
        mode="single"
        selected={selected}
        defaultMonth={selected ?? new Date(table.options.meta?.now ?? 0)}
        onSelect={(day: Date | undefined) => {
          commit(
            toDateCellValue(day, value, getColumnValues(table, cell.column.id))
          )
          close()
        }}
        className="cn-data-table-calendar self-center"
      />
      {selected ? (
        <Button
          variant="ghost"
          size="sm"
          onPress={() => {
            commit(null)
            close()
          }}
          className="cn-data-table-panel-item justify-start"
        >
          {getLabels(table).clearDate}
        </Button>
      ) : null}
    </>
  )
}

export {
  DataTableCheckboxEditor,
  DataTableDateEditor,
  DataTableEditableCell,
  DataTableEditorContext,
  DataTableEditorPopover,
  DataTableEditTrigger,
  DataTableOpenLink,
  DataTableOptionEditor,
  DataTableTextEditor,
  DataTableTypeEditor,
  useCellEditor,
  useEditorScope,
}
