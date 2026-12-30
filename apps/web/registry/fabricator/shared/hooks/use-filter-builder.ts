"use client"

// The state behind a filter builder: the group of conditions an app holds, and
// the commands that change it. The builder's parts read it; an app can call it
// alone for a filter of its own drawing.
import * as React from "react"

import {
  type CommandApi,
  useCommandList,
} from "@/registry/bases/__base__/hooks/use-command-list"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import {
  type Command,
  type CommandChanges,
} from "@/registry/bases/__base__/lib/command-set"
import {
  FILTER_BUILDER_LABELS,
  type FilterBuilderLabels,
} from "@/registry/bases/__base__/lib/filter-builder-labels"
import {
  addFilter,
  countFilters,
  createFilter,
  duplicateFilter,
  type FilterItem,
  type FilterOperators,
  type FilterPath,
  getActiveFilters,
  getFilter,
  isFilterGroup,
  NO_FILTERS,
  removeFilter,
  wrapFilter,
} from "@/registry/bases/__base__/lib/filter-builder-model"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"
import {
  type PropertyFilter,
  type PropertyFilterGroup,
} from "@/registry/bases/__base__/lib/property-model"
import {
  type PropertyDefinition,
  type PropertyTypeMap,
} from "@/registry/bases/__base__/lib/property-types"

type FilterCommandSource = "menu" | "button" | "code"

type FilterCommandContext = {
  /** The builder, with its conditions and everything it can do. */
  builder: FilterBuilderController
  /**
   * The condition or the group it's about, by its place in each group on the
   * way. `add` and `add-group` name the group they add to; `[]` is the whole
   * filter.
   */
  path: FilterPath
  /** What is there now. */
  item?: FilterItem
  /** The property of that condition, or of the one to add. */
  property?: PropertyDefinition
  /** What to put there, for `add` and `add-group`. */
  next?: FilterItem
  source: FilterCommandSource
  surface?: string
}

/** What `runCommand` takes beside an id. */
type FilterCommandDetails = Partial<Omit<FilterCommandContext, "builder">>

type FilterCommand = Command<FilterCommandContext>

/**
 * Changes what people can do: `add`, `add-group`, `duplicate`, `wrap`,
 * `remove` and `clear`. `false` turns one off, an object changes part of it,
 * and an id we don't have adds one to a condition's menu.
 */
type FilterCommands = CommandChanges<FilterCommandContext>

/** The menu of a condition or a group. */
const FILTER_MENU_SURFACE = "filter-menu"

function createFilterCommands(labels: FilterBuilderLabels): FilterCommand[] {
  const isItem = ({ path, item }: FilterCommandContext) =>
    path.length > 0 && item !== undefined
  return [
    {
      id: "add",
      label: labels.addCondition,
      isShown: ({ builder }) => builder.properties.length > 0,
      run: ({ builder, path, property, next }) => {
        const added = next ?? (property && builder.create(property))
        if (added) builder.change((filter) => addFilter(filter, path, added))
      },
    },
    {
      id: "add-group",
      label: labels.addGroup,
      isShown: ({ builder, path }) =>
        builder.properties.length > 0 && path.length < builder.maxDepth,
      run: ({ builder, path, item, next }) =>
        builder.change((filter) =>
          addFilter(
            filter,
            path,
            next ?? {
              // The other rule from the one around it: a group with the same
              // one changes nothing.
              match:
                item && isFilterGroup(item) && item.match === "any"
                  ? "all"
                  : "any",
              filters: [],
            }
          )
        ),
    },
    {
      id: "duplicate",
      label: labels.duplicate,
      surfaces: [FILTER_MENU_SURFACE],
      group: "edit",
      isShown: isItem,
      run: ({ builder, path }) =>
        builder.change((filter) => duplicateFilter(filter, path)),
    },
    {
      id: "wrap",
      label: labels.makeGroup,
      surfaces: [FILTER_MENU_SURFACE],
      group: "edit",
      isShown: (context) =>
        isItem(context) &&
        context.item !== undefined &&
        !isFilterGroup(context.item) &&
        context.path.length <= context.builder.maxDepth,
      run: ({ builder, path }) =>
        builder.change((filter) => wrapFilter(filter, path)),
    },
    {
      id: "remove",
      label: labels.remove,
      surfaces: [FILTER_MENU_SURFACE],
      group: "remove",
      isShown: isItem,
      run: ({ builder, path }) =>
        builder.change((filter) => removeFilter(filter, path)),
    },
    {
      id: "clear",
      label: labels.clearAll,
      isShown: ({ builder }) => builder.value.filters.length > 0,
      run: ({ builder }) =>
        builder.change((filter) => ({ ...filter, filters: [] })),
    },
  ]
}

