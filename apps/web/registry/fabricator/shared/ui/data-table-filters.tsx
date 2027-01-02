"use client"

// Finding rows in a Data Table: the search over every column, and a column's
// filter with the condition and the value its type calls for.
import * as React from "react"
import { type RowData } from "@tanstack/react-table"
import {
  defaultRangeExtractor,
  type Range,
  useVirtualizer,
} from "@tanstack/react-virtual"
import { cn } from "cn"

import { type DataTableLabels } from "@/registry/bases/__base__/lib/data-table-labels"
import {
  countOptionValues,
  DATA_TABLE_DATE_PRESETS,
  type DataTableFilter,
  type DataTableFilterKind,
  type DataTableOperator,
  formatDataTableValue,
  getDefaultOperator,
  getFilterDays,
  getFilterKind,
  getOperators,
  isFilterActive,
  needsFilterValue,
  readFilter,
  toFilterDay,
} from "@/registry/bases/__base__/lib/data-table-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  DataTableValue,
  getColumnLabel,
} from "@/registry/bases/__base__/ui/data-table-cells"
import {
  type DataTableColumn,
  type DataTableCoreTable,
  type DataTableTable,
  formatCount,
  getFormat,
  getLabels,
  useDataTableColumn,
  useDataTableCore,
  useDataTablePart,
} from "@/registry/bases/__base__/ui/data-table-context"
import { DeferredCalendar } from "@/registry/bases/__base__/ui/deferred-calendar"
import { Input } from "@/registry/bases/__base__/ui/input"
import { InputSearch } from "@/registry/bases/__base__/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

