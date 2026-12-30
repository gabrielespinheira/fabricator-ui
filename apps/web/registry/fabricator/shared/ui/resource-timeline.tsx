"use client"

// The Resource Timeline: who or what is busy when, one row per room, person
// or machine. `<ResourceTimeline resources={rooms} events={events}
// onEventChange={(change) => setEvents(change.apply)} />` draws the header,
// the grid and every panel, and turns on creating, moving between rows,
// resizing, undo and the keyboard. It shares its events, panels and rules
// with the Event Calendar: give both one `useEventStore` to show the same
// events two ways.
import * as React from "react"
import { cn } from "cn"

import {
  type EventCommand,
  type EventCommandContext,
  type EventCommands,
  type EventDragItem,
} from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  type EventCalendarChangeEvent,
  type EventNotice,
  type EventStore,
  useEventStore,
} from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type ResourceTimelineColumn,
  type ResourceTimelineController,
  type ResourceTimelineDropDetails,
  useResourceTimeline,
  type UseResourceTimelineOptions,
} from "@/registry/bases/__base__/hooks/use-resource-timeline"
import {
  EVENT_CALENDAR_LABELS,
  RESOURCE_TIMELINE_LABELS,
  type ResourceTimelineLabels,
} from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  LocaleProvider,
  translate,
  useLabels,
} from "@/registry/bases/__base__/lib/locale"
import {
  type ResourceTimelineRow,
  type TimelineResource,
} from "@/registry/bases/__base__/lib/resource-timeline-model"
import {
  createTimelineAxis,
  getHeaderGroups,
  getWeekUnit,
  type TimelineAxis,
  type TimelineView,
} from "@/registry/bases/__base__/lib/timeline-axis-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  type Density,
  DensityProvider,
} from "@/registry/bases/__base__/ui/density"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { useEventMenu } from "@/registry/bases/__base__/ui/event-calendar-details"
import {
  EventCalendarCreateButton,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventPanels,
  EventPanelsProvider,
  TEXT_FIELDS,
  useEventPanels,
  useEventPanelsUi,
} from "@/registry/bases/__base__/ui/event-calendar-panels"
import {
  EventDragSource,
  type EventDragSourceProps,
} from "@/registry/bases/__base__/ui/event-drag-source"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
} from "@/registry/bases/__base__/ui/resource-timeline-event"
import { ResourceTimelineGrid } from "@/registry/bases/__base__/ui/resource-timeline-grid"
import { type ResourceTimelineTickProps } from "@/registry/bases/__base__/ui/resource-timeline-header"
import { ResourceTimelineSkeleton } from "@/registry/bases/__base__/ui/resource-timeline-row"

// --- Context -----------------------------------------------------------------

type ResourceTimelineUi<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
}

const ResourceTimelineContext = React.createContext<ResourceTimelineUi<
  unknown,
  unknown
> | null>(null)

class ResourceTimelineContextError extends Error {
  constructor(part: string) {
    super(
      `${part} needs a \`timeline\` prop or a <ResourceTimeline> around it.`
    )
    this.name = "ResourceTimelineContextError"
  }
}

type TimelinePartProps<TData, TResource> = {
  /** A controller from `useResourceTimeline`, for a part placed outside. */
  timeline?: ResourceTimelineController<TData, TResource>
}

function useTimelinePart<TData, TResource>(
  part: string,
  timeline: ResourceTimelineController<TData, TResource> | undefined
) {
  const context = React.useContext(ResourceTimelineContext)
  const resolved =
    timeline ??
    (context?.timeline as ResourceTimelineController<TData, TResource>)
  if (!resolved) throw new ResourceTimelineContextError(part)
  return resolved
}

// --- Root --------------------------------------------------------------------

type ResourceTimelineOwnProps<TData, TResource> = {
  /** A controller from `useResourceTimeline`, to share with parts outside. */
  timeline?: ResourceTimelineController<TData, TResource>
  /** `card` (default) sits on its own surface; `flat` on the page. */
  variant?: "card" | "flat"
  /** `sm` and `lg` set the compact and spacious densities. */
  size?: "sm" | "default" | "lg"
  /** Replaces what a bar shows; the bar keeps its place and colour. */
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
  /** Replaces what a slot of the time header shows. */
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
  /**
   * Replaces the menu of a right-clicked event. Return a `ContextMenuContent`
   * of yours, `EventCalendarEventMenu` with more items in it, or nothing.
   */
  renderEventMenu?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Optional feedback below the selected slot in quick create. */
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Keyboard shortcuts in the timeline (default) or off. */
  shortcuts?: boolean
}

