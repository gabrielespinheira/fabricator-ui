// The Event Calendar without its pieces: the controller and the words every
// part inside reads. `EventCalendar` is this with the header, the grid and
// every panel in it; use the root by itself to place only the pieces you
// want.
import * as React from "react"
import { cn } from "cn"
import { type LayoutChangeEvent, View } from "react-native"

import {
  type EventCalendarController,
  useEventCalendar,
  type UseEventCalendarOptions,
} from "@/registry/fabricator/shared/hooks/use-event-calendar"
import { EVENT_CALENDAR_LABELS } from "@/registry/fabricator/shared/lib/event-calendar-labels"
import { type CalendarEvent } from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  LocaleProvider,
  translate,
} from "@/registry/fabricator/shared/lib/locale"
import { type Density, DensityProvider } from "@/registry/native/ui/density"
import {
  EventPanelsProvider,
  useEventPanelsUi,
} from "@/registry/native/ui/event-calendar-context"
import {
  type EventCalendarEngineProps,
  type EventCalendarRenderEventProps,
} from "@/registry/native/ui/event-calendar-engine"

// --- Context -----------------------------------------------------------------

/** What the grid needs beyond the panels' own context. */
type EventCalendarUi<TData> = {
  calendar: EventCalendarController<TData>
  variant: "card" | "flat"
} & Pick<
  EventCalendarEngineProps<TData>,
  "dayHeaders" | "renderDayHeader" | "renderEvent" | "renderTimeLabel"
>

const EventCalendarContext =
  React.createContext<EventCalendarUi<unknown> | null>(null)

class EventCalendarContentError extends Error {
  constructor() {
    super("EventCalendarContent needs an <EventCalendar> around it.")
    this.name = "EventCalendarContentError"
  }
}

function useEventCalendarUi() {
  const ui = React.use(EventCalendarContext)
  if (!ui) throw new EventCalendarContentError()
  return ui
}

// --- Root --------------------------------------------------------------------

type EventCalendarOwnProps<TData> = {
  /** A controller from `useEventCalendar`, to share it with parts outside. */
  calendar?: EventCalendarController<TData>
  /** `card` (default) sits on its own surface; `flat` on the page. */
  variant?: "card" | "flat"
  /** `sm` and `lg` set the compact and spacious densities. */
  size?: "sm" | "default" | "lg"
  /** Replaces the event chip; `EventCalendarEvent` is there to reuse. */
  renderEvent?: (props: EventCalendarRenderEventProps<TData>) => React.ReactNode
  /** Replaces what's over a day's column: its weekday and number. */
  renderDayHeader?: EventCalendarEngineProps<TData>["renderDayHeader"]
  /** Replaces the hour beside the grid. */
  renderTimeLabel?: EventCalendarEngineProps<TData>["renderTimeLabel"]
  /**
   * The weekday and date above each day's column in Day, N days and Week. Turn
   * it off where your screen names the day itself.
   */
  dayHeaders?: boolean
  /** Optional feedback below the selected slot in quick create. */
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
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

/** The calendar's frame and behavior, with nothing drawn in it. */
function EventCalendarRoot<TData = unknown>(props: EventCalendarProps<TData>) {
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
  onNotice,
  panel,
  onPanelChange,
  selectedIds,
  commands,
  labels,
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
    onNotice,
    panel,
    onPanelChange,
    selectedIds,
    commands,
    labels,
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
  renderDayHeader,
  renderTimeLabel,
  dayHeaders = true,
  renderDraftNotice,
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
  const { labels, setCompact } = calendar
  const ui = React.useMemo<EventCalendarUi<TData>>(
    () => ({
      calendar,
      variant,
      dayHeaders,
      renderDayHeader,
      renderEvent,
      renderTimeLabel,
    }),
    [
      calendar,
      dayHeaders,
      renderDayHeader,
      renderEvent,
      renderTimeLabel,
      variant,
    ]
  )
  // The words of this calendar reach every part in it, an app's own included.
  const words = React.useMemo(
    () => [translate(EVENT_CALENDAR_LABELS, labels)],
    [labels]
  )

  const frame = (
    <LocaleProvider locale={calendar.locale} labels={words}>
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
            {children}
          </View>
        </EventCalendarContext>
      </EventPanelsProvider>
    </LocaleProvider>
  )
  if (size === "default") return frame
  return <DensityProvider density={SIZE_DENSITY[size]}>{frame}</DensityProvider>
}

export {
  EventCalendarContext,
  EventCalendarRoot,
  useEventCalendarUi,
  type EventCalendarProps,
  type EventCalendarUi,
}
