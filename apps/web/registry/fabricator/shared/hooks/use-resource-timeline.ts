"use client"

// The Resource Timeline's controller: the rows its resources make, the time
// axis, where every event sits, and the rules a change has to pass. Events,
// saving and undo come from an event store, its own or one shared with an
// Event Calendar. It knows nothing about the DOM, so the website and React
// Native drive the same object.
import * as React from "react"

import {
  createNextDraft,
  type EventCommands,
  type EventDragItem,
  useEventCommands,
} from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  createItemDraft,
  type EventEditingOptions,
  type EventStore,
  useControllable,
  useEventEditing,
  useEventSettings,
  useEventStore,
  type UseEventStoreOptions,
  useLatest,
  useStoreEvents,
} from "@/registry/bases/__base__/hooks/use-event-store"
import {
  EVENT_CALENDAR_LABELS,
  type EventCalendarLabels,
  RESOURCE_TIMELINE_LABELS,
  type ResourceTimelineLabels,
} from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarBusinessHours,
  type EventCalendarColor,
  type EventCalendarRange,
  type EventCalendarSettings,
  type EventCalendarView,
  formatViewTitle,
  getEventTimes,
  isEventCalendarView,
  resolveBusinessHours,
  resolveEventColor,
  shiftViewDate,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { queryEventIndex } from "@/registry/bases/__base__/lib/event-calendar-recurrence"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"
import {
  buildResourceTree,
  createTimelineLayoutCache,
  findOverlap,
  getCollapsibleKeys,
  getResourceRows,
  layoutTimeline,
  type TimelineResource,
} from "@/registry/bases/__base__/lib/resource-timeline-model"
import {
  createTimelineAxis,
  getPeriodStart,
  getWeekUnit,
  type TimelineView,
} from "@/registry/bases/__base__/lib/timeline-axis-model"

type ResourceTimelineColumn<TData = unknown> = {
  id: string
  header: string
  /** The cell's text; the first column also carries the tree. */
  value: (resource: TimelineResource<TData>) => string | number
  /** Draws the cell instead of its text; the row keeps its place and tree. */
  render?: (resource: TimelineResource<TData>) => React.ReactNode
  /** In pixels; 160 for the first column and 96 for the rest when unset. */
  width?: number
}

type ResourceTimelineDropDetails<TData, TResource> = {
  /** The event as it would be saved. */
  event: CalendarEvent<TData>
  /** The event before the change; none for a new one. */
  previous?: CalendarEvent<TData>
  resource: TimelineResource<TResource>
  start: Date
  end: Date
}

type UseResourceTimelineOptions<TData = unknown, TResource = unknown> = Omit<
  UseEventStoreOptions<TData>,
  "labels"
> &
  EventEditingOptions<TData> & {
    /** Other words for the timeline and the parts it shares with the calendar. */
    labels?: Partial<EventCalendarLabels & ResourceTimelineLabels>
    /**
     * What people can do. By id: `false` turns a command off, an object changes
     * part of it, and a new id adds one. A function gets the whole list.
     */
    commands?: EventCommands<TData>
    /** The rows. Leave it `undefined` while they load. */
    resources?: readonly TimelineResource<TResource>[]
    /**
     * Events shared with an Event Calendar, from `useEventStore`. It replaces
     * the list, loader, calendars, change handler and time zone given here.
     */
    store?: EventStore<TData>
    /** The columns beside the time: one with each resource's title by default. */
    columns?: ResourceTimelineColumn<TResource>[]
    /** Gathers resources under header rows, in the order first seen. */
    groupBy?: (resource: TimelineResource<TResource>) => string
    /** Keys of closed rows: a resource's id, or `group:<name>`. */
    collapsed?: string[]
    defaultCollapsed?: string[]
    onCollapsedChange?: (collapsed: string[]) => void
    view?: TimelineView
    defaultView?: TimelineView
    onViewChange?: (view: TimelineView) => void
    views?: TimelineView[]
    date?: Date
    defaultDate?: Date
    onDateChange?: (date: Date) => void
    onRangeChange?: (details: {
      start: Date
      end: Date
      view: TimelineView
    }) => void
    settings?: Partial<EventCalendarSettings>
    defaultSettings?: Partial<EventCalendarSettings>
    onSettingsChange?: (settings: EventCalendarSettings) => void
    /** A BCP 47 tag; the root's when unset, or "en-US". */
    locale?: string
    /** Shades time outside working hours: `true` for Monday to Friday, 9 to 5. */
    businessHours?: EventCalendarBusinessHours | boolean
    /** The hours of the day to show: `{ start: 7, end: 20 }`. */
    visibleHours?: { start: number; end: number }
    /** Slot width against the default: 2 is twice as wide. */
    zoom?: number
    defaultZoom?: number
    onZoomChange?: (zoom: number) => void
    /** Lanes a row grows to before the rest fold into "+2 more". */
    maxLanes?: number
    /** Whether events may share time on a row. */
    allowOverlap?: boolean
    /**
     * The app's own rule for a new, moved or edited event: `false` refuses it,
     * and a string refuses it with that reason.
     */
    canDrop?: (
      details: ResourceTimelineDropDetails<TData, TResource>
    ) => boolean | string
    /** What colours an event that has no colour of its own. */
    colorBy?: "calendar" | "resource"
    /** Adds a first row for events that no listed resource holds. */
    unassigned?: boolean
    /** What a row is called in the form: "Room". */
    resourceLabel?: string
    /** Return `false` to handle opening an event yourself. */
    onEventOpen?: (event: CalendarEvent<TData>) => boolean | void
  }

