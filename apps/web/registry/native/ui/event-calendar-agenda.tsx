// The Event Calendar's agenda (Google Calendar's "Schedule"): the days that
// have events, each with its events in order. Days are virtualized, as on the
// website, so a busy month draws the days in view. LegendList scrolls on its
// own ScrollView, so it nests inside a page that scrolls.
import * as React from "react"
import { LegendList } from "@legendapp/list/react-native"
import { cn } from "cn"
import { type AccessibilityActionEvent, Pressable, View } from "react-native"

import {
  type EventGrab,
  type EventViewController,
} from "@/registry/fabricator/shared/hooks/use-event-store"
import {
  type CalendarEvent,
  type EventCalendarDayGroup,
  formatEventDate,
  formatEventTimeRange,
  getEventTimes,
  groupEventsByDay,
  resolveEventColor,
  toZoned,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  getActionCommand,
  getEventAccessibilityLabel,
  getEventActions,
  getEventCommandViews,
} from "@/registry/native/lib/event-calendar-native-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { usePressScale } from "@/registry/native/lib/motion"
import { PressWash } from "@/registry/native/lib/press-wash"
import {
  dropGrabbed,
  type EventPanelAnchor,
  EventPanelsContext,
  getFormatOptions,
  useCalendarPart,
} from "@/registry/native/ui/event-calendar-context"
import {
  ChipPaletteContext,
  ChipPaletteProvider,
} from "@/registry/native/ui/event-calendar-event"
import { Text } from "@/registry/native/ui/text"

type EventCalendarAgendaProps<TData> = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** A controller from `useEventCalendar`; the one around it when unset. */
  calendar?: EventViewController<TData>
  /**
   * Called with the row's place on screen, to anchor the details. Inside a
   * calendar an event opens by itself.
   */
  onEventSelect?: (
    event: CalendarEvent<TData>,
    anchor: EventPanelAnchor
  ) => void
  /** Shown when the range has no events. */
  empty?: React.ReactNode
}

function AgendaEvent<TData>({
  calendar,
  event,
  onEventSelect,
}: {
  calendar: EventViewController<TData>
  event: CalendarEvent<TData>
  onEventSelect?: EventCalendarAgendaProps<TData>["onEventSelect"]
}) {
  const { calendars, grabbed, labels, timeZone } = calendar
  const ref = React.useRef<React.ComponentRef<typeof View>>(null)
  const press = usePressScale()
  const feedback = useFeedback()
  const resolve = React.use(ChipPaletteContext)
  const fill = resolve?.(resolveEventColor(event, calendars)).mark
  const format = getFormatOptions(calendar)
  const isPending = calendar.pendingIds.has(event.id)
  const isSelected = calendar.isEventSelected(event)
  const isGrabbed = event.id === grabbed?.event.id
  const time = formatEventTimeRange(getEventTimes(event, timeZone), format)
  return (
    <Pressable
      ref={ref}
      data-slot="event-calendar-agenda-event"
      data-pending={isPending}
      data-selected={isSelected}
      data-grabbed={isGrabbed}
      role="button"
      accessibilityLabel={getEventAccessibilityLabel(event, {
        ...format,
        calendarName: calendars.find((item) => item.id === event.calendarId)
          ?.name,
        noTitle: labels.noTitle,
      })}
      accessibilityState={{ busy: isPending, selected: isSelected }}
      accessibilityActions={getEventActions({
        isAllDay: false,
        canMove: false,
        canResize: false,
        commands:
          isPending || isGrabbed ? [] : getEventCommandViews(calendar, event),
        labels,
      })}
      onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => {
        const command = getActionCommand(nativeEvent.actionName)
        if (command === undefined) return
        calendar.runCommand(command, {
          event,
          source: "menu",
          surface: "event-menu",
        })
      }}
      className="cn-event-calendar-agenda-event min-w-0 flex-1 flex-row items-center"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        // What's in the hand goes down on the day it shows.
        if (isGrabbed) {
          feedback("drop")
          dropGrabbed(calendar)
          return
        }
        feedback("tap")
        ref.current?.measureInWindow((x, y, width, height) =>
          onEventSelect?.(event, { x, y, width, height })
        )
      }}
    >
      <PressWash
        press={press}
        className="cn-event-calendar-agenda-event-wash"
      />
      <View
        aria-hidden
        className="cn-event-calendar-agenda-event-dot shrink-0"
        style={fill ? { backgroundColor: fill } : undefined}
      />
      {calendar.isCompact ? (
        // Beside its time, a phone's title would have a few words' room.
        <View className="cn-event-calendar-agenda-event-stack min-w-0 flex-1 flex-col">
          <Text
            numberOfLines={2}
            className="cn-event-calendar-agenda-event-title"
          >
            {event.title || labels.noTitle}
          </Text>
          <Text
            numberOfLines={1}
            className="cn-event-calendar-agenda-event-time-compact"
          >
            {time}
          </Text>
        </View>
      ) : (
        <>
          <Text
            numberOfLines={1}
            className="cn-event-calendar-agenda-event-time shrink-0"
          >
            {time}
          </Text>
          <Text
            numberOfLines={1}
            className="cn-event-calendar-agenda-event-title min-w-0 flex-1"
          >
            {event.title || labels.noTitle}
          </Text>
        </>
      )}
    </Pressable>
  )
}

