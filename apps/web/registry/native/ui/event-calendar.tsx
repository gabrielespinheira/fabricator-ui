// The Event Calendar: a Google Calendar-class scheduler, on
// @super-calendar/native behind its own adapter (event-calendar-engine).
// `<EventCalendar events={events} onEventChange={(change) =>
// setEvents(change.apply)} />` draws the header, the grid and every panel, and
// turns on creating, moving, resizing, editing, deleting and undo. The
// controller, the model and the props are the website's: compose the parts
// with `useEventCalendar` to place them yourself.
import * as React from "react"
import { cn } from "cn"
import { type LayoutChangeEvent, View } from "react-native"

import {
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarController,
  type EventStore,
  useEventCalendar,
  type UseEventCalendarOptions,
  useEventStore,
} from "@/registry/fabricator/shared/hooks/use-event-calendar"
import {
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
} from "@/registry/fabricator/shared/lib/event-calendar-loader"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
  type EventCalendarView,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { Button } from "@/registry/native/ui/button"
import { type Density, DensityProvider } from "@/registry/native/ui/density"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { EventCalendarAgenda } from "@/registry/native/ui/event-calendar-agenda"
import {
  EventCalendarEngine,
  type EventCalendarRenderEventProps,
} from "@/registry/native/ui/event-calendar-engine"
import { EventCalendarEvent } from "@/registry/native/ui/event-calendar-event"
import {
  EventCalendarCreateButton,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventPanels,
  EventPanelsProvider,
  startCreateAtNextSlot,
  useEventPanels,
  useEventPanelsUi,
} from "@/registry/native/ui/event-calendar-panels"
import { Text } from "@/registry/native/ui/text"

// --- Context -----------------------------------------------------------------

/** What the grid needs beyond the panels' own context. */
type EventCalendarUi<TData> = {
  calendar: EventCalendarController<TData>
  variant: "card" | "flat"
  renderEvent?: (props: EventCalendarRenderEventProps<TData>) => React.ReactNode
  dayHeaders: boolean
}

const EventCalendarContext =
  React.createContext<EventCalendarUi<unknown> | null>(null)

class EventCalendarContentError extends Error {
  constructor() {
    super("EventCalendarContent needs an <EventCalendar> around it.")
    this.name = "EventCalendarContentError"
  }
}

// --- Root --------------------------------------------------------------------

type EventCalendarOwnProps<TData> = {
  /** A controller from `useEventCalendar`, to share it with parts outside. */
  calendar?: EventCalendarController<TData>
  /** `card` (default) sits on its own surface; `flat` on the page. */
  variant?: "card" | "flat"
  /** `sm` and `lg` set the compact and spacious densities. */
  size?: "sm" | "default" | "lg"
  /** Appears above the quick-create fields for a new event. */
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Replaces the event chip; `EventCalendarEvent` is there to reuse. */
  renderEvent?: (props: EventCalendarRenderEventProps<TData>) => React.ReactNode
  /**
   * The weekday and date above each day's column in Day, N days and Week. Turn
   * it off where your screen names the day itself.
   */
  dayHeaders?: boolean
  /** Keyboard shortcuts; a hardware keyboard reaches no view on native yet. */
  shortcuts?: boolean
  className?: string
  children?: React.ReactNode
}

type EventCalendarProps<TData = unknown> = UseEventCalendarOptions<TData> &
  EventCalendarOwnProps<TData> &
  Omit<
    React.ComponentProps<typeof View>,
    keyof UseEventCalendarOptions<TData> | keyof EventCalendarOwnProps<TData>
  >

const SIZE_DENSITY: Record<"sm" | "lg", Density> = {
  sm: "compact",
  lg: "spacious",
}

function EventCalendar<TData = unknown>(props: EventCalendarProps<TData>) {
  if (props.calendar) {
    return <EventCalendarFrame {...props} calendar={props.calendar} />
  }
  return <EventCalendarWithController {...props} />
}

function EventCalendarWithController<TData>({
  store,
  events,
  defaultEvents,
  load,
  onEventChange,
  onEventOpen,
  onRangeChange,
  calendars,
  view,
  defaultView,
  onViewChange,
  views,
  days,
  date,
  defaultDate,
  onDateChange,
  settings,
  defaultSettings,
  onSettingsChange,
  timeZone,
  locale,
  businessHours,
  continuous,
  editable,
  createId,
  ...rest
}: EventCalendarProps<TData>) {
  const calendar = useEventCalendar<TData>({
    store,
    events,
    defaultEvents,
    load,
    onEventChange,
    onEventOpen,
    onRangeChange,
    calendars,
    view,
    defaultView,
    onViewChange,
    views,
    days,
    date,
    defaultDate,
    onDateChange,
    settings,
    defaultSettings,
    onSettingsChange,
    timeZone,
    locale,
    businessHours,
    continuous,
    editable,
    createId,
  })
  return <EventCalendarFrame {...rest} calendar={calendar} />
}

// Below this width the calendar takes a phone's layout: three columns, the
// N-day view, and panels that rise from the bottom.
const COMPACT_WIDTH = 640

