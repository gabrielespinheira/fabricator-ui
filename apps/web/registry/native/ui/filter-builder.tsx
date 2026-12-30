// Filters people build themselves: conditions on any property, matched all or
// any, in groups. Every part is exported and takes children, so an app moves,
// drops or replaces one and keeps the rest.
import * as React from "react"
import { ListFilterIcon, PlusIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Keyboard, View } from "react-native"

import {
  FILTER_MENU_SURFACE,
  type FilterBuilderController,
  type FilterCommandDetails,
  useFilterBuilder,
  type UseFilterBuilderOptions,
} from "@/registry/fabricator/shared/hooks/use-filter-builder"
import {
  DATA_TABLE_DATE_PRESETS,
  type DataTableFilterKind,
  getFilterDays,
  needsFilterValue,
  resolveDateFilter,
  toFilterDay,
} from "@/registry/fabricator/shared/lib/data-table-model"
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
} from "@/registry/fabricator/shared/lib/filter-builder-model"
import { commitNumberText } from "@/registry/fabricator/shared/lib/input-number-model"
import {
  formatDuration,
  getNumberControl,
  getPropertyFilterKind,
  getPropertyValueOptions,
  parseDuration,
  type PropertyFilter,
  type PropertyFilterGroup,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  type PropertyDefinition,
  resolveProperty,
} from "@/registry/fabricator/shared/lib/property-types"
import {
  BuilderCount,
  BuilderMenu,
  BuilderPanel,
  BuilderPicker,
  BuilderPopover,
  type BuilderPopoverProps,
  BuilderPropertyPicker,
  PickerChevron,
  PickerText,
  useWideBuilder,
} from "@/registry/native/lib/filter-builder-controls"
import {
  getPropertyChoices,
  PropertyAvatar,
  PropertyIcon,
  PropertyMark,
} from "@/registry/native/lib/property-marks"
import { Button } from "@/registry/native/ui/button"
import { Calendar } from "@/registry/native/ui/calendar"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

// MARK: What the parts read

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

type BuilderScope = FilterBuilderSlots & { builder: FilterBuilderController }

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

// MARK: The whole

type FilterBuilderRootProps = FilterBuilderSlots &
  UseFilterBuilderOptions & { children?: React.ReactNode }

/** Holds the filter for the parts inside it, laid out as you like. */
function FilterBuilderRoot({
  renderValue,
  children,
  ...options
}: FilterBuilderRootProps) {
  const builder = useFilterBuilder(options)
  const scope = { builder, renderValue }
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

/** The builder in a drawer, behind a button that counts what is on. */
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
  const scope = useBuilderScope()
  const { labels, activeCount } = scope.builder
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
            <ListFilterIcon />
            <Text>{labels.filter}</Text>
            <BuilderCount count={activeCount} />
          </>
        )
      }
    >
      {/* A sheet draws outside this tree, so the parts get their scope again. */}
      <BuilderContext value={scope}>{children}</BuilderContext>
    </BuilderPopover>
  )
}

// MARK: Groups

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
}: React.ComponentProps<typeof View>) {
  const { builder, path } = useFilterGroup()
  const { labels } = builder
  if (path.length === 0)
    return (
      <BuilderPanel
        role="group"
        accessibilityLabel={labels.filter}
        data-slot="filter-builder"
        className={cn("cn-filter-builder", className)}
        {...props}
      >
        {children}
      </BuilderPanel>
    )
  return (
    <View
      role="group"
      accessibilityLabel={labels.group}
      data-slot="filter-builder-group"
      className={cn(
        "cn-filter-builder-group cn-filter-builder-group-box flex-col",
        className
      )}
      {...props}
    >
      {children}
    </View>
  )
}

