"use client"

// Filters people build themselves: conditions on any property, matched all or
// any, in groups. Every part is exported and takes children, so an app moves,
// drops or replaces one and keeps the rest.
import * as React from "react"
import { cn } from "cn"

import {
  FILTER_MENU_SURFACE,
  type FilterBuilderController,
  type FilterCommandDetails,
  useFilterBuilder,
  type UseFilterBuilderOptions,
} from "@/registry/bases/__base__/hooks/use-filter-builder"
import {
  DATA_TABLE_DATE_PRESETS,
  type DataTableFilterKind,
  getFilterDays,
  needsFilterValue,
  resolveDateFilter,
  toFilterDay,
} from "@/registry/bases/__base__/lib/data-table-model"
import {
  changeFilterProperty,
  changeOperator,
  type FilterItem,
  type FilterPath,
  formatFilterDays,
  getFilter,
  getPropertyOperators,
  isFilterGroup,
  updateFilter,
} from "@/registry/bases/__base__/lib/filter-builder-model"
import {
  formatDuration,
  getNumberControl,
  getPropertyFilterKind,
  parseDuration,
  type PropertyFilter,
  type PropertyFilterGroup,
} from "@/registry/bases/__base__/lib/property-model"
import {
  type PropertyDefinition,
  resolveProperty,
} from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  BuilderCount,
  BuilderMenu,
  BuilderPopover,
  type BuilderPopoverProps,
  BuilderPropertyPicker,
  findRowMenu,
  PickerChevron,
  useBuilderSurface,
  useFocusAfter,
} from "@/registry/bases/__base__/ui/filter-builder-controls"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  ControlCalendar,
  ControlMenu,
  ControlOptions,
  ControlPopover,
  ControlRangeCalendar,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  getPropertyChoices,
  PropertyIcon,
} from "@/registry/bases/__base__/ui/property-icons"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// --- What the parts read ----------------------------------------------------

/** One condition, for a value field of your own. */
type FilterCondition = {
  builder: FilterBuilderController
  path: FilterPath
  filter: PropertyFilter
  /** None when it was deleted. */
  property: PropertyDefinition | undefined
  /** What it compares, which decides the conditions and the field. */
  kind: DataTableFilterKind
  /** The property's name, for a label. */
  name: string
  change(filter: PropertyFilter): void
}

type FilterBuilderSlots = {
  /**
   * Draws a condition's value in place of our field, by its property or its
   * type; `undefined` keeps ours.
   */
  renderValue?: (condition: FilterCondition) => React.ReactNode
}

type BuilderScope = FilterBuilderSlots & {
  builder: FilterBuilderController
  /** The element that holds every row, to find where the focus goes. */
  panel: React.RefObject<HTMLDivElement | null>
  leave: ReturnType<typeof useFocusAfter>
}

const BuilderContext = React.createContext<BuilderScope | null>(null)
const PathContext = React.createContext<FilterPath>([])

function useBuilderScope() {
  const scope = React.use(BuilderContext)
  if (!scope)
    throw new Error("Filter builder parts go inside a FilterBuilderRoot.")
  return scope
}

/** The filter around a part, with everything it can do. */
function useFilterBuilderContext() {
  return useBuilderScope().builder
}

/** The condition around a part. */
function useFilterCondition(): FilterCondition {
  const { builder } = useBuilderScope()
  const path = React.use(PathContext)
  const item = getFilter(builder.value, path)
  if (!item || isFilterGroup(item))
    throw new Error("useFilterCondition goes inside a FilterBuilderCondition.")
  const source = builder.getProperty(item.propertyId)
  const property = source && resolveProperty(source)
  return {
    builder,
    path,
    filter: item,
    property,
    kind: property ? getPropertyFilterKind(property, builder.types) : "text",
    name: property?.name ?? builder.labels.deletedProperty,
    change: (next) =>
      builder.change((filter) => updateFilter(filter, path, () => next)),
  }
}

/** Where the group around a part is, and what it holds. */
function useFilterGroup() {
  const { builder } = useBuilderScope()
  const path = React.use(PathContext)
  const item = getFilter(builder.value, path)
  if (!item || !isFilterGroup(item))
    throw new Error("This filter builder part goes inside a group.")
  return { builder, path, group: item }
}

// --- Focus ------------------------------------------------------------------

