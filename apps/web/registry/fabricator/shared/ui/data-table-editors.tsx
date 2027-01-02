"use client"

// Editing in a cell: the editor each column type calls for, and what one of
// yours builds on. Every one starts through the `edit-cell` command and saves
// with `commit`.
import * as React from "react"
import { type Cell, FlexRender, type RowData } from "@tanstack/react-table"
import { cn } from "cn"

import {
  type DataTableCellEditor,
  type DataTableFeatures,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  formatDataTableValue,
  getEditText,
  parseEditText,
  toDateCellValue,
  toTimestamp,
} from "@/registry/bases/__base__/lib/data-table-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DataTableCheckbox,
  DataTableValue,
  getColumnLabel,
} from "@/registry/bases/__base__/ui/data-table-cells"
import {
  DataTableContextError,
  type DataTableCoreTable,
  getFormat,
  getLabels,
} from "@/registry/bases/__base__/ui/data-table-context"
import { SEARCHABLE_OPTIONS } from "@/registry/bases/__base__/ui/data-table-filters"
import { DeferredCalendar } from "@/registry/bases/__base__/ui/deferred-calendar"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: The cell being edited

type DataTableEditorScope = {
  editor: DataTableCellEditor
  cell: Cell<DataTableFeatures, RowData, unknown>
  /** Runs `edit-cell`, which does `begin` unless an app does something else. */
  start: (begin: () => void) => void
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
}: {
  cell: Cell<DataTableFeatures, TData, unknown>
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
  const scope = { editor, cell, start } as unknown as DataTableEditorScope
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

// MARK: Moving between cells

const EDIT_TRIGGER = '[data-slot="data-table-edit-trigger"]'

type EditorCell = DataTableEditorScope["cell"]

/** Moves focus to the editable cell beside this one, as arrow keys do in a sheet. */
function focusNeighbor(
  from: HTMLElement,
  key: string,
  cell: EditorCell,
  passedId?: string
): boolean {
  const own = from.closest("td")
  const row = own?.parentElement
  if (!own || !(row instanceof HTMLTableRowElement)) return false
  const find = (target: Element | null | undefined) =>
    target?.querySelector<HTMLElement>(EDIT_TRIGGER)
  let next: HTMLElement | null | undefined
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const step = key === "ArrowLeft" ? -1 : 1
    let isCut = false
    for (
      let index = own.cellIndex + step;
      !next && index >= 0 && index < row.cells.length;
      index += step
    ) {
      const target = row.cells[index]
      isCut ||= target?.hasAttribute("data-gap") ?? false
      // Once scrolled to, the next one stands past the columns left out.
      if (isCut && passedId === undefined) break
      next = find(target)
    }
    if (!next && isCut) return focusBeyond(from, key, cell, passedId)
  } else {
    const sibling = (element: Element | null) =>
      key === "ArrowUp"
        ? element?.previousElementSibling
        : element?.nextElementSibling
    let target = sibling(row)
    while (target && target.getAttribute("data-slot") !== "data-table-row") {
      target = sibling(target)
    }
    if (target instanceof HTMLTableRowElement) {
      next = find(target.cells[own.cellIndex])
    }
  }
  if (!next) return false
  next.focus()
  return true
}

/**
 * The same when the next one is among columns a wide table hasn't drawn: it
 * scrolls there, and the cell is in the page a frame later.
 */
function focusBeyond(
  from: HTMLElement,
  key: string,
  cell: EditorCell,
  passedId?: string
) {
  const viewport = from.closest<HTMLElement>(
    '[data-slot="data-table-viewport"]'
  )
  if (!viewport) return false
  const { column } = cell
  const { table } = cell.getContext()
  const columns = table.getCenterVisibleLeafColumns()
  const step = key === "ArrowLeft" ? -1 : 1
  const passed = columns.findIndex(({ id }) => id === (passedId ?? column.id))
  const start =
    passed < 0 && column.getIsPinned() === "end" ? columns.length : passed
  let index = start + step
  while (columns[index] && !columns[index]?.columnDef.meta?.editable)
    index += step
  const target = columns[index]
  if (!target) return false
  const room =
    viewport.clientWidth - table.getStartTotalSize() - table.getEndTotalSize()
  const left = target.getStart("center")
  const position = Math.max(0, step < 0 ? left : left + target.getSize() - room)
  const isRtl = getComputedStyle(viewport).direction === "rtl"
  viewport.scrollLeft = isRtl ? -position : position
  requestAnimationFrame(() => focusNeighbor(from, key, cell, target.id))
  return true
}

