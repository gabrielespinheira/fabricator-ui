// The Resource Timeline: who or what is busy when, one row per room, person
// or machine. `<ResourceTimeline resources={rooms} events={events}
// onEventChange={(change) => setEvents(change.apply)} />` draws the header,
// the grid and every panel. The controller, the model and the props are the
// website's; tap free time to create, hold an event to move it between rows
// or drag its end, and pinch to zoom. `commands` changes what people can do
// and `labels` what it says; `ResourceTimelineRoot` is the same timeline with
// no piece in it. It shares its events and panels with the Event Calendar:
// give both one `useEventStore`.
import * as React from "react"
import { cn } from "cn"
import { type LayoutChangeEvent, View } from "react-native"

import {
  type EventCommand,
  type EventCommandContext,
  type EventCommands,
  type EventDragItem,
} from "@/registry/fabricator/shared/hooks/use-event-commands"
import {
  type EventCalendarChangeEvent,
  type EventNotice,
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
  EVENT_CALENDAR_LABELS,
  RESOURCE_TIMELINE_LABELS,
  type ResourceTimelineLabels,
} from "@/registry/fabricator/shared/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  LocaleProvider,
  translate,
  useLabels,
} from "@/registry/fabricator/shared/lib/locale"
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
  EventDragSource,
  type EventDragSourceProps,
} from "@/registry/native/ui/event-drag-source"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
} from "@/registry/native/ui/resource-timeline-event"
import {
  ResourceTimelineGrid,
  type ResourceTimelineTickProps,
} from "@/registry/native/ui/resource-timeline-grid"
import { ResourceTimelineSkeleton } from "@/registry/native/ui/resource-timeline-row"
import { Text } from "@/registry/native/ui/text"

// --- Context -----------------------------------------------------------------

type ResourceTimelineUi<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  variant: "card" | "flat"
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
  /** Replaces what a slot of the time header shows. */
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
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
  const { labels, setCompact } = timeline

  const ui = React.useMemo<ResourceTimelineUi<TData, TResource>>(
    () => ({ timeline, variant, renderEvent, renderTimeLabel }),
    [renderEvent, renderTimeLabel, timeline, variant]
  )
  // The words of this timeline reach every part in it, an app's own included.
  const words = React.useMemo(
    () => [
      translate(EVENT_CALENDAR_LABELS, labels),
      translate(RESOURCE_TIMELINE_LABELS, labels),
    ],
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
            {children}
          </View>
        </ResourceTimelineContext>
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

type ResourceTimelineContentProps = React.ComponentProps<typeof View> & {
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
  const context = React.use(ResourceTimelineContext)
  const { setAnchor } = useEventPanels("ResourceTimelineContent")
  if (!context)
    throw new ResourceTimelineContextError("ResourceTimelineContent")
  const { timeline, variant, ...ui } = context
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
      {timeline.isLoading ? loading : null}
      {timeline.hasLoadError ? error : null}
      {timeline.isLoadingResources ? (
        (loadingResources ?? (
          <ResourceTimelineSkeleton
            tiers={
              getHeaderGroups(timeline.axis, timeline.settings.showWeekNumbers)
                .length > 0
                ? 2
                : 1
            }
          />
        ))
      ) : timeline.rows.length === 0 ? (
        empty
      ) : (
        <ResourceTimelineGrid
          timeline={timeline}
          variant={variant}
          {...ui}
          onAnchor={setAnchor}
        />
      )}
      {children}
    </View>
  )
}

/** The line that moves over the grid while events load. */
function ResourceTimelineLoading({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      aria-hidden
      data-slot="resource-timeline-loading"
      className={cn(
        "cn-event-calendar-loading absolute inset-x-0 top-0 z-10",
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
}: React.ComponentProps<typeof View>) {
  const { labels, retry } = useTimelinePart<unknown, unknown>(
    "ResourceTimelineLoadError",
    undefined
  )
  return (
    <View
      role="alert"
      data-slot="resource-timeline-load-error"
      className={cn("cn-event-calendar-error flex-row items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <Text className="cn-event-calendar-error-text min-w-0 flex-1">
            {labels.loadFailed}
          </Text>
          <Button variant="outline" size="sm" onPress={() => retry()}>
            {labels.tryAgain}
          </Button>
        </>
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
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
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
} from "@/registry/native/ui/event-calendar-panels"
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
