"use client"

// The events behind an Event Calendar and a Resource Timeline: a local list,
// a controlled list or a loader by month, indexed once, with an optimistic
// layer for changes in flight, undo and redo. `useEventStore` holds what
// every view of the same events shares, so a change made in one shows in the
// others, one undo covers them all and a month is fetched once.
// `useEventEditing` holds what belongs to one view: its open panel and the
// question a recurring event asks.
import * as React from "react"

import {
  type EventCommandApi,
  type EventDragItem,
} from "@/registry/bases/__base__/hooks/use-event-commands"
import { useNotices } from "@/registry/bases/__base__/hooks/use-notices"
import {
  EVENT_CALENDAR_LABELS,
  type EventCalendarLabels,
} from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  collectChunkEvents,
  type EventCalendarChunks,
  type EventCalendarLoader,
  getChunkKeys,
  getChunkRange,
  getKeysToEvict,
  getKeysToLoad,
  patchChunks,
} from "@/registry/bases/__base__/lib/event-calendar-loader"
import {
  applyEventChange,
  type CalendarEvent,
  type CalendarSource,
  createEventChange,
  createEventDraft,
  DEFAULT_EVENT_CALENDAR_SETTINGS,
  type EventCalendarChange,
  type EventCalendarChangeReason,
  type EventCalendarRange,
  type EventCalendarSettings,
  type EventCalendarView,
  invertEventChange,
  isEventEditable,
  isEventVisible,
  type RecurrenceScope,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  applyRecurringDelete,
  applyRecurringEdit,
  type EventCalendarIndex,
  isOccurrence,
  queryEventIndex,
  updateEventIndex,
} from "@/registry/bases/__base__/lib/event-calendar-recurrence"
import { getWeekStart, useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  type Notice,
  type NoticeHandler,
} from "@/registry/bases/__base__/lib/notice-model"
import {
  createDeferred,
  createTemporaryId,
  readSavedIds,
  type SaveResult,
} from "@/registry/bases/__base__/lib/saved-ids"

/** A change, with `apply` for a local list: `setEvents(change.apply)`. */
type EventCalendarChangeEvent<TData = unknown> = EventCalendarChange<TData> & {
  apply: (events: CalendarEvent<TData>[]) => CalendarEvent<TData>[]
}

type EventCalendarNotice<TData = unknown> = {
  id: number
  status: "done" | "failed"
  message: string
  change: EventCalendarChange<TData>
  /** Undo a change that landed, or try a failed one again. */
  action?: { label: string; run: () => void }
}

/** Anything the calendar tells people: a change saved, failed or refused. */
type EventNotice<TData = unknown> = Notice<EventCalendarChange<TData>>

type EventCalendarScopePrompt<TData = unknown> = {
  kind: "edit" | "delete"
  event: CalendarEvent<TData>
  next?: CalendarEvent<TData>
  reason: EventCalendarChangeReason
  /** Called when the question is dismissed and nothing changes. */
  onCancel?: () => void
}

/** What the calendar shows beside its grid: details, a form, or nothing. */
type EventCalendarPanel<TData = unknown> =
  | { kind: "details"; event: CalendarEvent<TData>; isFull?: undefined }
  | {
      kind: "create"
      event: CalendarEvent<TData>
      /** The whole form at once, instead of the short one first. */
      isFull?: boolean
    }
  | { kind: "edit"; event: CalendarEvent<TData>; isFull?: undefined }

/** An event in the hand: picked up with the keyboard, or on its way in. */
type EventGrab<TData = unknown> = {
  /** `place` for one that isn't in the calendar yet. */
  kind: "move" | "place"
  /** As it was. */
  event: CalendarEvent<TData>
  /** Where it is now. */
  preview: CalendarEvent<TData>
  /** In a Resource Timeline: the row it left and the one it's on. */
  from?: string | null
  resourceId?: string | null
  item?: EventDragItem<TData>
  /** Under a pointer that is still down, so the keys aren't asked for. */
  isPointer?: boolean
}