function handleCellKeys(
  event: React.KeyboardEvent<HTMLElement>,
  cell: EditorCell
) {
  if (!event.key.startsWith("Arrow")) return false
  if (focusNeighbor(event.currentTarget, event.key, cell))
    event.preventDefault()
  return true
}

const NUMERIC_TYPES = new Set(["number", "currency", "percent", "progress"])

// MARK: The editors

/** A checkbox is its own editor. */
function DataTableCheckboxEditor() {
  const { editor, start } = useEditorScope("<DataTableCheckboxEditor>")
  return (
    <DataTableCheckbox
      checked={editor.value === true}
      onCheckedChange={(checked) => start(() => editor.commit(checked))}
      aria-label={editor.label}
    />
  )
}

/** Text and numbers edit in the cell: Enter or blur saves, Escape cancels. */
function DataTableTextEditor() {
  const { cell, editor, start } = useEditorScope("<DataTableTextEditor>")
  const { label, value, commit, content } = editor
  const { table } = cell.getContext()
  const labels = getLabels(table)
  const type = cell.column.columnDef.meta?.type ?? "text"
  const [editing, setEditing] = React.useState<{
    text: string
    select: boolean
  } | null>(null)
  const done = React.useRef(false)
  const trigger = React.useRef<HTMLButtonElement>(null)
  const link = type === "link" || type === "email"

  const finish = (save: boolean, input: HTMLInputElement, refocus: boolean) => {
    if (done.current) return
    done.current = true
    if (save) commit(parseEditText(type, input.value))
    setEditing(null)
    if (refocus) requestAnimationFrame(() => trigger.current?.focus())
  }

  const edit = (next: { text: string; select: boolean }) =>
    start(() => setEditing(next))

  if (editing) {
    return (
      <input
        autoFocus
        aria-label={label}
        defaultValue={editing.text}
        inputMode={NUMERIC_TYPES.has(type) ? "decimal" : undefined}
        data-slot="data-table-edit-input"
        className="cn-data-table-edit-input"
        onFocus={(event) => {
          done.current = false
          const input = event.currentTarget
          if (editing.select) input.select()
          else input.setSelectionRange(input.value.length, input.value.length)
        }}
        onKeyDown={(event) => {
          if (isImeComposing(event.nativeEvent)) return
          if (event.key === "Enter") {
            event.preventDefault()
            finish(true, event.currentTarget, true)
          }
          if (event.key === "Escape") {
            event.preventDefault()
            finish(false, event.currentTarget, true)
          }
        }}
        onBlur={(event) => finish(true, event.currentTarget, false)}
      />
    )
  }

  const text = formatDataTableValue(type, value, getFormat(cell.column, table))
  return (
    <>
      <button
        ref={trigger}
        type="button"
        data-slot="data-table-edit-trigger"
        onClick={() => edit({ text: getEditText(type, value), select: true })}
        onKeyDown={(event) => {
          if (handleCellKeys(event, cell)) return
          if (event.key === "F2") {
            event.preventDefault()
            edit({ text: getEditText(type, value), select: true })
          }
          // Typing replaces the value, as in a spreadsheet.
          const printable =
            event.key.length === 1 && !event.metaKey && !event.ctrlKey
          if (printable && event.key !== " ") {
            event.preventDefault()
            edit({ text: event.key, select: false })
          }
        }}
        className="cn-data-table-edit-trigger"
      >
        {link ? (
          <span className="cn-data-table-text">{text || "–"}</span>
        ) : (
          content
        )}
      </button>
      {link && text && (
        <a
          href={type === "email" ? `mailto:${text}` : text}
          target={type === "email" ? undefined : "_blank"}
          rel="noreferrer"
          aria-label={labels.openLink(text)}
          className="cn-data-table-edit-link"
        >
          <IconPlaceholder
            lucide="ArrowUpRightIcon"
            tabler="IconArrowUpRight"
            hugeicons="ArrowUpRight01Icon"
            phosphor="ArrowUpRightIcon"
            remixicon="RiArrowRightUpLine"
          />
        </a>
      )}
    </>
  )
}

/**
 * A cell whose editor is a panel, ours or yours: the cell as a button that
 * opens it, through the `edit-cell` command. Until someone does, it's a plain
 * button: a popover in every cell would cost each row that scrolls in.
 */
