// For someone who looks at their week and gets ready for what is next: the
// week fills the screen, and the next event waits beside it with who is
// going, where it is and the way in. A phone opens on the day, under a strip
// of the week, and raises an event in a drawer; a tablet keeps the sidebar
// closed and lays the event over the week; a desktop docks it when there is
// room. Creating, moving, editing and deleting are the Event Calendar's own,
// and each change reports itself in a toast with Undo. The calendar posts
// those to the Toast's own stack, so the screen mounts its Toaster.
//
// Everything lives above the layout: the events, the day and view, the open
// event, your answers and the draft being created. So turning the device and
// the theme switch keep them; the draft's typed title is the calendar form's
// own, and a phone turned wide trades its drawer for a popover without it. Android's back closes the event's drawer or
// sheet and the new event's drawer, popover or form first: each of those
// listens for it only while it is open.
import * as React from "react"
import { View } from "react-native"

import { useCalendarAppNow } from "@/registry/bases/__base__/blocks/calendar-app-01/hooks/use-calendar-app-now"
import {
  CALENDAR_APP_CALENDARS,
  CALENDAR_APP_COLLEAGUES,
  type CalendarAppEvent,
  type CalendarAppEventData,
  createCalendarAppEvents,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-events"
import {
  type CalendarAppResponses,
  describeStartsIn,
  findConflicts,
  getCreateRange,
  getNextFreeStart,
  getNextSelection,
  getResponseKey,
  getShownView,
  getUpNext,
  getYourResponse,
  isEventOver,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-model"
import {
  createEventDraft,
  type EventCalendarView,
  formatEventTime,
  formatEventTimeRange,
  getEventTimes,
  resolveEventColor,
  setEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  expandEvents,
  isOccurrence,
} from "@/registry/bases/__base__/lib/event-calendar-recurrence"
import { CalendarAppAgenda } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-agenda"
import {
  CalendarAppChipProvider,
  renderCalendarAppEvent,
} from "@/registry/native/blocks/calendar-app-01/components/calendar-app-event-chip"
import {
  CALENDAR_APP_EVENT_PANEL,
  type CalendarAppConflict,
  CalendarAppConflictAlert,
  CalendarAppEventPanel,
} from "@/registry/native/blocks/calendar-app-01/components/calendar-app-event-panel"
import { CalendarAppHeader } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-header"
import { CalendarAppSidebar } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-sidebar"
import { CalendarAppWeekStrip } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-week-strip"
import {
  AppShell,
  AppShellMain,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import {
  EventCalendar,
  EventCalendarContent,
  type EventCalendarController,
  useEventCalendar,
} from "@/registry/native/ui/event-calendar"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Toaster } from "@/registry/native/ui/toast"

const DAY = 24 * 60 * 60 * 1000

const DESKTOP_VIEWS: EventCalendarView[] = ["day", "week", "month", "agenda"]
const PHONE_VIEWS: EventCalendarView[] = ["day", "days", "month", "agenda"]
const SETTINGS = { weekStartsOn: 1 } as const

const NEVER = () => false

/** A docked sidebar leaves a tablet a phone's column, so it starts closed. */
function useTabletSidebar() {
  const { size } = useAppShell()
  const { setOpen } = useSidebar()
  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])
}