const ALL_VIEWS: TimelineView[] = ["day", "week", "month"]
const NO_RESOURCES: readonly TimelineResource<never>[] = []
const NO_KEYS: string[] = []
const MIN_ZOOM = 0.5
const MAX_ZOOM = 6
const DEFAULT_MAX_LANES = 3

function isTimelineView(view: EventCalendarView): view is TimelineView {
  return view === "day" || view === "week" || view === "month"
}

const clampZoom = (zoom: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom))

function useResourceTimeline<TData = unknown, TResource = unknown>(
  options: UseResourceTimelineOptions<TData, TResource> = {}
) {
  const {
    groupBy,
    views = ALL_VIEWS,
    maxLanes = DEFAULT_MAX_LANES,
    allowOverlap = true,
    colorBy = "calendar",
    unassigned = false,
    canDrop,
  } = options
  const locale = useLocale(options.locale)
  const eventLabels = useLabels(EVENT_CALENDAR_LABELS, options.labels)
  const timelineLabels = useLabels(RESOURCE_TIMELINE_LABELS, options.labels)
  const labels = React.useMemo(
    () => ({ ...eventLabels, ...timelineLabels }),
    [eventLabels, timelineLabels]
  )
  const resourceLabel = options.resourceLabel ?? labels.resource
  const resources = options.resources ?? NO_RESOURCES
  const ownStore = useEventStore<TData>(options.store ? undefined : options)
  const store = options.store ?? ownStore
  const { timeZone } = store

  // --- View and date --------------------------------------------------------

  const [isCompact, setCompact] = React.useState(false)
  const [view, setViewState] = useControllable<TimelineView>(
    options.view,
    options.defaultView ?? "day",
    options.onViewChange
  )
  // The shared parts speak the Event Calendar's views.
  const setView = React.useCallback(
    (next: EventCalendarView) => {
      if (isEventCalendarView(next) && isTimelineView(next)) setViewState(next)
    },
    [setViewState]
  )
  const [date, setDate] = useControllable<Date>(
    options.date,
    () => options.defaultDate ?? new Date(),
    options.onDateChange
  )
  const next = React.useCallback(
    () => setDate(shiftViewDate(view, date, 1, { days: 1, timeZone })),
    [date, setDate, timeZone, view]
  )
  const previous = React.useCallback(
    () => setDate(shiftViewDate(view, date, -1, { days: 1, timeZone })),
    [date, setDate, timeZone, view]
  )
  // Today also scrolls to now, even when the day is already the one shown.
  const [nowRequest, setNowRequest] = React.useState(0)
  const today = React.useCallback(() => {
    setDate(new Date())
    setNowRequest((current) => current + 1)
  }, [setDate])

  const [settings, setSettings] = useEventSettings({
    locale,
    settings: options.settings,
    defaultSettings: options.defaultSettings,
    onSettingsChange: options.onSettingsChange,
  })
  const [zoom, setZoomState] = useControllable<number>(
    options.zoom,
    options.defaultZoom ?? 1,
    options.onZoomChange
  )
  const setZoom = React.useCallback(
    (value: number) => setZoomState(clampZoom(value)),
    [setZoomState]
  )

  // --- Axis -----------------------------------------------------------------

  const unit = view === "week" ? getWeekUnit(zoom, isCompact) : "hour"
  const firstHour = options.visibleHours?.start ?? 0
  const lastHour = options.visibleHours?.end ?? 24
  // The axis keeps its identity inside a period, so picking another day of
  // the same week redraws nothing.
  const periodStart = getPeriodStart(view, date, {
    weekStartsOn: settings.weekStartsOn,
    timeZone,
  })
  const axis = React.useMemo(
    () =>
      createTimelineAxis({
        view,
        date: new Date(periodStart),
        unit,
        timeZone,
        locale,
        hourCycle: settings.hourCycle,
        weekStartsOn: settings.weekStartsOn,
        showWeekends: settings.showWeekends,
        visibleHours: { start: firstHour, end: lastHour },
      }),
    [
      firstHour,
      lastHour,
      locale,
      periodStart,
      settings.hourCycle,
      settings.showWeekends,
      settings.weekStartsOn,
      timeZone,
      unit,
      view,
    ]
  )
  const range = React.useMemo<EventCalendarRange>(
    () => ({ start: new Date(axis.start), end: new Date(axis.end) }),
    [axis]
  )
  const title = React.useMemo(
    () => formatViewTitle(view, range, { locale, timeZone, isCompact }),
    [isCompact, locale, range, timeZone, view]
  )
  const onRangeChangeRef = useLatest(options.onRangeChange)
  React.useEffect(() => {
    onRangeChangeRef.current?.({ start: range.start, end: range.end, view })
  }, [onRangeChangeRef, range, view])

  // --- Rows -----------------------------------------------------------------

  const [collapsed, setCollapsed] = useControllable<string[]>(
    options.collapsed,
    options.defaultCollapsed ?? NO_KEYS,
    options.onCollapsedChange
  )
  const tree = React.useMemo(
    () => buildResourceTree(resources, groupBy),
    [groupBy, resources]
  )
  const unassignedLabel = labels.unassigned
  const rows = React.useMemo(
    () =>
      getResourceRows(tree, {
        collapsed: new Set(collapsed),
        unassigned: unassigned ? unassignedLabel : false,
      }),
    [collapsed, tree, unassigned, unassignedLabel]
  )
  const toggleRow = React.useCallback(
    (key: string) =>
      setCollapsed(
        collapsed.includes(key)
          ? collapsed.filter((item) => item !== key)
          : [...collapsed, key]
      ),
    [collapsed, setCollapsed]
  )
  const expandAll = React.useCallback(() => setCollapsed([]), [setCollapsed])
  const collapseAll = React.useCallback(
    () => setCollapsed(getCollapsibleKeys(tree)),
    [setCollapsed, tree]
  )

  // --- Events ---------------------------------------------------------------

  const { visibleEvents, isLoading, hasLoadError } = useStoreEvents(store, {
    range,
    eventRange: range,
  })
  const [cache] = React.useState(() => createTimelineLayoutCache<TData>())
  const layouts = React.useMemo(
    () =>
      layoutTimeline<TData, TResource>({
        axis,
        rows,
        tree,
        events: visibleEvents,
        maxLanes,
        cache,
      }),
    [axis, cache, maxLanes, rows, tree, visibleEvents]
  )
  const getColor = React.useCallback(
    (
      event: CalendarEvent<TData>,
      resource?: TimelineResource<TResource>
    ): EventCalendarColor =>
      event.color ??
      (colorBy === "resource" ? resource?.color : undefined) ??
      resolveEventColor(event, store.calendars),
    [colorBy, store.calendars]
  )

  // --- Rules ----------------------------------------------------------------

  const isEditable = store.isEditable
  const canEdit = React.useCallback(
    (event: CalendarEvent<TData>) =>
      store.canEdit(event) &&
      !event.resourceIds?.some(
        (id) => tree.byId.get(id)?.resource.editable === false
      ),
    [store, tree]
  )

  const canDropRef = useLatest(canDrop)
  /** Why an event can't be where it is, or nothing when it can. */
  const getConflict = React.useCallback(
    (
      event: CalendarEvent<TData>,
      previousEvent?: CalendarEvent<TData>
    ): string | undefined => {
      const { start, end } = getEventTimes(event, timeZone)
      for (const id of event.resourceIds ?? NO_KEYS) {
        const resource = tree.byId.get(id)?.resource
        if (!resource) continue
        if (resource.editable === false) return labels.readOnly(resource.title)
        if (!(resource.allowOverlap ?? allowOverlap)) {
          // The index answers for any date, so a form that moves an event to
          // another month is held to the same rule as a drag.
          const taken = findOverlap(
            queryEventIndex(store.eventIndex, { start, end }).filter(
              (item) => item.id !== previousEvent?.id
            ),
            event,
            id,
            timeZone
          )
          if (taken) return labels.taken(resource.title, taken.title)
        }
        const answer = canDropRef.current?.({
          event,
          previous: previousEvent,
          resource,
          start,
          end,
        })
        if (typeof answer === "string") return answer
        if (answer === false) return labels.refused(resource.title)
      }
      return undefined
    },
    [allowOverlap, canDropRef, labels, store.eventIndex, timeZone, tree]
  )

  const [refusal, setRefusal] = React.useState<{ id: number; reason: string }>()
  const { notify } = store
  /** Says why nothing changed, in the same place as every other message. */
  const refuse = React.useCallback(
    (reason: string) => {
      setRefusal((current) => ({ id: (current?.id ?? 0) + 1, reason }))
      notify({ status: "blocked", message: reason })
    },
    [notify]
  )

  // --- Changes --------------------------------------------------------------

  const editing = useEventEditing(store, options.onEventOpen, options)
  const { startCreate: openDraft, setGrabbed } = editing
  const firstResourceId = resources.find((item) => item.editable !== false)?.id
  const startCreate = React.useCallback(
    (draft: CalendarEvent<TData>, details?: { isFull?: boolean }) => {
      // The Create button and `c` name no row; the first one is a start.
      openDraft(
        draft.resourceIds || firstResourceId === undefined
          ? draft
          : { ...draft, resourceIds: [firstResourceId] },
        details
      )
    },
    [firstResourceId, openDraft]
  )
  const duplicateEvent = React.useCallback(
    (event: CalendarEvent<TData>) => {
      const conflict = getConflict({ ...event, id: store.createId() })
      if (conflict) refuse(conflict)
      else store.duplicateEvent(event)
    },
    [getConflict, refuse, store]
  )

  const businessHours = React.useMemo(
    () => resolveBusinessHours(options.businessHours),
    [options.businessHours]
  )

  /** Picks up something from outside, to place with keys or a tap. */
  const placeItem = (item: EventDragItem<TData>) => {
    if (!isEditable) return
    const resourceId = item.event?.resourceIds?.[0] ?? firstResourceId ?? null
    const event = createItemDraft(item, {
      start: new Date(createNextDraft(controller).start),
      allDay: item.allDay ?? (axis.unit === "day" && !item.minutes),
      resourceId,
      calendar: controller,
    })
    setGrabbed({ kind: "place", event, preview: event, item, resourceId })
  }

  const base = {
    // Configuration
    store,
    calendars: store.calendars,
    toggleCalendar: store.toggleCalendar,
    views,
    days: 1,
    timeZone,
    locale,
    labels,
    settings,
    setSettings,
    businessHours,
    isEditable,
    isCompact,
    setCompact,
    createId: store.createId,
    columns: options.columns,
    resourceLabel,
    // View
    view,
    date,
    range,
    title,
    axis,
    zoom,
    setZoom,
    setView,
    goTo: setDate,
    next,
    previous,
    today,
    /** Goes up each time Today asks the grid to scroll to now. */
    nowRequest,
    // Rows
    resources,
    isLoadingResources: options.resources === undefined,
    tree,
    rows,
    toggleRow,
    expandAll,
    collapseAll,
    // Events
    events: store.events,
    visibleEvents,
    layouts,
    getColor,
    isLoading,
    hasLoadError,
    refetch: store.refetch,
    retry: store.retry,
    pendingIds: store.pendingIds,
    canEdit,
    getConflict,
    /** The last change that was refused, and why. */
    refusal,
    refuse,
    // Changes
    createEvent: store.createEvent,
    undo: store.undo,
    redo: store.redo,
    canUndo: store.canUndo,
    canRedo: store.canRedo,
    notice: store.notice,
    notices: store.notices,
    dismissNotice: store.dismissNotice,
    claimNotice: store.claimNotice,
    /** One key per event, the same before and after the server names it. */
    getEventKey: store.getEventKey,
    ...editing,
    startCreate,
    duplicateEvent,
    placeItem,
  }
  // Enter opens an event here, and on free time it makes one.
  const commandLabels = React.useMemo(
    () => ({ ...labels, openFocused: labels.openOrCreate }),
    [labels]
  )
  const controller = useEventCommands<TData, typeof base>(base, {
    labels: commandLabels,
    commands: options.commands,
  })
  return controller
}

type ResourceTimelineController<
  TData = unknown,
  TResource = unknown,
> = ReturnType<typeof useResourceTimeline<TData, TResource>>

export {
  useResourceTimeline,
  type ResourceTimelineColumn,
  type ResourceTimelineController,
  type ResourceTimelineDropDetails,
  type UseResourceTimelineOptions,
}
