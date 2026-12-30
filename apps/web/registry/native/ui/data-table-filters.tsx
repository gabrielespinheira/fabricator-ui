// Finding rows in a Data Table: the search over every column, a column's
// filter as rows of its sheet, the field a text or a number types into, and
// the filters that are on, as chips over the header.
import * as React from "react"
import {
  ListFilterIcon,
  SearchIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { Pressable, ScrollView, View } from "react-native"

import { CONTROL_LABELS } from "@/registry/fabricator/shared/lib/control-labels"
import {
  DATA_TABLE_DATE_PRESETS,
  type DataTableFilter,
  type DataTableOperator,
  formatDataTableValue,
  getDefaultOperator,
  getFilterDays,
  getFilterKind,
  getOperators,
  isFilterActive,
  needsFilterValue,
  readFilter,
} from "@/registry/fabricator/shared/lib/data-table-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  type ControlMenuGroup,
  type ControlMenuItem,
} from "@/registry/native/lib/control-sheet"
import { useDataTableIconSizes } from "@/registry/native/lib/data-table-frame"
import { Button } from "@/registry/native/ui/button"
import { getColumnLabel } from "@/registry/native/ui/data-table-cells"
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
} from "@/registry/native/ui/data-table-context"
import { Input } from "@/registry/native/ui/input"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** A list of options longer than this can be searched, on the website. */
const SEARCHABLE_OPTIONS = 7

/** Searches every text, status, person, link and tags column at once. */
function DataTableSearch<TData extends RowData>({
  table: ownTable,
  label,
  placeholder,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChangeText"
> & {
  table?: DataTableTable<TData>
  /** Accessible name of the field. Default "Search". */
  label?: string
}) {
  const table = useDataTablePart("DataTableSearch", ownTable)
  const labels = getLabels(table)
  const name = label ?? labels.search
  return (
    <Input
      data-slot="data-table-search"
      className={cn("cn-data-table-search", className)}
      accessibilityLabel={name}
      placeholder={placeholder ?? name}
      startAddon={<SearchIcon />}
      returnKeyType="search"
      autoCorrect={false}
      clearButtonMode="while-editing"
      value={String(table.state.globalFilter ?? "")}
      onChangeText={(value) => table.setGlobalFilter(value)}
      {...props}
    />
  )
}

// MARK: Reading a filter

function getColumnKind<TData extends RowData>(column: DataTableColumn<TData>) {
  return getFilterKind(column.columnDef.meta?.type ?? "text")
}

/** Whether a column's filter is typed: a text's and a number's are. */
function isTypedFilter<TData extends RowData>(column: DataTableColumn<TData>) {
  const kind = getColumnKind(column)
  const hasOptions = column.columnDef.meta?.options !== undefined
  return (
    kind === "text" ||
    kind === "number" ||
    ((kind === "option" || kind === "multi") && !hasOptions)
  )
}

/** Percentages are stored as fractions and typed as whole percents. */
function getScale<TData extends RowData>(column: DataTableColumn<TData>) {
  return column.columnDef.meta?.type === "percent" ? 100 : 1
}

function getOptionLabel<TData extends RowData>(
  column: DataTableColumn<TData>,
  value: string
) {
  return (
    column.columnDef.meta?.options?.find((option) => option.value === value)
      ?.label ?? value
  )
}

/** "Stage is any of Won, Lost": a filter as one line for its chip. */
function describeFilter<TData extends RowData>(
  column: DataTableColumn<TData>,
  table: DataTableCoreTable<TData>
) {
  const labels = getLabels(table)
  const kind = getColumnKind(column)
  const filter = readFilter(kind, column.getFilterValue())
  if (!filter) return null
  const operator = labels.operator(
    filter.operator,
    getOperators(kind).find((entry) => entry.value === filter.operator)
      ?.label ?? filter.operator
  )
  const format = getFormat(column, table)
  const toText = (value: unknown) =>
    kind === "number"
      ? formatDataTableValue(
          column.columnDef.meta?.type ?? "number",
          value,
          format
        )
      : String(value)
  let value = ""
  if (filter.operator === "within") {
    const preset = DATA_TABLE_DATE_PRESETS.find(
      (entry) => entry.value === filter.preset
    )
    value = preset ? labels.preset(preset.value, preset.label) : ""
  } else if (kind === "date") {
    const { from, to } = getFilterDays(filter)
    value = [from, filter.operator === "between" ? to : null]
      .filter((day) => day !== null)
      .map((day) =>
        formatDataTableValue("date", day, { locale: format.locale })
      )
      .join(" – ")
  } else if (Array.isArray(filter.value))
    value = filter.value.map((item) => getOptionLabel(column, item)).join(", ")
  else if (filter.value !== undefined)
    value = [filter.value, filter.operator === "between" ? filter.to : null]
      .filter((item) => item != null)
      .map(toText)
      .join(" – ")
  return { label: getColumnLabel(column), operator, value }
}

function changeFilter<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  column: DataTableColumn<TData>,
  value: DataTableFilter | undefined
) {
  table.options.meta?.runCommand("filter", {
    columnId: column.id,
    value,
    source: "menu",
  })
}

