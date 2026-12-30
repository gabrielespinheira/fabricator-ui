import * as React from "react"
import { cn } from "cn"
import { Pressable, ScrollView, View } from "react-native"

import {
  type CalendarAppCalendar,
  type CalendarAppEvent,
  type CalendarAppEventData,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-events"
import {
  CALENDAR_APP_RESPONSE_LABELS,
  type CalendarAppResponses,
  getChipResponse,
  isEventOver,
  orderGuests,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-model"
import {
  formatEventTimeRange,
  getEventTimes,
  groupEventsByDay,
  resolveEventColor,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { CalendarAppDot } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-sidebar"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/registry/native/ui/avatar"
import {
  type EventCalendarController,
  EventCalendarEmpty,
} from "@/registry/native/ui/event-calendar"
import { ChipPaletteProvider } from "@/registry/native/ui/event-calendar-event"
import { Text } from "@/registry/native/ui/text"

const MAX_AVATARS = 3

/**
 * The calendar's agenda with this app's answers, places and guests in its
 * rows. A narrow column puts the title on the row and the rest under it; a
 * wide one lines the day, time, title and place up in columns.
 */
export function CalendarAppAgenda({
  calendar,
  calendars,
  responses,
  now,
  selectedId,
}: {
  calendar: EventCalendarController<CalendarAppEventData>
  calendars: CalendarAppCalendar[]
  responses: CalendarAppResponses
  now: Date
  selectedId: string | undefined
}) {
  const { size } = useAppShell()
  const box = useContentWidth()
  const { visibleEvents, range, timeZone, locale, settings } = calendar
  const days = React.useMemo(
    () => groupEventsByDay(visibleEvents, range, timeZone),
    [range, timeZone, visibleEvents]
  )
  const formats = React.useMemo(
    () => ({
      day: new Intl.DateTimeFormat(locale, {
        weekday: "short",
        month: "short",
        day: "numeric",
        timeZone,
      }),
      full: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone }),
    }),
    [locale, timeZone]
  )
  const today = formats.full.format(now)
  const isWide = reaches(box.width, "2xl")
  const hasGuests = reaches(box.width, "3xl")

  if (days.length === 0) return <EventCalendarEmpty />
  return (
    <ScrollView
      accessibilityLabel="Agenda"
      onLayout={box.onLayout}
      className="min-h-0 flex-1"
      contentContainerClassName={cn(
        "gap-(--density-gap-24) px-(--density-12) py-(--density-8)",
        // The phone's Create button floats over the list's end.
        size === "phone" && "pb-20"
      )}
    >
      {/* Rows wait for the width, so the first frame isn't a phone's. */}
      {box.width === 0 ? null : (
        <ChipPaletteProvider>
          {days.map((day) => {
            const label = formats.full.format(day.date)
            const isToday = label === today
            return (
              <View
                key={day.key}
                accessibilityLabel={label}
                className={cn(
                  "gap-(--density-4)",
                  isWide && "flex-row gap-(--density-16)"
                )}
              >
                <View
                  role="heading"
                  className={cn(
                    "shrink-0 flex-row items-baseline gap-(--density-8)",
                    isWide && "w-24 flex-col items-start gap-0 pt-(--density-8)"
                  )}
                >
                  <Text weight="semibold" tabular>
                    {formats.day.format(day.date)}
                  </Text>
                  {isToday ? (
                    <Text variant="sm" tone="muted">
                      Today
                    </Text>
                  ) : null}
                </View>
                <View className="min-w-0 flex-1">
                  {day.events.map((event) => (
                    <AgendaRow
                      key={event.id}
                      event={event}
                      color={resolveEventColor(event, calendars)}
                      time={formatEventTimeRange(
                        getEventTimes(event, timeZone),
                        { locale, timeZone, hourCycle: settings.hourCycle }
                      )}
                      response={getChipResponse(event, responses)}
                      isOver={isEventOver(event, now, timeZone)}
                      isSelected={event.id === selectedId}
                      isWide={isWide}
                      hasGuests={hasGuests}
                      onOpen={() => calendar.openEvent(event)}
                    />
                  ))}
                </View>
              </View>
            )
          })}
        </ChipPaletteProvider>
      )}
    </ScrollView>
  )
}

function AgendaRow({
  event,
  color,
  time,
  response,
  isOver,
  isSelected,
  isWide,
  hasGuests,
  onOpen,
}: {
  event: CalendarAppEvent
  color: CalendarAppCalendar["color"]
  time: string
  response: ReturnType<typeof getChipResponse>
  isOver: boolean
  isSelected: boolean
  isWide: boolean
  hasGuests: boolean
  onOpen: () => void
}) {
  const guests = orderGuests(event.data?.guests ?? [])
  const more = guests.length - MAX_AVATARS
  const title = event.title || "(No title)"
  const answer =
    response === "yes" ? undefined : CALENDAR_APP_RESPONSE_LABELS[response]
  const titleText = (
    <Text
      weight={isOver ? "regular" : "medium"}
      tone={isOver || response === "no" ? "muted" : "default"}
      className={cn(
        "min-w-0",
        isWide && "shrink-0",
        response === "no" && "line-through"
      )}
    >
      {title}
    </Text>
  )
  return (
    <Pressable
      role="button"
      accessibilityLabel={[title, time, event.location, answer]
        .filter(Boolean)
        .join(", ")}
      accessibilityState={{ selected: isSelected }}
      onPress={onOpen}
      className={cn(
        "min-h-(--density-40) flex-row items-center gap-(--density-12) rounded-(--radius-control) px-(--density-8) py-(--density-8) active:bg-hover",
        // The dots line up with the day's heading in a narrow column.
        !isWide && "-mx-(--density-8)",
        isSelected && "bg-active"
      )}
    >
      <CalendarAppDot color={color} />
      {isWide ? (
        <View className="min-w-0 flex-1 flex-row items-center gap-(--density-12)">
          <Text tone="muted" tabular className="w-40 shrink-0">
            {time}
          </Text>
          {titleText}
          {event.location ? (
            <Text tone="muted" numberOfLines={1} className="min-w-0 flex-1">
              {event.location}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="min-w-0 flex-1">
          {titleText}
          <Text tone="muted" tabular numberOfLines={1}>
            {event.location ? `${time} · ${event.location}` : time}
          </Text>
        </View>
      )}
      {answer ? (
        <Text
          variant="sm"
          tone="muted"
          className={cn(
            "shrink-0",
            response === "awaiting" && !isOver && "text-warning-text"
          )}
        >
          {answer}
        </Text>
      ) : null}
      {hasGuests ? (
        <View aria-hidden className="w-24 shrink-0 flex-row justify-end">
          {guests.length > 1 ? (
            <AvatarGroup>
              {guests.slice(0, MAX_AVATARS).map((guest) => (
                <Avatar
                  key={guest.id}
                  size="sm"
                  src={guest.avatar}
                  alt=""
                  fallback={guest.initials}
                />
              ))}
              {more > 0 ? (
                <AvatarGroupCount>{`+${more}`}</AvatarGroupCount>
              ) : null}
            </AvatarGroup>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  )
}