function findIn(
  panel: React.RefObject<HTMLDivElement | null>,
  path: FilterPath,
  part: string
) {
  return panel.current?.querySelector<HTMLElement>(
    `[data-path="${path.join(".")}"] ${part}`
  )
}

/** Where to go on: a new condition's value, or its first control. */
function findField(
  panel: React.RefObject<HTMLDivElement | null>,
  path: FilterPath
) {
  return (
    findIn(
      panel,
      path,
      "[data-slot=filter-builder-value] :is(input, button)"
    ) ?? findIn(panel, path, ":is(input, button)")
  )
}

/** After a row left: the one in its place, the one before, or the button. */
function findNeighbour(
  panel: React.RefObject<HTMLDivElement | null>,
  path: FilterPath
) {
  const before = [...path.slice(0, -1), (path.at(-1) ?? 0) - 1]
  return (
    findRowMenu(panel, `[data-path="${path.join(".")}"]`) ??
    findRowMenu(panel, `[data-path="${before.join(".")}"]`) ??
    panel.current?.querySelector<HTMLElement>("[data-slot=popover-trigger]")
  )
}

// --- The whole --------------------------------------------------------------

type FilterBuilderRootProps = FilterBuilderSlots &
  UseFilterBuilderOptions & { children?: React.ReactNode }

/** Holds the filter for the parts inside it, laid out as you like. */
function FilterBuilderRoot({
  renderValue,
  children,
  ...options
}: FilterBuilderRootProps) {
  const builder = useFilterBuilder(options)
  const panel = React.useRef<HTMLDivElement>(null)
  const leave = useFocusAfter(builder.value)
  const scope = { builder, panel, leave, renderValue }
  return <BuilderContext value={scope}>{children}</BuilderContext>
}

type FilterBuilderProps = Omit<FilterBuilderRootProps, "children"> & {
  className?: string
}

/** The whole builder: its rule, its conditions and the buttons that add one. */
function FilterBuilder({ className, ...root }: FilterBuilderProps) {
  return (
    <FilterBuilderRoot {...root}>
      <FilterBuilderGroup className={className} />
    </FilterBuilderRoot>
  )
}

type FilterBuilderPopoverProps = Omit<
  BuilderPopoverProps,
  "label" | "triggerLabel" | "trigger" | "children"
> &
  FilterBuilderRootProps & {
    /** What the button shows; a filter icon, its name and a count by default. */
    trigger?: React.ReactNode
  }

/** The builder behind a button that counts what is on; a drawer on a phone. */
function FilterBuilderPopover({
  trigger,
  variant,
  size,
  align,
  className,
  open,
  onOpenChange,
  children = <FilterBuilderGroup />,
  ...root
}: FilterBuilderPopoverProps) {
  return (
    <FilterBuilderRoot {...root}>
      <FilterBuilderPanel
        trigger={trigger}
        variant={variant}
        size={size}
        align={align}
        className={className}
        open={open}
        onOpenChange={onOpenChange}
      >
        {children}
      </FilterBuilderPanel>
    </FilterBuilderRoot>
  )
}

function FilterBuilderPanel({
  trigger,
  children,
  ...popover
}: Omit<BuilderPopoverProps, "label" | "triggerLabel" | "trigger"> & {
  trigger?: React.ReactNode
}) {
  const { labels, activeCount } = useFilterBuilderContext()
  return (
    <BuilderPopover
      {...popover}
      label={labels.filter}
      triggerLabel={
        activeCount > 0 ? labels.filterCount(activeCount) : labels.filter
      }
      trigger={
        trigger ?? (
          <>
            <IconPlaceholder
              lucide="ListFilterIcon"
              tabler="IconFilter"
              hugeicons="FilterHorizontalIcon"
              phosphor="FunnelSimpleIcon"
              remixicon="RiFilter3Line"
            />
            {labels.filter} <BuilderCount count={activeCount} />
          </>
        )
      }
    >
      {children}
    </BuilderPopover>
  )
}

// --- Groups -----------------------------------------------------------------

/**
 * Conditions that match together: the whole filter, or a group inside it. Its
 * children are its rule, its rows and its buttons; the default has them all.
 */
