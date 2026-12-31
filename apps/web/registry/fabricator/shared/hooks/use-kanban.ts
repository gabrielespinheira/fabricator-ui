"use client"

// A board's cards and everything people can do to them. The app owns the
// records; a change it answers with a promise shows at once and goes back, with
// Retry, when the promise rejects, and a new card follows the server's id.
import * as React from "react"

import {
  type KanbanCommandApi,
  type KanbanCommands,
  useKanbanCommands,
} from "@/registry/bases/__base__/hooks/use-kanban-commands"
import { useKanbanPages } from "@/registry/bases/__base__/hooks/use-kanban-pages"
import { useNotices } from "@/registry/bases/__base__/hooks/use-notices"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import type { DataTableEmptyValues } from "@/registry/bases/__base__/lib/data-table-model"
import {
  formatKanbanCount,
  KANBAN_LABELS,
  type KanbanLabels,
} from "@/registry/bases/__base__/lib/kanban-labels"
import {
  applyKanbanMove,
  getKanbanCover,
  getKanbanId,
  getKanbanPlacement,
  getKanbanRange,
  getKanbanTitle,
  groupKanbanItems,
  groupKanbanLanes,
  isKanbanFieldShown,
  type KanbanChange,
  type KanbanColumn,
  type KanbanLane,
  type KanbanLoader,
  type KanbanPage,
  type KanbanPlacement,
  mergeKanbanPage,
  readKanbanField,
  showKanbanField,
  unassignedColumn,
  unknownColumn,
} from "@/registry/bases/__base__/lib/kanban-model"
import {
  createEditStep,
  createInsertStep,
  createKanbanNames,
  createMoveStep,
  createRemoveStep,
  createRestoreStep,
  createReturnStep,
  type KanbanStep,
  NO_KANBAN_IDS,
  renameKanbanItems,
  reverseKanbanEdits,
} from "@/registry/bases/__base__/lib/kanban-steps"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"
import {
  type Notice,
  type NoticeHandler,
} from "@/registry/bases/__base__/lib/notice-model"
import {
  compareRecords,
  formatPropertyValue,
  isMultiProperty,
  matchesPropertyFilters,
  type PropertyDefinition,
  type PropertyFilterGroup,
  type PropertySort,
} from "@/registry/bases/__base__/lib/property-model"
import { type PropertyTypeMap } from "@/registry/bases/__base__/lib/property-types"
import {
  createTemporaryId,
  readSavedIds,
} from "@/registry/bases/__base__/lib/saved-ids"

type KanbanView = {
  /** The property whose values are the columns. */
  groupBy?: string
  search?: string
  filters?: PropertyFilterGroup
  sort?: readonly PropertySort[]
  hiddenColumns?: readonly string[]
  collapsedColumns?: readonly string[]
  collapsedLanes?: readonly string[]
  visibleProperties?: readonly string[]
  hideEmpty?: boolean
  colorColumns?: boolean
  /**
   * The files property whose first picture covers a card: the first one there
   * is when left out, none when null.
   */
  cover?: string | null
  /** Fills the cover's frame, or fits the whole picture in it. */
  coverFit?: "fill" | "fit"
}

/** What a composer knows about a card before the app makes it. */
type KanbanDraft = {
  title: string
  columnId: string
  laneId: string | null
  /** The value a drop on the column would write; null for "no value". */
  value: unknown
}

/** Anything the board tells people: a change saved, failed or refused. */
type KanbanNotice<Item = unknown> = Notice<KanbanChange<Item>> & {
  /**
   * A change the board already shows, as one card moved or edited: only
   * `onNotice` hears of it.
   */
  isQuiet?: boolean
}

/** A save the app turned down, kept until it's tried again or dismissed. */
type KanbanFailure<Item> = {
  change: KanbanChange<Item>
  inverse?: KanbanChange<Item>
  message: string
}

type KanbanOptions<Item> = {
  items?: readonly Item[]
  columns?: readonly KanbanColumn[]
  properties?: readonly PropertyDefinition[]
  groupBy?: string
  lanes?: readonly KanbanLane[]
  getLaneId?: (item: Item) => string | null
  getId?: (item: Item) => string
  /**
   * Writes the server's id on a card that was shown under a temporary one.
   * Without it, `item.id` is written.
   */
  setId?: (item: Item, id: string) => Item
  getTitle?: (item: Item) => string
  getColumnId?: (item: Item) => string | null
  getValue?: (item: Item, propertyId: string) => unknown
  setValue?: (item: Item, propertyId: string, value: unknown) => Item
  moveTo?: (item: Item, placement: KanbanPlacement) => Item
  /** Makes a card from a composer's draft. Without it columns have no composer. */
  createItem?: (draft: KanbanDraft) => Item
  /**
   * Makes a copy of a card, under an id of its own. Without it cards can't be
   * duplicated.
   */
  duplicateItem?: (item: Item) => Item
  /** Whether a card's menu offers Delete. Every card, by default. */
  canDelete?: (item: Item) => boolean
  canMove?: (item: Item, placement: KanbanPlacement) => boolean | string
  load?: KanbanLoader<Item>
  queryKey?: string
  pageSize?: number
  /**
   * The app searches, filters and sorts by `onViewChange`; the board shows the
   * cards it's given, in their order.
   */
  manual?: boolean
  /** Which end cards without a value sort to, both ways. Default last. */
  emptyValues?: DataTableEmptyValues
  pages?: ReadonlyMap<string, KanbanPage<Item>>
  onLoadMore?: (columnId: string) => void
  onRetry?: (columnId: string) => void
  /**
   * Every change to cards. Return a promise to show it while it saves: a
   * rejection puts it back and offers Retry, and
   * `{ ids: { [temporary]: real } }` gives new cards the server's ids.
   */
  onCardsChange?: (change: KanbanChange<Item>) => unknown
  onColumnsChange?: (columns: KanbanColumn[]) => void
  view?: KanbanView
  defaultView?: KanbanView
  onViewChange?: (view: KanbanView) => void
  /** The colors a column can take: palette names or any CSS color. */
  colors?: readonly string[]
  /**
   * Changes what people can do. By id: `false` turns a command off, an object
   * changes part of it, and an id we don't have adds one.
   */
  commands?: KanbanCommands<Item>
  /**
   * Every message: saved, failed or refused, with its Undo or Retry. Return
   * `false` to show it yourself.
   */
  onNotice?: NoticeHandler<KanbanNotice<Item>>
  /** Other words, over the ones of `LocaleProvider` or the root. */
  labels?: Partial<KanbanLabels>
  /** A BCP 47 tag for dates, times and numbers. */
  locale?: string
}

