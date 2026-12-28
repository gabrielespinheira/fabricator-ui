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
  type EventCalendarChangeEvent,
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
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
  getShortcut,
} from "@/registry/bases/__base__/lib/event-calendar-model"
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
import {
  EventCalendarCreateButton,
  EventCalendarEventMenu,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventPanels,
  EventPanelsProvider,
  startCreateAtNextSlot,
  TEXT_FIELDS,
  useEventPanels,
  useEventPanelsUi,
} from "@/registry/bases/__base__/ui/event-calendar-panels"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
} from "@/registry/bases/__base__/ui/resource-timeline-event"
import { ResourceTimelineGrid } from "@/registry/bases/__base__/ui/resource-timeline-grid"
import { ResourceTimelineSkeleton } from "@/registry/bases/__base__/ui/resource-timeline-row"
import { toast } from "@/registry/bases/__base__/ui/toast"

// --- Context -----------------------------------------------------------------

type ResourceTimelineUi<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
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

const ZOOM_STEP = 1.25
const COMPACT_WIDTH = 640

const RESOURCE_TIMELINE_SHORTCUTS = [
  { keys: ["t"], label: "Today" },
  { keys: ["j"], label: "Next period" },
  { keys: ["k"], label: "Previous period" },
  { keys: ["d"], label: "Day view" },
  { keys: ["w"], label: "Week view" },
  { keys: ["m"], label: "Month view" },
  { keys: ["+"], label: "Zoom in" },
  { keys: ["−"], label: "Zoom out" },
  { keys: ["c"], label: "Create event" },
  { keys: ["↑", "↓", "←", "→"], label: "Move between rows and times" },
  { keys: ["Enter"], label: "Open an event, or create one in free time" },
  { keys: ["e"], label: "Edit the focused event" },
  { keys: ["Delete"], label: "Delete the focused event" },
  { keys: ["Space"], label: "Pick up the focused event; arrows move it" },
  { keys: ["Shift", "←→"], label: "Change a picked-up event's length" },
  { keys: ["⌘", "Z"], label: "Undo" },
  { keys: ["⌘", "Shift", "Z"], label: "Redo" },
  { keys: ["?"], label: "Keyboard shortcuts" },
]

