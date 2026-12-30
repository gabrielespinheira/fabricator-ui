"use client"

// A clinic's bookings: other words, an action of its own, a rule on one of
// ours, a question before another, a field in the form, and a waiting list
// whose people go into the calendar.
import * as React from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/styles/base-fabricator/ui/alert-dialog"
import {
  type CalendarEvent,
  EventCalendarContent,
  EventCalendarDetails,
  EventCalendarEvent,
  EventCalendarEventForm,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarNavigation,
  type EventCalendarRenderEventProps,
  EventCalendarRoot,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  type EventCommands,
  type EventDragItem,
  EventDragSource,
  EventFormActions,
  EventFormTimes,
  EventFormTitle,
  useEventForm,
} from "@/styles/base-fabricator/ui/event-calendar"
import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

type Visit = { reason?: string; isPaid?: boolean; hasArrived?: boolean }

const pad = (value: number) => String(value).padStart(2, "0")

function at(days: number, time: string) {
  const day = new Date()
  day.setDate(day.getDate() + days)
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time}:00`
}

const createBookings = (): CalendarEvent<Visit>[] => [
  {
    id: "maya",
    title: "Maya Chen",
    start: at(0, "09:00"),
    end: at(0, "09:45"),
    color: "teal",
    data: { reason: "Check-up", isPaid: true },
  },
  {
    id: "leo",
    title: "Leo Park",
    start: at(0, "11:00"),
    end: at(0, "11:30"),
    color: "blue",
    data: { reason: "Follow-up" },
  },
  {
    id: "ana",
    title: "Ana Souza",
    start: at(1, "10:00"),
    end: at(1, "11:00"),
    color: "blue",
    data: { reason: "First visit" },
  },
]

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

const labels = {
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
  const id = `${form.id}-reason`
  return (
    <Field>
      <FieldLabel htmlFor={id}>Reason</FieldLabel>
      <Input
        id={id}
        value={form.data?.reason ?? ""}
        placeholder="What it's about"
        onChange={(event) =>
          form.setData({ ...form.data, reason: event.target.value })
        }
      />
    </Field>
  )
}

const drawVisit = (props: EventCalendarRenderEventProps<Visit>) => (
  <EventCalendarEvent {...props}>
    <span className="truncate font-medium">{props.event.title}</span>
    <span className="truncate">
      {props.event.data?.hasArrived ? "Arrived" : props.event.data?.reason}
    </span>
  </EventCalendarEvent>
)

export default function EventCalendarBookings() {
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
      shortcut: "i",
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
      className="h-[44rem] w-full"
      events={bookings}
      onEventChange={(change) => setBookings(change.apply)}
      commands={commands}
      labels={labels}
      views={["day", "week"]}
      businessHours={{ days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00" }}
      renderEvent={drawVisit}
    >
      <div className="flex flex-wrap items-center justify-between gap-(--density-gap-8) pb-(--density-12)">
        <div className="flex items-center gap-(--density-gap-8)">
          <EventCalendarToday />
          <EventCalendarNavigation />
          <EventCalendarTitle />
        </div>
        <EventCalendarViewSelect />
      </div>
      <div className="flex flex-wrap items-center gap-(--density-gap-8) pb-(--density-12)">
        <h3 className="type-sm font-medium">Waiting</h3>
        {waiting.length === 0 ? (
          <p className="type-sm text-muted-foreground">Nobody</p>
        ) : null}
        {waiting.map((person) => (
          <EventDragSource
            key={person.id}
            item={person}
            className="flex h-(--density-32) items-center gap-(--density-gap-8) bg-muted px-(--density-12) type-sm"
          >
            {person.title}
            <span className="text-muted-foreground">{person.minutes} min</span>
          </EventDragSource>
        ))}
      </div>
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
              onClick={() => {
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
