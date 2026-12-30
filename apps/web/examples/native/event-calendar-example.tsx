import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import {
  type CalendarEvent,
  type CalendarSource,
  EventCalendar,
  EventCalendarAgenda,
  EventCalendarContent,
  EventCalendarDetails,
  EventCalendarEvent,
  EventCalendarEventForm,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  type EventCalendarRenderEventProps,
  EventCalendarRoot,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  type EventCommands,
  type EventDragItem,
  EventDragSource,
  EventFormActions,
  EventFormTimes,
  EventFormTitle,
  useEventCalendar,
  useEventForm,
} from "@/registry/native/ui/event-calendar"
import { Field, FieldLabel } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { Toaster } from "@/registry/native/ui/toast"

const calendars: CalendarSource[] = [
  { id: "work", name: "Work", color: "blue" },
  { id: "team", name: "Team", color: "green" },
  { id: "personal", name: "Personal", color: "purple" },
  { id: "holidays", name: "Holidays", color: "orange", editable: false },
]

const pad = (value: number) => String(value).padStart(2, "0")

/** A local wall time `days` from the start of this week. */
function at(days: number, time?: string) {
  const day = new Date()
  day.setDate(day.getDate() - day.getDay() + days)
  const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
  return time ? `${date}T${time}:00` : date
}

function createEvents(): CalendarEvent[] {
  return [
    {
      id: "standup",
      title: "Standup",
      start: at(1, "09:30"),
      end: at(1, "09:45"),
      calendarId: "team",
      recurrence: "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
      location: "Huddle room",
    },
    {
      id: "planning",
      title: "Sprint planning",
      start: at(1, "10:00"),
      end: at(1, "11:30"),
      calendarId: "team",
      location: "Atlas, 3rd floor",
      description: "Bring the estimates for the onboarding epic.",
    },
    {
      id: "design-review",
      title: "Design review: billing",
      start: at(2, "14:00"),
      end: at(2, "15:00"),
      calendarId: "work",
    },
    {
      id: "one-on-one",
      title: "1:1 with Maya",
      start: at(2, "16:00"),
      end: at(2, "16:30"),
      calendarId: "work",
      recurrence: "RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU",
    },
    {
      id: "lunch",
      title: "Lunch with Acme Inc",
      start: at(3, "12:30"),
      end: at(3, "13:30"),
      calendarId: "work",
      location: "Cervejaria Ramiro",
    },
    {
      id: "focus",
      title: "Focus time",
      start: at(3, "09:00"),
      end: at(3, "12:00"),
      calendarId: "personal",
    },
    {
      id: "interview",
      title: "Interview: frontend",
      start: at(3, "10:30"),
      end: at(3, "11:30"),
      calendarId: "work",
    },
    {
      id: "sync",
      title: "Product sync",
      start: at(3, "11:00"),
      end: at(3, "11:45"),
      calendarId: "team",
    },
    {
      id: "launch",
      title: "Launch day",
      start: at(4),
      end: at(5),
      calendarId: "work",
    },
    {
      id: "offsite",
      title: "Team offsite",
      start: at(4),
      end: at(7),
      calendarId: "team",
      location: "Sintra",
    },
    {
      id: "retro",
      title: "Retro",
      start: at(5, "15:00"),
      end: at(5, "16:00"),
      calendarId: "team",
      status: "tentative",
    },
    {
      id: "gym",
      title: "Gym",
      start: at(0, "18:00"),
      end: at(0, "19:00"),
      calendarId: "personal",
      recurrence: "RRULE:FREQ=WEEKLY;BYDAY=MO,WE,SA",
    },
    {
      id: "holiday",
      title: "Public holiday",
      start: at(12),
      end: at(13),
      calendarId: "holidays",
    },
  ]
}

const BUSY_TITLES = ["Review", "Call", "Pairing", "Interview", "Sync", "Demo"]
const BUSY_CALENDARS = ["work", "team", "personal"]

