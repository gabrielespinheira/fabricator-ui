// What a filter builder does to a group of conditions: adds, changes, wraps
// and removes them by where they are. It holds no words and draws nothing, so
// an app can build the same filters from a form of its own.

import {
  type DataTableEmptyValues,
  type DataTableFilterKind,
  type DataTableOperator,
  getDefaultOperator,
  getFilterDays,
  getOperators,
  needsFilterValue,
} from "./data-table-model"
import {
  compareRecords,
  getPropertyFilterKind,
  isPropertyFilterActive,
  matchesPropertyFilters,
  type PropertyFilter,
  type PropertyFilterGroup,
  type PropertySort,
} from "./property-model"
import { type PropertyDefinition, type PropertyTypeMap } from "./property-types"

type FilterItem = PropertyFilter | PropertyFilterGroup

/** Where a condition is: its place in each group on the way to it. */
type FilterPath = readonly number[]

const NO_FILTERS: PropertyFilterGroup = { match: "all", filters: [] }

function isFilterGroup(item: FilterItem): item is PropertyFilterGroup {
  return "filters" in item
}

/** The conditions an app offers: some of each kind's, or by the property. */
type FilterOperators =
  | Partial<Record<DataTableFilterKind, readonly DataTableOperator[]>>
  | ((property: PropertyDefinition) => readonly DataTableOperator[] | undefined)

/** What people can ask of a property, its default first. */
function getPropertyOperators(
  property: PropertyDefinition,
  types?: PropertyTypeMap,
  operators?: FilterOperators
) {
  const kind = getPropertyFilterKind(property, types)
  const offered = getFilterOperators(
    kind,
    typeof operators === "function" ? operators(property) : operators?.[kind]
  )
  if ((kind !== "option" && kind !== "multi") || property.options)
    return offered
  // With nothing to pick from, as with files, only whether there is a value.
  return getOperators(kind).filter(({ value }) => !needsFilterValue(value))
}

/** A condition on a property, waiting for its value. */
function createFilter(
  property: PropertyDefinition,
  types?: PropertyTypeMap,
  operators?: FilterOperators
): PropertyFilter {
  const [first] = getPropertyOperators(property, types, operators)
  return {
    propertyId: property.id,
    operator:
      first?.value ??
      getDefaultOperator(getPropertyFilterKind(property, types)),
  }
}

/** The group with one of its items changed, or removed when it becomes none. */
function updateFilter(
  group: PropertyFilterGroup,
  [index, ...rest]: FilterPath,
  change: (item: FilterItem) => FilterItem | undefined
): PropertyFilterGroup {
  return {
    ...group,
    filters: group.filters.flatMap((item, at) => {
      if (at !== index) return [item]
      if (rest.length > 0 && isFilterGroup(item))
        return [updateFilter(item, rest, change)]
      return change(item) ?? []
    }),
  }
}

/** Puts an item at the end of a group; the path of the group, not of the item. */
function addFilter(
  group: PropertyFilterGroup,
  path: FilterPath,
  item: FilterItem
): PropertyFilterGroup {
  if (path.length === 0) return { ...group, filters: [...group.filters, item] }
  return updateFilter(group, path, (inside) =>
    isFilterGroup(inside)
      ? { ...inside, filters: [...inside.filters, item] }
      : inside
  )
}

/** Without the item, and without a group it leaves empty. */
function removeFilter(
  group: PropertyFilterGroup,
  path: FilterPath
): PropertyFilterGroup {
  const next = updateFilter(group, path, () => undefined)
  const parent = path.slice(0, -1)
  if (parent.length === 0) return next
  const holder = getFilter(next, parent)
  return holder && isFilterGroup(holder) && holder.filters.length === 0
    ? removeFilter(next, parent)
    : next
}

function getFilter(
  group: PropertyFilterGroup,
  [index, ...rest]: FilterPath
): FilterItem | undefined {
  const item = index === undefined ? group : group.filters[index]
  if (!item || rest.length === 0) return item
  return isFilterGroup(item) ? getFilter(item, rest) : undefined
}

/** The item twice, the copy right after it. */
function duplicateFilter(
  group: PropertyFilterGroup,
  path: FilterPath
): PropertyFilterGroup {
  const parent = path.slice(0, -1)
  const index = path.at(-1) ?? 0
  const holder = getFilter(group, parent)
  if (!holder || !isFilterGroup(holder)) return group
  const copied = {
    ...holder,
    filters: holder.filters.flatMap((item, at) =>
      at === index ? [item, item] : [item]
    ),
  }
  return parent.length === 0
    ? copied
    : updateFilter(group, parent, () => copied)
}

/** A condition in a group of its own, for more beside it. */
function wrapFilter(
  group: PropertyFilterGroup,
  path: FilterPath
): PropertyFilterGroup {
  return updateFilter(group, path, (item) => ({
    // The other rule from the one around it, or it would change nothing.
    match: group.match === "all" ? "any" : "all",
    filters: [item],
  }))
}

/** How many groups deep an item sits, or could go. */
function getFilterDepth(item: FilterItem): number {
  if (!isFilterGroup(item)) return 0
  return 1 + Math.max(0, ...item.filters.map(getFilterDepth))
}

/** What a condition keeps when its operator changes: all that still applies. */
function changeOperator(
  filter: PropertyFilter,
  operator: DataTableOperator
): PropertyFilter {
  const { propertyId, value, to, day, toDay, preset } = filter
  const next = { propertyId, operator }
  if (!needsFilterValue(operator)) return next
  if (operator === "within") return preset ? { ...next, preset } : next
  return {
    ...next,
    ...(value === undefined ? {} : { value }),
    ...(day === undefined ? {} : { day }),
    ...(operator === "between" && to !== undefined ? { to } : {}),
    ...(operator === "between" && toDay !== undefined ? { toDay } : {}),
  }
}