/** The events with the one in the hand where it would land. */
function withPreview<TData>(
  events: readonly CalendarEvent<TData>[],
  grabbed: EventGrab<TData> | undefined
) {
  if (!grabbed) return events
  const { event, kind, preview } = grabbed
  return kind === "place"
    ? [...events, preview]
    : events.map((item) => (item.id === event.id ? preview : item))
}

// A first guess at a day's height before it's measured.
const DAY_ESTIMATE = 96
const LIST_STYLE = { flex: 1 }

function EventCalendarAgenda<TData = unknown>({
  calendar: calendarProp,
  onEventSelect,
  empty,
  className,
  ...props
}: EventCalendarAgendaProps<TData>) {
  const calendar = useCalendarPart("EventCalendarAgenda", calendarProp)
  const panels = React.use(EventPanelsContext)
  const selectEvent = (
    event: CalendarEvent<TData>,
    anchor: EventPanelAnchor
  ) => {
    if (onEventSelect) {
      onEventSelect(event, anchor)
      return
    }
    if (panels?.calendar !== calendar) return
    panels.setAnchor(anchor)
    calendar.runCommand("open", { event, source: "pointer", surface: "grid" })
  }
  const { grabbed, locale, range, timeZone, visibleEvents } = calendar
  const days = React.useMemo(
    () =>
      groupEventsByDay(withPreview(visibleEvents, grabbed), range, timeZone),
    [grabbed, range, timeZone, visibleEvents]
  )
  const today = formatEventDate(new Date(), "date", timeZone)
  const formats = React.useMemo(
    () => ({
      weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone }),
      monthDay: new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        timeZone,
      }),
      full: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone }),
    }),
    [locale, timeZone]
  )

  const renderDay = (day: EventCalendarDayGroup<TData>) => {
    const isToday = day.key === today
    return (
      <View
        key={day.key}
        data-slot="event-calendar-agenda-day"
        data-today={isToday}
        accessibilityLabel={formats.full.format(day.date)}
        className="cn-event-calendar-agenda-day flex-row"
      >
        <View
          data-slot="event-calendar-agenda-date"
          className="cn-event-calendar-agenda-date shrink-0 flex-col"
        >
          <Text
            data-today={isToday}
            className="cn-event-calendar-agenda-date-number"
          >
            {String(toZoned(day.date, timeZone).getDate())}
          </Text>
          <Text className="cn-event-calendar-agenda-date-label">
            {`${formats.weekday.format(day.date)}, ${formats.monthDay.format(day.date)}`}
          </Text>
        </View>
        <View className="cn-event-calendar-agenda-events min-w-0 flex-1 flex-col">
          {day.events.map((event) => (
            <AgendaEvent
              key={calendar.getEventKey(event)}
              calendar={calendar}
              event={event}
              onEventSelect={selectEvent}
            />
          ))}
        </View>
      </View>
    )
  }

  return (
    <View
      data-slot="event-calendar-agenda"
      className={cn("cn-event-calendar-agenda min-h-0 flex-col", className)}
      {...props}
    >
      <ChipPaletteProvider>
        {days.length === 0 && !calendar.isLoading ? (
          empty
        ) : (
          <View className="min-h-0 flex-1">
            <LegendList
              data={days}
              // A row also shows what's selected, held or saving.
              extraData={calendar}
              renderItem={({ item }) => renderDay(item)}
              keyExtractor={(day) => day.key}
              estimatedItemSize={DAY_ESTIMATE}
              // A day's rows differ in count and keep their own press state,
              // so a reused row remounts instead of recycling.
              recycleItems={false}
              nestedScrollEnabled
              style={LIST_STYLE}
            />
          </View>
        )}
      </ChipPaletteProvider>
    </View>
  )
}

export { EventCalendarAgenda, type EventCalendarAgendaProps }