type ResourceTimelineProps<
  TData = unknown,
  TResource = unknown,
> = UseResourceTimelineOptions<TData, TResource> &
  ResourceTimelineOwnProps<TData, TResource> &
  Omit<
    React.ComponentProps<"div">,
    | keyof UseResourceTimelineOptions<TData, TResource>
    | keyof ResourceTimelineOwnProps<TData, TResource>
  >

const SIZE_DENSITY: Record<"sm" | "lg", Density> = {
  sm: "compact",
  lg: "spacious",
}

const COMPACT_WIDTH = 640

/** The whole timeline. Children take the header's and the grid's place. */
function ResourceTimeline<TData = unknown, TResource = unknown>({
  children,
  ...props
}: ResourceTimelineProps<TData, TResource>) {
  return (
    <ResourceTimelineRoot {...props}>
      {children ?? (
        <>
          <ResourceTimelineHeader />
          <ResourceTimelineContent />
        </>
      )}
      <EventPanels />
    </ResourceTimelineRoot>
  )
}

/**
 * The timeline's frame and behavior, with nothing drawn in it: place the
 * pieces you want, or your own.
 */
function ResourceTimelineRoot<TData = unknown, TResource = unknown>(
  props: ResourceTimelineProps<TData, TResource>
) {
  if (props.timeline) {
    return <ResourceTimelineFrame {...props} timeline={props.timeline} />
  }
  return <ResourceTimelineWithController {...props} />
}

function ResourceTimelineWithController<TData, TResource>({
  resources,
  store,
  events,
  defaultEvents,
  load,
  onEventChange,
  onEventOpen,
  onRangeChange,
  onNotice,
  panel,
  onPanelChange,
  selectedIds,
  commands,
  labels,
  calendars,
  columns,
  groupBy,
  collapsed,
  defaultCollapsed,
  onCollapsedChange,
  view,
  defaultView,
  onViewChange,
  views,
  date,
  defaultDate,
  onDateChange,
  settings,
  defaultSettings,
  onSettingsChange,
  timeZone,
  locale,
  businessHours,
  visibleHours,
  zoom,
  defaultZoom,
  onZoomChange,
  maxLanes,
  allowOverlap,
  canDrop,
  colorBy,
  unassigned,
  resourceLabel,
  editable,
  createId,
  ...props
}: ResourceTimelineProps<TData, TResource>) {
  const timeline = useResourceTimeline<TData, TResource>({
    resources,
    store,
    events,
    defaultEvents,
    load,
    onEventChange,
    onEventOpen,
    onRangeChange,
    onNotice,
    panel,
    onPanelChange,
    selectedIds,
    commands,
    labels,
    calendars,
    columns,
    groupBy,
    collapsed,
    defaultCollapsed,
    onCollapsedChange,
    view,
    defaultView,
    onViewChange,
    views,
    date,
    defaultDate,
    onDateChange,
    settings,
    defaultSettings,
    onSettingsChange,
    timeZone,
    locale,
    businessHours,
    visibleHours,
    zoom,
    defaultZoom,
    onZoomChange,
    maxLanes,
    allowOverlap,
    canDrop,
    colorBy,
    unassigned,
    resourceLabel,
    editable,
    createId,
  })
  return <ResourceTimelineFrame {...props} timeline={timeline} />
}