function ResourceTimeline<TData = unknown, TResource = unknown>(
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
  renderDraftNotice,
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
  const { rootRef, setFormOpen, setHelpOpen } = panels
  const { refusal, setCompact } = timeline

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

  // A refused change says why, once.
  const refusedId = React.useRef(refusal?.id)
  React.useEffect(() => {
    if (!refusal || refusedId.current === refusal.id) return
    refusedId.current = refusal.id
    toast.add({ title: refusal.reason, type: "error" })
  }, [refusal])

  const ui = React.useMemo<ResourceTimelineUi<TData, TResource>>(
    () => ({ timeline, renderEvent }),
    [renderEvent, timeline]
  )

  const handleKeyDown = (keyboard: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(keyboard)
    if (keyboard.defaultPrevented || !shortcuts) return
    const target = keyboard.target
    if (!(target instanceof HTMLElement) || target.closest(TEXT_FIELDS)) return
    if (!keyboard.metaKey && !keyboard.ctrlKey && !keyboard.altKey) {
      const step = ["+", "="].includes(keyboard.key)
        ? ZOOM_STEP
        : ["-", "_"].includes(keyboard.key)
          ? 1 / ZOOM_STEP
          : undefined
      if (step !== undefined) {
        keyboard.preventDefault()
        timeline.setZoom(timeline.zoom * step)
        return
      }
    }
    const shortcut = getShortcut(keyboard.key, keyboard)
    if (!shortcut) return
    keyboard.preventDefault()
    switch (shortcut.kind) {
      case "view":
        if (timeline.views.some((view) => view === shortcut.view))
          timeline.setView(shortcut.view)
        break
      case "today":
        timeline.today()
        break
      case "next":
        timeline.next()
        break
      case "previous":
        timeline.previous()
        break
      case "create":
        startCreateAtNextSlot(timeline)
        setFormOpen(true)
        break
      case "help":
        setHelpOpen(true)
        break
      case "undo":
        timeline.undo()
        break
      case "redo":
        timeline.redo()
        break
    }
  }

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
    <EventPanelsProvider
      ui={panels}
      renderDraftNotice={renderDraftNotice}
      panelSide="bottom"
      shortcuts={RESOURCE_TIMELINE_SHORTCUTS}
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
          {children ?? (
            <>
              <ResourceTimelineHeader />
              <ResourceTimelineContent />
            </>
          )}
          <EventPanels />
        </div>
      </ResourceTimelineContext.Provider>
    </EventPanelsProvider>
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

function ResourceTimelineContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const context = React.useContext(ResourceTimelineContext)
  const { isMounted, setAnchor, setFormOpen } = useEventPanels(
    "ResourceTimelineContent"
  )
  // The bar under a right-click names itself before the menu opens; empty
  // time opens nothing.
  const menuTarget = React.useRef<CalendarEvent>(undefined)
  const menuGate = React.useRef<(() => boolean) | null>(null)
  const [menuEvent, setMenuEvent] = React.useState<CalendarEvent>()
  const rememberMenuTarget = React.useCallback(
    (event: CalendarEvent | undefined) => {
      menuTarget.current = event
    },
    []
  )
  if (!context)
    throw new ResourceTimelineContextError("ResourceTimelineContent")
  const { timeline, renderEvent } = context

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
      {timeline.isLoading ? (
        <div
          aria-hidden
          className="cn-event-calendar-loading absolute inset-x-0 top-0 z-40"
        />
      ) : null}
      {timeline.hasLoadError ? (
        <div role="alert" className="cn-event-calendar-error flex items-center">
          <span className="min-w-0 flex-1">
            Some events couldn&apos;t load.
          </span>
          <Button variant="outline" size="sm" onClick={() => timeline.retry()}>
            Try again
          </Button>
        </div>
      ) : null}
      {!isMounted || timeline.isLoadingResources ? (
        <ResourceTimelineSkeleton {...getHeaderTiers(timeline)} />
      ) : timeline.rows.length === 0 ? (
        <ResourceTimelineEmpty />
      ) : (
        <ContextMenu
          open={menuEvent !== undefined}
          onOpenChange={(open) => {
            if (!open) {
              setMenuEvent(undefined)
              return
            }
            if (menuTarget.current && menuGate.current?.() !== false) {
              setMenuEvent(menuTarget.current)
            }
          }}
        >
          <ContextMenuTrigger
            render={<div className="flex min-h-0 flex-1 flex-col" />}
          >
            <ResourceTimelineGrid
              timeline={timeline}
              renderEvent={renderEvent}
              onAnchor={setAnchor}
              onEdit={(event) => {
                timeline.editEvent(event)
                setFormOpen(true)
              }}
              onMenuTarget={rememberMenuTarget}
              menuGateRef={menuGate}
            />
          </ContextMenuTrigger>
          {menuEvent ? <EventCalendarEventMenu event={menuEvent} /> : null}
        </ContextMenu>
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
  const label = context?.timeline.resourceLabel.toLowerCase() ?? "resource"
  return (
    <Empty
      data-slot="resource-timeline-empty"
      className={cn("cn-event-calendar-empty", className)}
      {...props}
    >
      {children ?? (
        <EmptyHeader>
          <EmptyTitle>Nothing to schedule</EmptyTitle>
          <EmptyDescription>
            {`Add a ${label} and its row appears here.`}
          </EmptyDescription>
        </EmptyHeader>
      )}
    </Empty>
  )
}

export {
  ResourceTimeline,
  ResourceTimelineContent,
  ResourceTimelineCreateButton,
  ResourceTimelineEmpty,
  ResourceTimelineEvent,
  ResourceTimelineHeader,
  ResourceTimelineNavigation,
  ResourceTimelineSettings,
  ResourceTimelineTitle,
  ResourceTimelineToday,
  ResourceTimelineViewSelect,
  useEventStore,
  useResourceTimeline,
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarChangeEvent,
  type EventCalendarColor,
  type EventStore,
  type ResourceTimelineColumn,
  type ResourceTimelineController,
  type ResourceTimelineDropDetails,
  type ResourceTimelineProps,
  type ResourceTimelineRenderEventProps,
  type ResourceTimelineRow,
  type TimelineResource,
  type TimelineView,
}