type KanbanGroupItems<Item> = {
  column: KanbanColumn
  items: readonly Item[]
}

/** Where a new card is being written. */
type KanbanComposing = {
  columnId: string
  laneId: string | null
  end: "start" | "end"
}

type KanbanState<Item> = {
  columns: readonly KanbanColumn[]
  /** The columns with their cards, in order. */
  groups: readonly KanbanGroupItems<Item>[]
  /** How many cards each column holds, on the board or not. */
  totals: ReadonlyMap<string, number>
  byId: ReadonlyMap<string, Item>
  lanes: readonly KanbanLane[] | undefined
  getLaneId: ((item: Item) => string | null) | undefined
  /** The id a card has now: the server's once it's saved. */
  getId: (item: Item) => string
  /** The id a card has now, by any it had. */
  resolveId: (id: string) => string
  /** The first id a card had, so a saved one keeps its element. */
  getCardKey: (id: string) => string
  getTitle: (item: Item) => string
  getValue: (item: Item, propertyId: string) => unknown
  properties: readonly PropertyDefinition[]
  group: PropertyDefinition | undefined
  groupBy: string | undefined
  isOwnGroup: boolean
  view: KanbanView
  setView: (view: KanbanView) => void
  /** Whether a search or a filter narrows the cards. */
  isFiltered: boolean
  /** Whether the app searches, filters and sorts. */
  isManual: boolean
  labels: KanbanLabels
  locale: string
  /** A number of cards, written for the locale. */
  formatCount: (count: number) => string
  /** The colors a column can take; the whole palette when unset. */
  colors: readonly string[] | undefined
  isSaving: boolean
  pendingIds: ReadonlySet<string>
  /** Messages waiting for someone to show them. */
  notices: readonly KanbanNotice<Item>[]
  /** The oldest save that failed and still waits for Retry or Dismiss. */
  failure: KanbanFailure<Item> | null
  /** Every save that failed, the oldest first. */
  failures: readonly KanbanFailure<Item>[]
  /** The last change worth a message. */
  notice: (KanbanNotice<Item> & { canUndo: boolean }) | null
  /** Lets go of a message by its id, or of `notice`. */
  dismissNotice: (id?: number) => void
  announcement: string
  moveError: string | null
  dismissMoveError: () => void
  selectedIds: ReadonlySet<string>
  select: (ids: readonly string[]) => void
  /** Picks cards or lets go of them, beside the ones picked already. */
  setSelected: (ids: readonly string[], isSelected: boolean) => void
  toggleSelection: (id: string) => void
  /** Adds everything between the last card picked and this one. */
  extendSelection: (id: string, ids: readonly string[]) => void
  /** The cards that would add, from the last one picked to this one. */
  getSelectionRange: (id: string, ids: readonly string[]) => readonly string[]
  clearSelection: () => void
  isMutable: boolean
  canCreate: boolean
  canDuplicate: boolean
  canDelete: (id: string) => boolean
  types: PropertyTypeMap
  /** Whether cards show a property; undefined for those they never list. */
  isOnCard: (property: PropertyDefinition) => boolean | undefined
  /** Shows a property's value on the cards, or takes it off them. */
  setOnCard: (propertyId: string, isOnCard: boolean) => void
  /** The property whose pictures cover the cards. */
  cover: PropertyDefinition | undefined
  /** Covers cards with a property, which puts it on them; null for none. */
  setCover: (propertyId: string | null) => void
  onColumnsChange: ((columns: KanbanColumn[]) => void) | undefined
  /** Where a new card is being written, if anywhere. */
  composing: KanbanComposing | null
  startAdding: (
    columnId: string,
    laneId?: string | null,
    end?: "start" | "end"
  ) => void
  stopAdding: () => void
  // These save as they are, without asking a command.
  /** Moves cards. Returns whether they moved. */
  move: (
    ids: readonly string[],
    columnId: string,
    index: number,
    laneId?: string | null,
    /** `isAnyOrder` also reorders a column of a sorted board. */
    options?: { isAnyOrder?: boolean }
  ) => boolean
  /** Why cards can't be dropped on a column, or null when they can. */
  getMoveBlock: (
    ids: readonly string[],
    columnId: string,
    index: number,
    laneId?: string | null
  ) => string | null
  create: (
    title: string,
    columnId: string,
    laneId: string | null,
    end: "start" | "end"
  ) => string | undefined
  duplicate: (ids: readonly string[]) => void
  /** Takes cards off the board; the app keeps them. */
  archive: (ids: readonly string[]) => void
  remove: (ids: readonly string[]) => void
  setValue: (ids: readonly string[], propertyId: string, value: unknown) => void
  submit: (
    change: KanbanChange<Item>,
    inverse?: KanbanChange<Item>,
    notice?: { message: string; canUndo: boolean }
  ) => Promise<boolean>
  /** Takes back the last change, or one by its id; none when there is none. */
  undo: ((changeId?: string) => Promise<boolean>) | undefined
  /** Sends the oldest failed change again. */
  retryChange: () => Promise<boolean> | null
  dismissFailure: () => void
  pages: ReadonlyMap<string, KanbanPage<Item>> | undefined
  isPaged: boolean
  isColumnEmpty: (columnId: string) => boolean
  loadMore: (columnId: string) => void
  retry: (columnId: string) => void
}

type KanbanController<Item> = KanbanState<Item> & KanbanCommandApi<Item>

/** A notice with what the board needs to act on it. */
type OwnNotice<Item> = KanbanNotice<Item> & {
  inverse?: KanbanChange<Item>
  retry?: () => Promise<boolean>
}