/** Points a condition at another property, keeping what they compare alike. */
function changeFilterProperty(
  filter: PropertyFilter,
  from: PropertyDefinition | undefined,
  to: PropertyDefinition,
  types?: PropertyTypeMap,
  operators?: FilterOperators
): PropertyFilter {
  if (from?.id === to.id) return filter
  const kind = getPropertyFilterKind(to, types)
  const isAlike =
    from !== undefined &&
    kind === getPropertyFilterKind(from, types) &&
    // Another property's options mean nothing here.
    kind !== "option" &&
    kind !== "multi" &&
    getPropertyOperators(to, types, operators).some(
      ({ value }) => value === filter.operator
    )
  return isAlike
    ? { ...filter, propertyId: to.id }
    : createFilter(to, types, operators)
}

/** The conditions of a kind, or the ones of them an app chose, in its order. */
function getFilterOperators(
  kind: DataTableFilterKind,
  chosen?: readonly DataTableOperator[]
) {
  const all = getOperators(kind)
  if (!chosen) return all
  const offered = chosen.flatMap(
    (operator) => all.find(({ value }) => value === operator) ?? []
  )
  return offered.length > 0 ? offered : all
}

/**
 * Only what narrows the records: no unfinished conditions, none on a property
 * that is gone and no empty groups. For a request, or a count beside a button.
 */
function getActiveFilters(
  group: PropertyFilterGroup,
  properties: ReadonlyMap<string, PropertyDefinition>,
  types?: PropertyTypeMap
): PropertyFilterGroup {
  return {
    match: group.match,
    filters: group.filters.flatMap((item): FilterItem[] => {
      if (!isPropertyFilterActive(item, properties, types)) return []
      return isFilterGroup(item)
        ? [getActiveFilters(item, properties, types)]
        : [item]
    }),
  }
}

/** How many conditions there are, those in groups included. */
function countFilters(group: PropertyFilterGroup): number {
  return group.filters.reduce(
    (count, item) => count + (isFilterGroup(item) ? countFilters(item) : 1),
    0
  )
}

/**
 * The records a filter keeps, in the order the sorts give them: for a list of
 * your own. Kanban and Data Table do it by themselves.
 */
function queryRecords<Item>(
  records: readonly Item[],
  {
    properties,
    getValue,
    filter,
    sort = [],
    types,
    emptyValues,
    now,
  }: {
    properties: readonly PropertyDefinition[]
    getValue: (item: Item, propertyId: string) => unknown
    filter?: PropertyFilterGroup
    sort?: readonly PropertySort[]
    /** Your own property types, from `createPropertyTypes`. */
    types?: PropertyTypeMap
    /** Which end empty values go to; last by default. */
    emptyValues?: DataTableEmptyValues
    /** What relative dates count from. */
    now?: number
  }
): Item[] {
  const byId = new Map(properties.map((property) => [property.id, property]))
  const kept = records.filter(
    (record) =>
      !filter ||
      matchesPropertyFilters(
        filter,
        byId,
        (propertyId) => getValue(record, propertyId),
        types,
        now
      )
  )
  if (sort.length === 0) return kept
  const options = { sort, properties: byId, getValue, types, emptyValues }
  return kept.sort((left, right) => compareRecords(left, right, options))
}

const dayFormats = new Map<string, Intl.DateTimeFormat>()

/** The days a date condition holds, as people read them; empty before a pick. */
function formatFilterDays(filter: PropertyFilter, locale: string) {
  let format = dayFormats.get(locale)
  if (!format) {
    // Written in UTC from the day's own numbers, so no time zone moves it.
    format = new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      dateStyle: "medium",
    })
    dayFormats.set(locale, format)
  }
  const toUTC = (time: number) => {
    const day = new Date(time)
    return Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())
  }
  const { from, to } = getFilterDays(filter)
  if (from === null) return ""
  if (filter.operator !== "between" || to === null)
    return format.format(toUTC(from))
  const start = toUTC(Math.min(from, to))
  const end = toUTC(Math.max(from, to))
  // Hermes has no `formatRange`: there both days are written in full.
  return typeof format.formatRange === "function"
    ? format.formatRange(start, end)
    : `${format.format(start)} – ${format.format(end)}`
}

/** Another property to sort by, after the ones there are. */
function addSort(
  sort: readonly PropertySort[],
  propertyId: string
): PropertySort[] {
  return [
    ...sort.filter((entry) => entry.propertyId !== propertyId),
    { propertyId, direction: "asc" },
  ]
}

/** One sort changed; a property is never sorted by twice. */
function changeSort(
  sort: readonly PropertySort[],
  index: number,
  change: Partial<PropertySort>
): PropertySort[] {
  return sort.flatMap((entry, at) => {
    if (at === index) return [{ ...entry, ...change }]
    return entry.propertyId === change.propertyId ? [] : [entry]
  })
}

/** One sort in another place. */
function moveSort(
  sort: readonly PropertySort[],
  from: number,
  to: number
): PropertySort[] {
  const moved = sort[from]
  const rest = sort.filter((_, at) => at !== from)
  return moved ? [...rest.slice(0, to), moved, ...rest.slice(to)] : rest
}

export {
  addFilter,
  addSort,
  changeFilterProperty,
  changeOperator,
  changeSort,
  countFilters,
  createFilter,
  duplicateFilter,
  formatFilterDays,
  getActiveFilters,
  getFilter,
  getFilterDepth,
  getFilterOperators,
  getPropertyOperators,
  isFilterGroup,
  moveSort,
  NO_FILTERS,
  queryRecords,
  removeFilter,
  updateFilter,
  wrapFilter,
  type FilterItem,
  type FilterOperators,
  type FilterPath,
}
