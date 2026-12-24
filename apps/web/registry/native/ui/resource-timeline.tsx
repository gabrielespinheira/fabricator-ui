// The Resource Timeline: who or what is busy when, one row per room, person
// or machine. `<ResourceTimeline resources={rooms} events={events}
// onEventChange={(change) => setEvents(change.apply)} />` draws the header,
// the grid and every panel. The controller, the model and the props are the
// website's; tap free time to create, hold an event to move it between rows
// or drag its end, and pinch to zoom. It shares its events and panels with
// the Event Calendar: give both one `useEventStore`.
import * as React from "react"
import { cn } from "cn"
import { AccessibilityInfo, type LayoutChangeEvent, View } from "react-native"

import {
  type EventCalendarChangeEvent,
  type EventStore,
  useEventStore,
} from "@/registry/fabricator/shared/hooks/use-event-store"
import {
  type ResourceTimelineColumn,
  type ResourceTimelineController,
  type ResourceTimelineDropDetails,
  useResourceTimeline,
  type UseResourceTimelineOptions,
} from "@/registry/fabricator/shared/hooks/use-resource-timeline"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  type ResourceTimelineRow,
  type TimelineResource,
} from "@/registry/fabricator/shared/lib/resource-timeline-model"
import {
  getHeaderGroups,
  type TimelineView,
} from "@/registry/fabricator/shared/lib/timeline-axis-model"
import { Button } from "@/registry/native/ui/button"
import { type Density, DensityProvider } from "@/registry/native/ui/density"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  EventCalendarCreateButton,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventPanels,
  EventPanelsProvider,
  useEventPanels,
  useEventPanelsUi,
} from "@/registry/native/ui/event-calendar-panels"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
} from "@/registry/native/ui/resource-timeline-event"
import { ResourceTimelineGrid } from "@/registry/native/ui/resource-timeline-grid"
import { ResourceTimelineSkeleton } from "@/registry/native/ui/resource-timeline-row"
import { Text } from "@/registry/native/ui/text"
import { toast } from "@/registry/native/ui/toast"

// --- Context -----------------------------------------------------------------

type ResourceTimelineUi<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  variant: "card" | "flat"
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
  const context = React.use(ResourceTimelineContext)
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
  /** Keyboard shortcuts; a hardware keyboard reaches no view on native yet. */
  shortcuts?: boolean
}

type ResourceTimelineProps<
  TData = unknown,
  TResource = unknown,
> = UseResourceTimelineOptions<TData, TResource> &
  ResourceTimelineOwnProps<TData, TResource> &
  Omit<
    React.ComponentProps<typeof View>,
    | keyof UseResourceTimelineOptions<TData, TResource>
    | keyof ResourceTimelineOwnProps<TData, TResource>
  >

const SIZE_DENSITY: Record<"sm" | "lg", Density> = {
  sm: "compact",
  lg: "spacious",
}

/** Below this width the timeline takes a phone's layout. */
const COMPACT_WIDTH = 640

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
  shortcuts: _shortcuts,
  className,
  children,
  onLayout,
  ...props
}: ResourceTimelineOwnProps<TData, TResource> &
  React.ComponentProps<typeof View> & {
    timeline: ResourceTimelineController<TData, TResource>
  }) {
  const panels = useEventPanelsUi<TData>(timeline)
  const { refusal, setCompact } = timeline

  // A refused change says why, once.
  const refusedId = React.useRef(refusal?.id)
  React.useEffect(() => {
    if (!refusal || refusedId.current === refusal.id) return
    refusedId.current = refusal.id
    toast.add({ title: refusal.reason, type: "error" })
    AccessibilityInfo.announceForAccessibility(refusal.reason)
  }, [refusal])

  const ui = React.useMemo<ResourceTimelineUi<TData, TResource>>(
    () => ({ timeline, variant, renderEvent }),
    [renderEvent, timeline, variant]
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
    <EventPanelsProvider
      ui={panels}
      renderDraftNotice={renderDraftNotice}
      resources={formResources}
      resourceLabel={timeline.resourceLabel}
      getConflict={timeline.getConflict}
    >
      <ResourceTimelineContext
        value={ui as ResourceTimelineUi<unknown, unknown>}
      >
        <View
          data-slot="resource-timeline"
          data-variant={variant}
          data-view={timeline.view}
          data-compact={timeline.isCompact}
          className={cn(
            "cn-event-calendar cn-resource-timeline flex-col",
            className
          )}
          onLayout={(event: LayoutChangeEvent) => {
            setCompact(event.nativeEvent.layout.width < COMPACT_WIDTH)
            onLayout?.(event)
          }}
          {...props}
        >
          {children ?? (
            <>
              <ResourceTimelineHeader />
              <ResourceTimelineContent />
            </>
          )}
          <EventPanels />
        </View>
      </ResourceTimelineContext>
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
}: TimelinePartProps<TData, TResource> & React.ComponentProps<typeof View>) {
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
}: TimelinePartProps<TData, TResource> & React.ComponentProps<typeof View>) {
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
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="resource-timeline-header"
      className={cn(
        "cn-event-calendar-header flex-row items-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          <View className="cn-event-calendar-header-start min-w-0 flex-row items-center">
            <ResourceTimelineTitle />
            <ResourceTimelineToday />
            <ResourceTimelineNavigation />
          </View>
          <View className="cn-event-calendar-header-end flex-row items-center">
            <ResourceTimelineViewSelect />
            <ResourceTimelineSettings />
            <ResourceTimelineCreateButton />
          </View>
        </>
      )}
    </View>
  )
}

// --- Content -----------------------------------------------------------------

function ResourceTimelineContent({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const context = React.use(ResourceTimelineContext)
  const { setAnchor } = useEventPanels("ResourceTimelineContent")
  if (!context)
    throw new ResourceTimelineContextError("ResourceTimelineContent")
  const { timeline, renderEvent, variant } = context
  return (
    <View
      data-slot="resource-timeline-content"
      data-variant={variant}
      data-loading={timeline.isLoading}
      className={cn(
        "cn-event-calendar-content relative min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      {timeline.isLoading ? (
        <View
          aria-hidden
          className="cn-event-calendar-loading absolute inset-x-0 top-0 z-10"
        />
      ) : null}
      {timeline.hasLoadError ? (
        <View
          role="alert"
          className="cn-event-calendar-error flex-row items-center"
        >
          <Text className="cn-event-calendar-error-text min-w-0 flex-1">
            Some events couldn&apos;t load.
          </Text>
          <Button variant="outline" size="sm" onPress={() => timeline.retry()}>
            Try again
          </Button>
        </View>
      ) : null}
      {timeline.isLoadingResources ? (
        <ResourceTimelineSkeleton
          tiers={
            getHeaderGroups(timeline.axis, timeline.settings.showWeekNumbers)
              .length > 0
              ? 2
              : 1
          }
        />
      ) : timeline.rows.length === 0 ? (
        <ResourceTimelineEmpty />
      ) : (
        <ResourceTimelineGrid
          timeline={timeline}
          variant={variant}
          renderEvent={renderEvent}
          onAnchor={setAnchor}
        />
      )}
    </View>
  )
}

function ResourceTimelineEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const context = React.use(ResourceTimelineContext)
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