type Undo<Item> = { id: string; step: KanbanStep<Item> }

/** What to say about a change that landed. */
type ChangeNote = {
  message: string
  /** Only told to the app: the board shows the change itself. */
  isQuiet?: boolean
  canUndo?: boolean
}

const emptyItems: readonly never[] = []
const emptyView: KanbanView = {}

/** How many changes can be taken back. */
const MAX_UNDO = 50

/** A change to a card that never made it to the server. */
class KanbanNotCreatedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "KanbanNotCreatedError"
  }
}

/** A ref that always holds the latest value, for what runs later. */
function useLatest<Value>(value: Value) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

/**
 * The server's ids as saves bring them. Drawing reads them from state; what
 * runs later, a queued save or a page that lands, reads the latest.
 */
function useKanbanIds<Item>(
  getId: (item: Item) => string,
  setId: ((item: Item, id: string) => Item) | undefined
) {
  const [ids, setIds] = React.useState(NO_KANBAN_IDS)
  const latestIds = React.useRef(ids)
  const names = React.useMemo(
    () => createKanbanNames(ids, getId, setId),
    [ids, getId, setId]
  )
  const keys = React.useMemo(
    () => new Map([...ids].map(([first, saved]) => [saved, first])),
    [ids]
  )
  const readId = React.useCallback(
    (item: Item) => {
      const id = getId(item)
      return latestIds.current.get(id) ?? id
    },
    [getId]
  )
  return {
    names,
    readId,
    getCardKey: (id: string) => keys.get(id) ?? id,
    readNames: () => createKanbanNames(latestIds.current, getId, setId),
    /** The first id a card had, whatever it's called by now. */
    readKey: (id: string) =>
      [...latestIds.current].find(([, saved]) => saved === id)?.[0] ?? id,
    addIds: (given: readonly (readonly [string, string])[]) => {
      latestIds.current = new Map([...latestIds.current, ...given])
      setIds(latestIds.current)
    },
  }
}

