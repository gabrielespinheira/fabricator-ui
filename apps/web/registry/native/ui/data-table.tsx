import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeOffIcon,
  IconProvider,
  ListFilterIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { useEffectEvent as useLatestCallback } from "@rn-primitives/hooks"
import {
  type Cell,
  type Column,
  type Header,
  type Row,
  type RowData,
  type Table,
} from "@tanstack/react-table"
import { cn } from "cn"
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
  VirtualizedList,
} from "react-native"
import { ScopedVariables, useCSSVariable } from "uniwind"

import {
  createDataTableColumnHelper,
  type DataTableFeatures,
  type DataTableInstance,
  useDataTable,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  DATA_TABLE_AGGREGATE_LABELS,
  DATA_TABLE_DATE_PRESETS,
  type DataTableAggregate,
  type DataTableOperator,
  formatDataTableAggregate,
  getAggregateOptions,
  getAggregateValue,
  getColumnShares,
  getDefaultOperator,
  getEditText,
  getFilterKind,
  getOperators,
  getPageRowRange,
  getSortAnnouncement,
  isFilterActive,
  needsFilterValue,
  parseEditText,
  readFilter,
  shouldLoadMore,
} from "@/registry/fabricator/shared/lib/data-table-model"
import {
  type ControlMenuGroup,
  ControlSheet,
} from "@/registry/native/lib/control-sheet"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import {
  DataTableCheckbox,
  DataTableTypeIcon,
} from "@/registry/native/ui/data-table-cells"
import { DensityScope } from "@/registry/native/ui/density"
import { Input } from "@/registry/native/ui/input"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"

// The website's Data Table for touch. The header names each column with its
// type's icon; a tap opens the column's sheet (sort, filter, hide) and the
// sliders at its end the view's (lines, stripes, numbers, totals, density,
// columns). Pinned columns (selection, the record's name, actions) hold
// their edge while the rest scroll sideways: they ride the scroll offset on
// the native driver, so no frame waits on JavaScript. Cells edit in place;
// statuses, people and tags edit from a sheet of their options.

type DataTableView = {
  size?: "sm" | "default" | "lg"
  lines: "rows" | "grid"
  striped: boolean
  footer: boolean
  numbered: boolean
}
const defaults: DataTableView = {
  lines: "rows",
  striped: false,
  footer: true,
  numbered: false,
}
const densities = { sm: "compact", default: "default", lg: "spacious" } as const
const TableContext = React.createContext({
  view: defaults,
  changeView: (_patch: Partial<DataTableView>) => {},
  variant: "card" as "card" | "flat",
})
// Set inside DataTableContent, so a selection bar there floats over the rows
// (and over the totals, when they show).
const ContentContext = React.createContext<{ hasFooter: boolean } | null>(null)
type ColumnOf<TData extends RowData> = Column<DataTableFeatures, TData, unknown>
type ViewProps = React.ComponentProps<typeof View>

function DataTable({
  variant = "card",
  view,
  defaultView,
  onViewChange,
  className,
  children,
  ...props
}: ViewProps & {
  variant?: "card" | "flat"
  view?: Partial<DataTableView>
  defaultView?: Partial<DataTableView>
  onViewChange?: (view: DataTableView) => void
}) {
  const [local, setLocal] = React.useState({ ...defaults, ...defaultView })
  const context = React.useMemo(() => {
    const current = { ...local, ...view }
    function changeView(patch: Partial<DataTableView>) {
      const next = { ...current, ...patch }
      setLocal(next)
      onViewChange?.(next)
    }
    return { view: current, changeView, variant }
  }, [local, view, onViewChange, variant])
  const { size } = context.view
  return (
    <TableContext.Provider value={context}>
      <DensityScope density={size && densities[size]}>
        <View
          data-slot="data-table"
          data-variant={variant}
          className={cn("cn-data-table min-w-0", className)}
          {...props}
        >
          {children}
        </View>
      </DensityScope>
    </TableContext.Provider>
  )
}

function DataTableToolbar({ className, ...props }: ViewProps) {
  return (
    <View
      data-slot="data-table-toolbar"
      className={cn(
        "cn-data-table-toolbar flex-row flex-wrap items-center",
        className
      )}
      {...props}
    />
  )
}