// MARK: In a column's sheet

/**
 * The filter a column's type offers, as rows of its sheet: its options, a
 * range of days, checked or not. A text's and a number's lead to a field,
 * which `onType` opens.
 */
function getFilterGroup<TData extends RowData>(
  column: DataTableColumn<TData>,
  table: DataTableCoreTable<TData>,
  onType: (() => void) | undefined
): ControlMenuGroup {
  const labels = getLabels(table)
  const kind = getColumnKind(column)
  const filter = readFilter(kind, column.getFilterValue())
  const options = column.columnDef.meta?.options ?? []
  const change = (value: DataTableFilter | undefined) =>
    changeFilter(table, column, value)
  if (isTypedFilter(column))
    return {
      id: "filter",
      items: onType
        ? [
            {
              id: "filter",
              label: `${labels.filter}…`,
              icon: <ListFilterIcon />,
              onSelect: onType,
            },
          ]
        : [],
    }
  if (kind === "boolean")
    return {
      id: "filter",
      label: labels.filter,
      items: (["checked", "unchecked"] as const).map((operator) => ({
        type: "check",
        id: operator,
        label: labels[operator],
        isChecked: filter?.operator === operator,
        onSelect: () =>
          change(filter?.operator === operator ? undefined : { operator }),
      })),
    }
  const chosen = Array.isArray(filter?.value) ? filter.value : []
  const items: ControlMenuItem[] =
    kind === "date"
      ? DATA_TABLE_DATE_PRESETS.map((preset) => ({
          type: "check",
          id: preset.value,
          label: labels.preset(preset.value, preset.label),
          isChecked: filter?.preset === preset.value,
          onSelect: () =>
            change(
              filter?.preset === preset.value
                ? undefined
                : { operator: "within", preset: preset.value }
            ),
        }))
      : options.map((option) => ({
          type: "check",
          id: option.value,
          label: option.label,
          isChecked: chosen.includes(option.value),
          staysOpen: true,
          onSelect: () => {
            const value = chosen.includes(option.value)
              ? chosen.filter((item) => item !== option.value)
              : [...chosen, option.value]
            const operator = kind === "multi" ? "hasAny" : "anyOf"
            change(value.length > 0 ? { operator, value } : undefined)
          },
        }))
  return {
    id: "filter",
    items: [
      {
        type: "submenu",
        id: "filter",
        label:
          chosen.length > 0
            ? `${labels.filter} · ${formatCount(table, chosen.length)}`
            : labels.filter,
        icon: <ListFilterIcon />,
        groups: [{ id: "values", items }],
      },
    ],
  }
}

// MARK: Typing one

/**
 * The filter a text or number column takes by typing: its condition as a
 * row of choices, then the value. Statuses, people, tags, dates and
 * checkboxes filter from the column's sheet.
 */
function DataTableColumnFilter<TData extends RowData>({
  column: ownColumn,
  table: ownTable,
  autoFocus,
}: {
  /** Unset in a column's menu, where it's that column. */
  column?: DataTableColumn<TData>
  table?: DataTableCoreTable<TData>
  autoFocus?: boolean
}) {
  const table = useDataTableCore("DataTableColumnFilter", ownTable)
  const column = useDataTableColumn(ownColumn)
  const labels = getLabels(table)
  const kind = getColumnKind(column)
  const scale = getScale(column)
  const filter = readFilter(kind, column.getFilterValue())
  const operators = getOperators(kind).filter(
    ({ value }) => value !== "between" && value !== "within"
  )
  const [operator, setOperator] = React.useState(
    filter?.operator ?? getDefaultOperator(kind)
  )
  const [draft, setDraft] = React.useState(() => {
    const value = filter?.value
    if (value === undefined) return ""
    return String(
      typeof value === "number" ? Math.round(value * scale * 100) / 100 : value
    )
  })
  const label = getColumnLabel(column)
  const change = (value: DataTableFilter | undefined) =>
    changeFilter(table, column, value)
  function apply(next: DataTableOperator, text: string) {
    if (!needsFilterValue(next)) return change({ operator: next })
    const trimmed = text.trim()
    if (!trimmed) return change(undefined)
    if (kind !== "number") return change({ operator: next, value: trimmed })
    const value = Number(trimmed.replace(",", "."))
    if (Number.isFinite(value)) change({ operator: next, value: value / scale })
  }
  return (
    <View data-slot="data-table-filter" className="cn-data-table-filter">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-(--density-4)"
      >
        {operators.map((entry) => (
          <Button
            key={entry.value}
            data-slot="data-table-filter-operator"
            size="xs"
            variant={entry.value === operator ? "secondary" : "ghost"}
            accessibilityState={{ selected: entry.value === operator }}
            onPress={() => {
              setOperator(entry.value)
              apply(entry.value, draft)
            }}
          >
            {labels.operator(entry.value, entry.label)}
          </Button>
        ))}
      </ScrollView>
      {needsFilterValue(operator) ? (
        <Input
          data-slot="data-table-filter-input"
          className="cn-data-table-filter-inputs"
          accessibilityLabel={labels.value(label)}
          placeholder={labels.filterPlaceholder(label, kind)}
          autoFocus={autoFocus}
          autoCorrect={false}
          keyboardType={kind === "number" ? "decimal-pad" : "default"}
          returnKeyType="done"
          value={draft}
          onChangeText={(text) => {
            setDraft(text)
            apply(operator, text)
          }}
        />
      ) : null}
    </View>
  )
}