function useKanban<Item>(options: KanbanOptions<Item>): KanbanController<Item> {
  const {
    items = emptyItems,
    properties = emptyItems,
    getValue = readKanbanField,
    getId: getOwnId = getKanbanId,
    getLaneId,
    onCardsChange,
    onColumnsChange,
    emptyValues,
    manual: isManual = false,
  } = options
  const types = usePropertyTypes()
  const labels = useLabels(KANBAN_LABELS, options.labels)
  const locale = useLocale(options.locale)
  const propertyFormat = usePropertyFormat()
  const latest = useLatest(options)
  const getOwnTitle = options.getTitle
  const { untitled } = labels
  const getTitle = React.useCallback(
    (item: Item) => getOwnTitle?.(item) ?? getKanbanTitle(item, untitled),
    [getOwnTitle, untitled]
  )
  const { names, readId, getCardKey, readNames, readKey, addIds } =
    useKanbanIds(getOwnId, options.setId)
  const { getId } = names
  const definitions = React.useMemo(
    () => new Map(properties.map((property) => [property.id, property])),
    [properties]
  )
  const [internalView, setInternalView] = React.useState(
    options.defaultView ?? emptyView
  )
  const view = options.view ?? internalView
  const setView = (next: KanbanView) => {
    if (!options.view) setInternalView(next)
    options.onViewChange?.(next)
  }
  const isFiltered = !!(view.search?.trim() || view.filters)
  // The columns passed in belong to the board's own grouping. Another grouping,
  // picked in the view, draws its columns from that property.
  const groupBy = view.groupBy ?? options.groupBy
  const isOwnGroup = groupBy === options.groupBy
  const ownColumns = isOwnGroup ? options.columns : undefined
  const readColumnId = isOwnGroup ? options.getColumnId : undefined
  const group = groupBy === undefined ? undefined : definitions.get(groupBy)
  const columns = React.useMemo<readonly KanbanColumn[]>(() => {
    if (ownColumns) return ownColumns
    if (group?.type === "checkbox")
      return [
        { id: "false", name: labels.unchecked },
        { id: "true", name: labels.checked },
      ]
    if (group?.type === "switch")
      return [
        { id: "false", name: labels.off },
        { id: "true", name: labels.on },
      ]
    return (
      group?.options
        ?.filter(({ isArchived }) => !isArchived)
        .map(({ value, label, color, icon, group: stage }) => ({
          id: value,
          name: label,
          color,
          icon,
          group: stage,
        })) ?? emptyItems
    )
  }, [ownColumns, group, labels])
  const laneIds = React.useMemo(
    () => new Set(options.lanes?.map(({ id }) => id)),
    [options.lanes]
  )
  const readLaneId = React.useCallback(
    (item: Item) => {
      const id = getLaneId?.(item)
      return id != null && laneIds.has(id) ? id : null
    },
    [getLaneId, laneIds]
  )
  const getColumnId = React.useCallback(
    (item: Item) => {
      if (readColumnId) return readColumnId(item)
      const stored = getValue(item, groupBy ?? "columnId")
      const value: unknown = Array.isArray(stored) ? stored[0] : stored
      return typeof value === "string" && value
        ? value
        : typeof value === "boolean"
          ? String(value)
          : null
    },
    [readColumnId, getValue, groupBy]
  )
  const columnIds = React.useMemo(() => columns.map(({ id }) => id), [columns])
  const {
    pages: loaded,
    loadMore,
    captureCommit,
  } = useKanbanPages({
    load: options.load,
    queryKey: options.queryKey ?? "",
    columnIds,
    getId: readId,
    pageSize: options.pageSize ?? 50,
  })
  const pages = options.pages ?? loaded
  const isPaged = !!(options.load || options.pages)

  const [selectedIds, setSelectedIds] = React.useState<ReadonlySet<string>>(
    () => new Set()
  )
  const [anchorId, setAnchorId] = React.useState<string | null>(null)
  const [composing, setComposing] = React.useState<KanbanComposing | null>(null)
  const [announcement, setAnnouncement] = React.useState("")

  // --- Changes --------------------------------------------------------------

  // Changes the app hasn't settled, replayed over whatever it has saved.
  const [pending, setPending] =
    React.useState<readonly KanbanStep<Item>[]>(emptyItems)
  // The last save of each card, so changes to one card reach the app in order.
  const saves = React.useRef(new Map<string, Promise<unknown>>())
  // New cards the app turned down. What was changed on them waits for a Retry.
  const uncreated = React.useRef(new Set<string>())
  // Changes that landed and can be taken back, the last one at the end.
  const [undos, setUndos] = React.useState<readonly Undo<Item>[]>(emptyItems)
  const latestUndos = React.useRef(undos)
  const updateUndos = (next: readonly Undo<Item>[]) => {
    latestUndos.current = next.slice(-MAX_UNDO)
    setUndos(latestUndos.current)
  }
  const {
    notices,
    notify,
    dismissNotice: dismissById,
    claimNotice,
  } = useNotices<OwnNotice<Item>>(options.onNotice)
  const latestNotices = useLatest(notices)
  const dismissAll = React.useCallback(
    (status: KanbanNotice["status"]) => {
      for (const notice of latestNotices.current)
        if (notice.status === status) dismissById(notice.id)
    },
    [dismissById, latestNotices]
  )
  // Stable, so a message's own timer starts again only when what it shows
  // changes.
  const dismissNotice = React.useCallback(
    (id?: number) => (id === undefined ? dismissAll("done") : dismissById(id)),
    [dismissAll, dismissById]
  )
  const dismissMoveError = React.useCallback(
    () => dismissAll("blocked"),
    [dismissAll]
  )

  const source = React.useMemo(() => {
    const rows = pages
      ? mergeKanbanPage(
          [],
          [...pages.values()].flatMap((page) => page.items),
          getId
        )
      : items
    return renameKanbanItems(rows, names)
  }, [items, pages, getId, names])
  const records = React.useMemo(
    () =>
      pending.reduce<readonly Item[]>(
        (rows, step) => step(names).apply(rows),
        source
      ),
    [names, pending, source]
  )
  const byId = React.useMemo(
    () => new Map(records.map((item) => [getId(item), item])),
    [records, getId]
  )
  // Scope the lazy index to resident records so discarded pages release their text.
  const searchableFields = React.useMemo(() => {
    if (records.length === 0) return () => []
    const cache = new Map<Item, string[]>()
    const format = { ...propertyFormat, locale }
    return (item: Item) => {
      const cached = cache.get(item)
      if (cached) return cached
      const fields = properties.map((property) =>
        formatPropertyValue(
          property,
          getValue(item, property.id),
          types,
          format
        ).toLocaleLowerCase()
      )
      cache.set(item, fields)
      return fields
    }
  }, [records, properties, getValue, types, propertyFormat, locale])
  const filtered = React.useMemo(() => {
    if (isManual) return records
    const query = view.search?.trim().toLocaleLowerCase()
    const rows = records.filter((item) => {
      if (
        view.filters &&
        !matchesPropertyFilters(
          view.filters,
          definitions,
          (id) => getValue(item, id),
          types
        )
      )
        return false
      if (!query) return true
      return (
        getTitle(item).toLocaleLowerCase().includes(query) ||
        searchableFields(item).some((field) => field.includes(query))
      )
    })
    if (!view.sort?.length) return rows
    const options = {
      sort: view.sort,
      properties: definitions,
      getValue,
      types,
      emptyValues,
    }
    return rows.sort((left, right) => compareRecords(left, right, options))
  }, [
    records,
    isManual,
    view.search,
    view.filters,
    view.sort,
    definitions,
    getTitle,
    getValue,
    searchableFields,
    types,
    emptyValues,
  ])

  const groups = React.useMemo(
    () =>
      groupKanbanItems(filtered, columns, getColumnId).map((entry) => {
        const name =
          entry.column === unassignedColumn
            ? group
              ? labels.noValue(group.name)
              : labels.unassigned
            : entry.column === unknownColumn
              ? labels.unknown
              : undefined
        return name === undefined
          ? entry
          : { ...entry, column: { ...entry.column, name } }
      }),
    [filtered, columns, getColumnId, group, labels]
  )
  const totals = React.useMemo(() => {
    const currentGroups = groupKanbanItems(records, columns, getColumnId)
    const current = new Map(
      currentGroups.map(({ column, items }) => [column.id, items.length])
    )
    if (!pages) return current
    const original =
      source === records
        ? currentGroups
        : groupKanbanItems(source, columns, getColumnId)
    for (const { column, items } of original) {
      const total = pages.get(column.id)?.total
      if (total !== undefined)
        current.set(
          column.id,
          Math.max(0, total + (current.get(column.id) ?? 0) - items.length)
        )
    }
    return current
  }, [records, source, columns, getColumnId, pages])

  /**
   * Whether a column holds no cards at all. One that loads in pages says so
   * once its first page is in, and only while nothing narrows the view.
   */
  function isColumnEmpty(columnId: string) {
    if ((totals.get(columnId) ?? 0) > 0) return false
    // The app may have left out the cards the view doesn't show.
    if (isManual && isFiltered) return false
    if (!isPaged) return true
    const page = pages?.get(columnId)
    return (
      page !== undefined &&
      !page.isLoading &&
      page.error === undefined &&
      page.nextCursor === null &&
      !isFiltered
    )
  }

  const pendingIds = React.useMemo(
    () => new Set(pending.flatMap((step) => step(names).cardIds)),
    [names, pending]
  )

  // --- Messages -------------------------------------------------------------

  /** One card by its title, or several by how many. */
  function getCardsName(cards: readonly Item[]) {
    const [only, ...others] = cards
    return only !== undefined && others.length === 0
      ? getTitle(only)
      : labels.cards(formatKanbanCount(cards.length, locale))
  }

  /** Says that a change landed: to the app, then on the board if it's worth it. */
  function tellDone(
    change: KanbanChange<Item>,
    { message, isQuiet = false, canUndo = false }: ChangeNote
  ) {
    dismissAll("done")
    const notice: Omit<KanbanNotice<Item>, "id"> = {
      status: "done",
      change,
      message,
      ...(canUndo && api.getCommand("undo")
        ? {
            action: {
              label: labels.undo,
              run: () => {
                api.runCommand("undo", { change, source: "button" })
              },
            },
          }
        : {}),
    }
    if (isQuiet) latest.current.onNotice?.({ ...notice, id: 0, isQuiet })
    else notify(notice)
  }

  function tellFailed(
    step: KanbanStep<Item>,
    inverse: KanbanStep<Item> | undefined,
    note: ChangeNote,
    error: unknown
  ) {
    dismissAll("done")
    const now = readNames()
    let isSent = false
    // Asked by Retry here and by the app's own, and sent once.
    const retry = () => {
      if (isSent) return Promise.resolve(false)
      isSent = true
      return save(step, inverse, note)
    }
    notify({
      status: "failed",
      change: step(now),
      inverse: inverse?.(now),
      message:
        error instanceof Error && error.message
          ? error.message
          : labels.saveFailed,
      error,
      action: { label: labels.retry, run: () => void retry() },
      retry,
    })
  }

  // --- Saving ---------------------------------------------------------------

  async function save(
    step: KanbanStep<Item>,
    inverse: KanbanStep<Item> | undefined,
    note: ChangeNote
  ) {
    if (!latest.current.onCardsChange) return false
    const commit = captureCommit()
    const first = step(readNames())
    const keys = first.cardIds.map(readKey)
    const isNew = first.reason === "create" || first.reason === "duplicate"
    if (isNew) for (const key of keys) uncreated.current.delete(key)
    // One entry each time, so a step tried again leaves with its own save.
    const entry: KanbanStep<Item> = (own) => step(own)
    setPending((steps) => [...steps, entry])
    const earlier = keys.flatMap((key) => {
      const saving = saves.current.get(key)
      return saving ? [saving] : []
    })
    const saving = (async () => {
      if (earlier.length) await Promise.allSettled(earlier)
      if (keys.some((key) => uncreated.current.has(key)))
        throw new KanbanNotCreatedError(labels.notCreated)
      return readSavedIds(
        await latest.current.onCardsChange?.(step(readNames()))
      )
    })()
    for (const key of keys) saves.current.set(key, saving)
    try {
      const given = await saving
      if (given.length) {
        const saved = new Map(given)
        const rename = (id: string) => saved.get(id) ?? id
        addIds(given)
        setSelectedIds((current) => new Set([...current].map(rename)))
        setAnchorId((current) => current && rename(current))
      }
      const change = step(readNames())
      commit(change.apply, getColumnId)
      if (inverse)
        updateUndos([...latestUndos.current, { id: change.id, step: inverse }])
      tellDone(change, { canUndo: inverse !== undefined, ...note })
      return true
    } catch (error) {
      if (isNew) for (const key of keys) uncreated.current.add(key)
      tellFailed(step, inverse, note, error)
      return false
    } finally {
      for (const key of keys)
        if (saves.current.get(key) === saving) saves.current.delete(key)
      setPending((steps) => steps.filter((other) => other !== entry))
    }
  }

  function submit(
    change: KanbanChange<Item>,
    inverse?: KanbanChange<Item>,
    notice?: { message: string; canUndo: boolean }
  ) {
    return save(() => change, inverse && (() => inverse), {
      message: notice?.message ?? "",
      isQuiet: !notice,
      canUndo: notice?.canUndo ?? !!inverse,
    })
  }

  function undo(changeId?: string) {
    const entry =
      changeId === undefined
        ? latestUndos.current.at(-1)
        : latestUndos.current.find(({ id }) => id === changeId)
    if (!entry) return Promise.resolve(false)
    updateUndos(latestUndos.current.filter((other) => other !== entry))
    setAnnouncement(labels.undone)
    return save(entry.step, undefined, {
      message: labels.undone,
      isQuiet: true,
    })
  }

  /** What a card in a column holds for the property the board groups by. */
  function getColumnValue(columnId: string): unknown {
    if (columnId === unassignedColumn.id) return null
    if (group?.type === "checkbox" || group?.type === "switch")
      return columnId === "true"
    return group && isMultiProperty(group) ? [columnId] : columnId
  }

  const moveTo =
    (isOwnGroup ? options.moveTo : undefined) ??
    ((item: Item, placement: KanbanPlacement): Item => {
      const value = getColumnValue(placement.columnId)
      if (options.setValue)
        return options.setValue(item, groupBy ?? "columnId", value)
      return { ...item, [groupBy ?? "columnId"]: value }
    })

  const isPeer = (item: Item, other: Item) =>
    getColumnId(item) === getColumnId(other) &&
    readLaneId(item) === readLaneId(other)

  /** Where a card is now, by its neighbours, and its column's cards. */
  function getPlace(item: Item) {
    const id = getId(item)
    const peers = records.filter((entry) => isPeer(entry, item)).map(getId)
    const placement = getKanbanPlacement(
      getColumnId(item) ?? unassignedColumn.id,
      readLaneId(item),
      peers,
      [id],
      peers.indexOf(id),
      true
    )
    return { placement, peers }
  }

  function getMove(
    ids: readonly string[],
    columnId: string,
    index: number,
    laneId: string | null
  ) {
    const destination = groups.find(({ column }) => column.id === columnId)
    if (!destination || !ids.length) return null
    const page = pages?.get(columnId)
    const placement = getKanbanPlacement(
      columnId,
      laneId,
      destination.items
        .filter((item) => readLaneId(item) === laneId)
        .map(getId),
      ids,
      index,
      !isPaged || page?.nextCursor === null
    )
    const moving = [...new Set(ids)].flatMap((id) => {
      const item = byId.get(id)
      return item === undefined ? [] : [item]
    })
    const incoming = moving.filter(
      (item) => (getColumnId(item) ?? unassignedColumn.id) !== columnId
    )
    return { column: destination.column, placement, moving, incoming }
  }

  function getMoveBlock(
    ids: readonly string[],
    columnId: string,
    index: number,
    laneId: string | null = null
  ): string | null {
    const target = getMove(ids, columnId, index, laneId)
    if (!target) return labels.columnUnavailable
    const { column, placement, moving, incoming } = target
    if (incoming.length && readColumnId && !options.moveTo && !options.setValue)
      return labels.needsMoveRule
    if (column.isLocked || (group?.isReadOnly && incoming.length))
      return labels.readOnlyColumn
    if (
      column.limitMode === "block" &&
      column.limit !== undefined &&
      incoming.length &&
      (totals.get(columnId) ?? 0) + incoming.length > column.limit
    )
      return labels.limitReached(formatKanbanCount(column.limit, locale))
    for (const item of moving) {
      const permission = options.canMove?.(item, placement)
      if (permission === false) return labels.cannotMove
      if (typeof permission === "string") return permission
      if (readLaneId(item) !== laneId && !(isOwnGroup && options.moveTo))
        return labels.cannotChangeLane
    }
    return null
  }

  function move(
    ids: readonly string[],
    columnId: string,
    index: number,
    laneId: string | null = null,
    { isAnyOrder = false }: { isAnyOrder?: boolean } = {}
  ) {
    if (!onCardsChange) return false
    dismissMoveError()
    const target = getMove(ids, columnId, index, laneId)
    if (!target) return false
    const blocked = getMoveBlock(ids, columnId, index, laneId)
    if (blocked) {
      notify({
        status: "blocked",
        message: labels.blocked(target.column.name, blocked),
      })
      setAnnouncement("")
      return false
    }
    const { column, placement, moving, incoming } = target
    if (
      !moving.length ||
      (!isAnyOrder &&
        view.sort?.length &&
        !incoming.length &&
        moving.every((item) => readLaneId(item) === laneId))
    )
      return false
    const placeCard = (item: Item, place: KanbanPlacement) =>
      (getColumnId(item) ?? unassignedColumn.id) === place.columnId &&
      readLaneId(item) === place.laneId
        ? item
        : moveTo(item, place)
    const next = applyKanbanMove(records, ids, placement, getId, placeCard)
    if (
      !incoming.length &&
      next.every((item, index) => {
        const before = records[index]
        return (
          before !== undefined &&
          getId(item) === getId(before) &&
          readLaneId(item) === readLaneId(before)
        )
      })
    )
      return false
    const places = moving.map((item) => {
      const { placement } = getPlace(item)
      return { id: getId(item), placement }
    })
    const position = next
      .filter(
        (item) =>
          (getColumnId(item) ?? unassignedColumn.id) === columnId &&
          readLaneId(item) === laneId
      )
      .findIndex((item) => getId(item) === ids[0])
    const moved = getCardsName(moving)
    setAnnouncement(
      labels.movedToPosition(
        moved,
        column.name,
        formatKanbanCount(position + 1, locale)
      )
    )
    const id = createChangeId()
    void save(
      createMoveStep({
        id,
        cardIds: ids,
        items: moving.map((item) => placeCard(item, placement)),
        placement,
        moveTo: placeCard,
      }),
      createReturnStep({
        id: createChangeId(),
        items: moving,
        places,
        moveTo,
        undoes: { id, reason: "move" },
      }),
      {
        message: labels.moved(moved, column.name),
        isQuiet: moving.length === 1,
      }
    )
    return true
  }

  /** The placement at either end of a column, among the cards shown there. */
  function getEndPlacement(
    columnId: string,
    laneId: string | null,
    end: "start" | "end"
  ) {
    const ids = (
      groups.find(({ column }) => column.id === columnId)?.items ?? []
    )
      .filter((item) => readLaneId(item) === laneId)
      .map(getId)
    return getKanbanPlacement(
      columnId,
      laneId,
      ids,
      emptyItems,
      end === "start" ? 0 : ids.length,
      !isPaged || pages?.get(columnId)?.nextCursor === null
    )
  }

  function create(
    title: string,
    columnId: string,
    laneId: string | null,
    end: "start" | "end"
  ) {
    if (!options.createItem) return
    const item = options.createItem({
      title,
      columnId,
      laneId,
      value: getColumnValue(columnId),
    })
    const cardId = getId(item)
    const placement = getEndPlacement(columnId, laneId, end)
    const id = createChangeId()
    setAnnouncement(labels.added(title))
    void save(
      createInsertStep({
        id,
        reason: "create",
        cards: [{ id: cardId, item, placement }],
      }),
      createRemoveStep({
        id: createChangeId(),
        reason: "undo",
        cardIds: [cardId],
        items: [item],
        undoes: { id, reason: "create" },
      }),
      { message: labels.added(title), isQuiet: true }
    )
    return cardId
  }

  /** The cards these ids name, with the place each has in the list. */
  function findCards(
    ids: readonly string[]
  ): { id: string; item: Item; index: number }[] {
    return [...new Set(ids)].flatMap((id) => {
      const item = byId.get(id)
      return item === undefined
        ? []
        : [{ id, item, index: records.indexOf(item) }]
    })
  }

  function duplicate(ids: readonly string[]) {
    const { duplicateItem } = options
    if (!duplicateItem) return
    const cards = findCards(ids).map(({ id, item }) => {
      const copy = duplicateItem(item)
      const { placement, peers } = getPlace(item)
      return {
        id: getId(copy),
        item: copy,
        // Right after the one it copies.
        placement: getKanbanPlacement(
          placement.columnId,
          placement.laneId,
          peers,
          emptyItems,
          peers.indexOf(id) + 1,
          true
        ),
      }
    })
    if (!cards.length) return
    const id = createChangeId()
    const copies = cards.map(({ item }) => item)
    const message = labels.duplicated(getCardsName(copies))
    setAnnouncement(message)
    void save(
      createInsertStep({ id, reason: "duplicate", cards }),
      createRemoveStep({
        id: createChangeId(),
        reason: "undo",
        cardIds: cards.map((card) => card.id),
        items: copies,
        undoes: { id, reason: "duplicate" },
      }),
      { message, isQuiet: true }
    )
  }

  /** Takes cards off the board, with a way back. */
  function takeAway(ids: readonly string[], reason: "archive" | "delete") {
    const cards = findCards(ids)
    if (!cards.length) return
    const gone = new Set(cards.map((card) => card.id))
    const taken = cards.map(({ item }) => item)
    const name = getCardsName(taken)
    const message =
      reason === "archive" ? labels.archived(name) : labels.deleted(name)
    const id = createChangeId()
    setSelectedIds(
      (current) => new Set([...current].filter((entry) => !gone.has(entry)))
    )
    setAnnouncement(message)
    void save(
      createRemoveStep({ id, reason, cardIds: [...gone], items: taken }),
      createRestoreStep({
        id: createChangeId(),
        cards: cards.map((card) => ({ ...card, ...getPlace(card.item) })),
        isPeer,
        undoes: { id, reason },
      }),
      { message }
    )
  }

  function setValue(
    ids: readonly string[],
    propertyId: string,
    value: unknown
  ) {
    const cards = findCards(ids)
    if (!cards.length) return
    const write =
      options.setValue ??
      ((item: Item, id: string, next: unknown): Item => ({
        ...item,
        [id]: next,
      }))
    const edits = cards.map(({ id, item }) => ({
      cardId: id,
      propertyId,
      previous: getValue(item, propertyId),
      value,
    }))
    const before = cards.map(({ item }) => item)
    const id = createChangeId()
    void save(
      createEditStep({
        id,
        items: before.map((item) => write(item, propertyId, value)),
        edits,
        setValue: write,
      }),
      createEditStep({
        id: createChangeId(),
        items: before,
        edits: reverseKanbanEdits(edits),
        setValue: write,
        undoes: { id, reason: "edit" },
      }),
      {
        message: labels.changed(
          definitions.get(propertyId)?.name ?? propertyId,
          getCardsName(before)
        ),
        isQuiet: true,
      }
    )
  }

  // --- Picking cards --------------------------------------------------------

  function toggleSelection(id: string) {
    setAnchorId(id)
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function select(ids: readonly string[]) {
    setAnchorId(ids[0] ?? null)
    setSelectedIds(new Set(ids))
  }

  function setSelected(ids: readonly string[], isSelected: boolean) {
    setAnchorId((current) => ids.at(-1) ?? current)
    setSelectedIds((current) => {
      const next = new Set(current)
      for (const id of ids)
        if (isSelected) next.add(id)
        else next.delete(id)
      return next
    })
  }

  function getSelectionRange(id: string, ids: readonly string[]) {
    return anchorId === null ? [id] : getKanbanRange(ids, anchorId, id)
  }

  function extendSelection(id: string, ids: readonly string[]) {
    const range = getSelectionRange(id, ids)
    if (anchorId === null) setAnchorId(id)
    setSelectedIds((current) => new Set([...current, ...range]))
  }

  // --- The controller -------------------------------------------------------

  const failed = notices.filter(({ status }) => status === "failed")
  const done = notices.findLast(({ status }) => status === "done")
  const failures = failed.flatMap(({ change, inverse, message }) =>
    change ? [{ change, inverse, message }] : []
  )

  /** The oldest failure nobody acted on yet, however fast it's asked. */
  function takeFailure() {
    return latestNotices.current.find(
      ({ id, status }) => status === "failed" && claimNotice(id)
    )
  }

  const state: KanbanState<Item> = {
    columns,
    groups,
    totals,
    byId,
    lanes: getLaneId && options.lanes?.length ? options.lanes : undefined,
    getLaneId: getLaneId && options.lanes?.length ? readLaneId : undefined,
    getId,
    resolveId: names.resolve,
    getCardKey,
    getTitle,
    getValue,
    properties,
    group,
    groupBy,
    isOwnGroup,
    view,
    setView,
    isFiltered,
    isManual,
    labels,
    locale,
    formatCount: (count) => formatKanbanCount(count, locale),
    colors: options.colors,
    isSaving: pending.length > 0,
    pendingIds,
    notices,
    failure: failures[0] ?? null,
    failures,
    notice: done ? { ...done, canUndo: done.action !== undefined } : null,
    dismissNotice,
    announcement,
    moveError:
      notices.findLast(({ status }) => status === "blocked")?.message ?? null,
    dismissMoveError,
    selectedIds,
    select,
    setSelected,
    toggleSelection,
    extendSelection,
    getSelectionRange,
    clearSelection: () => {
      setAnchorId(null)
      setSelectedIds(new Set())
    },
    isMutable: !!onCardsChange,
    canCreate: !!(onCardsChange && options.createItem),
    canDuplicate: !!(onCardsChange && options.duplicateItem),
    canDelete: (id) => {
      const item = byId.get(id)
      return (
        !!onCardsChange &&
        item !== undefined &&
        (options.canDelete?.(item) ?? true)
      )
    },
    types,
    isOnCard: (property) => isKanbanFieldShown(property, { ...view, groupBy }),
    setOnCard: (propertyId, isOnCard) =>
      setView({
        ...view,
        visibleProperties: showKanbanField(
          properties,
          view,
          propertyId,
          isOnCard
        ),
      }),
    cover: getKanbanCover(properties, { ...view, groupBy }),
    setCover: (propertyId) =>
      setView({
        ...view,
        cover: propertyId,
        ...(propertyId === null
          ? undefined
          : {
              visibleProperties: showKanbanField(
                properties,
                view,
                propertyId,
                true
              ),
            }),
      }),
    onColumnsChange: ownColumns ? onColumnsChange : undefined,
    composing,
    startAdding: (columnId, laneId = null, end = "end") =>
      setComposing({ columnId, laneId, end }),
    stopAdding: () => setComposing(null),
    move,
    getMoveBlock,
    create,
    duplicate,
    archive: (ids) => takeAway(ids, "archive"),
    remove: (ids) => takeAway(ids, "delete"),
    setValue,
    submit,
    undo: undos.length > 0 ? undo : undefined,
    retryChange: () => takeFailure()?.retry?.() ?? null,
    dismissFailure: () => {
      const failure = takeFailure()?.change
      if (failure?.reason !== "create" && failure?.reason !== "duplicate")
        return
      // The card is gone for good, and what was changed on it with it.
      const gone = new Set(failure.cardIds)
      for (const { id, status, change } of latestNotices.current)
        if (
          status === "failed" &&
          change?.cardIds.every((cardId) => gone.has(cardId))
        )
          dismissById(id)
    },
    pages,
    isPaged,
    isColumnEmpty,
    loadMore: options.onLoadMore ?? ((columnId) => void loadMore(columnId)),
    retry:
      options.onRetry ??
      options.onLoadMore ??
      ((columnId) => void loadMore(columnId)),
  }
  const api = useKanbanCommands<Item>({
    labels,
    commands: options.commands,
    toContext: ({ source = "code", ...details } = {}) => {
      const { item, column } = details
      const getPicked = () =>
        [...selectedIds].flatMap((id) => {
          const picked = byId.get(id)
          return picked === undefined ? [] : [picked]
        })
      const getItems = () => {
        if (item !== undefined)
          return selectedIds.size > 1 && selectedIds.has(getId(item))
            ? getPicked()
            : [item]
        if (column)
          return groups.find((entry) => entry.column.id === column.id)?.items
        return getPicked()
      }
      return {
        ...details,
        items: details.items ?? getItems() ?? emptyItems,
        source,
        board,
      }
    },
  })
  // What a command sees is the board with its commands.
  const board: KanbanController<Item> = { ...state, ...api }
  return board
}

function createChangeId() {
  return createTemporaryId("change")
}

// MARK: The board around a part

// A context can't know the cards of the board in it, so the value is kept
// untyped and each reader names its own, as `useKanbanContext<Ticket>()`.
const KanbanContext = React.createContext<unknown>(null)

class KanbanContextError extends Error {
  constructor(part: string) {
    super(`${part} must be inside <KanbanRoot>, or take a \`board\`.`)
    this.name = "KanbanContextError"
  }
}

function KanbanProvider<Item>({
  board,
  children,
}: {
  board: KanbanController<Item>
  children?: React.ReactNode
}) {
  return React.createElement(KanbanContext.Provider, { value: board }, children)
}

/** The board's options, apart from the props of the frame around it. */
function splitKanbanOptions<Item>(props: KanbanOptions<Item>) {
  const {
    items,
    columns,
    properties,
    groupBy,
    lanes,
    getLaneId,
    getId,
    setId,
    getTitle,
    getColumnId,
    getValue,
    setValue,
    moveTo,
    createItem,
    duplicateItem,
    canDelete,
    canMove,
    load,
    queryKey,
    pageSize,
    manual,
    emptyValues,
    pages,
    onLoadMore,
    onRetry,
    onCardsChange,
    onColumnsChange,
    view,
    defaultView,
    onViewChange,
    colors,
    commands,
    onNotice,
    labels,
    locale,
    ...frame
  } = props
  const options: KanbanOptions<Item> = {
    items,
    columns,
    properties,
    groupBy,
    lanes,
    getLaneId,
    getId,
    setId,
    getTitle,
    getColumnId,
    getValue,
    setValue,
    moveTo,
    createItem,
    duplicateItem,
    canDelete,
    canMove,
    load,
    queryKey,
    pageSize,
    manual,
    emptyValues,
    pages,
    onLoadMore,
    onRetry,
    onCardsChange,
    onColumnsChange,
    view,
    defaultView,
    onViewChange,
    colors,
    commands,
    onNotice,
    labels,
    locale,
  }
  return { options, frame }
}

/** The board around a part, or the one passed to it. */
function useKanbanPart<Item>(
  part: string,
  own?: KanbanController<Item>
): KanbanController<Item> {
  const board = own ?? React.use(KanbanContext)
  if (!board) throw new KanbanContextError(`<${part}>`)
  // Only `KanbanProvider` writes it, with a board.
  return board as KanbanController<Item>
}

/** The board around a component of yours: its cards, and all it can do. */
function useKanbanContext<Item = unknown>(): KanbanController<Item> {
  const board = React.use(KanbanContext)
  if (!board) throw new KanbanContextError("`useKanbanContext`")
  return board as KanbanController<Item>
}

function useKanbanBoardGroups<Item>(board: KanbanController<Item>) {
  const { groups, getLaneId, isPaged, labels, lanes, pages } = board
  const { hiddenColumns, hideEmpty } = board.view
  const { hidden, visible } = React.useMemo(() => {
    const hiddenIds = new Set(hiddenColumns)
    return {
      hidden: groups.filter(({ column }) => hiddenIds.has(column.id)),
      visible: groups.filter(
        ({ column, items }) =>
          !hiddenIds.has(column.id) &&
          (!hideEmpty ||
            items.length ||
            (isPaged && pages?.get(column.id)?.total !== 0))
      ),
    }
  }, [groups, hideEmpty, hiddenColumns, isPaged, pages])
  const laneGroups = React.useMemo(() => {
    if (!lanes?.length || !getLaneId)
      return [{ id: null, name: "", groups: visible, count: 0 }]
    const allLanes = [...lanes, { id: null, name: labels.noLane }]
    const byLane = groupKanbanLanes(
      visible,
      allLanes.map(({ id }) => id),
      getLaneId
    )
    return allLanes.map((lane) => {
      const groups = byLane.get(lane.id) ?? []
      return {
        ...lane,
        groups,
        count: groups.reduce((sum, { items }) => sum + items.length, 0),
      }
    })
  }, [getLaneId, labels, lanes, visible])
  return {
    hidden,
    visible,
    laneGroups,
    hasLanes: Boolean(lanes?.length && getLaneId),
  }
}

export {
  KanbanProvider,
  splitKanbanOptions,
  useKanban,
  useKanbanBoardGroups,
  useKanbanContext,
  useKanbanPart,
  type KanbanComposing,
  type KanbanController,
  type KanbanDraft,
  type KanbanFailure,
  type KanbanNotice,
  type KanbanOptions,
  type KanbanView,
}