function DataTableSearch<TData extends RowData>({
  table,
  label = "Search",
  placeholder = label,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChangeText"
> & {
  table: DataTableInstance<TData>
  label?: string
}) {
  return (
    <Input
      data-slot="data-table-search"
      className={cn("cn-data-table-search", className)}
      accessibilityLabel={label}
      placeholder={placeholder}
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

function getLabel<TData extends RowData>(column: ColumnOf<TData>) {
  const { meta, header } = column.columnDef
  return meta?.label ?? (typeof header === "string" ? header : column.id)
}

function useIconSizes() {
  const [icon16, icon14] = useCSSVariable([
    "--density-icon-16",
    "--density-icon-14",
  ])
  return { icon: parseNumber(icon16, 16), small: parseNumber(icon14, 14) }
}

// MARK: Filters

function getOptionLabel<TData extends RowData>(
  column: ColumnOf<TData>,
  value: string
) {
  return (
    column.columnDef.meta?.options?.find((option) => option.value === value)
      ?.label ?? value
  )
}

/** "Stage is any of Won, Lost": a filter as one line for its chip. */
function describeFilter<TData extends RowData>(column: ColumnOf<TData>) {
  const type = column.columnDef.meta?.type ?? "text"
  const kind = getFilterKind(type)
  const filter = readFilter(kind, column.getFilterValue())
  if (!filter) return null
  const operator =
    getOperators(kind).find((entry) => entry.value === filter.operator)
      ?.label ?? filter.operator
  let value = ""
  if (filter.operator === "within")
    value =
      DATA_TABLE_DATE_PRESETS.find((entry) => entry.value === filter.preset)
        ?.label ?? ""
  else if (Array.isArray(filter.value))
    value = filter.value.map((item) => getOptionLabel(column, item)).join(", ")
  else if (filter.value !== undefined) value = String(filter.value)
  return { label: getLabel(column), operator, value }
}

/**
 * The filter a text or number column takes by typing: its condition as a
 * row of choices, then the value. Statuses, people, tags, dates and
 * checkboxes filter from the column's sheet.
 */
function DataTableColumnFilter<TData extends RowData>({
  column,
  autoFocus,
}: {
  column: ColumnOf<TData>
  table: Table<DataTableFeatures, TData>
  autoFocus?: boolean
}) {
  const type = column.columnDef.meta?.type ?? "text"
  const kind = getFilterKind(type)
  const filter = readFilter(kind, column.getFilterValue())
  const operators = getOperators(kind).filter(
    ({ value }) => value !== "between" && value !== "within"
  )
  const operator = filter?.operator ?? getDefaultOperator(kind)
  const [draft, setDraft] = React.useState(
    filter?.value === undefined ? "" : String(filter.value)
  )
  const label = getLabel(column)
  function apply(nextOperator: DataTableOperator, text: string) {
    if (!needsFilterValue(nextOperator)) {
      column.setFilterValue({ operator: nextOperator })
      return
    }
    const trimmed = text.trim()
    if (!trimmed) {
      column.setFilterValue(undefined)
      return
    }
    const value = kind === "number" ? Number(trimmed) : trimmed
    if (kind === "number" && !Number.isFinite(value)) return
    column.setFilterValue({ operator: nextOperator, value })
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
            onPress={() => apply(entry.value, draft)}
          >
            {entry.label}
          </Button>
        ))}
      </ScrollView>
      {needsFilterValue(operator) ? (
        <Input
          data-slot="data-table-filter-input"
          className="cn-data-table-filter-inputs"
          accessibilityLabel={`Filter ${label}`}
          placeholder={kind === "number" ? "Value" : `Filter ${label}…`}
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

function toggleListValue(list: readonly string[], value: string) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value]
}

/** The column sheet's groups: sort, the filter its type offers, and hide. */
function getColumnGroups<TData extends RowData>(
  column: ColumnOf<TData>,
  onTypeFilter: () => void
): ControlMenuGroup[] {
  const type = column.columnDef.meta?.type ?? "text"
  const kind = getFilterKind(type)
  const filter = readFilter(kind, column.getFilterValue())
  const sorted = column.getIsSorted()
  const groups: ControlMenuGroup[] = []
  if (column.getCanSort())
    groups.push({
      id: "sort",
      items: [
        {
          type: "check",
          id: "asc",
          label: "Sort ascending",
          icon: <ArrowUpIcon />,
          isChecked: sorted === "asc",
          onSelect: () =>
            sorted === "asc"
              ? column.clearSorting()
              : column.toggleSorting(false),
        },
        {
          type: "check",
          id: "desc",
          label: "Sort descending",
          icon: <ArrowDownIcon />,
          isChecked: sorted === "desc",
          onSelect: () =>
            sorted === "desc"
              ? column.clearSorting()
              : column.toggleSorting(true),
        },
      ],
    })
  if (column.getCanFilter()) {
    const options = column.columnDef.meta?.options
    const items: ControlMenuGroup["items"][number][] = []
    if ((kind === "option" || kind === "multi") && options) {
      const operator = kind === "multi" ? "hasAny" : "anyOf"
      const chosen = Array.isArray(filter?.value) ? filter.value : []
      items.push({
        type: "submenu",
        id: "filter",
        label: chosen.length ? `Filter · ${chosen.length}` : "Filter",
        icon: <ListFilterIcon />,
        groups: [
          {
            id: "options",
            items: options.map((option) => ({
              type: "check" as const,
              id: option.value,
              label: option.label,
              isChecked: chosen.includes(option.value),
              staysOpen: true,
              onSelect: () => {
                const next = toggleListValue(chosen, option.value)
                column.setFilterValue(
                  next.length ? { operator, value: next } : undefined
                )
              },
            })),
          },
        ],
      })
    } else if (kind === "boolean") {
      items.push(
        ...(["checked", "unchecked"] as const).map((operator) => ({
          type: "check" as const,
          id: operator,
          label: operator === "checked" ? "Only checked" : "Only unchecked",
          icon: <ListFilterIcon />,
          isChecked: filter?.operator === operator,
          onSelect: () =>
            column.setFilterValue(
              filter?.operator === operator ? undefined : { operator }
            ),
        }))
      )
    } else if (kind === "date") {
      items.push({
        type: "submenu",
        id: "filter",
        label: "Filter",
        icon: <ListFilterIcon />,
        groups: [
          {
            id: "presets",
            items: DATA_TABLE_DATE_PRESETS.map((preset) => ({
              type: "check" as const,
              id: preset.value,
              label: preset.label,
              isChecked: filter?.preset === preset.value,
              onSelect: () =>
                column.setFilterValue(
                  filter?.preset === preset.value
                    ? undefined
                    : { operator: "within", preset: preset.value }
                ),
            })),
          },
        ],
      })
    } else {
      items.push({
        id: "filter",
        label: "Filter…",
        icon: <ListFilterIcon />,
        onSelect: onTypeFilter,
      })
    }
    if (column.getIsFiltered())
      items.push({
        id: "clear-filter",
        label: "Clear filter",
        icon: <XIcon />,
        onSelect: () => column.setFilterValue(undefined),
      })
    groups.push({ id: "filter", items })
  }
  if (column.getCanHide())
    groups.push({
      id: "column",
      items: [
        {
          id: "hide",
          label: "Hide column",
          icon: <EyeOffIcon />,
          onSelect: () => column.toggleVisibility(false),
        },
      ],
    })
  return groups
}

// MARK: Header

function DataTableColumnHeader<TData extends RowData>({
  header,
  table,
  onPress,
}: {
  header: Header<DataTableFeatures, TData, unknown>
  table: DataTableInstance<TData>
  /** Opens the column's sheet; without it, a tap sorts. */
  onPress?: () => void
}) {
  const { column } = header
  const sizes = useIconSizes()
  const sorted = column.getIsSorted()
  const sortIndex = table.state.sorting.length > 1 ? column.getSortIndex() : -1
  if (column.columnDef.meta?.kind) return <table.FlexRender header={header} />
  const label = getLabel(column)
  const type = column.columnDef.meta?.type
  const align = column.columnDef.meta?.align
  return (
    <View
      data-slot="data-table-head-content"
      className="cn-data-table-head-content min-w-0 flex-row items-center"
    >
      <Pressable
        data-slot="data-table-sort"
        data-direction={sorted || undefined}
        role="button"
        accessibilityLabel={label}
        accessibilityValue={{
          text: [
            sorted ? (sorted === "asc" ? "ascending" : "descending") : "",
            column.getIsFiltered() ? "filtered" : "",
          ]
            .filter(Boolean)
            .join(", "),
        }}
        accessibilityHint={
          onPress ? "Opens sort and filter options" : "Sorts the column"
        }
        onPress={() => {
          if (onPress) onPress()
          else if (column.getCanSort()) column.toggleSorting()
        }}
        className={cn(
          "cn-data-table-sort flex-row items-center",
          align === "end" && "justify-end",
          align === "center" && "justify-center"
        )}
      >
        <TextStyle className="cn-data-table-sort-icon">
          <IconProvider size={sizes.small}>
            {sorted ? (
              <View className="cn-data-table-sort-arrow">
                {sorted === "asc" ? <ArrowUpIcon /> : <ArrowDownIcon />}
              </View>
            ) : (
              <DataTableTypeIcon type={type} size={sizes.small} />
            )}
          </IconProvider>
        </TextStyle>
        <Text
          numberOfLines={1}
          data-active={Boolean(sorted) || column.getIsFiltered()}
          className="cn-data-table-sort-label"
        >
          {label}
        </Text>
        {sortIndex >= 0 ? (
          <Text className="cn-data-table-sort-index">{sortIndex + 1}</Text>
        ) : null}
        {column.getIsFiltered() ? (
          <View
            aria-hidden
            data-slot="data-table-filter-dot"
            className="cn-data-table-filter-dot"
          />
        ) : null}
      </Pressable>
    </View>
  )
}

function createDataTableSelectColumn<TData extends RowData>() {
  return createDataTableColumnHelper<TData>().display({
    id: "select",
    size: 44,
    meta: { kind: "select" },
    header: ({ table }) => (
      <DataTableCheckbox
        accessibilityLabel="Select all rows"
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
      />
    ),
    cell: ({ row }) => (
      <DataTableCheckbox
        accessibilityLabel={`Select row ${row.index + 1}`}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(checked) => row.toggleSelected(checked)}
      />
    ),
  })
}

// MARK: Selection bar

function DataTableSelectionBar<TData extends RowData>({
  table,
  className,
  children,
  ...props
}: ViewProps & { table: DataTableInstance<TData> }) {
  const content = React.useContext(ContentContext)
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
  const sizes = useIconSizes()
  const presence = React.useRef(new Animated.Value(0)).current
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
  return (
    <Animated.View
      data-slot="data-table-selection-bar"
      data-state={isOpen ? "open" : "closed"}
      data-position={
        content ? (content.hasFooter ? "above-footer" : "floating") : "inline"
      }
      pointerEvents={isOpen ? "box-none" : "none"}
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
            accessibilityLabel="Selected rows"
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
              {shownCount} selected
            </Text>
            <ScopedVariables variables={inverted ?? {}}>
              <View className="cn-data-table-selection-actions flex-row items-center">
                {children}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  accessibilityLabel="Clear selection"
                  onPress={() => table.resetRowSelection(true)}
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

// MARK: Cells

function EditableCell<TData extends RowData>({
  cell,
  table,
  isEditing,
  onEdit,
  onDone,
  onLongPress,
}: {
  cell: Cell<DataTableFeatures, TData, unknown>
  table: DataTableInstance<TData>
  isEditing: boolean
  onEdit: () => void
  onDone: () => void
  /** The row's hold, which starts a selection, from inside the cell too. */
  onLongPress?: () => void
}) {
  const meta = cell.column.columnDef.meta
  const type = meta?.type ?? "text"
  const edit = table.options.meta?.editCell
  const value = cell.getValue()
  const [draft, setDraft] = React.useState("")
  React.useEffect(() => {
    if (isEditing) setDraft(getEditText(type, value))
    // Only when an edit starts: the draft is the person's from then on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing])
  if (!meta?.editable || !edit) return <table.FlexRender cell={cell} />
  const save = (next: unknown) => edit(cell.row.id, cell.column.id, next)
  if (type === "boolean")
    return (
      <DataTableCheckbox
        accessibilityLabel={getLabel(cell.column)}
        checked={Boolean(value)}
        onCheckedChange={save}
      />
    )
  if (isEditing && !meta.options) {
    const parsed = parseEditText(type, draft)
    const isInvalid = parsed === null && draft.trim() !== ""
    function commit() {
      if (!isInvalid) save(parsed)
      onDone()
    }
    return (
      <Input
        data-slot="data-table-edit-input"
        data-align={meta.align ?? "start"}
        className="cn-data-table-edit-input"
        autoFocus
        selectTextOnFocus
        accessibilityLabel={getLabel(cell.column)}
        aria-invalid={isInvalid}
        keyboardType={
          type === "number" ||
          type === "currency" ||
          type === "percent" ||
          type === "progress"
            ? "decimal-pad"
            : type === "email"
              ? "email-address"
              : type === "link"
                ? "url"
                : "default"
        }
        autoCapitalize={type === "text" ? "sentences" : "none"}
        returnKeyType="done"
        value={draft}
        onChangeText={setDraft}
        onBlur={commit}
      />
    )
  }
  return (
    <Pressable
      data-slot="data-table-edit-trigger"
      className={cn(
        "cn-data-table-edit-trigger flex-row items-center",
        meta.align === "end" && "justify-end",
        meta.align === "center" && "justify-center"
      )}
      role="button"
      accessibilityLabel={`Edit ${getLabel(cell.column)}`}
      onPress={onEdit}
      onLongPress={onLongPress}
    >
      <table.FlexRender cell={cell} />
    </Pressable>
  )
}

/** The sheet a status, person or tags cell edits from. */
function getOptionEditGroups<TData extends RowData>(
  cell: Cell<DataTableFeatures, TData, unknown>,
  table: DataTableInstance<TData>
): ControlMenuGroup[] {
  const meta = cell.column.columnDef.meta
  const edit = table.options.meta?.editCell
  if (!meta?.options || !edit) return []
  const value = cell.getValue()
  const isMultiple = meta.type === "tags"
  const chosen = Array.isArray(value)
    ? value.map(String)
    : value == null
      ? []
      : [String(value)]
  return [
    {
      id: "options",
      items: meta.options.map((option) => ({
        type: "check" as const,
        id: option.value,
        label: option.label,
        isChecked: chosen.includes(option.value),
        staysOpen: isMultiple,
        onSelect: () =>
          edit(
            cell.row.id,
            cell.column.id,
            isMultiple ? toggleListValue(chosen, option.value) : option.value
          ),
      })),
    },
  ]
}

type RowTint = "selected" | "pressed" | "striped" | false

type Pins = {
  start: Animated.AnimatedInterpolation<number>
  end: Animated.AnimatedInterpolation<number>
  startEdge: Animated.AnimatedInterpolation<number>
  endEdge: Animated.AnimatedInterpolation<number>
}

/**
 * A head, cell or footer cell at its column's width. A pinned one rides the
 * scroll offset so it holds its edge, over its own surface and the row's
 * tint, with a hairline that shows once rows pass under it.
 */
function PinnedCell({
  width,
  pin,
  pins,
  isEdge,
  variant,
  tint,
  style,
  className,
  children,
  ...props
}: ViewProps & {
  width: number
  pin: "start" | "end" | null
  pins: Pins
  isEdge: boolean
  variant: "card" | "flat"
  tint?: RowTint
}) {
  if (!pin)
    return (
      <View style={[{ width }, style]} className={className} {...props}>
        {children}
      </View>
    )
  return (
    <Animated.View
      data-pinned
      data-variant={variant}
      style={[
        {
          width,
          zIndex: 2,
          transform: [{ translateX: pin === "start" ? pins.start : pins.end }],
        },
        style,
      ]}
      className={cn("cn-data-table-pinned", className)}
      {...props}
    >
      {tint ? (
        <View
          pointerEvents="none"
          data-tint={tint}
          className="cn-data-table-tint absolute inset-0"
        />
      ) : null}
      {children}
      {isEdge ? (
        <Animated.View
          pointerEvents="none"
          data-pin-edge={pin}
          className="cn-data-table-pin-edge"
          style={{ opacity: pin === "start" ? pins.startEdge : pins.endEdge }}
        />
      ) : null}
    </Animated.View>
  )
}

// MARK: Content

type Sheet =
  | { kind: "column"; columnId: string }
  | { kind: "view" }
  | { kind: "aggregate"; columnId: string }
  | { kind: "edit"; rowId: string; columnId: string }

function DataTableContent<TData extends RowData>({
  table,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  loadMoreThreshold = 20,
  overscan = 5,
  empty,
  error,
  onRowClick,
  className,
  children,
  ...props
}: ViewProps & {
  table: DataTableInstance<TData>
  loading?: boolean
  loadingMore?: boolean
  hasMore?: boolean
  onLoadMore?: () => void
  loadMoreThreshold?: number
  overscan?: number
  empty?: React.ReactNode
  error?: React.ReactNode
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void
}) {
  const { view, changeView, variant } = React.useContext(TableContext)
  const sizes = useIconSizes()
  const rows = table.getRowModel().rows
  const meta = table.options.meta
  const loader = meta?.loader
  const windowed = loader && !meta?.paginate
  const count = windowed ? loader.total : rows.length
  const isLoading =
    loading ?? (loader?.status === "loading" || loader?.status === "refreshing")
  const startHeaders = table.getStartLeafHeaders()
  const centerHeaders = table.getCenterLeafHeaders()
  const endHeaders = table.getEndLeafHeaders()
  const headers = [...startHeaders, ...centerHeaders, ...endHeaders]
  const [sheet, setSheet] = React.useState<Sheet | null>(null)
  const [isSheetOpen, setSheetOpen] = React.useState(false)
  const [typingFilter, setTypingFilter] = React.useState<string | null>(null)
  const [editing, setEditing] = React.useState<{
    rowId: string
    columnId: string
  } | null>(null)
  const [aggregates, setAggregates] = React.useState<
    Record<string, DataTableAggregate>
  >({})
  function openSheet(next: Sheet) {
    setSheet(next)
    setSheetOpen(true)
  }

  // Windows, loading more. The rows in view are a ref: a scroll changes them
  // constantly, and nothing the table draws depends on them.
  const range = React.useRef({ first: 0, last: 0 })
  const requestRange = windowed ? loader.requestRange : undefined
  const requestRows = useLatestCallback(() => {
    if (count > 0) requestRange?.(range.current.first, range.current.last)
  })
  React.useEffect(() => {
    requestRows()
  }, [count, requestRange, requestRows, loader?.resultKey])
  const requested = React.useRef<number | undefined>(undefined)
  const requestMore = useLatestCallback(() => {
    if (!hasMore || count !== requested.current) requested.current = undefined
    if (
      onLoadMore &&
      requested.current !== count &&
      shouldLoadMore({
        lastIndex: range.current.last,
        rowCount: count,
        threshold: loadMoreThreshold,
        hasMore: Boolean(hasMore),
        loading: Boolean(isLoading || loadingMore),
      })
    ) {
      requested.current = count
      onLoadMore()
    }
  })
  React.useEffect(() => {
    requestMore()
  }, [
    count,
    hasMore,
    isLoading,
    loadingMore,
    onLoadMore,
    loadMoreThreshold,
    requestMore,
  ])
  const onViewableItemsChanged = React.useCallback(
    ({
      viewableItems,
    }: {
      viewableItems: ReadonlyArray<{ index?: number | null }>
    }) => {
      const first = viewableItems[0]?.index,
        last = viewableItems.at(-1)?.index
      if (first == null || last == null) return
      range.current = { first, last }
      requestRows()
      requestMore()
    },
    [requestMore, requestRows]
  )

  // Widths: each column its size and its share of the room left over.
  const [viewportWidth, setViewportWidth] = React.useState(0)
  const columnsWidth = headers.reduce(
    (total, header) => total + header.column.getSize(),
    0
  )
  const hasEndColumn = endHeaders.length > 0
  // Without an actions column, room at the end for the view button.
  const trailing = hasEndColumn ? 0 : 44
  const width = Math.max(viewportWidth, columnsWidth + trailing)
  const shares = getColumnShares(
    headers.map(({ column }) => ({
      size: column.getSize(),
      type: column.columnDef.meta?.type,
      fixed:
        column.columnDef.meta?.kind !== undefined ||
        table.state.columnSizing[column.id] !== undefined,
    }))
  )
  const room = width - columnsWidth - trailing
  function getColumnWidth(column: ColumnOf<TData>) {
    const share =
      shares[headers.findIndex((header) => header.column.id === column.id)] ?? 0
    return Math.min(
      column.getSize() + room * share,
      column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER
    )
  }
  const maxScroll = Math.max(0, width - viewportWidth)

  // Pinned columns ride the scroll offset on the native driver.
  const scrollX = React.useRef(new Animated.Value(0)).current
  const onScroll = React.useMemo(
    () =>
      Animated.event<NativeSyntheticEvent<NativeScrollEvent>>(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        { useNativeDriver: true }
      ),
    [scrollX]
  )
  const pins = React.useMemo((): Pins => {
    const start = scrollX.interpolate({
      inputRange: [0, Math.max(1, maxScroll)],
      outputRange: [0, Math.max(1, maxScroll)],
      extrapolate: "clamp",
    })
    const end = scrollX.interpolate({
      inputRange: [0, Math.max(1, maxScroll)],
      outputRange: [-maxScroll, Math.max(1, maxScroll) - maxScroll],
      extrapolate: "clamp",
    })
    return {
      start,
      end,
      startEdge: scrollX.interpolate({
        inputRange: [0, 12],
        outputRange: [0, 1],
        extrapolate: "clamp",
      }),
      endEdge: scrollX.interpolate({
        inputRange: [Math.max(0, maxScroll - 12), Math.max(1, maxScroll)],
        outputRange: [maxScroll > 0 ? 1 : 0, 0],
        extrapolate: "clamp",
      }),
    }
  }, [scrollX, maxScroll])
  const lastStartId = startHeaders.at(-1)?.column.id
  const firstEndId = endHeaders[0]?.column.id
  function getPin(column: ColumnOf<TData>) {
    return column.getIsPinned() || null
  }
  function cellLayout(column: ColumnOf<TData>) {
    const pin = getPin(column)
    return {
      width: getColumnWidth(column),
      pin,
      pins,
      variant,
      isEdge:
        (pin === "start" && column.id === lastStartId) ||
        (pin === "end" && column.id === firstEndId),
    }
  }

  const isGrid = view.lines === "grid"
  const hasSelection = Object.keys(table.state.rowSelection).length > 0
  const isSelectable = headers.some(
    ({ column }) => column.columnDef.meta?.kind === "select"
  )
  function rowAt(index: number) {
    const position = windowed ? loader.rowIndexAt(index) : index
    return position === undefined ? undefined : rows[position]
  }
  const activeFilters = table
    .getAllLeafColumns()
    .filter((column) =>
      isFilterActive(
        getFilterKind(column.columnDef.meta?.type ?? "text"),
        column.getFilterValue()
      )
    )
  const typingColumn = typingFilter ? table.getColumn(typingFilter) : undefined
  const failure =
    error ??
    (loader?.status === "error" ? (
      <View className="cn-data-table-empty items-center">
        <Text className="cn-data-table-empty-text">The rows didn't load.</Text>
        <Button size="sm" variant="outline" onPress={loader.retry}>
          Retry
        </Button>
      </View>
    ) : null)
  const showFooter =
    view.footer && headers.some((h) => h.column.columnDef.meta?.aggregate)
  const isFiltered =
    table.state.columnFilters.length > 0 || table.state.globalFilter
  const hasFooter = Boolean(showFooter && count > 0)
  const contentContext = React.useMemo(() => ({ hasFooter }), [hasFooter])

  // The sheet that's open, built from the table's current state.
  const sheetColumn =
    sheet && sheet.kind !== "view" ? table.getColumn(sheet.columnId) : undefined
  let sheetLabel = ""
  let sheetGroups: ControlMenuGroup[] = []
  if (sheet?.kind === "view") {
    sheetLabel = "View"
    sheetGroups = [
      {
        id: "view",
        items: [
          {
            type: "check",
            id: "striped",
            label: "Striped rows",
            isChecked: view.striped,
            staysOpen: true,
            onSelect: () => changeView({ striped: !view.striped }),
          },
          {
            type: "check",
            id: "grid",
            label: "Grid lines",
            isChecked: isGrid,
            staysOpen: true,
            onSelect: () => changeView({ lines: isGrid ? "rows" : "grid" }),
          },
          {
            type: "check",
            id: "numbered",
            label: "Row numbers",
            isChecked: view.numbered,
            staysOpen: true,
            onSelect: () => changeView({ numbered: !view.numbered }),
          },
          {
            type: "check",
            id: "footer",
            label: "Totals",
            isChecked: view.footer,
            staysOpen: true,
            onSelect: () => changeView({ footer: !view.footer }),
          },
        ],
      },
      {
        id: "density",
        label: "Density",
        items: (
          [
            ["sm", "Compact"],
            ["default", "Default"],
            ["lg", "Spacious"],
          ] as const
        ).map(([size, label]) => ({
          type: "check" as const,
          id: size,
          label,
          isChecked: (view.size ?? "default") === size,
          staysOpen: true,
          onSelect: () => changeView({ size }),
        })),
      },
      {
        id: "columns",
        label: "Columns",
        items: table
          .getAllLeafColumns()
          .filter((column) => column.getCanHide())
          .map((column) => ({
            type: "check" as const,
            id: column.id,
            label: getLabel(column),
            icon: <DataTableTypeIcon type={column.columnDef.meta?.type} />,
            isChecked: column.getIsVisible(),
            staysOpen: true,
            onSelect: () => column.toggleVisibility(),
          })),
      },
    ]
  } else if (sheet?.kind === "column" && sheetColumn) {
    sheetLabel = getLabel(sheetColumn)
    sheetGroups = getColumnGroups(sheetColumn, () => {
      setSheetOpen(false)
      setTypingFilter(sheetColumn.id)
    })
  } else if (sheet?.kind === "aggregate" && sheetColumn) {
    const type = sheetColumn.columnDef.meta?.type ?? "text"
    const current =
      aggregates[sheetColumn.id] ?? sheetColumn.columnDef.meta?.aggregate
    sheetLabel = `${getLabel(sheetColumn)} total`
    sheetGroups = [
      {
        id: "aggregate",
        items: getAggregateOptions(type).map((aggregate) => ({
          type: "check" as const,
          id: aggregate,
          label: DATA_TABLE_AGGREGATE_LABELS[aggregate],
          isChecked: current === aggregate,
          onSelect: () =>
            setAggregates((all) => ({ ...all, [sheetColumn.id]: aggregate })),
        })),
      },
    ]
  } else if (sheet?.kind === "edit" && sheetColumn) {
    const row = table.getRow(sheet.rowId)
    const cell = row
      ?.getAllCells()
      .find((entry) => entry.column.id === sheet.columnId)
    sheetLabel = getLabel(sheetColumn)
    sheetGroups = cell ? getOptionEditGroups(cell, table) : []
  }

  return (
    <ContentContext value={contentContext}>
      <View
        data-slot="data-table-content"
        data-variant={variant}
        data-lines={view.lines}
        className={cn("cn-data-table-content min-h-0", className)}
        {...props}
      >
        {activeFilters.length > 0 || typingColumn ? (
          <View
            data-slot="data-table-filters"
            className="cn-data-table-filters"
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="gap-(--density-6) px-(--density-8)"
            >
              {activeFilters.map((column) => {
                const summary = describeFilter(column)
                if (!summary) return null
                return (
                  <View
                    key={column.id}
                    data-slot="data-table-filter-chip"
                    className="cn-data-table-filter-chip flex-row items-center"
                  >
                    <Pressable
                      role="button"
                      accessibilityLabel={`${summary.label} ${summary.operator} ${summary.value}`}
                      accessibilityHint="Edits the filter"
                      className="cn-data-table-filter-chip-body flex-row items-center"
                      onPress={() => {
                        const kind = getFilterKind(
                          column.columnDef.meta?.type ?? "text"
                        )
                        if (kind === "text" || kind === "number")
                          setTypingFilter(column.id)
                        else openSheet({ kind: "column", columnId: column.id })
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
                      accessibilityLabel={`Remove the ${summary.label} filter`}
                      className="cn-data-table-filter-chip-remove items-center justify-center"
                      onPress={() => {
                        column.setFilterValue(undefined)
                        if (typingFilter === column.id) setTypingFilter(null)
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
            {typingColumn ? (
              <View className="cn-data-table-filter-editor flex-row items-start">
                <View className="min-w-0 flex-1">
                  <DataTableColumnFilter
                    key={typingColumn.id}
                    column={typingColumn}
                    table={table}
                    autoFocus
                  />
                </View>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => setTypingFilter(null)}
                >
                  Done
                </Button>
              </View>
            ) : null}
          </View>
        ) : null}
        <View className="relative min-h-0 shrink">
          <Animated.ScrollView
            data-slot="data-table-viewport"
            onLayout={(event) =>
              setViewportWidth(event.nativeEvent.layout.width)
            }
            horizontal
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={onScroll}
          >
            <View data-slot="data-table-table" style={{ width }}>
              <View
                data-slot="data-table-header"
                role="row"
                className="cn-data-table-header flex-row"
              >
                {headers.map((header) => {
                  const kind = header.column.columnDef.meta?.kind
                  return (
                    <PinnedCell
                      key={header.id}
                      {...cellLayout(header.column)}
                      data-slot="data-table-head"
                      data-grid={isGrid}
                      data-kind={kind}
                      role="columnheader"
                      className={cn(
                        "cn-data-table-head justify-center",
                        kind && "items-center"
                      )}
                    >
                      {kind === "actions" ? null : (
                        <DataTableColumnHeader
                          header={header}
                          table={table}
                          onPress={() =>
                            openSheet({
                              kind: "column",
                              columnId: header.column.id,
                            })
                          }
                        />
                      )}
                    </PinnedCell>
                  )
                })}
              </View>
              {failure ??
                (!count ? (
                  isLoading ? (
                    <View
                      data-slot="data-table-loading"
                      accessibilityLiveRegion="polite"
                      accessibilityLabel="Loading rows"
                      className="cn-data-table-empty items-center"
                      style={{ width: viewportWidth || undefined }}
                    >
                      <Spinner />
                    </View>
                  ) : (
                    <View
                      className="cn-data-table-empty items-center"
                      style={{ width: viewportWidth || undefined }}
                    >
                      {empty ?? (
                        <>
                          <Text
                            data-slot="data-table-empty"
                            className="cn-data-table-empty-title"
                          >
                            {isFiltered ? "No matches" : "No rows"}
                          </Text>
                          {isFiltered ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onPress={() => {
                                table.resetColumnFilters(true)
                                table.setGlobalFilter("")
                                setTypingFilter(null)
                              }}
                            >
                              Clear filters
                            </Button>
                          ) : null}
                        </>
                      )}
                    </View>
                  )
                ) : (
                  <VirtualizedList
                    data-slot="data-table-body"
                    data={count}
                    extraData={[table.state, editing, view, maxScroll]}
                    getItemCount={() => count}
                    getItem={(_, index) => index}
                    keyExtractor={(_, index) =>
                      rowAt(index)?.id ?? `pending-${index}`
                    }
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    windowSize={Math.max(3, overscan * 2 + 1)}
                    onViewableItemsChanged={onViewableItemsChanged}
                    renderItem={({ index }) => {
                      const row = rowAt(index)
                      if (!row) {
                        const page = loader
                          ? Math.floor(index / loader.windowSize)
                          : 0
                        return loader?.failedWindows.has(page) ? (
                          <View className="cn-data-table-row flex-row items-center">
                            <Button
                              size="sm"
                              variant="ghost"
                              onPress={() => loader.retryWindow(page)}
                            >
                              Retry
                            </Button>
                          </View>
                        ) : (
                          <View
                            data-slot="data-table-pending-row"
                            className="cn-data-table-row cn-data-table-filler flex-row items-center"
                          >
                            <View
                              className="cn-data-table-skeleton"
                              style={{ width: Math.min(220, width * 0.4) }}
                            />
                          </View>
                        )
                      }
                      const isSelected = row.getIsSelected()
                      const isOdd = index % 2 === 1
                      return (
                        <Pressable
                          data-slot="data-table-row"
                          data-state={isSelected ? "selected" : undefined}
                          role="row"
                          onPress={() => {
                            if (hasSelection && row.getCanSelect())
                              row.toggleSelected()
                            else onRowClick?.(row)
                          }}
                          onLongPress={
                            isSelectable && row.getCanSelect()
                              ? () => row.toggleSelected(true)
                              : undefined
                          }
                          className="cn-data-table-row flex-row"
                        >
                          {({ pressed }) => {
                            const tint: RowTint = isSelected
                              ? "selected"
                              : pressed && (onRowClick || hasSelection)
                                ? "pressed"
                                : view.striped && isOdd
                                  ? "striped"
                                  : false
                            return (
                              <>
                                {tint ? (
                                  <View
                                    pointerEvents="none"
                                    data-tint={tint}
                                    className="cn-data-table-tint absolute inset-0"
                                  />
                                ) : null}
                                {[
                                  ...row.getStartVisibleCells(),
                                  ...row.getCenterVisibleCells(),
                                  ...row.getEndVisibleCells(),
                                ].map((cell) => {
                                  const columnMeta = cell.column.columnDef.meta
                                  const kind = columnMeta?.kind
                                  const isNumbered =
                                    view.numbered &&
                                    kind === "select" &&
                                    !hasSelection
                                  const isEditing =
                                    editing?.rowId === row.id &&
                                    editing.columnId === cell.column.id
                                  return (
                                    <PinnedCell
                                      key={cell.id}
                                      {...cellLayout(cell.column)}
                                      tint={tint}
                                      data-slot="data-table-cell"
                                      data-grid={isGrid}
                                      data-editing={isEditing}
                                      data-kind={kind}
                                      data-primary={Boolean(
                                        columnMeta?.primary
                                      )}
                                      data-align={columnMeta?.align ?? "start"}
                                      className={cn(
                                        "cn-data-table-cell justify-center",
                                        kind && "items-center",
                                        columnMeta?.align === "end" &&
                                          "items-end",
                                        columnMeta?.align === "center" &&
                                          "items-center"
                                      )}
                                    >
                                      {isNumbered ? (
                                        <Pressable
                                          role="checkbox"
                                          accessibilityLabel={`Select row ${index + 1}`}
                                          accessibilityState={{
                                            checked: false,
                                          }}
                                          hitSlop={8}
                                          onPress={() =>
                                            row.toggleSelected(true)
                                          }
                                        >
                                          <Text className="cn-data-table-row-number">
                                            {index + 1}
                                          </Text>
                                        </Pressable>
                                      ) : (
                                        <EditableCell
                                          cell={cell}
                                          table={table}
                                          isEditing={isEditing}
                                          onLongPress={
                                            isSelectable && row.getCanSelect()
                                              ? () => row.toggleSelected(true)
                                              : undefined
                                          }
                                          onEdit={() => {
                                            if (hasSelection)
                                              row.toggleSelected()
                                            else if (columnMeta?.options)
                                              openSheet({
                                                kind: "edit",
                                                rowId: row.id,
                                                columnId: cell.column.id,
                                              })
                                            else
                                              setEditing({
                                                rowId: row.id,
                                                columnId: cell.column.id,
                                              })
                                          }}
                                          onDone={() => setEditing(null)}
                                        />
                                      )}
                                    </PinnedCell>
                                  )
                                })}
                              </>
                            )
                          }}
                        </Pressable>
                      )
                    }}
                    ListFooterComponent={
                      loadingMore ? (
                        <View
                          accessibilityLiveRegion="polite"
                          accessibilityLabel="Loading more rows"
                          className="cn-data-table-loading-more items-center"
                          style={{ width: viewportWidth || undefined }}
                        >
                          <Spinner />
                        </View>
                      ) : undefined
                    }
                  />
                ))}
              {showFooter && count > 0 ? (
                <View
                  data-slot="data-table-footer"
                  role="row"
                  className="cn-data-table-footer flex-row"
                >
                  {headers.map(({ column }) => {
                    const { type, format } = column.columnDef.meta ?? {}
                    const aggregate =
                      aggregates[column.id] ?? column.columnDef.meta?.aggregate
                    const value = aggregate
                      ? loader
                        ? (loader.aggregates?.[column.id]?.[aggregate] ?? null)
                        : getAggregateValue(
                            aggregate,
                            table
                              .getFilteredRowModel()
                              .rows.map((row) => row.getValue(column.id)),
                            type
                          )
                      : null
                    return (
                      <PinnedCell
                        key={column.id}
                        {...cellLayout(column)}
                        data-slot="data-table-footer-cell"
                        data-grid={isGrid}
                        className={cn(
                          "cn-data-table-footer-cell justify-center",
                          column.columnDef.meta?.align === "end" && "items-end"
                        )}
                      >
                        {type && aggregate ? (
                          <Pressable
                            data-slot="data-table-aggregate"
                            role="button"
                            accessibilityHint="Changes the calculation"
                            className="cn-data-table-aggregate flex-row items-center"
                            onPress={() =>
                              openSheet({
                                kind: "aggregate",
                                columnId: column.id,
                              })
                            }
                          >
                            <Text className="cn-data-table-aggregate-label">
                              {DATA_TABLE_AGGREGATE_LABELS[aggregate]}
                            </Text>
                            <Text
                              numberOfLines={1}
                              className="cn-data-table-aggregate-value"
                            >
                              {formatDataTableAggregate(
                                type,
                                aggregate,
                                value,
                                {
                                  ...format,
                                  locale: meta?.locale,
                                }
                              )}
                            </Text>
                          </Pressable>
                        ) : null}
                      </PinnedCell>
                    )
                  })}
                </View>
              ) : null}
            </View>
          </Animated.ScrollView>
          <View
            pointerEvents="box-none"
            data-variant={variant}
            className="cn-data-table-view-trigger absolute end-0 top-0 items-center justify-center"
          >
            <Button
              data-slot="data-table-settings-trigger"
              size="icon-sm"
              variant="ghost"
              accessibilityLabel="View options"
              onPress={() => openSheet({ kind: "view" })}
            >
              <SlidersHorizontalIcon />
            </Button>
          </View>
          {isLoading && count > 0 ? (
            <View
              data-slot="data-table-loading-bar"
              accessibilityLiveRegion="polite"
              accessibilityLabel="Loading rows"
              className="cn-data-table-loading-bar absolute inset-x-0"
            />
          ) : null}
        </View>
        <Text
          accessibilityLiveRegion="polite"
          className="absolute h-px w-px overflow-hidden opacity-0"
        >
          {getSortAnnouncement(table.state.sorting, (id) => {
            const column = table.getColumn(id)
            return column ? getLabel(column) : id
          })}
        </Text>
        {children}
        <ControlSheet
          open={isSheetOpen}
          onOpenChange={setSheetOpen}
          label={sheetLabel}
          groups={sheetGroups}
        />
      </View>
    </ContentContext>
  )
}

// MARK: Pagination

function DataTablePagination<TData extends RowData>({
  table,
  pageSizes = [10, 25, 50, 100],
  className,
  ...props
}: ViewProps & { table: DataTableInstance<TData>; pageSizes?: number[] }) {
  const { pageIndex, pageSize } = table.state.pagination
  const rowCount = table.getRowCount()
  const { start, end } = getPageRowRange(pageIndex, pageSize, rowCount)
  const [isOpen, setOpen] = React.useState(false)
  return (
    <View
      data-slot="data-table-pagination"
      className={cn(
        "cn-data-table-pagination flex-row items-center justify-between",
        className
      )}
      {...props}
    >
      <Button
        data-slot="data-table-pagination-size"
        size="sm"
        variant="ghost"
        accessibilityLabel={`${pageSize} rows per page`}
        accessibilityHint="Changes how many rows a page shows"
        onPress={() => setOpen(true)}
      >
        {`${pageSize} per page`}
      </Button>
      <View className="cn-data-table-pagination-pages flex-row items-center">
        <Text
          accessibilityLabel={`Rows ${start} to ${end} of ${rowCount}`}
          className="cn-data-table-pagination-range"
        >
          {`${start}–${end} of ${rowCount}`}
        </Text>
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel="Previous page"
          disabled={!table.getCanPreviousPage()}
          onPress={() => table.previousPage()}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel="Next page"
          disabled={!table.getCanNextPage()}
          onPress={() => table.nextPage()}
        >
          <ChevronRightIcon />
        </Button>
      </View>
      <ControlSheet
        open={isOpen}
        onOpenChange={setOpen}
        label="Rows per page"
        groups={[
          {
            id: "sizes",
            items: pageSizes.map((size) => ({
              type: "check" as const,
              id: String(size),
              label: `${size} rows`,
              isChecked: size === pageSize,
              onSelect: () => table.setPageSize(size),
            })),
          },
        ]}
      />
    </View>
  )
}

export {
  DataTable,
  DataTableColumnFilter,
  DataTableColumnHeader,
  DataTableContent,
  DataTablePagination,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableToolbar,
  createDataTableSelectColumn,
  type DataTableView,
  createDataTableColumnHelper,
  useDataTable,
}