/** "Match all of these": how the group's conditions combine, and its menu. */
function FilterBuilderMatch({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children">) {
  const { builder, path, group } = useFilterGroup()
  const { labels } = builder
  const names = { all: labels.all, any: labels.any }
  const isEmpty = group.filters.length === 0
  if (isEmpty && path.length === 0) return null
  return (
    <View
      data-slot="filter-builder-match"
      className={cn("cn-filter-builder-match flex-row items-center", className)}
      {...props}
    >
      {!isEmpty && (
        <>
          {labels.match ? (
            <Text className="cn-filter-builder-match-text">{labels.match}</Text>
          ) : null}
          <BuilderPicker
            label={labels.matchName}
            triggerLabel={labels.named(labels.matchName, names[group.match])}
            size="sm"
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
            <Text className="cn-filter-builder-text">{names[group.match]}</Text>
            <PickerChevron />
          </BuilderPicker>
          {labels.matchEnd ? (
            <Text
              numberOfLines={1}
              className="cn-filter-builder-match-text shrink"
            >
              {labels.matchEnd}
            </Text>
          ) : null}
        </>
      )}
      {/* A group's box takes the drawer's whole width, so its menu is inside. */}
      {path.length > 0 && <FilterBuilderMenu />}
    </View>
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
  const isWide = useWideBuilder()
  if (group.filters.length === 0)
    return path.length === 0 ? (
      <Text
        data-slot="filter-builder-empty"
        className="cn-filter-builder-empty"
      >
        {builder.labels.noConditions}
      </Text>
    ) : null
  return (
    <View
      data-slot="filter-builder-rows"
      data-wide={isWide}
      className="cn-filter-builder-rows flex-col"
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
    </View>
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
  return <PathContext value={own}>{children(own)}</PathContext>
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
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="filter-builder-actions"
      className={cn(
        "cn-filter-builder-actions flex-row flex-wrap items-center",
        className
      )}
      {...props}
    >
      {children}
    </View>
  )
}

/** Asks which property, then adds a condition on it. */
function FilterBuilderAdd() {
  const { builder, path } = useFilterGroup()
  const command = builder.getCommand("add", { path })
  if (!command) return null
  return (
    <BuilderPropertyPicker
      label={command.label}
      variant="ghost"
      className="cn-filter-builder-add"
      properties={builder.properties}
      onSelect={(property) =>
        builder.runCommand("add", { path, property, source: "button" })
      }
    >
      <PlusIcon />
      <Text>{command.label}</Text>
    </BuilderPropertyPicker>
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
      onPress={() =>
        builder.runCommand("add-group", { path, source: "button" })
      }
    >
      <PlusIcon />
      <Text>{command.label}</Text>
    </Button>
  )
}

/** Takes every condition away; only on the whole filter. */
function FilterBuilderClear() {
  const { builder, path } = useFilterGroup()
  const command = path.length === 0 ? builder.getCommand("clear") : undefined
  if (!command) return null
  return (
    <Button
      variant="ghost"
      className="cn-filter-builder-clear"
      disabled={!command.canRun}
      onPress={() => builder.runCommand("clear", { source: "button" })}
    >
      {command.label}
    </Button>
  )
}

/** The ⋯ of a condition or a group: every command offered on it. */
function FilterBuilderMenu({ className }: { className?: string }) {
  const { builder } = useBuilderScope()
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
      onRun={(id) =>
        builder.runCommand(id, { ...details, surface: FILTER_MENU_SURFACE })
      }
    />
  )
}

// MARK: Conditions

/**
 * One condition: a property, what is asked of it, and a value. On a phone the
 * value has a line of its own, under the rest.
 */
function FilterBuilderCondition({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { filter, property, name } = useFilterCondition()
  const isWide = useWideBuilder()
  return (
    <View
      role="group"
      accessibilityLabel={name}
      data-slot="filter-builder-condition"
      data-deleted={!property}
      data-valueless={!needsFilterValue(filter.operator)}
      data-wide={isWide}
      className={cn(
        "cn-filter-builder-condition flex-row flex-wrap items-center data-[wide=true]:flex-nowrap",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          <FilterBuilderProperty />
          <FilterBuilderOperator />
          {isWide && <FilterBuilderValue />}
          <FilterBuilderMenu />
          {!isWide && <FilterBuilderValue />}
        </>
      )}
    </View>
  )
}

/** Which property a condition is on. */
function FilterBuilderProperty() {
  const { builder, filter, property, name, change } = useFilterCondition()
  const { labels, operators, properties, types } = builder
  const isWide = useWideBuilder()
  return (
    <View
      data-wide={isWide}
      className="cn-filter-builder-property min-w-0 grow data-[wide=true]:grow-0"
    >
      <BuilderPropertyPicker
        label={labels.property}
        triggerLabel={labels.named(labels.property, name)}
        className="cn-filter-builder-picker"
        properties={properties}
        selected={property?.id}
        onSelect={(next) =>
          change(changeFilterProperty(filter, property, next, types, operators))
        }
      >
        {property && <PropertyIcon property={property} size={16} />}
        {property ? (
          <PickerText text={name} />
        ) : (
          // Grey, as nothing answers to it.
          <PickerText placeholder={name} />
        )}
      </BuilderPropertyPicker>
    </View>
  )
}

/** What is asked of the property: is any of, is before, is empty. */
function FilterBuilderOperator() {
  const { builder, filter, property, kind, change } = useFilterCondition()
  const isWide = useWideBuilder()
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
    <View
      data-wide={isWide}
      className="cn-filter-builder-operator min-w-0 grow data-[wide=true]:grow-0"
    >
      <BuilderPicker
        label={labels.condition}
        triggerLabel={labels.named(labels.condition, name)}
        className="cn-filter-builder-picker"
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
        <PickerText text={name} />
      </BuilderPicker>
    </View>
  )
}

/** The value a condition compares with; nothing when it needs none. */
function FilterBuilderValue({ children }: { children?: React.ReactNode }) {
  const { renderValue } = useBuilderScope()
  const condition = useFilterCondition()
  const isWide = useWideBuilder()
  const { filter, property, kind } = condition
  if (!property || !needsFilterValue(filter.operator)) return null
  const Field = VALUE_FIELDS[kind]
  return (
    <View
      data-slot="filter-builder-value"
      data-wide={isWide}
      className="cn-filter-builder-value min-w-0 basis-full flex-row items-center data-[wide=true]:flex-1 data-[wide=true]:basis-0"
    >
      {children ?? renderValue?.(condition) ?? <Field property={property} />}
    </View>
  )
}

type ValueFieldProps = { property: PropertyDefinition }

/**
 * A field's text while it is typed in. An app may answer a change later, in a
 * transition or through its address, and the field can't wait for it.
 */
function useDraft(value: string) {
  const [draft, setDraft] = React.useState<string | null>(null)
  return { value: draft ?? value, setDraft, clearDraft: () => setDraft(null) }
}

function FilterTextValue() {
  const { builder, filter, name, change } = useFilterCondition()
  const { labels } = builder
  const text = typeof filter.value === "string" ? filter.value : ""
  const { value, setDraft, clearDraft } = useDraft(text)
  return (
    <Input
      accessibilityLabel={`${name}, ${labels.value}`}
      placeholder={labels.value}
      className="min-w-0 flex-1"
      value={value}
      onBlur={clearDraft}
      onChangeText={(next) => {
        setDraft(next)
        change({ ...filter, value: next || undefined })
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
          <Text className="cn-filter-builder-and">{labels.and}</Text>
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
  const { locale } = builder
  const { format, step, suffix } = getNumberControl(property)
  // Compared as the percent people read.
  const unit = property.type === "progress" ? "%" : suffix
  return (
    <Input
      type="number"
      steppers="none"
      locale={locale}
      step={step}
      format={format}
      endAddon={unit ? <Text>{unit}</Text> : undefined}
      accessibilityLabel={`${name}, ${label}`}
      placeholder={label}
      className="min-w-0 flex-1"
      value={value ?? null}
      // As it is typed: the drawer can close before the field is left.
      onChangeText={(text) =>
        onChange(commitNumberText(text, { locale, format }) ?? undefined)
      }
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
      accessibilityLabel={`${name}, ${label}`}
      placeholder={label}
      className="min-w-0 flex-1"
      value={shown}
      onBlur={clearDraft}
      onChangeText={(next) => {
        setDraft(next)
        onChange(parseDuration(next))
      }}
    />
  )
}

function FilterDateValue() {
  const { builder, filter, name, change } = useFilterCondition()
  const [open, setOpen] = React.useState(false)
  const { labels } = builder
  if (filter.operator === "within") {
    const chosen = DATA_TABLE_DATE_PRESETS.find(
      ({ value }) => value === filter.preset
    )
    const text = chosen && labels.preset(chosen.value, chosen.label)
    return (
      <BuilderPicker
        label={name}
        triggerLabel={labels.named(name, text ?? labels.choose)}
        className="cn-filter-builder-picker min-w-0 flex-1"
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
      </BuilderPicker>
    )
  }
  const { from, to } = getFilterDays(filter)
  const toDate = (time: number | null) =>
    time === null ? undefined : new Date(time)
  const text = formatFilterDays(filter, builder.locale)
  return (
    <>
      <Button
        variant="outline"
        accessibilityLabel={labels.named(name, text || labels.chooseDate)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="cn-filter-builder-picker min-w-0 flex-1"
        onPress={() => {
          Keyboard.dismiss()
          setOpen(true)
        }}
      >
        <PickerText text={text} placeholder={labels.chooseDate} />
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <View className="cn-filter-builder-drawer flex-col">
            <DrawerTitle className="cn-filter-builder-drawer-title">
              {name}
            </DrawerTitle>
            {filter.operator === "between" ? (
              <Calendar
                mode="range"
                className="self-center"
                selected={{ from: toDate(from), to: toDate(to) }}
                defaultMonth={toDate(from)}
                onSelect={(range) => {
                  if (range?.from)
                    change({
                      ...filter,
                      ...toFilterDay(range.from),
                      ...toFilterDay(range.to, "to"),
                    })
                }}
              />
            ) : (
              <Calendar
                mode="single"
                required
                className="self-center"
                selected={toDate(from)}
                defaultMonth={toDate(from)}
                onSelect={(day: Date | undefined) => {
                  if (!day) return
                  change({ ...filter, ...toFilterDay(day) })
                  setOpen(false)
                }}
              />
            )}
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

/** How many of the chosen options a condition writes out. */
const SHOWN_CHOICES = 2

function FilterChoiceValue({ property }: ValueFieldProps) {
  const { builder, filter, name, change } = useFilterCondition()
  const { labels } = builder
  const picked = Array.isArray(filter.value) ? filter.value : []
  const chosen = getPropertyValueOptions(property, picked)
  const text = chosen.map(({ label }) => label).join(", ")
  return (
    <BuilderPicker
      label={name}
      triggerLabel={labels.named(name, text || labels.choose)}
      className="cn-filter-builder-picker min-w-0 flex-1"
      groups={getPropertyChoices({
        property,
        selected: picked,
        staysOpen: true,
        onSelect: (value) => {
          const next = picked.includes(value)
            ? picked.filter((entry) => entry !== value)
            : [...picked, value]
          change({ ...filter, value: next.length > 0 ? next : undefined })
        },
      })}
    >
      {chosen.length === 0 ? (
        <PickerText placeholder={labels.choose} />
      ) : (
        <>
          <View className="cn-filter-builder-choices min-w-0 flex-1 flex-row items-center">
            {chosen.slice(0, SHOWN_CHOICES).map((option) => (
              <View
                key={option.value}
                data-slot="filter-builder-choice"
                className="cn-filter-builder-choice min-w-0 shrink flex-row items-center"
              >
                {property.type === "person" ? (
                  <PropertyAvatar person={option} />
                ) : (
                  <PropertyMark mark={option} />
                )}
                <Text
                  numberOfLines={1}
                  className="cn-filter-builder-text shrink"
                >
                  {option.label}
                </Text>
              </View>
            ))}
            {chosen.length > SHOWN_CHOICES && (
              <Text className="cn-filter-builder-text shrink-0">
                {labels.moreChosen(chosen.length - SHOWN_CHOICES)}
              </Text>
            )}
          </View>
          <PickerChevron />
        </>
      )}
    </BuilderPicker>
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
} from "@/registry/fabricator/shared/lib/filter-builder-labels"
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
} from "@/registry/fabricator/shared/lib/filter-builder-model"
export { resolveDateFilter }
export {
  comparePropertySort,
  matchesPropertyFilters,
  type PropertyFilter,
  type PropertyFilterGroup,
  type PropertySort,
} from "@/registry/fabricator/shared/lib/property-model"
export {
  FILTER_MENU_SURFACE,
  useFilterBuilder,
  type FilterBuilderController,
  type FilterCommand,
  type FilterCommandContext,
  type FilterCommands,
  type UseFilterBuilderOptions,
} from "@/registry/fabricator/shared/hooks/use-filter-builder"
export {
  SORT_MENU_SURFACE,
  useSortBuilder,
  type SortBuilderController,
  type SortCommand,
  type SortCommandContext,
  type SortCommands,
  type UseSortBuilderOptions,
} from "@/registry/fabricator/shared/hooks/use-sort-builder"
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
} from "@/registry/native/ui/sort-builder"