function ResourceTimelineFrame<TData, TResource>({
  timeline,
  variant = "card",
  size = "default",
  renderEvent,
  renderTimeLabel,
  renderDraftNotice,
  renderEventMenu,
  shortcuts = true,
  className,
  children,
  onKeyDown,
  ...props
}: ResourceTimelineOwnProps<TData, TResource> &
  React.ComponentProps<"div"> & {
    timeline: ResourceTimelineController<TData, TResource>
  }) {
  const panels = useEventPanelsUi<TData>(timeline)
  const { rootRef } = panels
  const { labels, setCompact } = timeline

  // Before the first paint: a phone would otherwise draw the wide layout
  // first and swap it.
  React.useLayoutEffect(() => {
    const element = rootRef.current
    if (!element) return
    const measure = () => setCompact(element.clientWidth < COMPACT_WIDTH)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [rootRef, setCompact])

  const ui = React.useMemo<ResourceTimelineUi<TData, TResource>>(
    () => ({ timeline, renderEvent, renderTimeLabel }),
    [renderEvent, renderTimeLabel, timeline]
  )

  const handleKeyDown = (keyboard: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(keyboard)
    if (keyboard.defaultPrevented || !shortcuts) return
    const target = keyboard.target
    if (!(target instanceof HTMLElement) || target.closest(TEXT_FIELDS)) return
    if (timeline.runShortcut(keyboard) !== undefined) keyboard.preventDefault()
  }

  // The words of this timeline reach every part in it, an app's own included.
  const words = React.useMemo(
    () => [
      translate(EVENT_CALENDAR_LABELS, labels),
      translate(RESOURCE_TIMELINE_LABELS, labels),
    ],
    [labels]
  )
  const shortcutRows = React.useMemo(
    () => ({
      create: [{ keys: ["↑", "↓", "←", "→"], label: labels.moveBetween }],
      "pick-up": [{ keys: ["Shift", "←→"], label: labels.changeLength }],
    }),
    [labels]
  )

  const formResources = React.useMemo(
    () =>
      timeline.resources.map(({ id, title, editable }) => ({
        id,
        title,
        editable,
      })),
    [timeline.resources]
  )

  const frame = (
    <LocaleProvider locale={timeline.locale} labels={words}>
      <EventPanelsProvider
        ui={panels}
        renderDraftNotice={renderDraftNotice}
        renderEventMenu={renderEventMenu}
        panelSide="bottom"
        shortcutRows={shortcutRows}
        resources={formResources}
        resourceLabel={timeline.resourceLabel}
        getConflict={timeline.getConflict}
      >
        <ResourceTimelineContext.Provider
          value={ui as ResourceTimelineUi<unknown, unknown>}
        >
          <div
            ref={rootRef}
            tabIndex={-1}
            data-slot="resource-timeline"
            data-variant={variant}
            data-view={timeline.view}
            data-compact={timeline.isCompact || undefined}
            className={cn(
              "cn-event-calendar cn-resource-timeline group/event-calendar group/resource-timeline flex flex-col",
              className
            )}
            onKeyDown={handleKeyDown}
            {...props}
          >
            {children}
          </div>
        </ResourceTimelineContext.Provider>
      </EventPanelsProvider>
    </LocaleProvider>
  )
  if (size === "default") return frame
  return <DensityProvider density={SIZE_DENSITY[size]}>{frame}</DensityProvider>
}

// --- Header ------------------------------------------------------------------

function ResourceTimelineToday<TData, TResource>({
  timeline,
  ...props
}: TimelinePartProps<TData, TResource> &
  Omit<React.ComponentProps<typeof Button>, "timeline">) {
  return (
    <EventCalendarToday
      calendar={useTimelinePart("ResourceTimelineToday", timeline)}
      data-slot="resource-timeline-today"
      {...props}
    />
  )
}

function ResourceTimelineNavigation<TData, TResource>({
  timeline,
  ...props
}: TimelinePartProps<TData, TResource> & React.ComponentProps<"div">) {
  return (
    <EventCalendarNavigation
      calendar={useTimelinePart("ResourceTimelineNavigation", timeline)}
      data-slot="resource-timeline-navigation"
      {...props}
    />
  )
}

function ResourceTimelineTitle<TData, TResource>({
  timeline,
  ...props
}: TimelinePartProps<TData, TResource> & React.ComponentProps<"h2">) {
  return (
    <EventCalendarTitle
      calendar={useTimelinePart("ResourceTimelineTitle", timeline)}
      data-slot="resource-timeline-title"
      {...props}
    />
  )
}

function ResourceTimelineViewSelect<TData, TResource>({
  timeline,
  ...props
}: TimelinePartProps<TData, TResource> & { className?: string }) {
  return (
    <EventCalendarViewSelect
      calendar={useTimelinePart("ResourceTimelineViewSelect", timeline)}
      {...props}
    />
  )
}

function ResourceTimelineSettings<TData, TResource>({
  timeline,
  ...props
}: TimelinePartProps<TData, TResource> & { className?: string }) {
  return (
    <EventCalendarSettings
      calendar={useTimelinePart("ResourceTimelineSettings", timeline)}
      {...props}
    />
  )
}

function ResourceTimelineCreateButton<TData, TResource>({
  timeline,
  ...props
}: TimelinePartProps<TData, TResource> &
  Omit<React.ComponentProps<typeof Button>, "timeline">) {
  return (
    <EventCalendarCreateButton
      calendar={useTimelinePart("ResourceTimelineCreateButton", timeline)}
      data-slot="resource-timeline-create"
      {...props}
    />
  )
}

function ResourceTimelineHeader({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="resource-timeline-header"
      className={cn("cn-event-calendar-header flex items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <div className="cn-event-calendar-header-start flex min-w-0 items-center">
            <ResourceTimelineTitle />
            <ResourceTimelineToday />
            <ResourceTimelineNavigation />
          </div>
          <div className="cn-event-calendar-header-end flex items-center">
            <ResourceTimelineViewSelect />
            <ResourceTimelineSettings />
            <ResourceTimelineCreateButton />
          </div>
        </>
      )}
    </div>
  )
}

// --- Content -----------------------------------------------------------------

/** The lines of the time header, and those it has once it's compact. */
function getHeaderTiers<TData, TResource>({
  axis,
  locale,
  settings,
  view,
  zoom,
}: ResourceTimelineController<TData, TResource>) {
  const count = (each: TimelineAxis) =>
    getHeaderGroups(each, settings.showWeekNumbers).length > 0 ? 2 : 1
  const unit = view === "week" ? getWeekUnit(zoom, true) : axis.unit
  const compact =
    unit === axis.unit
      ? axis
      : createTimelineAxis({
          ...settings,
          view,
          unit,
          locale,
          date: new Date(axis.start),
          timeZone: axis.timeZone,
        })
  return { tiers: count(axis), compactTiers: count(compact) } as const
}

type ResourceTimelineContentProps = React.ComponentProps<"div"> & {
  /** Shown over the grid while events load, in place of the line on top. */
  loading?: React.ReactNode
  /** Shown while the resources themselves load, in place of the skeleton. */
  loadingResources?: React.ReactNode
  /** Shown when events can't load, in place of the message and its button. */
  error?: React.ReactNode
  /** Shown when there are no resources. */
  empty?: React.ReactNode
}

/** The rows and their time. Children draw over them. */
function ResourceTimelineContent({
  className,
  children,
  loading = <ResourceTimelineLoading />,
  loadingResources,
  error = <ResourceTimelineLoadError />,
  empty = <ResourceTimelineEmpty />,
  ...props
}: ResourceTimelineContentProps) {
  const context = React.useContext(ResourceTimelineContext)
  const { isMounted, setAnchor } = useEventPanels("ResourceTimelineContent")
  // The bar under a right-click names itself before the menu opens; empty
  // time opens nothing.
  const menuTarget = React.useRef<CalendarEvent>(undefined)
  const menuGate = React.useRef<(() => boolean) | null>(null)
  const [menuEvent, setMenuEvent] = React.useState<CalendarEvent>()
  const getEventMenu = useEventMenu("ResourceTimelineContent")
  const rememberMenuTarget = React.useCallback(
    (event: CalendarEvent | undefined) => {
      menuTarget.current = event
    },
    []
  )
  if (!context)
    throw new ResourceTimelineContextError("ResourceTimelineContent")
  const { timeline, renderEvent, renderTimeLabel } = context

  return (
    <div
      data-slot="resource-timeline-content"
      data-loading={timeline.isLoading || undefined}
      className={cn(
        "cn-event-calendar-content relative flex min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      {timeline.isLoading ? loading : null}
      {timeline.hasLoadError ? error : null}
      {!isMounted || timeline.isLoadingResources ? (
        (loadingResources ?? (
          <ResourceTimelineSkeleton {...getHeaderTiers(timeline)} />
        ))
      ) : timeline.rows.length === 0 ? (
        empty
      ) : (
        <ContextMenu
          open={menuEvent !== undefined}
          onOpenChange={(open) => {
            if (!open) {
              setMenuEvent(undefined)
              return
            }
            const target = menuTarget.current
            if (!target || menuGate.current?.() === false) return
            if (getEventMenu(target)) setMenuEvent(target)
          }}
        >
          <ContextMenuTrigger
            render={<div className="flex min-h-0 flex-1 flex-col" />}
          >
            <ResourceTimelineGrid
              timeline={timeline}
              renderEvent={renderEvent}
              renderTimeLabel={renderTimeLabel}
              onAnchor={setAnchor}
              onMenuTarget={rememberMenuTarget}
              menuGateRef={menuGate}
            />
          </ContextMenuTrigger>
          {menuEvent ? getEventMenu(menuEvent) : null}
        </ContextMenu>
      )}
      {children}
    </div>
  )
}

/** The line that moves over the grid while events load. */
function ResourceTimelineLoading({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="resource-timeline-loading"
      className={cn(
        "cn-event-calendar-loading absolute inset-x-0 top-0 z-40",
        className
      )}
      {...props}
    />
  )
}

/** Says that events couldn't load, with a button that tries again. */
function ResourceTimelineLoadError({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { labels, retry } = useTimelinePart<unknown, unknown>(
    "ResourceTimelineLoadError",
    undefined
  )
  return (
    <div
      role="alert"
      data-slot="resource-timeline-load-error"
      className={cn("cn-event-calendar-error flex items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <span className="min-w-0 flex-1">{labels.loadFailed}</span>
          <Button variant="outline" size="sm" onClick={() => retry()}>
            {labels.tryAgain}
          </Button>
        </>
      )}
    </div>
  )
}

function ResourceTimelineEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const context = React.useContext(ResourceTimelineContext)
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  const { resource } = useLabels(EVENT_CALENDAR_LABELS)
  return (
    <Empty
      data-slot="resource-timeline-empty"
      className={cn("cn-event-calendar-empty", className)}
      {...props}
    >
      {children ?? (
        <EmptyHeader>
          <EmptyTitle>{labels.nothingToSchedule}</EmptyTitle>
          <EmptyDescription>
            {labels.addResource(context?.timeline.resourceLabel ?? resource)}
          </EmptyDescription>
        </EmptyHeader>
      )}
    </Empty>
  )
}

/** The controller of the timeline around a part of yours. */
function useResourceTimelineContext<TData = unknown, TResource = unknown>() {
  return useTimelinePart<TData, TResource>(
    "useResourceTimelineContext",
    undefined
  )
}

// The panels and the form are the Event Calendar's, and a timeline of your own
// needs them too.
export {
  EventCalendarDetails,
  EventCalendarEventActions,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarEventMenu,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
  EventCalendarShortcuts,
  EventFormActions,
  EventFormCalendar,
  EventFormDescription,
  EventFormLocation,
  EventFormRepeat,
  EventFormResource,
  EventFormSummary,
  EventFormTimes,
  EventFormTitle,
  useCommands,
  useEventForm,
} from "@/registry/bases/__base__/ui/event-calendar-panels"
export {
  EVENT_CALENDAR_LABELS,
  EventDragSource,
  RESOURCE_TIMELINE_LABELS,
  ResourceTimeline,
  ResourceTimelineContent,
  ResourceTimelineCreateButton,
  ResourceTimelineEmpty,
  ResourceTimelineEvent,
  ResourceTimelineHeader,
  ResourceTimelineLoadError,
  ResourceTimelineLoading,
  ResourceTimelineNavigation,
  ResourceTimelineRoot,
  ResourceTimelineSettings,
  ResourceTimelineTitle,
  ResourceTimelineToday,
  ResourceTimelineViewSelect,
  useEventStore,
  useResourceTimeline,
  useResourceTimelineContext,
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarChangeEvent,
  type EventCalendarColor,
  type EventCommand,
  type EventCommandContext,
  type EventCommands,
  type EventDragItem,
  type EventDragSourceProps,
  type EventNotice,
  type EventStore,
  type ResourceTimelineColumn,
  type ResourceTimelineController,
  type ResourceTimelineDropDetails,
  type ResourceTimelineLabels,
  type ResourceTimelineProps,
  type ResourceTimelineRenderEventProps,
  type ResourceTimelineRow,
  type ResourceTimelineTickProps,
  type TimelineResource,
  type TimelineView,
}