type UseEventStoreOptions<TData = unknown> = {
  /** A controlled list. Changes reach it through `onEventChange`. */
  events?: CalendarEvent<TData>[]
  /** A list the store keeps itself. */
  defaultEvents?: CalendarEvent<TData>[]
  /** Loads events by month, instead of a list. */
  load?: EventCalendarLoader<TData>
  /**
   * Every change: created, moved, resized, edited, deleted, undone. Return a
   * Promise to keep the change pending until it lands; a rejection reverts
   * it, and `{ ids: { [temporary]: real } }` gives new events the server's
   * ids. For a local list: `(change) => setEvents(change.apply)`.
   */
  onEventChange?: (change: EventCalendarChangeEvent<TData>) => unknown
  /**
   * Every message: saved, failed or refused, with its Undo or Retry. Return
   * `false` to show it yourself.
   */
  onNotice?: NoticeHandler<EventNotice<TData>>
  /** Other words for the messages; a calendar around it has its own. */
  labels?: Partial<EventCalendarLabels>
  calendars?: CalendarSource[]
  /** An IANA name; the device's zone when unset. */
  timeZone?: string
  /** Whether events can be created and changed. */
  editable?: boolean
  createId?: () => string
}

const EMPTY_CALENDARS: CalendarSource[] = []

/** The words for a change that landed, and for one that didn't. */
function getChangeMessages(
  labels: EventCalendarLabels,
  reason: EventCalendarChangeReason
): { done: string; failed: string } {
  switch (reason) {
    case "create":
      return { done: labels.created, failed: labels.createFailed }
    case "duplicate":
      return { done: labels.duplicated, failed: labels.duplicateFailed }
    case "move":
      return { done: labels.moved, failed: labels.moveFailed }
    case "resize":
      return { done: labels.updated, failed: labels.resizeFailed }
    case "edit":
      return { done: labels.updated, failed: labels.updateFailed }
    case "delete":
      return { done: labels.deleted, failed: labels.deleteFailed }
    case "undo":
      return { done: labels.undone, failed: labels.undoFailed }
    case "redo":
      return { done: labels.redone, failed: labels.redoFailed }
  }
}

/** Loaded months kept before the farthest from the view are dropped. */
const MAX_CACHED_MONTHS = 24

const createDefaultId = () => createTemporaryId("event")

/** A ref that always holds the latest value, for callbacks kept stable. */
function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

/** A value a prop controls when it's set, and local state otherwise. */
function useControllable<T>(
  value: T | undefined,
  defaultValue: T | (() => T),
  onChange: ((value: T) => void) | undefined
): [T, (value: T) => void] {
  const [local, setLocal] = React.useState(defaultValue)
  const isControlled = value !== undefined
  const onChangeRef = useLatest(onChange)
  const set = React.useCallback(
    (next: T) => {
      if (!isControlled) setLocal(next)
      onChangeRef.current?.(next)
    },
    [isControlled, onChangeRef]
  )
  return [isControlled ? value : local, set]
}

function withApply<TData>(
  change: EventCalendarChange<TData>,
  ids: EventIds
): EventCalendarChangeEvent<TData> {
  return {
    ...change,
    // The app's list may still name an event by the id it was made with.
    apply: (events) => applyEventChange(renameEvents(events, ids), change),
  }
}

function getChangeIds(change: EventCalendarChange) {
  return [
    change.event.id,
    ...change.created.map((event) => event.id),
    ...change.updated.map((event) => event.id),
    ...change.deleted.map((event) => event.id),
  ]
}

// --- Ids -----------------------------------------------------------------------
//
// A new event shows at once under an id made here. When the save returns the
// server's, everything that named the first one follows it.

type EventIds = ReadonlyMap<string, string>

const NO_IDS: EventIds = new Map()

/** An event waiting for one that never made it to the server. */
class EventNotCreatedError extends Error {
  constructor() {
    super("The event this change is about couldn't be created.")
    this.name = "EventNotCreatedError"
  }
}

function renameEvent<TData>(
  event: CalendarEvent<TData>,
  ids: EventIds
): CalendarEvent<TData> {
  const id = ids.get(event.id)
  const series = event.recurringEventId
    ? ids.get(event.recurringEventId)
    : undefined
  if (id === undefined && series === undefined) return event
  return {
    ...event,
    ...(id === undefined ? {} : { id }),
    ...(series === undefined ? {} : { recurringEventId: series }),
  }
}

/** The same list when it names nothing by a first id. */
function renameEvents<TData>(
  events: CalendarEvent<TData>[],
  ids: EventIds
): CalendarEvent<TData>[] {
  if (ids.size === 0) return events
  const renamed = events.map((event) => renameEvent(event, ids))
  return renamed.some((event, index) => event !== events[index])
    ? renamed
    : events
}