function CalendarApp({ onSignOut }: { onSignOut: () => void }) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const now = useCalendarAppNow()
  useTabletSidebar()

  // Replace with your events, or pass `load` to fetch them by month.
  const [events, setEvents] = React.useState(() =>
    createCalendarAppEvents(new Date())
  )
  const [addedIds, setAddedIds] = React.useState<string[]>([])
  const [chosenView, setChosenView] = React.useState<EventCalendarView>()
  const [selected, setSelected] = React.useState<CalendarAppEvent>()
  const [responses, setResponses] = React.useState<CalendarAppResponses>({})
  const [reminders, setReminders] = React.useState<Record<string, number>>({})
  const panel = useShellPanel(CALENDAR_APP_EVENT_PANEL)
  const calendarRef =
    React.useRef<EventCalendarController<CalendarAppEventData>>(null)

  const calendars = React.useMemo(
    () => [
      ...CALENDAR_APP_CALENDARS,
      ...CALENDAR_APP_COLLEAGUES.filter(({ id }) => addedIds.includes(id)),
    ],
    [addedIds]
  )
  const shownEvents = React.useMemo(() => {
    const ids = new Set(calendars.map(({ id }) => id))
    return events.filter(
      ({ calendarId }) => calendarId === undefined || ids.has(calendarId)
    )
  }, [calendars, events])

  const view = getShownView(chosenView, isPhone)
  // A phone's month is for finding a day: its events are bars, and tapping
  // one opens its day, as tapping the day does.
  const isBars = isPhone && view === "month"
  const isStrip = isPhone && view === "day"

  const calendar = useEventCalendar<CalendarAppEventData>({
    events: shownEvents,
    calendars,
    view,
    views: isPhone ? PHONE_VIEWS : DESKTOP_VIEWS,
    onViewChange: setChosenView,
    defaultSettings: SETTINGS,
    businessHours: true,
    onEventChange: (change) => {
      setEvents(change.apply)
      setSelected((current) => getNextSelection(current, change))
      const [created] = change.created
      // A new event opens beside the week; over it only when it overlaps.
      if (change.reason !== "create" || !created) return
      if (!panel.isFloating || getConflicts(created).length > 0) {
        panel.setOpen(true)
      }
    },
    // Events open in the panel beside the calendar instead of its popover.
    onEventOpen: (event) => {
      const current = calendarRef.current
      if (isBars && current) {
        current.setView("day")
        current.goTo(getEventTimes(event, current.timeZone).start)
        return false
      }
      setSelected(event)
      panel.setOpen(true)
      return false
    },
  })
  React.useLayoutEffect(() => {
    calendarRef.current = calendar
  })
  const { timeZone, locale } = calendar
  const formats = { locale, timeZone, hourCycle: calendar.settings.hourCycle }

  const schedule = {
    responses,
    calendarIds: new Set(
      calendar.calendars
        .filter(({ id, visible }) =>
          calendars.some(
            (item) =>
              item.id === id && item.group === "mine" && visible !== false
          )
        )
        .map(({ id }) => id)
    ),
    timeZone,
  }

  function getDayEvents(event: CalendarAppEvent) {
    const { start } = getEventTimes(event, timeZone)
    return expandEvents(
      shownEvents,
      { start: new Date(+start - DAY), end: new Date(+start + 2 * DAY) },
      timeZone
    )
  }

  function getConflicts(event: CalendarAppEvent) {
    return findConflicts({ event, events: getDayEvents(event), ...schedule })
  }

  const upNext = now
    ? getUpNext({
        events: expandEvents(
          shownEvents,
          { start: new Date(+now - DAY), end: new Date(+now + 14 * DAY) },
          timeZone
        ),
        now,
        ...schedule,
      })
    : undefined
  const draft =
    calendar.panel?.kind === "create" ? calendar.panel.event : undefined
  // What is being created says what it overlaps before it is saved.
  const shown = draft ?? selected ?? upNext
  const isUpNext = shown !== undefined && shown.id === upNext?.id
  const startsIn =
    upNext && now ? describeStartsIn(upNext, now, formats) : undefined

  function getConflict(
    event: CalendarAppEvent
  ): CalendarAppConflict | undefined {
    if (now && isEventOver(event, now, timeZone)) return undefined
    const [first, ...others] = getConflicts(event)
    if (!first) return undefined
    const canMove = !draft && calendar.canEdit(event)
    const free = canMove
      ? getNextFreeStart({
          event,
          events: getDayEvents(event),
          slotMinutes: calendar.settings.slotMinutes,
          ...schedule,
        })
      : undefined
    const { start, end } = getEventTimes(event, timeZone)
    const asksScope = isOccurrence(event)
    return {
      title:
        others.length > 0
          ? `${first.title} and ${others.length} more`
          : first.title,
      time: formatEventTimeRange(getEventTimes(first, timeZone), formats),
      move: free && {
        label: `Move to ${formatEventTime(free, formats)}${asksScope ? "…" : ""}`,
        asksScope,
        onMove: () =>
          calendar.updateEvent(
            event,
            setEventTimes(
              event,
              {
                start: free,
                end: new Date(+free + (+end - +start)),
                allDay: false,
              },
              timeZone
            ),
            { reason: "move" }
          ),
      },
    }
  }

  const createEvent = () => {
    const [defaultCalendar] = CALENDAR_APP_CALENDARS
    if (!defaultCalendar) return
    const { start, end } = getCreateRange({
      now: new Date(),
      range: calendar.range,
      day: calendar.date,
      slotMinutes: calendar.settings.slotMinutes,
      eventMinutes: calendar.settings.eventMinutes,
    })
    calendar.startCreate(
      createEventDraft({
        id: calendar.createId(),
        start,
        end,
        allDay: false,
        calendarId: defaultCalendar.id,
        timeZone,
      })
    )
  }

  const selectedId = panel.open ? selected?.id : undefined
  // The bars are for finding a day: nothing in a phone's month is picked up
  // or swept out, as the website's month turns editing off there.
  const gridCalendar = isBars
    ? { ...calendar, isEditable: false, canEdit: NEVER }
    : calendar
  const shownKey = shown ? getResponseKey(shown) : undefined

  return (
    <>
      <CalendarAppSidebar
        calendar={calendar}
        calendars={calendars}
        colleagues={CALENDAR_APP_COLLEAGUES.filter(
          ({ id }) => !addedIds.includes(id)
        )}
        onAddCalendar={(id) => setAddedIds((current) => [...current, id])}
        upNext={
          upNext && startsIn && !(panel.open && isUpNext)
            ? {
                title: upNext.title,
                startsIn,
                color: resolveEventColor(upNext, calendars),
                onOpen: () => {
                  setSelected(undefined)
                  panel.setOpen(true)
                },
              }
            : undefined
        }
        onSignOut={onSignOut}
      />
      <AppShellMain>
        <CalendarAppHeader
          calendar={calendar}
          now={now}
          onCreate={createEvent}
        />
        <View className="min-h-0 flex-1">
          {isStrip && now ? (
            <CalendarAppWeekStrip
              date={calendar.date}
              now={now}
              weekStartsOn={calendar.settings.weekStartsOn}
              locale={locale}
              onDateChange={calendar.goTo}
            />
          ) : null}
          <CalendarAppChipProvider
            selectedId={selectedId}
            responses={responses}
            isBars={isBars}
            {...formats}
          >
            <EventCalendar
              calendar={gridCalendar}
              variant="flat"
              renderEvent={renderCalendarAppEvent}
              // The strip above already names the days.
              dayHeaders={!isStrip}
              renderDraftNotice={(event) => {
                const conflict = getConflict(event)
                return conflict ? (
                  <CalendarAppConflictAlert conflict={conflict} />
                ) : null
              }}
              className="min-h-0 flex-1"
            >
              {calendar.view === "agenda" && now ? (
                <CalendarAppAgenda
                  calendar={calendar}
                  calendars={calendars}
                  responses={responses}
                  now={now}
                  selectedId={selectedId}
                />
              ) : (
                <EventCalendarContent />
              )}
            </EventCalendar>
          </CalendarAppChipProvider>
        </View>
      </AppShellMain>
      <CalendarAppEventPanel
        calendar={calendar}
        calendars={calendars}
        event={shown}
        isDraft={draft !== undefined}
        startsIn={isUpNext ? startsIn : undefined}
        isOver={
          shown !== undefined &&
          now !== undefined &&
          isEventOver(shown, now, timeZone)
        }
        conflict={!draft && shown ? getConflict(shown) : undefined}
        response={shown && getYourResponse(shown, responses)}
        onResponseChange={(response) => {
          if (!shownKey) return
          setResponses((current) => ({ ...current, [shownKey]: response }))
        }}
        reminderMinutes={
          shownKey
            ? (reminders[shownKey] ?? shown?.data?.reminderMinutes)
            : undefined
        }
        onReminderChange={(minutes) => {
          if (!shownKey) return
          setReminders((current) => ({ ...current, [shownKey]: minutes }))
        }}
      />
    </>
  )
}

export function CalendarApp01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <Toaster>
      <AppShell storage={null} storageKey="calendar-app-01">
        <CalendarApp onSignOut={() => onSignOut?.()} />
      </AppShell>
    </Toaster>
  )
}