type UseFilterBuilderOptions = {
  /** What people can filter by, in this order. */
  properties: readonly PropertyDefinition[]
  /** The conditions; none when left out. */
  value: PropertyFilterGroup | undefined
  onValueChange: (value: PropertyFilterGroup) => void
  /** How many groups can sit inside each other. None at `0`. */
  maxDepth?: number
  /** The conditions to offer: some of each kind's, or by the property. */
  operators?: FilterOperators
  commands?: FilterCommands
  labels?: Partial<FilterBuilderLabels>
  locale?: string
}

type FilterBuilderController = CommandApi<
  FilterCommandContext,
  FilterCommandDetails
> & {
  value: PropertyFilterGroup
  properties: readonly PropertyDefinition[]
  /** By id; none when it was deleted. */
  getProperty(id: string): PropertyDefinition | undefined
  types: PropertyTypeMap
  operators: FilterOperators | undefined
  maxDepth: number
  labels: FilterBuilderLabels
  locale: string
  /** How many conditions narrow the records now; unfinished ones don't. */
  activeCount: number
  /** Changes the filter from what it is at that moment. */
  change(update: (value: PropertyFilterGroup) => PropertyFilterGroup): void
  /** A condition on a property, waiting for its value. */
  create(property: PropertyDefinition): PropertyFilter
}

function useFilterBuilder(
  options: UseFilterBuilderOptions
): FilterBuilderController {
  const {
    properties,
    value = NO_FILTERS,
    maxDepth = 1,
    operators,
    commands,
  } = options
  const types = usePropertyTypes()
  const locale = useLocale(options.locale)
  const labels = useLabels(FILTER_BUILDER_LABELS, options.labels)
  const byId = React.useMemo(
    () => new Map(properties.map((property) => [property.id, property])),
    [properties]
  )
  // Two changes can come before the app draws the first, so the second starts
  // from here.
  const latest = React.useRef(value)
  React.useLayoutEffect(() => {
    latest.current = value
  }, [value])

  const defaults = React.useMemo(() => createFilterCommands(labels), [labels])
  const state = {
    value,
    properties,
    getProperty: (id: string) => byId.get(id),
    types,
    operators,
    maxDepth,
    labels,
    locale,
    activeCount: React.useMemo(
      () => countFilters(getActiveFilters(value, byId, types)),
      [byId, types, value]
    ),
    change(update: (value: PropertyFilterGroup) => PropertyFilterGroup) {
      const next = update(latest.current)
      if (next === latest.current) return
      latest.current = next
      options.onValueChange(next)
    },
    create: (property: PropertyDefinition) =>
      createFilter(property, types, operators),
  }
  const api = useCommandList<FilterCommandContext, FilterCommandDetails>(
    defaults,
    commands,
    (details) => {
      const path = details?.path ?? []
      const item = details?.item ?? getFilter(value, path)
      const property =
        details?.property ??
        (item && !isFilterGroup(item) ? byId.get(item.propertyId) : undefined)
      return {
        source: "code",
        ...details,
        builder,
        path,
        item,
        property,
      }
    }
  )
  // What a command sees is the builder with its commands.
  const builder: FilterBuilderController = { ...state, ...api }
  return builder
}

export {
  FILTER_MENU_SURFACE,
  useFilterBuilder,
  type FilterBuilderController,
  type FilterCommand,
  type FilterCommandContext,
  type FilterCommandDetails,
  type FilterCommands,
  type FilterCommandSource,
  type UseFilterBuilderOptions,
}