function FilterBuilderGroup({
  className,
  children = (
    <>
      <FilterBuilderMatch />
      <FilterBuilderRows />
      <FilterBuilderActions />
    </>
  ),
  ...props
}: React.ComponentProps<"div">) {
  const { panel } = useBuilderScope()
  const { builder, path } = useFilterGroup()
  const { labels } = builder
  if (path.length === 0)
    return (
      <div
        ref={panel}
        role="group"
        aria-label={labels.filter}
        data-slot="filter-builder"
        className={cn(
          "cn-filter-builder @container/filter-builder flex min-w-0 flex-col",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  return (
    <div
      data-slot="filter-builder-group"
      className={cn("cn-filter-builder-group flex items-start", className)}
      {...props}
    >
      <div
        role="group"
        aria-label={labels.group}
        className="cn-filter-builder-group-box flex min-w-0 flex-1 flex-col"
      >
        {children}
      </div>
      <FilterBuilderMenu />
    </div>
  )
}

/** "Match all of these": how the group's conditions combine. */
function FilterBuilderMatch({
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children">) {
  const { builder, path, group } = useFilterGroup()
  const { isRaised } = useBuilderSurface()
  const { labels } = builder
  const names = { all: labels.all, any: labels.any }
  if (group.filters.length === 0) return null
  return (
    <div
      data-slot="filter-builder-match"
      className={cn(
        "cn-filter-builder-match flex flex-wrap items-center",
        className
      )}
      {...props}
    >
      {labels.match && <span>{labels.match}</span>}
      <ControlMenu
        label={labels.named(labels.matchName, names[group.match])}
        variant="outline"
        size="sm"
        isRaised={isRaised}
        className="cn-filter-builder-picker cn-filter-builder-match-picker"
        groups={[
          {
            id: "match",
            items: (["all", "any"] as const).map((match) => ({
              type: "check",
              id: match,
              label: names[match],
              isChecked: group.match === match,
              onSelect: () =>
                builder.change((filter) => setMatch(filter, path, match)),
            })),
          },
        ]}
      >
        {names[group.match]}
        <PickerChevron />
      </ControlMenu>
      {labels.matchEnd && <span>{labels.matchEnd}</span>}
    </div>
  )
}

function setMatch(
  filter: PropertyFilterGroup,
  path: FilterPath,
  match: PropertyFilterGroup["match"]
): PropertyFilterGroup {
  if (path.length === 0) return { ...filter, match }
  return updateFilter(filter, path, (item) =>
    isFilterGroup(item) ? { ...item, match } : item
  )
}

type FilterBuilderRow = {
  item: FilterItem
  path: FilterPath
  /** Whether it holds conditions of its own. */
  isGroup: boolean
}

/** The group's conditions and groups, in order. */
function FilterBuilderRows({
  children,
}: {
  /** Draws a row in place of ours; `undefined` keeps it. */
  children?: (row: FilterBuilderRow) => React.ReactNode
}) {
  const { builder, path, group } = useFilterGroup()
  if (group.filters.length === 0)
    return path.length === 0 ? (
      <p data-slot="filter-builder-empty" className="cn-filter-builder-empty">
        {builder.labels.noConditions}
      </p>
    ) : null
  return (
    <ul
      data-slot="filter-builder-rows"
      className="cn-filter-builder-rows flex list-none flex-col"
    >
      {group.filters.map((item, index) => (
        // By place: a saved filter has no ids, and its fields hold no state.
        <FilterBuilderRowScope key={index} path={path} index={index}>
          {(own) => {
            const isGroup = isFilterGroup(item)
            return (
              children?.({ item, path: own, isGroup }) ??
              (isGroup ? <FilterBuilderGroup /> : <FilterBuilderCondition />)
            )
          }}
        </FilterBuilderRowScope>
      ))}
    </ul>
  )
}

function FilterBuilderRowScope({
  path,
  index,
  children,
}: {
  path: FilterPath
  index: number
  children: (path: FilterPath) => React.ReactNode
}) {
  const own = React.useMemo(() => [...path, index], [index, path])
  return (
    <li data-path={own.join(".")} className="min-w-0">
      <PathContext value={own}>{children(own)}</PathContext>
    </li>
  )
}

/** The buttons under a group: add a condition, add a group, clear them all. */
function FilterBuilderActions({
  className,
  children = (
    <>
      <FilterBuilderAdd />
      <FilterBuilderAddGroup />
      <FilterBuilderClear />
    </>
  ),
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="filter-builder-actions"
      className={cn(
        "cn-filter-builder-actions flex flex-wrap items-center",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

function AddMark() {
  return (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
      data-icon="inline-start"
    />
  )
}

/** Asks which property, then adds a condition on it. */
function FilterBuilderAdd() {
  const { panel } = useBuilderScope()
  const { builder, path, group } = useFilterGroup()
  const added = React.useRef<FilterPath | null>(null)
  const command = builder.getCommand("add", { path })
  if (!command) return null
  return (
    <BuilderPropertyPicker
      label={command.label}
      triggerLabel={null}
      variant="ghost"
      className="cn-filter-builder-add"
      labels={builder.labels}
      properties={builder.properties}
      trigger={
        <>
          <AddMark />
          {command.label}
        </>
      }
      finalFocus={() => {
        const target = added.current && findField(panel, added.current)
        added.current = null
        return target
      }}
      onSelect={(property) => {
        added.current = [...path, group.filters.length]
        builder.runCommand("add", { path, property, source: "button" })
      }}
    />
  )
}

function FilterBuilderAddGroup() {
  const { builder, path } = useFilterGroup()
  const command = builder.getCommand("add-group", { path })
  if (!command) return null
  return (
    <Button
      variant="ghost"
      className="cn-filter-builder-add"
      disabled={!command.canRun}
      onClick={() =>
        builder.runCommand("add-group", { path, source: "button" })
      }
    >
      <AddMark />
      {command.label}
    </Button>
  )
}

/** Takes every condition away; only on the whole filter. */
function FilterBuilderClear() {
  const { panel } = useBuilderScope()
  const { builder, path } = useFilterGroup()
  const command = path.length === 0 ? builder.getCommand("clear") : undefined
  if (!command) return null
  return (
    <Button
      variant="ghost"
      className="cn-filter-builder-clear"
      disabled={!command.canRun}
      onClick={() => {
        // This button leaves with the conditions, so the focus goes first.
        panel.current
          ?.querySelector<HTMLElement>(
            ":scope > [data-slot=filter-builder-actions] button"
          )
          ?.focus()
        builder.runCommand("clear", { source: "button" })
      }}
    >
      {command.label}
    </Button>
  )
}

/** The ⋯ of a condition or a group: every command offered on it. */
function FilterBuilderMenu({ className }: { className?: string }) {
  const { builder, panel, leave } = useBuilderScope()
  const path = React.use(PathContext)
  const item = getFilter(builder.value, path)
  const { labels } = builder
  const name =
    item && !isFilterGroup(item)
      ? (builder.getProperty(item.propertyId)?.name ?? labels.deletedProperty)
      : labels.group
  const details: FilterCommandDetails = { path, source: "menu" }
  return (
    <BuilderMenu
      label={labels.moreFor(name)}
      className={className}
      commands={builder.getCommands(FILTER_MENU_SURFACE, details)}
      onRun={(id) => {
        leave(() => findNeighbour(panel, path))
        builder.runCommand(id, { ...details, surface: FILTER_MENU_SURFACE })
      }}
    />
  )
}

// --- Conditions -------------------------------------------------------------

/** One condition: a property, what is asked of it, and a value. */
function FilterBuilderCondition({
  className,
  children = (
    <>
      <FilterBuilderProperty />
      <FilterBuilderOperator />
      <FilterBuilderValue />
      <FilterBuilderMenu />
    </>
  ),
  ...props
}: React.ComponentProps<"div">) {
  const { filter, property, name } = useFilterCondition()
  return (
    <div
      role="group"
      aria-label={name}
      data-slot="filter-builder-condition"
      data-deleted={!property || undefined}
      data-valueless={!needsFilterValue(filter.operator) || undefined}
      className={cn("cn-filter-builder-condition grid items-start", className)}
      {...props}
    >
      {children}
    </div>
  )
}

/** Which property a condition is on. */
function FilterBuilderProperty() {
  const { builder, filter, property, name, change } = useFilterCondition()
  const { labels, operators, properties, types } = builder
  return (
    <BuilderPropertyPicker
      label={labels.property}
      triggerLabel={labels.named(labels.property, name)}
      className="cn-filter-builder-picker cn-filter-builder-property"
      labels={labels}
      properties={properties}
      selected={property?.id}
      trigger={
        <>
          {property && <PropertyIcon property={property} />}
          <span className="min-w-0 flex-1 truncate text-start">{name}</span>
          <PickerChevron />
        </>
      }
      onSelect={(next) =>
        change(changeFilterProperty(filter, property, next, types, operators))
      }
    />
  )
}

/** What is asked of the property: is any of, is before, is empty. */
function FilterBuilderOperator() {
  const { builder, filter, property, kind, change } = useFilterCondition()
  const { isRaised } = useBuilderSurface()
  const { labels, operators, types } = builder
  // A condition with no property says nothing, so it only offers its removal.
  if (!property) return null
  const offered = getPropertyOperators(property, types, operators)
  // A saved one an app no longer offers still says what it is.
  const current = offered.find(({ value }) => value === filter.operator) ??
    getPropertyOperators(property, types).find(
      ({ value }) => value === filter.operator
    ) ?? { value: filter.operator, label: filter.operator }
  const shown = offered.some(({ value }) => value === current.value)
    ? offered
    : [current, ...offered]
  const name = labels.operator(current.value, current.label)
  return (
    <ControlMenu
      label={labels.named(labels.condition, name)}
      variant="outline"
      size="default"
      isRaised={isRaised}
      className="cn-filter-builder-picker cn-filter-builder-operator"
      groups={[
        {
          id: kind,
          items: shown.map(({ value, label }) => ({
            type: "check",
            id: value,
            label: labels.operator(value, label),
            isChecked: value === filter.operator,
            onSelect: () => change(changeOperator(filter, value)),
          })),
        },
      ]}
    >
      <span className="min-w-0 flex-1 truncate text-start">{name}</span>
      <PickerChevron />
    </ControlMenu>
  )
}

/** The value a condition compares with; nothing when it needs none. */
function FilterBuilderValue({ children }: { children?: React.ReactNode }) {
  const { renderValue } = useBuilderScope()
  const condition = useFilterCondition()
  const { filter, property, kind } = condition
  if (!property || !needsFilterValue(filter.operator)) return null
  const Field = VALUE_FIELDS[kind]
  return (
    <div
      data-slot="filter-builder-value"
      className="cn-filter-builder-value flex min-w-0 items-center"
    >
      {children ?? renderValue?.(condition) ?? <Field property={property} />}
    </div>
  )
}

type ValueFieldProps = { property: PropertyDefinition }

/**
 * A field's text while it is typed in. An app may answer a change later, in a
 * transition or through its address, and the field can't wait for it.
 */
function useDraft<Value>(value: Value) {
  const [draft, setDraft] = React.useState<{ value: Value } | null>(null)
  return {
    value: draft ? draft.value : value,
    setDraft: (next: Value) => setDraft({ value: next }),
    clearDraft: () => setDraft(null),
  }
}

function FilterTextValue() {
  const { builder, filter, name, change } = useFilterCondition()
  const { labels } = builder
  const text = typeof filter.value === "string" ? filter.value : ""
  const { value, setDraft, clearDraft } = useDraft(text)
  return (
    <Input
      aria-label={`${name}, ${labels.value}`}
      placeholder={labels.value}
      value={value}
      onBlur={clearDraft}
      onChange={(event) => {
        setDraft(event.target.value)
        change({ ...filter, value: event.target.value || undefined })
      }}
    />
  )
}

function FilterNumberValue({ property }: ValueFieldProps) {
  const { builder, filter, change } = useFilterCondition()
  const { labels } = builder
  const isBetween = filter.operator === "between"
  const Field = property.type === "duration" ? DurationInput : NumberInput
  return (
    <>
      <Field
        property={property}
        label={isBetween ? labels.from : labels.value}
        value={typeof filter.value === "number" ? filter.value : undefined}
        onChange={(value) => change({ ...filter, value })}
      />
      {isBetween && (
        <>
          <span aria-hidden="true" className="cn-filter-builder-and">
            {labels.and}
          </span>
          <Field
            property={property}
            label={labels.to}
            value={filter.to}
            onChange={(to) => change({ ...filter, to })}
          />
        </>
      )}
    </>
  )
}

type NumberInputProps = ValueFieldProps & {
  label: string
  value: number | undefined
  onChange: (value: number | undefined) => void
}

function NumberInput({ property, label, value, onChange }: NumberInputProps) {
  const { builder, name } = useFilterCondition()
  const { value: shown, setDraft, clearDraft } = useDraft(value ?? null)
  const { format, step, suffix } = getNumberControl(property)
  return (
    <Input
      type="number"
      steppers="none"
      locale={builder.locale}
      step={step}
      format={format}
      // Compared as the percent people read.
      endAddon={(property.type === "progress" ? "%" : suffix) || undefined}
      aria-label={`${name}, ${label}`}
      placeholder={label}
      value={shown}
      onBlur={clearDraft}
      onValueChange={(next) => {
        setDraft(next)
        onChange(next ?? undefined)
      }}
    />
  )
}

/** A length of time as people write it: "1h 30m". */
function DurationInput({ label, value, onChange }: NumberInputProps) {
  const { builder, name } = useFilterCondition()
  const text =
    value === undefined ? "" : formatDuration(value, { locale: builder.locale })
  const { value: shown, setDraft, clearDraft } = useDraft(text)
  return (
    <Input
      aria-label={`${name}, ${label}`}
      placeholder={label}
      value={shown}
      onBlur={clearDraft}
      onChange={(event) => {
        setDraft(event.target.value)
        onChange(parseDuration(event.target.value))
      }}
    />
  )
}

function FilterDateValue() {
  const { builder, filter, name, change } = useFilterCondition()
  const { isRaised } = useBuilderSurface()
  const [open, setOpen] = React.useState(false)
  const { labels } = builder
  if (filter.operator === "within") {
    const chosen = DATA_TABLE_DATE_PRESETS.find(
      ({ value }) => value === filter.preset
    )
    const text = chosen && labels.preset(chosen.value, chosen.label)
    return (
      <ControlMenu
        label={labels.named(name, text ?? labels.choose)}
        variant="outline"
        size="default"
        isRaised={isRaised}
        className="cn-filter-builder-picker w-full"
        groups={[
          {
            id: "presets",
            items: DATA_TABLE_DATE_PRESETS.map(({ value, label }) => ({
              type: "check",
              id: value,
              label: labels.preset(value, label),
              isChecked: value === filter.preset,
              onSelect: () => change({ ...filter, preset: value }),
            })),
          },
        ]}
      >
        <PickerText text={text} placeholder={labels.choose} />
      </ControlMenu>
    )
  }
  const { from, to } = getFilterDays(filter)
  const toDate = (time: number | null) =>
    time === null ? null : new Date(time)
  const text = formatFilterDays(filter, builder.locale)
  return (
    <ControlPopover
      label={labels.chooseDate}
      triggerLabel={labels.named(name, text || labels.chooseDate)}
      variant="outline"
      className="cn-filter-builder-picker w-full"
      layout="calendar"
      isRaised={isRaised}
      open={open}
      onOpenChange={setOpen}
      trigger={<PickerText text={text} placeholder={labels.chooseDate} />}
    >
      {filter.operator === "between" ? (
        <ControlRangeCalendar
          label={labels.chooseDate}
          start={toDate(from)}
          end={toDate(to)}
          onSelect={(start, end) =>
            change({
              ...filter,
              ...toFilterDay(start),
              ...toFilterDay(end ?? undefined, "to"),
            })
          }
        />
      ) : (
        <ControlCalendar
          label={labels.chooseDate}
          value={toDate(from)}
          onSelect={(day) => {
            change({ ...filter, ...toFilterDay(day) })
            setOpen(false)
          }}
        />
      )}
    </ControlPopover>
  )
}

/** How many of the chosen options a condition writes out. */
const SHOWN_CHOICES = 2

function FilterChoiceValue({ property }: ValueFieldProps) {
  const { builder, filter, name, change } = useFilterCondition()
  const { hasFocus, isRaised } = useBuilderSurface()
  const { labels } = builder
  const picked = Array.isArray(filter.value) ? filter.value : []
  const choices = getPropertyChoices(property, picked)
  const chosen = choices.filter(({ value }) => picked.includes(value))
  const text = chosen.map(({ label }) => label).join(", ")
  return (
    <ControlPopover
      label={name}
      triggerLabel={text ? null : labels.named(name, labels.choose)}
      variant="outline"
      className="cn-filter-builder-picker w-full"
      layout="picker"
      isRaised={isRaised}
      trigger={
        chosen.length === 0 ? (
          <PickerText placeholder={labels.choose} />
        ) : (
          <>
            {/* Every one is in its name; there is room to show a few. */}
            <span className="sr-only">{labels.named(name, text)}</span>
            <span
              aria-hidden="true"
              className="cn-filter-builder-choices flex min-w-0 flex-1 items-center"
            >
              {chosen.slice(0, SHOWN_CHOICES).map((choice) => (
                <span
                  key={choice.value}
                  data-slot="filter-builder-choice"
                  className="cn-filter-builder-choice inline-flex min-w-0 items-center"
                >
                  {choice.icon}
                  <span className="truncate">{choice.label}</span>
                </span>
              ))}
              {chosen.length > SHOWN_CHOICES && (
                <span className="shrink-0">
                  {labels.moreChosen(chosen.length - SHOWN_CHOICES)}
                </span>
              )}
            </span>
            <PickerChevron />
          </>
        )
      }
    >
      <ControlOptions
        label={name}
        hasFocus={hasFocus}
        options={choices}
        selected={picked}
        onSelect={(value) => {
          const next = picked.includes(value)
            ? picked.filter((entry) => entry !== value)
            : [...picked, value]
          change({ ...filter, value: next.length > 0 ? next : undefined })
        }}
      />
    </ControlPopover>
  )
}

function PickerText({
  text,
  placeholder,
}: {
  text?: string
  placeholder: string
}) {
  return (
    <>
      <span
        data-placeholder={!text || undefined}
        className="cn-filter-builder-text min-w-0 flex-1 truncate text-start"
      >
        {text || placeholder}
      </span>
      <PickerChevron />
    </>
  )
}

const VALUE_FIELDS: Record<
  DataTableFilterKind,
  React.ComponentType<ValueFieldProps>
> = {
  text: FilterTextValue,
  number: FilterNumberValue,
  date: FilterDateValue,
  option: FilterChoiceValue,
  multi: FilterChoiceValue,
  boolean: () => null,
}

export {
  FilterBuilder,
  FilterBuilderActions,
  FilterBuilderAdd,
  FilterBuilderAddGroup,
  FilterBuilderClear,
  FilterBuilderCondition,
  FilterBuilderGroup,
  FilterBuilderMatch,
  FilterBuilderMenu,
  FilterBuilderOperator,
  FilterBuilderPopover,
  FilterBuilderProperty,
  FilterBuilderRoot,
  FilterBuilderRows,
  FilterBuilderValue,
  useFilterBuilderContext,
  useFilterCondition,
  type FilterBuilderPopoverProps,
  type FilterBuilderProps,
  type FilterBuilderRootProps,
  type FilterBuilderRow,
  type FilterCondition,
}
export {
  FILTER_BUILDER_LABELS,
  type FilterBuilderLabels,
} from "@/registry/bases/__base__/lib/filter-builder-labels"
export {
  countFilters,
  createFilter,
  getActiveFilters,
  isFilterGroup,
  NO_FILTERS,
  queryRecords,
  type FilterItem,
  type FilterOperators,
  type FilterPath,
} from "@/registry/bases/__base__/lib/filter-builder-model"
export { resolveDateFilter }
export {
  comparePropertySort,
  matchesPropertyFilters,
  type PropertyFilter,
  type PropertyFilterGroup,
  type PropertySort,
} from "@/registry/bases/__base__/lib/property-model"
export {
  FILTER_MENU_SURFACE,
  useFilterBuilder,
  type FilterBuilderController,
  type FilterCommand,
  type FilterCommandContext,
  type FilterCommands,
  type UseFilterBuilderOptions,
} from "@/registry/bases/__base__/hooks/use-filter-builder"
export {
  SORT_MENU_SURFACE,
  useSortBuilder,
  type SortBuilderController,
  type SortCommand,
  type SortCommandContext,
  type SortCommands,
  type UseSortBuilderOptions,
} from "@/registry/bases/__base__/hooks/use-sort-builder"
export {
  SortBuilder,
  SortBuilderActions,
  SortBuilderAdd,
  SortBuilderClear,
  SortBuilderDirection,
  SortBuilderMenu,
  SortBuilderPanel,
  SortBuilderPopover,
  SortBuilderProperty,
  SortBuilderRoot,
  SortBuilderRow,
  SortBuilderRows,
  useSortBuilderContext,
  useSortItem,
  type SortBuilderPopoverProps,
  type SortBuilderProps,
  type SortBuilderRootProps,
  type SortItem,
} from "@/registry/bases/__base__/ui/sort-builder"