function EventCalendarFrame<TData>({
  calendar,
  variant = "card",
  size = "default",
  renderEvent,
  renderDraftNotice,
  dayHeaders = true,
  shortcuts: _shortcuts,
  className,
  children,
  onLayout,
  ...props
}: EventCalendarOwnProps<TData> &
  Omit<React.ComponentProps<typeof View>, "children"> & {
    calendar: EventCalendarController<TData>
  }) {
  const panels = useEventPanelsUi<TData>(calendar)
  const { setCompact } = calendar
  const ui = React.useMemo<EventCalendarUi<TData>>(
    () => ({ calendar, variant, renderEvent, dayHeaders }),
    [calendar, dayHeaders, renderEvent, variant]
  )

  const frame = (
    <EventPanelsProvider ui={panels} renderDraftNotice={renderDraftNotice}>
      <EventCalendarContext value={ui as EventCalendarUi<unknown>}>
        <View
          data-slot="event-calendar"
          data-variant={variant}
          data-view={calendar.view}
          data-compact={calendar.isCompact}
          className={cn("cn-event-calendar flex-col", className)}
          onLayout={(event: LayoutChangeEvent) => {
            setCompact(event.nativeEvent.layout.width < COMPACT_WIDTH)
            onLayout?.(event)
          }}
          {...props}
        >
          {children ?? (
            <>
              <EventCalendarHeader />
              <EventCalendarContent />
            </>
          )}
          <EventPanels />
        </View>
      </EventCalendarContext>
    </EventPanelsProvider>
  )
  if (size === "default") return frame
  return <DensityProvider density={SIZE_DENSITY[size]}>{frame}</DensityProvider>
}

// --- Header ------------------------------------------------------------------

function EventCalendarHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="event-calendar-header"
      className={cn(
        "cn-event-calendar-header flex-row items-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          <View className="cn-event-calendar-header-start min-w-0 flex-row items-center">
            <EventCalendarTitle />
            <EventCalendarToday />
            <EventCalendarNavigation />
          </View>
          <View className="cn-event-calendar-header-end flex-row items-center">
            <EventCalendarViewSelect />
            <EventCalendarSettings />
            <EventCalendarCreateButton />
          </View>
        </>
      )}
    </View>
  )
}

// --- Content -----------------------------------------------------------------

function EventCalendarContent({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const ui = React.use(EventCalendarContext)
  const { setAnchor } = useEventPanels("EventCalendarContent")
  if (!ui) throw new EventCalendarContentError()
  const { calendar, variant } = ui
  const draft =
    calendar.panel?.kind === "create" ? calendar.panel.event : undefined
  return (
    <View
      data-slot="event-calendar-content"
      data-variant={variant}
      data-loading={calendar.isLoading}
      className={cn(
        "cn-event-calendar-content relative min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      {calendar.isLoading ? (
        <View
          aria-hidden
          className="cn-event-calendar-loading absolute inset-x-0 top-0 z-10"
        />
      ) : null}
      {calendar.hasLoadError ? (
        <View
          role="alert"
          className="cn-event-calendar-error flex-row items-center"
        >
          <Text className="cn-event-calendar-error-text min-w-0 flex-1">
            Some events couldn&apos;t load.
          </Text>
          <Button variant="outline" size="sm" onPress={() => calendar.retry()}>
            Try again
          </Button>
        </View>
      ) : null}
      {calendar.view === "agenda" ? (
        <EventCalendarAgenda
          calendar={calendar}
          className="min-h-0 flex-1"
          onEventSelect={(event, anchor) => {
            setAnchor(anchor)
            calendar.openEvent(event)
          }}
          empty={<EventCalendarEmpty />}
        />
      ) : (
        <EventCalendarEngine
          calendar={calendar}
          renderEvent={ui.renderEvent}
          draft={draft}
          onAnchor={setAnchor}
          onEventMenu={(event) => calendar.openEvent(event)}
          dayHeaders={ui.dayHeaders}
          isFlat={variant === "flat"}
        />
      )}
    </View>
  )
}

function EventCalendarEmpty({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const context = React.use(EventCalendarContext)
  const calendar = context?.calendar
  return (
    <Empty
      data-slot="event-calendar-empty"
      className={cn("cn-event-calendar-empty", className)}
      {...props}
    >
      <EmptyHeader>
        <EmptyTitle>No events</EmptyTitle>
        <EmptyDescription>Nothing is planned in this period.</EmptyDescription>
      </EmptyHeader>
      {calendar?.isEditable ? (
        <EmptyContent>
          <Button
            variant="outline"
            onPress={() => startCreateAtNextSlot(calendar)}
          >
            Create an event
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  )
}

export {
  EventCalendar,
  EventCalendarAgenda,
  EventCalendarContent,
  EventCalendarCreateButton,
  EventCalendarEmpty,
  EventCalendarEvent,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarHeader,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  useEventCalendar,
  useEventStore,
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarColor,
  type EventCalendarController,
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
  type EventCalendarProps,
  type EventCalendarRenderEventProps,
  type EventCalendarView,
  type EventStore,
}