function renameChange<TData>(
  change: EventCalendarChange<TData>,
  ids: EventIds
): EventCalendarChange<TData> {
  if (ids.size === 0) return change
  const rename = (event: CalendarEvent<TData>) => renameEvent(event, ids)
  return {
    ...change,
    event: rename(change.event),
    ...(change.previous ? { previous: rename(change.previous) } : {}),
    created: change.created.map(rename),
    updated: change.updated.map(rename),
    deleted: change.deleted.map(rename),
    replaced: change.replaced.map(rename),
  }
}

function useEventStore<TData = unknown>(
  options: UseEventStoreOptions<TData> = {}
) {
  const {
    events: controlledEvents,
    defaultEvents,
    load,
    onEventChange,
    calendars = EMPTY_CALENDARS,
    timeZone,
    createId = createDefaultId,
  } = options
  const labels = useLabels(EVENT_CALENDAR_LABELS, options.labels)

  // --- Calendars ------------------------------------------------------------

  const [hiddenCalendars, setHiddenCalendars] = React.useState<Set<string>>(
    () =>
      new Set(
        calendars
          .filter((calendar) => calendar.visible === false)
          .map((calendar) => calendar.id)
      )
  )
  const visibleCalendars = React.useMemo(
    () =>
      calendars.map((calendar) => ({
        ...calendar,
        visible: !hiddenCalendars.has(calendar.id),
      })),
    [calendars, hiddenCalendars]
  )
  const toggleCalendar = React.useCallback((id: string) => {
    setHiddenCalendars((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  // --- Events ---------------------------------------------------------------

  const [localEvents, setLocalEvents] = React.useState<CalendarEvent<TData>[]>(
    () => defaultEvents ?? []
  )
  const [chunks, setChunks] = React.useState<EventCalendarChunks<TData>>(
    () => new Map()
  )
  // Each view on the store asks for the months it shows. A month two views
  // share is fetched once, and one neither shows stops loading.
  const [windows, setWindows] = React.useState<ReadonlyMap<string, string[]>>(
    () => new Map()
  )
  const loadKeys = React.useMemo(
    () => [...new Set([...windows.values()].flat())],
    [windows]
  )
  const loadRef = useLatest(load)
  const loadKeysRef = useLatest(loadKeys)
  const requests = React.useRef(new Map<string, AbortController>())

  // Months load once; a failed month waits for `retry` or `refetch`.
  React.useEffect(() => {
    const loader = loadRef.current
    if (!loader) return
    // Months that left the view stop loading.
    for (const [key, controller] of requests.current) {
      if (loadKeys.includes(key)) continue
      controller.abort()
      requests.current.delete(key)
      setChunks((current) => {
        if (current.get(key)?.status !== "loading") return current
        const next = new Map(current)
        next.delete(key)
        return next
      })
    }
    const keys = getKeysToLoad(chunks, loadKeys).filter(
      (key) => !requests.current.has(key)
    )
    if (keys.length === 0) return
    setChunks((current) => {
      const next = new Map(current)
      for (const key of keys) next.set(key, { status: "loading", events: [] })
      return next
    })
    for (const key of keys) {
      const controller = new AbortController()
      requests.current.set(key, controller)
      const { start, end } = getChunkRange(key, timeZone)
      loader({ start, end, signal: controller.signal }).then(
        (events) => {
          if (controller.signal.aborted) return
          requests.current.delete(key)
          setChunks((current) => {
            const next = new Map(current).set(key, {
              status: "loaded",
              events,
            })
            const keep = loadKeysRef.current
            for (const old of getKeysToEvict(next, keep, MAX_CACHED_MONTHS)) {
              next.delete(old)
            }
            return next
          })
        },
        () => {
          if (controller.signal.aborted) return
          requests.current.delete(key)
          setChunks((current) =>
            new Map(current).set(key, { status: "error", events: [] })
          )
        }
      )
    }
  }, [chunks, loadKeys, loadKeysRef, loadRef, timeZone])

  React.useEffect(() => {
    const current = requests.current
    return () => {
      for (const controller of current.values()) controller.abort()
      current.clear()
    }
  }, [])

  const hasLoader = load !== undefined
  /** Keeps the months a view shows loaded; `undefined` when it unmounts. */
  const setWindow = React.useCallback(
    (id: string, keys: string[] | undefined) => {
      if (!hasLoader) return
      setWindows((current) => {
        const next = new Map(current)
        if (keys) next.set(id, keys)
        else next.delete(id)
        return next
      })
    },
    [hasLoader]
  )

  const refetch = React.useCallback(() => {
    for (const controller of requests.current.values()) controller.abort()
    requests.current.clear()
    setChunks(new Map())
  }, [])

  const retry = React.useCallback(() => {
    setChunks((current) => {
      const next = new Map(current)
      for (const [key, chunk] of current) {
        if (chunk.status === "error") next.delete(key)
      }
      return next
    })
  }, [])

  const [ids, setIds] = React.useState<EventIds>(NO_IDS)
  const baseEvents = React.useMemo(() => {
    if (controlledEvents) return renameEvents(controlledEvents, ids)
    if (load) return collectChunkEvents(chunks, loadKeys)
    return localEvents
  }, [chunks, controlledEvents, ids, load, loadKeys, localEvents])

  const [events, addOptimistic] = React.useOptimistic(
    baseEvents,
    (current: CalendarEvent<TData>[], change: EventCalendarChange<TData>) =>
      applyEventChange(current, renameChange(change, ids))
  )

  // Indexed once per list, so moving through dates is a binary search, not a
  // pass over every event. An edit moves its own entries.
  const [lastIndex] = React.useState<{ value?: EventCalendarIndex<TData> }>(
    () => ({})
  )
  const eventIndex = React.useMemo(() => {
    lastIndex.value = updateEventIndex(lastIndex.value, events, timeZone)
    return lastIndex.value
  }, [events, lastIndex, timeZone])

  // --- Changes --------------------------------------------------------------

  const isEditable =
    options.editable ??
    (onEventChange !== undefined ||
      (controlledEvents === undefined && load === undefined))

  const [pendingIds, setPendingIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const { notices, notify, dismissNotice, claimNotice } = useNotices<
    EventNotice<TData>
  >(options.onNotice)
  const [notice, setNotice] = React.useState<EventCalendarNotice<TData>>()
  const [history, setHistory] = React.useState<{
    undo: EventCalendarChange<TData>[]
    redo: EventCalendarChange<TData>[]
  }>({ undo: [], redo: [] })
  const [, startTransition] = React.useTransition()

  const onEventChangeRef = useLatest(onEventChange)
  const isLocal = controlledEvents === undefined && load === undefined

  type CommitSource = {
    source: "undo" | "redo"
    original: EventCalendarChange<TData>
  }
  const commitRef =
    React.useRef<
      (change: EventCalendarChange<TData>, origin?: CommitSource) => void
    >(undefined)
  const undoChangeRef =
    React.useRef<(change: EventCalendarChange<TData>) => void>(undefined)
  const labelsRef = useLatest(labels)

  const announce = React.useCallback(
    (
      status: "done" | "failed",
      change: EventCalendarChange<TData>,
      action?: () => void,
      error?: unknown
    ) => {
      const words = labelsRef.current
      const item = notify({
        status,
        change,
        ...(status === "failed" ? { error } : {}),
        message: getChangeMessages(words, change.reason)[status],
        ...(action
          ? {
              action: {
                label: status === "failed" ? words.retry : words.undo,
                run: action,
              },
            }
          : {}),
      })
      if (item) setNotice({ ...item, status, change })
      // The person sees that it failed; why is for the developer, unless the
      // app took the message and its error with it.
      if (item && status === "failed") reportError(error)
    },
    [labelsRef, notify]
  )

  // Events still on their way to the server, by the id they were given here.
  const creating = React.useRef(new Map<string, Promise<boolean>>())
  const idsRef = React.useRef(NO_IDS)

  const commit = React.useCallback(
    (change: EventCalendarChange<TData>, origin?: CommitSource) => {
      const touched = getChangeIds(change)
      const created = change.created.map((event) => event.id)
      const waits = touched
        .filter((id) => !created.includes(id))
        .flatMap((id) => creating.current.get(id) ?? [])
      setPendingIds((current) => new Set([...current, ...touched]))
      const { promise: landing, resolve: land } = createDeferred()
      for (const id of created) creating.current.set(id, landing)
      startTransition(async () => {
        addOptimistic(change)
        try {
          // A change to an event that's still being created waits for its id.
          // Any other goes out now: past an await, what the app sets in
          // `onEventChange` is no longer part of this transition.
          if (waits.length > 0 && (await Promise.all(waits)).includes(false)) {
            throw new EventNotCreatedError()
          }
          const sent = renameChange(change, idsRef.current)
          const result = await onEventChangeRef.current?.(
            withApply(sent, idsRef.current)
          )
          const given = readSavedIds(result)
          if (given.length > 0) {
            idsRef.current = new Map([...idsRef.current, ...given])
            setIds(idsRef.current)
          }
          const saved = renameChange(sent, idsRef.current)
          if (isLocal) {
            setLocalEvents((current) => applyEventChange(current, saved))
          }
          if (hasLoader) {
            setChunks((current) => patchChunks(current, saved, timeZone))
          }
          setHistory((current) => {
            if (origin?.source === "undo") {
              return {
                undo: current.undo,
                redo: [...current.redo, origin.original],
              }
            }
            if (origin?.source === "redo") {
              return {
                undo: [...current.undo, origin.original],
                redo: current.redo,
              }
            }
            return { undo: [...current.undo, saved], redo: [] }
          })
          land(true)
          announce(
            "done",
            saved,
            origin ? undefined : () => undoChangeRef.current?.(saved)
          )
        } catch (error) {
          land(false)
          announce(
            "failed",
            change,
            () => commitRef.current?.(change, origin),
            error
          )
        } finally {
          for (const id of created) {
            if (creating.current.get(id) === landing)
              creating.current.delete(id)
          }
          setPendingIds((current) => {
            const next = new Set(current)
            for (const id of touched) next.delete(id)
            return next
          })
        }
      })
    },
    [addOptimistic, announce, hasLoader, isLocal, onEventChangeRef, timeZone]
  )
  React.useLayoutEffect(() => {
    commitRef.current = commit
  })

  const undo = React.useCallback(() => {
    const last = history.undo.at(-1)
    if (!last) return
    setHistory((current) => ({ ...current, undo: current.undo.slice(0, -1) }))
    commit(invertEventChange(last, "undo"), { source: "undo", original: last })
  }, [commit, history.undo])
  /** Undoes one change, unless it was undone already. */
  const undoChange = (change: EventCalendarChange<TData>) => {
    const position = history.undo.indexOf(change)
    if (position === -1) return
    const own = getChangeIds(change)
    const isTouchedLater = history.undo
      .slice(position + 1)
      .some((later) => getChangeIds(later).some((id) => own.includes(id)))
    // Going back past a later change to the same event would lose that one,
    // so the later one goes first, as Undo does.
    if (isTouchedLater) {
      undo()
      return
    }
    setHistory((current) => ({
      ...current,
      undo: current.undo.filter((item) => item !== change),
    }))
    commit(invertEventChange(change, "undo"), {
      source: "undo",
      original: change,
    })
  }
  React.useLayoutEffect(() => {
    undoChangeRef.current = undoChange
  })

  const redo = React.useCallback(() => {
    const last = history.redo.at(-1)
    if (!last) return
    setHistory((current) => ({ ...current, redo: current.redo.slice(0, -1) }))
    commit({ ...last, reason: "redo" }, { source: "redo", original: last })
  }, [commit, history.redo])

  const createEvent = React.useCallback(
    (
      event: CalendarEvent<TData>,
      reason: "create" | "duplicate" = "create"
    ) => {
      commit(createEventChange({ reason, event, created: [event] }))
    },
    [commit]
  )

  const duplicateEvent = React.useCallback(
    (event: CalendarEvent<TData>) => {
      const copy: CalendarEvent<TData> = { ...event, id: createId() }
      delete copy.recurringEventId
      delete copy.originalStart
      if (isOccurrence(event)) delete copy.recurrence
      createEvent(copy, "duplicate")
    },
    [createEvent, createId]
  )

  const canEdit = React.useCallback(
    (event: CalendarEvent<TData>) =>
      isEditable && isEventEditable(event, calendars),
    [calendars, isEditable]
  )

  /** The first id an event had, so a saved one keeps its element. */
  const eventKeys = React.useMemo(
    () => new Map([...ids].map(([first, saved]) => [saved, first])),
    [ids]
  )
  const getEventKey = React.useCallback(
    (event: Pick<CalendarEvent, "id">) => eventKeys.get(event.id) ?? event.id,
    [eventKeys]
  )

  return React.useMemo(
    () => ({
      timeZone,
      calendars: visibleCalendars,
      toggleCalendar,
      isEditable,
      canEdit,
      createId,
      events,
      eventIndex,
      chunks,
      hasLoader,
      setWindow,
      refetch,
      retry,
      pendingIds,
      commit,
      createEvent,
      duplicateEvent,
      undo,
      redo,
      canUndo: history.undo.length > 0,
      canRedo: history.redo.length > 0,
      ids,
      getEventKey,
      notice,
      notices,
      notify,
      dismissNotice,
      claimNotice,
    }),
    [
      canEdit,
      chunks,
      claimNotice,
      commit,
      createEvent,
      createId,
      dismissNotice,
      duplicateEvent,
      eventIndex,
      events,
      getEventKey,
      hasLoader,
      history,
      ids,
      isEditable,
      notice,
      notices,
      notify,
      pendingIds,
      redo,
      refetch,
      retry,
      setWindow,
      timeZone,
      toggleCalendar,
      undo,
      visibleCalendars,
    ]
  )
}

type EventStore<TData = unknown> = ReturnType<typeof useEventStore<TData>>

// --- Views -------------------------------------------------------------------

/**
 * The visible events of `eventRange`, and the loading state of `range`. The
 * range in view loads with the months around it.
 */
function useStoreEvents<TData>(
  store: EventStore<TData>,
  {
    range,
    eventRange,
  }: { range: EventCalendarRange; eventRange: EventCalendarRange }
) {
  const { chunks, eventIndex, hasLoader, setWindow, timeZone } = store
  const id = React.useId()
  const windowKeys = getChunkKeys(range, timeZone, { prefetch: true }).join()
  React.useLayoutEffect(() => {
    setWindow(id, windowKeys.split(","))
  }, [id, setWindow, windowKeys])
  React.useLayoutEffect(() => () => setWindow(id, undefined), [id, setWindow])

  const viewKeys = React.useMemo(
    () => getChunkKeys(range, timeZone),
    [range, timeZone]
  )
  const isLoading =
    hasLoader &&
    viewKeys.some((key) => (chunks.get(key)?.status ?? "loading") === "loading")
  const hasLoadError =
    hasLoader && viewKeys.some((key) => chunks.get(key)?.status === "error")

  const shownEvents = React.useMemo(
    () =>
      queryEventIndex(eventIndex, eventRange).filter((event) =>
        isEventVisible(event, store.calendars)
      ),
    [eventIndex, eventRange, store.calendars]
  )
  // The toolbar answers at once; the grid redraws its events in a render
  // React can interrupt. Changes run in a transition, so they aren't delayed.
  const visibleEvents = React.useDeferredValue(shownEvents)
  return { visibleEvents, isLoading, hasLoadError }
}

type EventEditingOptions<TData> = {
  /** What's open beside the grid; `null` for nothing. */
  panel?: EventCalendarPanel<TData> | null
  onPanelChange?: (panel: EventCalendarPanel<TData> | null) => void
  /** Events drawn selected: an occurrence's id, or its series'. */
  selectedIds?: readonly string[]
}

const NO_SELECTION: readonly string[] = []

/** Editing in one view: its panel, and the scope a recurring event asks for. */
function useEventEditing<TData>(
  store: EventStore<TData>,
  onEventOpen?: (event: CalendarEvent<TData>) => boolean | void,
  {
    panel: panelProp,
    onPanelChange,
    selectedIds = NO_SELECTION,
  }: EventEditingOptions<TData> = {}
) {
  const { commit, createId, events, timeZone } = store

  const [scopePrompt, setScopePrompt] =
    React.useState<EventCalendarScopePrompt<TData>>()

  const updateEvent = React.useCallback(
    (
      event: CalendarEvent<TData>,
      next: CalendarEvent<TData>,
      {
        reason = "edit",
        scope,
        onCancel,
      }: {
        reason?: EventCalendarChangeReason
        scope?: RecurrenceScope
        /**
         * For a recurring event: called if its scope question is dismissed,
         * as a grid that drew the move already puts the event back.
         */
        onCancel?: () => void
      } = {}
    ) => {
      if (isOccurrence(event) && !scope) {
        setScopePrompt({ kind: "edit", event, next, reason, onCancel })
        return
      }
      if (isOccurrence(event) && scope) {
        const change = applyRecurringEdit({
          stored: events,
          occurrence: event,
          next,
          scope,
          timeZone,
          createId,
        })
        commit(
          createEventChange({
            reason,
            event: next,
            previous: event,
            scope,
            ...change,
          })
        )
        return
      }
      commit(
        createEventChange({
          reason,
          event: next,
          previous: event,
          updated: [next],
          replaced: [event],
        })
      )
    },
    [commit, createId, events, timeZone]
  )

  const deleteEvent = React.useCallback(
    (event: CalendarEvent<TData>, scope?: RecurrenceScope) => {
      if (isOccurrence(event) && !scope) {
        setScopePrompt({ kind: "delete", event, reason: "delete" })
        return
      }
      if (isOccurrence(event) && scope) {
        const change = applyRecurringDelete({
          stored: events,
          occurrence: event,
          scope,
          timeZone,
        })
        commit(createEventChange({ reason: "delete", event, scope, ...change }))
        return
      }
      commit(createEventChange({ reason: "delete", event, deleted: [event] }))
    },
    [commit, events, timeZone]
  )

  const resolveScope = React.useCallback(
    (scope: RecurrenceScope | null) => {
      const prompt = scopePrompt
      setScopePrompt(undefined)
      if (!prompt) return
      if (!scope) {
        prompt.onCancel?.()
        return
      }
      if (prompt.kind === "delete") deleteEvent(prompt.event, scope)
      else if (prompt.next) {
        updateEvent(prompt.event, prompt.next, { reason: prompt.reason, scope })
      }
    },
    [deleteEvent, scopePrompt, updateEvent]
  )

  // --- Panels ---------------------------------------------------------------

  const [shownPanel, setShownPanel] =
    useControllable<EventCalendarPanel<TData> | null>(
      panelProp,
      null,
      onPanelChange
    )
  const { ids } = store
  const panel = React.useMemo(
    () =>
      shownPanel
        ? { ...shownPanel, event: renameEvent(shownPanel.event, ids) }
        : undefined,
    [ids, shownPanel]
  )
  // Two changes in one handler build on each other.
  const nextPanel = React.useRef(panel)
  React.useLayoutEffect(() => {
    nextPanel.current = panel
  }, [panel])
  const setPanel = React.useCallback(
    (next: EventCalendarPanel<TData> | undefined) => {
      nextPanel.current = next
      setShownPanel(next ?? null)
    },
    [setShownPanel]
  )
  const onEventOpenRef = useLatest(onEventOpen)

  const openEvent = React.useCallback(
    (event: CalendarEvent<TData>) => {
      if (onEventOpenRef.current?.(event) === false) return
      setPanel({ kind: "details", event })
    },
    [onEventOpenRef, setPanel]
  )
  const editEvent = React.useCallback(
    (event: CalendarEvent<TData>) => setPanel({ kind: "edit", event }),
    [setPanel]
  )
  const startCreate = React.useCallback(
    (draft: CalendarEvent<TData>, { isFull }: { isFull?: boolean } = {}) =>
      setPanel({ kind: "create", event: draft, ...(isFull ? { isFull } : {}) }),
    [setPanel]
  )
  const closePanel = React.useCallback(() => setPanel(undefined), [setPanel])
  /** Swaps the short form for a new event with the whole one, and back. */
  const setFullForm = React.useCallback(
    (isFull: boolean) => {
      const current = nextPanel.current
      if (current?.kind === "create") setPanel({ ...current, isFull })
    },
    [setPanel]
  )
  const [isHelpOpen, setHelpOpen] = React.useState(false)

  // --- In the hand ------------------------------------------------------------

  const [grabbed, setGrabbed] = React.useState<EventGrab<TData>>()
  const pickUpEvent = React.useCallback(
    (event: CalendarEvent<TData>, resourceId?: string | null) => {
      const row = resourceId ?? event.resourceIds?.[0] ?? null
      setGrabbed({
        kind: "move",
        event,
        preview: event,
        from: row,
        resourceId: row,
      })
    },
    []
  )
  const cancelGrab = React.useCallback(() => setGrabbed(undefined), [])

  /** Whether an event draws selected: chosen by the app, or open. */
  const isEventSelected = React.useCallback(
    (event: CalendarEvent<TData>) =>
      (panel !== undefined &&
        panel.kind !== "create" &&
        panel.event.id === event.id) ||
      selectedIds.includes(event.id) ||
      (event.recurringEventId !== undefined &&
        selectedIds.includes(event.recurringEventId)),
    [panel, selectedIds]
  )

  return {
    updateEvent,
    deleteEvent,
    scopePrompt,
    resolveScope,
    panel,
    openEvent,
    editEvent,
    startCreate,
    closePanel,
    setFullForm,
    isHelpOpen,
    setHelpOpen,
    grabbed,
    setGrabbed,
    pickUpEvent,
    cancelGrab,
    isEventSelected,
  }
}

/** An item from outside as an event, `minutes` long from `start`. */
function createItemDraft<TData>(
  item: EventDragItem<TData>,
  {
    start,
    allDay = item.allDay ?? false,
    resourceId,
    calendar,
  }: {
    start: Date
    allDay?: boolean
    resourceId?: string | null
    calendar: Pick<
      EventViewController<TData>,
      "calendars" | "createId" | "settings" | "timeZone"
    >
  }
): CalendarEvent<TData> {
  const length = allDay
    ? 24 * 60 * 60_000
    : (item.minutes ?? calendar.settings.eventMinutes) * 60_000
  return {
    ...createEventDraft<TData>({
      id: calendar.createId(),
      start,
      end: new Date(+start + length),
      allDay,
      calendarId: calendar.calendars.find(
        (source) => source.visible !== false && source.editable !== false
      )?.id,
      timeZone: calendar.timeZone,
    }),
    title: item.title,
    ...(resourceId ? { resourceIds: [resourceId] } : {}),
    ...item.event,
  }
}

/**
 * What a view gives the parts around its grid (`event-calendar-panels`): the
 * Event Calendar's controller and the Resource Timeline's both fit it.
 */
type EventViewController<TData = unknown> = Pick<
  EventStore<TData>,
  | "calendars"
  | "canEdit"
  | "canRedo"
  | "canUndo"
  | "claimNotice"
  | "createEvent"
  | "createId"
  | "dismissNotice"
  | "duplicateEvent"
  | "getEventKey"
  | "isEditable"
  | "notice"
  | "notices"
  | "pendingIds"
  | "redo"
  | "timeZone"
  | "toggleCalendar"
  | "undo"
> &
  ReturnType<typeof useEventEditing<TData>> &
  EventCommandApi<TData> & {
    labels: EventCalendarLabels
    view: EventCalendarView
    views: EventCalendarView[]
    /** Columns in the N-day view. */
    days: number
    date: Date
    range: EventCalendarRange
    /** The range's events, each occurrence of a series on its own. */
    visibleEvents: CalendarEvent<TData>[]
    isLoading: boolean
    title: string
    locale: string
    settings: EventCalendarSettings
    isCompact: boolean
    /** Slot width against the default, where the grid zooms. */
    zoom?: number
    setZoom?(zoom: number): void
    /** Picks up something from outside, to place with keys or a tap. */
    placeItem(item: EventDragItem<TData>): void
    setView(view: EventCalendarView): void
    setSettings(patch: Partial<EventCalendarSettings>): void
    goTo(date: Date): void
    today(): void
    next(): void
    previous(): void
  }

/** The display settings a view keeps, over the locale's own. */
function useEventSettings({
  locale,
  settings: controlled,
  defaultSettings,
  onSettingsChange,
}: {
  locale: string
  settings?: Partial<EventCalendarSettings>
  defaultSettings?: Partial<EventCalendarSettings>
  onSettingsChange?: (settings: EventCalendarSettings) => void
}): [EventCalendarSettings, (patch: Partial<EventCalendarSettings>) => void] {
  const [localSettings, setLocalSettings] = React.useState<
    Partial<EventCalendarSettings>
  >(() => defaultSettings ?? {})
  const settings = React.useMemo<EventCalendarSettings>(
    () => ({
      ...DEFAULT_EVENT_CALENDAR_SETTINGS,
      ...getLocaleSettings(locale),
      ...localSettings,
      ...controlled,
    }),
    [controlled, locale, localSettings]
  )
  const onSettingsChangeRef = useLatest(onSettingsChange)
  const setSettings = React.useCallback(
    (patch: Partial<EventCalendarSettings>) => {
      setLocalSettings((current) => ({ ...current, ...patch }))
      onSettingsChangeRef.current?.({ ...settings, ...patch })
    },
    [onSettingsChangeRef, settings]
  )
  return [settings, setSettings]
}

/** The locale's hour cycle and first day. */
function getLocaleSettings(locale: string): Partial<EventCalendarSettings> {
  const settings: Partial<EventCalendarSettings> = {}
  const cycle = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
  }).resolvedOptions().hourCycle
  if (cycle)
    settings.hourCycle = cycle === "h11" || cycle === "h12" ? "h12" : "h23"
  settings.weekStartsOn = getWeekStart(locale)
  return settings
}

function reportError(error: unknown) {
  globalThis.reportError?.(error)
}

export {
  createItemDraft,
  getLocaleSettings,
  useControllable,
  useEventEditing,
  useEventSettings,
  useEventStore,
  useLatest,
  useStoreEvents,
  type EventCalendarChangeEvent,
  type EventCalendarNotice,
  type EventCalendarPanel,
  type EventCalendarScopePrompt,
  type EventEditingOptions,
  type EventGrab,
  type EventNotice,
  type EventStore,
  type EventViewController,
  type SaveResult,
  type UseEventStoreOptions,
}