// MARK: The filters that are on

/** Each filter as a chip that edits or removes it, and the field one types in. */
function DataTableFilterBar<TData extends RowData>({
  table,
  typing,
  onTypingChange,
  onOpen,
}: {
  table: DataTableTable<TData>
  /** The column whose filter is being typed. */
  typing: string | null
  onTypingChange: (columnId: string | null) => void
  /** Opens a column's sheet. */
  onOpen: (columnId: string) => void
}) {
  const labels = getLabels(table)
  const sizes = useDataTableIconSizes()
  const typed = typing === null ? undefined : table.getColumn(typing)
  const filtered = table
    .getAllLeafColumns()
    .filter((column) =>
      isFilterActive(getColumnKind(column), column.getFilterValue())
    )
  if (filtered.length === 0 && !typed) return null
  return (
    <View data-slot="data-table-filters" className="cn-data-table-filters">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-(--density-6) px-(--density-8)"
      >
        {filtered.map((column) => {
          const summary = describeFilter(column, table)
          if (!summary) return null
          const canEdit = table.canRunCommand("filter", { column })
          return (
            <View
              key={column.id}
              data-slot="data-table-filter-chip"
              className="cn-data-table-filter-chip flex-row items-center"
            >
              <Pressable
                role="button"
                disabled={!canEdit}
                accessibilityLabel={labels.activeFilter(
                  summary.label,
                  summary.operator,
                  summary.value
                )}
                accessibilityHint={canEdit ? labels.editFilter : undefined}
                className="cn-data-table-filter-chip-body flex-row items-center"
                onPress={() => {
                  if (isTypedFilter(column)) onTypingChange(column.id)
                  else onOpen(column.id)
                }}
              >
                <Text className="cn-data-table-filter-chip-label">
                  {summary.label}
                </Text>
                <Text className="cn-data-table-filter-chip-operator">
                  {summary.operator.toLowerCase()}
                </Text>
                <Text
                  numberOfLines={1}
                  className="cn-data-table-filter-chip-value"
                >
                  {summary.value}
                </Text>
              </Pressable>
              <Pressable
                role="button"
                hitSlop={8}
                disabled={!canEdit}
                accessibilityLabel={labels.removeFilter(summary.label)}
                className="cn-data-table-filter-chip-remove items-center justify-center"
                onPress={() => {
                  changeFilter(table, column, undefined)
                  if (typing === column.id) onTypingChange(null)
                }}
              >
                <TextStyle className="cn-data-table-filter-chip-icon">
                  <XIcon size={sizes.small} />
                </TextStyle>
              </Pressable>
            </View>
          )
        })}
      </ScrollView>
      {typed ? (
        <View className="cn-data-table-filter-editor flex-row items-start">
          <View className="min-w-0 flex-1">
            <DataTableColumnFilter
              key={typed.id}
              column={typed}
              table={table}
              autoFocus
            />
          </View>
          <DataTableFilterDone onPress={() => onTypingChange(null)} />
        </View>
      ) : null}
    </View>
  )
}

function DataTableFilterDone({ onPress }: { onPress: () => void }) {
  const { done } = useLabels(CONTROL_LABELS)
  return (
    <Button size="sm" variant="ghost" onPress={onPress}>
      {done}
    </Button>
  )
}

export {
  DataTableColumnFilter,
  DataTableFilterBar,
  DataTableSearch,
  describeFilter,
  getFilterGroup,
  SEARCHABLE_OPTIONS,
}
