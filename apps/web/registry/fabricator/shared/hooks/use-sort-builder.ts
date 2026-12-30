"use client"

// The state behind a sort builder: the properties records are sorted by, first
// to last, and the commands that change them.
import * as React from "react"

import {
  type CommandApi,
  useCommandList,
} from "@/registry/bases/__base__/hooks/use-command-list"
import {
  type Command,
  type CommandChanges,
} from "@/registry/bases/__base__/lib/command-set"
import {
  FILTER_BUILDER_LABELS,
  type FilterBuilderLabels,
} from "@/registry/bases/__base__/lib/filter-builder-labels"
import {
  addSort,
  changeSort,
  moveSort,
} from "@/registry/bases/__base__/lib/filter-builder-model"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"
import { type PropertySort } from "@/registry/bases/__base__/lib/property-model"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-types"

type SortCommandSource = "pointer" | "key" | "menu" | "button" | "code"

type SortCommandContext = {
  /** The builder, with its sorts and everything it can do. */
  builder: SortBuilderController
  /** The sort it's about; none for `add` and `clear`. */
  index?: number
  /** Its property, or the one to add. */
  property?: PropertyDefinition
  /** What it becomes, for `change`. */
  next?: Partial<PropertySort>
  /** Its new place, for `reorder`. */
  toIndex?: number
  source: SortCommandSource
  surface?: string
}

/** What `runCommand` takes beside an id. */
type SortCommandDetails = Partial<Omit<SortCommandContext, "builder">>

type SortCommand = Command<SortCommandContext>

/**
 * Changes what people can do: `add`, `change`, `reorder`, `move-up`,
 * `move-down`, `remove` and `clear`. `false` turns one off, an object changes
 * part of it, and an id we don't have adds one to a sort's menu.
 */
type SortCommands = CommandChanges<SortCommandContext>

/** The menu of a sort. */
const SORT_MENU_SURFACE = "sort-menu"

function createSortCommands(labels: FilterBuilderLabels): SortCommand[] {
  const moveBy = (delta: -1 | 1) => ({
    surfaces: [SORT_MENU_SURFACE],
    group: "move",
    isShown: ({ builder, index }: SortCommandContext) =>
      index !== undefined &&
      builder.value[index + delta] !== undefined &&
      builder.canRunCommand("reorder", { index }),
    run: ({ builder, index, source }: SortCommandContext) => {
      if (index !== undefined)
        builder.runCommand("reorder", {
          index,
          toIndex: index + delta,
          source,
        })
    },
  })
  return [
    {
      id: "add",
      label: labels.addSort,
      isShown: ({ builder }) => builder.available.length > 0,
      run: ({ builder, property }) => {
        if (property) builder.change((sort) => addSort(sort, property.id))
      },
    },
    {
      id: "change",
      label: labels.sortBy,
      run: ({ builder, index, next }) => {
        if (index !== undefined && next)
          builder.change((sort) => changeSort(sort, index, next))
      },
    },
    {
      id: "reorder",
      label: labels.move,
      isShown: ({ builder }) => builder.value.length > 1,
      run: ({ builder, index, toIndex }) => {
        if (index !== undefined && toIndex !== undefined && index !== toIndex)
          builder.move(index, toIndex)
      },
    },
    {
      id: "move-up",
      label: labels.moveUp,
      shortcut: "alt+shift+up",
      ...moveBy(-1),
    },
    {
      id: "move-down",
      label: labels.moveDown,
      shortcut: "alt+shift+down",
      ...moveBy(1),
    },
    {
      id: "remove",
      label: labels.remove,
      surfaces: [SORT_MENU_SURFACE],
      group: "remove",
      isShown: ({ index }) => index !== undefined,
      run: ({ builder, index }) =>
        builder.change((sort) => sort.filter((_, at) => at !== index)),
    },
    {
      id: "clear",
      label: labels.clearAll,
      isShown: ({ builder }) => builder.value.length > 1,
      run: ({ builder }) => builder.change(() => []),
    },
  ]
}

const NO_SORTS: readonly PropertySort[] = []

type UseSortBuilderOptions = {
  /** What people can sort by, in this order. */
  properties: readonly PropertyDefinition[]
  /** The sorts, first to last; none when left out. */
  value: readonly PropertySort[] | undefined
  onValueChange: (value: PropertySort[]) => void
  commands?: SortCommands
  labels?: Partial<FilterBuilderLabels>
  locale?: string
}

type SortBuilderController = CommandApi<
  SortCommandContext,
  SortCommandDetails
> & {
  value: readonly PropertySort[]
  properties: readonly PropertyDefinition[]
  /** The ones not sorted by yet. */
  available: readonly PropertyDefinition[]
  /** By id; none when it was deleted. */
  getProperty(id: string): PropertyDefinition | undefined
  labels: FilterBuilderLabels
  locale: string
  /** Said after a move. */
  announcement: string
  /** Changes the sorts from what they are at that moment. */
  change(
    update: (value: readonly PropertySort[]) => readonly PropertySort[]
  ): void
  /** Puts a sort in another place, and says so. */
  move(from: number, to: number): void
}

function useSortBuilder(options: UseSortBuilderOptions): SortBuilderController {
  const { properties, value = NO_SORTS, commands } = options
  const locale = useLocale(options.locale)
  const labels = useLabels(FILTER_BUILDER_LABELS, options.labels)
  const byId = React.useMemo(
    () => new Map(properties.map((property) => [property.id, property])),
    [properties]
  )
  const [announcement, setAnnouncement] = React.useState("")
  // Two changes can come before the app draws the first, so the second starts
  // from here.
  const latest = React.useRef(value)
  React.useLayoutEffect(() => {
    latest.current = value
  }, [value])

  const defaults = React.useMemo(() => createSortCommands(labels), [labels])
  function change(
    update: (value: readonly PropertySort[]) => readonly PropertySort[]
  ) {
    const next = [...update(latest.current)]
    latest.current = next
    options.onValueChange(next)
  }
  function move(from: number, to: number) {
    const moved = latest.current[from]
    if (!moved) return
    change((sort) => moveSort(sort, from, to))
    // The rows can't show it to someone who doesn't see them.
    setAnnouncement(
      labels.moved(
        byId.get(moved.propertyId)?.name ?? labels.deletedProperty,
        to + 1,
        latest.current.length
      )
    )
  }
  const state = {
    value,
    properties,
    available: properties.filter(
      ({ id }) => !value.some(({ propertyId }) => propertyId === id)
    ),
    getProperty: (id: string) => byId.get(id),
    labels,
    locale,
    announcement,
    change,
    move,
  }
  const api = useCommandList<SortCommandContext, SortCommandDetails>(
    defaults,
    commands,
    ({ source = "code", ...details } = {}) => {
      const id =
        details.index === undefined
          ? undefined
          : value[details.index]?.propertyId
      return {
        property: id === undefined ? undefined : byId.get(id),
        ...details,
        source,
        builder,
      }
    }
  )
  // What a command sees is the builder with its commands.
  const builder: SortBuilderController = { ...state, ...api }
  return builder
}

export {
  SORT_MENU_SURFACE,
  useSortBuilder,
  type SortBuilderController,
  type SortCommand,
  type SortCommandContext,
  type SortCommandDetails,
  type SortCommands,
  type SortCommandSource,
  type UseSortBuilderOptions,
}
