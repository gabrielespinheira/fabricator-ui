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
  toEventCalendarWeekday,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  applyRecurringDelete,
  applyRecurringEdit,
  type EventCalendarIndex,
  isOccurrence,
  queryEventIndex,
  updateEventIndex,
} from "@/registry/bases/__base__/lib/event-calendar-recurrence"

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
  | { kind: "details"; event: CalendarEvent<TData> }
  | { kind: "create"; event: CalendarEvent<TData> }
  | { kind: "edit"; event: CalendarEvent<TData> }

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
   * it. For a local list: `(change) => setEvents(change.apply)`.
   */
  onEventChange?: (change: EventCalendarChangeEvent<TData>) => unknown
  calendars?: CalendarSource[]
  /** An IANA name; the device's zone when unset. */
  timeZone?: string
  /** Whether events can be created and changed. */
  editable?: boolean
  createId?: () => string
}

const EMPTY_CALENDARS: CalendarSource[] = []

const CHANGE_MESSAGES: Record<EventCalendarChangeReason, string> = {
  create: "Event created",
  duplicate: "Event duplicated",
  move: "Event moved",
  resize: "Event updated",
  edit: "Event updated",
  delete: "Event deleted",
  undo: "Change undone",
  redo: "Change redone",
}

const FAILURE_MESSAGES: Record<EventCalendarChangeReason, string> = {
  create: "Couldn't create the event",
  duplicate: "Couldn't duplicate the event",
  move: "Couldn't move the event",
  resize: "Couldn't change the event",
  edit: "Couldn't save the event",
  delete: "Couldn't delete the event",
  undo: "Couldn't undo the change",
  redo: "Couldn't redo the change",
}

/** Loaded months kept before the farthest from the view are dropped. */
const MAX_CACHED_MONTHS = 24

let idCounter = 0

function createDefaultId() {
  const uuid = globalThis.crypto?.randomUUID?.()
  if (uuid) return uuid
  idCounter += 1
  return `event-${Date.now().toString(36)}-${idCounter}`
}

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
  change: EventCalendarChange<TData>
): EventCalendarChangeEvent<TData> {
  return {
    ...change,
    apply: (events) => applyEventChange(events, change),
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

  const baseEvents = React.useMemo(() => {
    if (controlledEvents) return controlledEvents
    if (load) return collectChunkEvents(chunks, loadKeys)
    return localEvents
  }, [chunks, controlledEvents, load, loadKeys, localEvents])

  const [events, addOptimistic] = React.useOptimistic(
    baseEvents,
    (current: CalendarEvent<TData>[], change: EventCalendarChange<TData>) =>
      applyEventChange(current, change)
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
  const [notice, setNotice] = React.useState<EventCalendarNotice<TData>>()
  const noticeId = React.useRef(0)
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
  const undoRef = React.useRef<() => void>(undefined)

  const commit = React.useCallback(
    (change: EventCalendarChange<TData>, origin?: CommitSource) => {
      const ids = getChangeIds(change)
      setPendingIds((current) => new Set([...current, ...ids]))
      startTransition(async () => {
        addOptimistic(change)
        const announce = (status: "done" | "failed") => {
          noticeId.current += 1
          setNotice({
            id: noticeId.current,
            status,
            change,
            message:
              status === "done"
                ? CHANGE_MESSAGES[change.reason]
                : FAILURE_MESSAGES[change.reason],
            action:
              status === "failed"
                ? {
                    label: "Retry",
                    run: () => commitRef.current?.(change, origin),
                  }
                : origin
                  ? undefined
                  : { label: "Undo", run: () => undoRef.current?.() },
          })
        }
        try {
          await onEventChangeRef.current?.(withApply(change))
          if (isLocal) {
            setLocalEvents((current) => applyEventChange(current, change))
          }
          if (hasLoader) {
            setChunks((current) => patchChunks(current, change, timeZone))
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
            return { undo: [...current.undo, change], redo: [] }
          })
          announce("done")
        } catch (error) {
          announce("failed")
          reportError(error)
        } finally {
          setPendingIds((current) => {
            const next = new Set(current)
            for (const id of ids) next.delete(id)
            return next
          })
        }
      })
    },
    [addOptimistic, hasLoader, isLocal, onEventChangeRef, timeZone]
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
  React.useLayoutEffect(() => {
    undoRef.current = undo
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

  // Two views on one store both see a notice; the first to claim it shows it.
  const claimed = React.useRef(0)
  const claimNotice = React.useCallback((id: number) => {
    if (id <= claimed.current) return false
    claimed.current = id
    return true
  }, [])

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
      notice,
      claimNotice,
    }),
    [
      canEdit,
      chunks,
      claimNotice,
      commit,
      createEvent,
      createId,
      duplicateEvent,
      eventIndex,
      events,
      hasLoader,
      history,
      isEditable,
      notice,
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

/** Editing in one view: its panel, and the scope a recurring event asks for. */
function useEventEditing<TData>(
  store: EventStore<TData>,
  onEventOpen?: (event: CalendarEvent<TData>) => boolean | void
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

  const [panel, setPanel] = React.useState<EventCalendarPanel<TData>>()
  const onEventOpenRef = useLatest(onEventOpen)

  const openEvent = React.useCallback(
    (event: CalendarEvent<TData>) => {
      if (onEventOpenRef.current?.(event) === false) return
      setPanel({ kind: "details", event })
    },
    [onEventOpenRef]
  )
  const editEvent = React.useCallback(
    (event: CalendarEvent<TData>) => setPanel({ kind: "edit", event }),
    []
  )
  const startCreate = React.useCallback(
    (draft: CalendarEvent<TData>) => setPanel({ kind: "create", event: draft }),
    []
  )
  const closePanel = React.useCallback(() => setPanel(undefined), [])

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
  | "claimNotice"
  | "createEvent"
  | "createId"
  | "duplicateEvent"
  | "isEditable"
  | "notice"
  | "timeZone"
  | "toggleCalendar"
> &
  ReturnType<typeof useEventEditing<TData>> & {
    view: EventCalendarView
    views: EventCalendarView[]
    /** Columns in the N-day view. */
    days: number
    date: Date
    range: EventCalendarRange
    title: string
    locale: string
    settings: EventCalendarSettings
    isCompact: boolean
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

// TypeScript 6 types Intl.Locale#getWeekInfo and TypeScript 5 doesn't, so
// projects on either compile: this names the one part the hook reads.
type WeekInfoLocale = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number }
}

/** The locale's hour cycle and first day, where Intl knows them. */
function getLocaleSettings(locale: string): Partial<EventCalendarSettings> {
  const settings: Partial<EventCalendarSettings> = {}
  const cycle = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
  }).resolvedOptions().hourCycle
  if (cycle)
    settings.hourCycle = cycle === "h11" || cycle === "h12" ? "h12" : "h23"
  // Hermes may have no Intl.Locale, and Firefox no getWeekInfo: the first
  // day then stays the default.
  if (typeof Intl.Locale !== "function") return settings
  const intlLocale: WeekInfoLocale = new Intl.Locale(locale)
  if (typeof intlLocale.getWeekInfo === "function") {
    settings.weekStartsOn = toEventCalendarWeekday(
      intlLocale.getWeekInfo().firstDay
    )
  }
  return settings
}

function reportError(error: unknown) {
  // A failed change is shown to the person; the error is for the developer.
  globalThis.reportError?.(error)
}

export {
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
  type EventStore,
  type EventViewController,
  type UseEventStoreOptions,
}