/** About three hundred events across this week, eight in the morning to six. */
function createBusyWeek(): CalendarEvent[] {
  return Array.from({ length: 300 }, (_, index) => {
    const day = index % 7
    const minutes = 8 * 60 + ((index * 37) % (10 * 60))
    const slot = Math.floor(minutes / 15) * 15
    const time = (total: number) =>
      `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
    return {
      id: `busy-${index}`,
      title: `${BUSY_TITLES[index % BUSY_TITLES.length]} ${index + 1}`,
      start: at(day, time(slot)),
      end: at(day, time(Math.min(slot + 30 + (index % 3) * 15, 23 * 60 + 45))),
      calendarId: BUSY_CALENDARS[index % BUSY_CALENDARS.length],
    }
  })
}

function DefaultCalendar() {
  const [events, setEvents] = React.useState(createEvents)
  const [isBusy, setIsBusy] = React.useState(false)
  return (
    <>
      <Field orientation="horizontal">
        <Switch
          accessibilityLabel="A busy week, 300 more events"
          checked={isBusy}
          onCheckedChange={(checked) => {
            setIsBusy(checked)
            setEvents((current) =>
              checked
                ? [...current, ...createBusyWeek()]
                : current.filter((event) => !event.id.startsWith("busy-"))
            )
          }}
        />
        <FieldLabel onPress={() => setIsBusy(!isBusy)}>
          A busy week, 300 more events
        </FieldLabel>
      </Field>
      <EventCalendar
        events={events}
        calendars={calendars}
        onEventChange={(change) => setEvents(change.apply)}
        className="h-[640px] w-full"
      />
    </>
  )
}

function ComposedCalendar() {
  const calendar = useEventCalendar({
    defaultEvents: createEvents(),
    calendars,
    defaultView: "agenda",
  })
  return (
    <View className="w-full gap-(--density-16)">
      <EventCalendarMiniMonth calendar={calendar} />
      <EventCalendarSources calendar={calendar} />
      <EventCalendar calendar={calendar} className="h-[480px] w-full" />
    </View>
  )
}

// A clinic's bookings: other words, an action of its own, a rule on one of
// ours, a question before another, a field in the form, and a waiting list.

type Visit = { reason?: string; isPaid?: boolean; hasArrived?: boolean }

function createBookings(): CalendarEvent<Visit>[] {
  const today = new Date().getDay()
  return [
    {
      id: "maya",
      title: "Maya Chen",
      start: at(today, "09:00"),
      end: at(today, "09:45"),
      color: "teal",
      data: { reason: "Check-up", isPaid: true },
    },
    {
      id: "leo",
      title: "Leo Park",
      start: at(today, "11:00"),
      end: at(today, "12:00"),
      color: "blue",
      data: { reason: "Follow-up" },
    },
  ]
}

const waitingList: EventDragItem<Visit>[] = [
  {
    id: "noor",
    title: "Noor Haddad",
    minutes: 30,
    event: { color: "blue", data: { reason: "Vaccine" } },
  },
  {
    id: "sam",
    title: "Sam Ortiz",
    minutes: 60,
    event: { color: "blue", data: { reason: "First visit" } },
  },
]

const clinicLabels = {
  event: "Booking",
  newEvent: "New booking",
  editEvent: "Edit booking",
  eventDetails: "Booking details",
  deleteEvent: "Cancel booking",
  title: "Patient",
  addTitle: "Full name",
  noEvents: "No bookings",
  created: "Booked",
  moved: "Booking moved",
  updated: "Booking updated",
  deleted: "Booking cancelled",
}

function ReasonField() {
  const form = useEventForm<Visit>()
  return (
    <Field>
      <FieldLabel>Reason</FieldLabel>
      <Input
        accessibilityLabel="Reason"
        value={form.data?.reason ?? ""}
        placeholder="What it's about"
        onChangeText={(reason) => form.setData({ ...form.data, reason })}
      />
    </Field>
  )
}

const drawVisit = (props: EventCalendarRenderEventProps<Visit>) => {
  const { title, data } = props.event
  return (
    <EventCalendarEvent {...props}>
      {`${title}, ${data?.hasArrived ? "arrived" : data?.reason}`}
    </EventCalendarEvent>
  )
}

function ClinicCalendar() {
  const [bookings, setBookings] = React.useState(createBookings)
  const [waiting, setWaiting] = React.useState(waitingList)
  const [question, setQuestion] = React.useState<{
    booking: CalendarEvent<Visit>
    cancel: () => void
  }>()

  const commands: EventCommands<Visit> = {
    duplicate: false,
    // A paid visit keeps its length.
    resize: { canRun: ({ event }) => !event.data?.isPaid },
    delete: {
      label: "Cancel booking",
      run: ({ event, runDefault }) =>
        setQuestion({ booking: event, cancel: () => runDefault() }),
    },
    arrive: {
      label: "Mark as arrived",
      surfaces: ["event-menu", "event-details"],
      isShown: ({ event }) => !event.data?.hasArrived,
      run: ({ calendar, event }) =>
        calendar.updateEvent(event, {
          ...event,
          data: { ...event.data, hasArrived: true },
        }),
    },
    place: {
      run: ({ item, runDefault }) => {
        runDefault()
        setWaiting((people) => people.filter(({ id }) => id !== item.id))
      },
    },
  }

  return (
    <EventCalendarRoot<Visit>
      className="h-[560px] w-full gap-(--density-12)"
      events={bookings}
      onEventChange={(change) => setBookings(change.apply)}
      commands={commands}
      labels={clinicLabels}
      defaultView="day"
      businessHours={{ days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00" }}
      renderEvent={drawVisit}
    >
      <View className="flex-row items-center gap-(--density-8)">
        <EventCalendarTitle className="flex-1" />
        <EventCalendarToday />
        <EventCalendarNavigation />
      </View>
      <View className="flex-row flex-wrap items-center gap-(--density-8)">
        <Text className="font-medium">Waiting</Text>
        {waiting.length === 0 ? (
          <Text className="text-muted-foreground">Nobody</Text>
        ) : null}
        {waiting.map((person) => (
          <EventDragSource
            key={person.id}
            item={person}
            className="h-(--density-32) flex-row items-center bg-muted px-(--density-12)"
          >
            {`${person.title}, ${person.minutes} min`}
          </EventDragSource>
        ))}
      </View>
      <EventCalendarContent />
      <EventCalendarDetails />
      <EventCalendarFormDialog>
        <EventCalendarEventForm>
          <EventFormTitle />
          <EventFormTimes />
          <ReasonField />
          <EventFormActions />
        </EventCalendarEventForm>
      </EventCalendarFormDialog>
      <EventCalendarMessages />
      <AlertDialog
        open={question !== undefined}
        onOpenChange={(open) => !open && setQuestion(undefined)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`Cancel ${question?.booking.title}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              They get a message with a link to book again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onPress={() => {
                question?.cancel()
                setQuestion(undefined)
              }}
            >
              Cancel booking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </EventCalendarRoot>
  )
}

function EventCalendarExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Example
        title="Default: three days on a phone, the week on a tablet"
        framed={false}
      >
        <DefaultCalendar />
      </Example>
      <Example title="Flat and compact, month view" framed={false}>
        <EventCalendar
          variant="flat"
          size="sm"
          defaultView="month"
          defaultEvents={createEvents()}
          calendars={calendars}
          className="h-[560px] w-full"
        />
      </Example>
      <Example
        title="Composed: mini month, calendars and the agenda"
        framed={false}
      >
        <ComposedCalendar />
      </Example>
      <Example
        title="From parts: a clinic with its own words, actions and form"
        framed={false}
      >
        <ClinicCalendar />
      </Example>
      <Example title="Read only, the agenda on its own">
        <ReadOnlyAgenda />
      </Example>
    </ExampleWrapper>
  )
}

function ReadOnlyAgenda() {
  const [events] = React.useState(createEvents)
  const calendar = useEventCalendar({
    events,
    calendars,
    defaultView: "agenda",
  })
  return (
    <EventCalendarAgenda calendar={calendar} className="h-[320px] w-full" />
  )
}

export { EventCalendarExample }