function DataTableEditorPopover({
  onLeave,
  className,
  children,
  ...props
}: React.ComponentProps<typeof PopoverContent> & {
  /**
   * Runs in place of closing when someone presses outside or Escape, for an
   * editor with something to save first. `close()` closes it.
   */
  onLeave?: () => void
}) {
  const { cell, editor } = useEditorScope("<DataTableEditorPopover>")
  const { label, content, isOpen, open, close } = editor
  const [isMounted, setMounted] = React.useState(false)
  if (isOpen && !isMounted) setMounted(true)
  if (!isMounted && !isOpen) {
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={false}
        data-slot="data-table-edit-trigger"
        onKeyDown={(event) => handleCellKeys(event, cell)}
        onClick={open}
        className="cn-data-table-edit-trigger"
      >
        {content}
      </button>
    )
  }
  return (
    <Popover
      open={isOpen}
      onOpenChange={(next) => (next ? open() : (onLeave ?? close)())}
    >
      <PopoverTrigger
        render={<button type="button" />}
        data-slot="data-table-edit-trigger"
        onKeyDown={(event) => handleCellKeys(event, cell)}
        className="cn-data-table-edit-trigger"
      >
        {content}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={getLabels(cell.getContext().table).editOf(label)}
        className={cn("cn-data-table-panel cn-data-table-picker", className)}
        {...props}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}

function isOptionValue(value: unknown): value is string | number | boolean {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
}

/** Statuses and people pick one option; tags toggle several. */
function DataTableOptionEditor() {
  return (
    <DataTableEditorPopover>
      <DataTableOptionPicker />
    </DataTableEditorPopover>
  )
}

/** The list itself, new each time it opens. */
function DataTableOptionPicker() {
  const { cell, editor } = useEditorScope("<DataTableOptionEditor>")
  const { label, value, commit, close } = editor
  const { table } = cell.getContext()
  const labels = getLabels(table)
  const meta = cell.column.columnDef.meta
  const multiple = meta?.type === "tags"
  const picked = Array.isArray(value)
    ? value.map(String)
    : isOptionValue(value) && value !== ""
      ? [String(value)]
      : []
  const options = React.useMemo(() => meta?.options ?? [], [meta?.options])
  const [query, setQuery] = React.useState("")
  const needle = query.trim().toLowerCase()
  const visible = React.useMemo(
    () =>
      needle
        ? options.filter((option) =>
            option.label.toLowerCase().includes(needle)
          )
        : options,
    [needle, options]
  )

  return (
    <>
      {options.length > SEARCHABLE_OPTIONS && (
        <Input
          autoFocus
          value={query}
          placeholder={labels.searchInPlaceholder(label)}
          aria-label={labels.searchIn(label)}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <div
        role="group"
        aria-label={label}
        className="cn-data-table-picker-options flex flex-col overflow-y-auto"
      >
        {visible.map((option) => {
          const selected = picked.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              data-slot="data-table-picker-option"
              onClick={() => {
                if (multiple) {
                  commit(
                    selected
                      ? picked.filter((item) => item !== option.value)
                      : [...picked, option.value]
                  )
                  return
                }
                commit(selected ? null : option.value)
                close()
              }}
              className="cn-data-table-picker-option flex items-center"
            >
              <span className="flex min-w-0 flex-1">
                <DataTableValue
                  type={meta?.type}
                  value={multiple ? [option.value] : option.value}
                  meta={meta}
                  labels={labels}
                  locale={table.options.meta?.locale}
                />
              </span>
              {selected && (
                <IconPlaceholder
                  lucide="CheckIcon"
                  tabler="IconCheck"
                  hugeicons="Tick02Icon"
                  phosphor="CheckIcon"
                  remixicon="RiCheckLine"
                />
              )}
            </button>
          )
        })}
        {visible.length === 0 && (
          <p className="cn-data-table-hint">{labels.noMatches}</p>
        )}
      </div>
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
  const { cell, editor } = useEditorScope("<DataTableDateEditor>")
  const { value, commit, close } = editor
  const { table } = cell.getContext()
  const time = toTimestamp(value)
  const selected = time === null ? undefined : new Date(time)

  return (
    <DataTableEditorPopover>
      <DeferredCalendar
        mode="single"
        autoFocus
        selected={selected}
        defaultMonth={selected ?? new Date(table.options.meta?.now ?? 0)}
        onSelect={(day) => {
          commit(
            toDateCellValue(day, value, getColumnValues(table, cell.column.id))
          )
          close()
        }}
        className="cn-data-table-calendar"
      />
      {selected && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            commit(null)
            close()
          }}
          className="cn-data-table-panel-item"
        >
          {getLabels(table).clearDate}
        </Button>
      )}
    </DataTableEditorPopover>
  )
}

export {
  DataTableCheckboxEditor,
  DataTableDateEditor,
  DataTableEditableCell,
  DataTableEditorContext,
  DataTableEditorPopover,
  DataTableOptionEditor,
  DataTableTextEditor,
  DataTableTypeEditor,
  useCellEditor,
  useEditorScope,
}