/** Searches every text, status, person, link and tags column at once. */
function DataTableSearch<TData extends RowData>({
  table: ownTable,
  label,
  placeholder,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof InputSearch>,
  "value" | "defaultValue" | "onValueChange"
> & {
  table?: DataTableTable<TData>
  /** Accessible name of the field. Default "Search". */
  label?: string
}) {
  const table = useDataTablePart("DataTableSearch", ownTable)
  const labels = getLabels(table)
  const external = String(table.state.globalFilter ?? "")
  const [query, setQuery] = React.useState(external)
  const [synced, setSynced] = React.useState(external)
  const [, startTransition] = React.useTransition()
  if (external !== synced) {
    setSynced(external)
    setQuery(external)
  }

  return (
    <InputSearch
      aria-label={label ?? labels.search}
      placeholder={
        placeholder ?? (label ? `${label}…` : labels.searchPlaceholder)
      }
      value={query}
      onValueChange={(value) => {
        setQuery(value)
        startTransition(() => table.setGlobalFilter(value))
      }}
      className={cn("cn-data-table-search", className)}
      {...props}
    />
  )
}

/** The condition picker at the top of a filter. */
function DataTableOperatorSelect({
  kind,
  value,
  label,
  labels,
  onValueChange,
}: {
  kind: DataTableFilterKind
  value: DataTableOperator
  label: string
  labels: DataTableLabels
  onValueChange: (operator: DataTableOperator) => void
}) {
  const operators = getOperators(kind).map(({ value, label }) => ({
    value,
    label: labels.operator(value, label),
  }))
  return (
    <Select
      items={operators}
      value={value}
      onValueChange={(next) => {
        const operator = operators.find((option) => option.value === next)
        if (operator) onValueChange(operator.value)
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={labels.condition(label)}
        className="cn-data-table-operator"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {operators.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Searchable once a list is longer than this. */
const SEARCHABLE_OPTIONS = 7

/** A searchable checklist of a column's options, with counts in view. */
function DataTableOptionList<TData extends RowData>({
  column,
  table,
  picked,
  onToggle,
}: {
  column: DataTableColumn<TData>
  table: DataTableCoreTable<TData>
  picked: readonly string[]
  onToggle: (value: string, checked: boolean) => void
}) {
  const meta = column.columnDef.meta
  const labels = getLabels(table)
  const manual = table.options.manualFiltering
  const facetRows = manual ? undefined : column.getFacetedRowModel().rows
  const counts = React.useMemo(
    () =>
      facetRows
        ? countOptionValues(facetRows.map((row) => row.getValue(column.id)))
        : new Map<string, number>(),
    [facetRows, column.id]
  )
  const options = React.useMemo(
    () =>
      meta?.options ??
      [...counts.keys()]
        .sort((a, b) => a.localeCompare(b))
        .map((value) => ({ value, label: value })),
    [meta?.options, counts]
  )
  const pickedValues = React.useMemo(() => new Set(picked), [picked])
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
  const viewport = React.useRef<HTMLDivElement>(null)
  const [focused, setFocused] = React.useState(-1)
  const isWindowed = visible.length > 100
  const getRange = React.useCallback(
    (range: Range) => {
      const indices = new Set(defaultRangeExtractor(range))
      // Native Tab/Shift+Tab can always reach the next checkbox, including
      // entry from the first or last control outside this group.
      for (const index of [
        0,
        range.count - 1,
        focused - 1,
        focused,
        focused + 1,
      ]) {
        if (index >= 0 && index < range.count) indices.add(index)
      }
      return [...indices].sort((a, b) => a - b)
    },
    [focused]
  )
  const getKey = React.useCallback(
    (index: number) => visible[index]?.value ?? index,
    [visible]
  )
  const virtual = useVirtualizer({
    enabled: isWindowed,
    count: visible.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => 36,
    getItemKey: getKey,
    gap: 1,
    overscan: 5,
    initialRect: { height: 256, width: 240 },
    rangeExtractor: getRange,
  })
  React.useLayoutEffect(() => {
    if (viewport.current) viewport.current.scrollTop = 0
  }, [needle])

  function renderOption(option: (typeof visible)[number]) {
    return (
      <label
        key={option.value}
        data-slot="data-table-filter-option"
        className="cn-data-table-option flex items-center"
      >
        <Checkbox
          checked={pickedValues.has(option.value)}
          onCheckedChange={(checked) => onToggle(option.value, checked)}
        />
        <span className="flex min-w-0 flex-1">
          <DataTableValue
            type={meta?.type}
            value={meta?.type === "tags" ? [option.value] : option.value}
            meta={meta}
            labels={labels}
            locale={table.options.meta?.locale}
          />
        </span>
        {!manual && (
          <span className="cn-data-table-option-count">
            {formatCount(table, counts.get(option.value) ?? 0)}
          </span>
        )}
      </label>
    )
  }
  const label = getColumnLabel(column)

  return (
    <div
      data-slot="data-table-option-list"
      className="cn-data-table-option-list flex flex-col"
    >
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
        ref={viewport}
        role="group"
        aria-label={label}
        className="cn-data-table-option-items flex flex-col overflow-y-auto"
      >
        {isWindowed ? (
          <div
            role="list"
            className="relative shrink-0"
            style={{ height: virtual.getTotalSize() }}
          >
            {virtual.getVirtualItems().map((item) => {
              const option = visible[item.index]
              return (
                option && (
                  <div
                    key={item.key}
                    ref={virtual.measureElement}
                    data-index={item.index}
                    role="listitem"
                    aria-posinset={item.index + 1}
                    aria-setsize={visible.length}
                    className="absolute inset-x-0"
                    style={{ top: item.start }}
                    onFocusCapture={() => setFocused(item.index)}
                  >
                    {renderOption(option)}
                  </div>
                )
              )
            })}
          </div>
        ) : (
          visible.map(renderOption)
        )}
        {visible.length === 0 && (
          <p className="cn-data-table-hint">{labels.noMatches}</p>
        )}
      </div>
    </div>
  )
}

function toDay(time: number | null) {
  return time === null ? undefined : new Date(time)
}

const BOOLEAN_FILTERS = ["all", "checked", "unchecked"] as const

/**
 * A column's filter: a condition (contains, ≥, is within the past week, is
 * any of…) and the value it compares with, drawn for the column's type.
 * Changes apply as you go, through the `filter` command.
 */
function DataTableColumnFilter<TData extends RowData>({
  column: ownColumn,
  table: ownTable,
}: {
  /** Unset in a column's menu, where it's that column. */
  column?: DataTableColumn<TData>
  table?: DataTableCoreTable<TData>
}) {
  const table = useDataTableCore("DataTableColumnFilter", ownTable)
  const column = useDataTableColumn(ownColumn)
  const type = column.columnDef.meta?.type
  const kind = type ? getFilterKind(type) : "text"
  const [draft, setDraft] = React.useState<DataTableFilter>(
    () =>
      readFilter(kind, column.getFilterValue()) ?? {
        operator: getDefaultOperator(kind),
      }
  )
  const [, startTransition] = React.useTransition()
  // Cleared from elsewhere, the draft starts over too.
  const applied = column.getFilterValue()
  const [synced, setSynced] = React.useState(applied)
  if (applied !== synced) {
    setSynced(applied)
    if (applied === undefined && isFilterActive(kind, draft))
      setDraft({ operator: getDefaultOperator(kind) })
  }
  if (!type) return null
  const label = getColumnLabel(column)
  const labels = getLabels(table)
  const format = getFormat(column, table)
  const now = table.options.meta?.now ?? 0

  // The draft keeps a condition that has no value yet, which the column's
  // filter state drops until it does.
  const apply = (value: DataTableFilter | undefined) =>
    startTransition(() => {
      table.options.meta?.runCommand("filter", {
        columnId: column.id,
        value,
        source: "menu",
      })
    })
  const update = (next: DataTableFilter) => {
    setDraft(next)
    apply(next)
  }
  const clear = () => {
    setDraft({ operator: getDefaultOperator(kind) })
    apply(undefined)
  }
  const filtered = column.getIsFiltered()
  const changeOperator = (operator: DataTableOperator) =>
    update({
      operator,
      ...(needsFilterValue(operator) && operator !== "within"
        ? {
            value: draft.operator === "within" ? undefined : draft.value,
            day: draft.operator === "within" ? undefined : draft.day,
          }
        : {}),
      ...(operator === "between" && draft.to !== undefined
        ? { to: draft.to, toDay: draft.toDay }
        : {}),
      ...(operator === "within" && draft.preset
        ? { preset: draft.preset }
        : {}),
    })

  let editor: React.ReactNode = null
  // A checkbox has three answers, so they're the filter itself.
  if (kind === "boolean") {
    editor = (
      <ToggleGroup
        variant="outline"
        size="sm"
        aria-label={labels.filterColumn(label)}
        value={[filtered ? draft.operator : "all"]}
        onValueChange={([next]) => {
          if (next === "all") clear()
          if (next === "checked" || next === "unchecked") {
            update({ operator: next })
          }
        }}
        className="w-full"
      >
        {BOOLEAN_FILTERS.map((option) => (
          <ToggleGroupItem key={option} value={option} className="flex-1">
            {labels[option]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    )
  } else if (needsFilterValue(draft.operator)) {
    if (kind === "text") {
      editor = (
        <Input
          autoFocus
          value={typeof draft.value === "string" ? draft.value : ""}
          placeholder={labels.typeValue}
          aria-label={labels.value(label)}
          onChange={(event) => update({ ...draft, value: event.target.value })}
        />
      )
    }
    if (kind === "number") {
      // Percentages are stored as fractions and typed as whole percents.
      const scale = type === "percent" ? 100 : 1
      const toInput = (value: unknown) =>
        typeof value === "number" ? Math.round(value * scale * 100) / 100 : null
      const parse = (value: number | null) =>
        value === null ? undefined : value / scale
      const bounds = table.options.manualFiltering
        ? undefined
        : column.getFacetedMinMaxValues()
      const between = draft.operator === "between"
      editor = (
        <div className="cn-data-table-filter-number flex flex-col">
          <div className="cn-data-table-filter-inputs flex items-center">
            <Input
              type="number"
              steppers="none"
              autoFocus
              value={toInput(draft.value)}
              placeholder={between ? labels.from : labels.enterValue}
              aria-label={between ? labels.fromOf(label) : labels.value(label)}
              onValueChange={(next) => update({ ...draft, value: parse(next) })}
            />
            {between && (
              <>
                <span aria-hidden className="cn-data-table-hint">
                  {labels.and}
                </span>
                <Input
                  type="number"
                  steppers="none"
                  value={toInput(draft.to)}
                  placeholder={labels.to}
                  aria-label={labels.toOf(label)}
                  onValueChange={(next) =>
                    update({ ...draft, to: parse(next) })
                  }
                />
              </>
            )}
          </div>
          {bounds && (
            <p className="cn-data-table-hint">
              {labels.inView(
                formatDataTableValue(type, bounds[0], format),
                formatDataTableValue(type, bounds[1], format)
              )}
            </p>
          )}
        </div>
      )
    }
    if (kind === "date") {
      const days = getFilterDays(draft)
      if (draft.operator === "within") {
        editor = (
          <div
            role="group"
            aria-label={labels.range(label)}
            className="cn-data-table-presets grid grid-cols-2"
          >
            {DATA_TABLE_DATE_PRESETS.map((preset) => {
              const active = draft.preset === preset.value
              return (
                <Button
                  key={preset.value}
                  variant={active ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={active}
                  onClick={() => update({ ...draft, preset: preset.value })}
                  className="cn-data-table-preset"
                >
                  {labels.preset(preset.value, preset.label)}
                </Button>
              )
            })}
          </div>
        )
      } else if (draft.operator === "between") {
        editor = (
          <DeferredCalendar
            mode="range"
            numberOfMonths={1}
            selected={{ from: toDay(days.from), to: toDay(days.to) }}
            defaultMonth={toDay(days.from) ?? new Date(now)}
            onSelect={(range) =>
              update({
                ...draft,
                ...toFilterDay(range?.from),
                ...toFilterDay(range?.to, "to"),
              })
            }
            className="cn-data-table-calendar"
          />
        )
      } else {
        editor = (
          <DeferredCalendar
            mode="single"
            selected={toDay(days.from)}
            defaultMonth={toDay(days.from) ?? new Date(now)}
            onSelect={(day) => update({ ...draft, ...toFilterDay(day) })}
            className="cn-data-table-calendar"
          />
        )
      }
    }
    if (kind === "option" || kind === "multi") {
      const picked = Array.isArray(draft.value) ? draft.value : []
      editor = (
        <DataTableOptionList
          column={column}
          table={table}
          picked={picked}
          onToggle={(value, checked) =>
            update({
              ...draft,
              value: checked
                ? [...picked, value]
                : picked.filter((item) => item !== value),
            })
          }
        />
      )
    }
  }

  return (
    <div
      data-slot="data-table-filter"
      className="cn-data-table-filter flex flex-col"
    >
      <div className="cn-data-table-filter-head flex items-center">
        <span className="cn-data-table-section-label">{labels.filter}</span>
        {kind !== "boolean" && (
          <DataTableOperatorSelect
            kind={kind}
            value={draft.operator}
            label={label}
            labels={labels}
            onValueChange={changeOperator}
          />
        )}
      </div>
      {editor}
    </div>
  )
}

export { DataTableColumnFilter, DataTableSearch, SEARCHABLE_OPTIONS }
