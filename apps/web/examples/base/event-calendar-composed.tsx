"use client"

import * as React from "react"

import {
  type CalendarEvent,
  EventCalendarContent,
  EventCalendarDetails,
  EventCalendarFormDialog,
  EventCalendarHeader,
  EventCalendarMessages,
  EventCalendarQuickCreate,
  EventCalendarRoot,
  EventCalendarScopeDialog,
  EventCalendarShortcuts,
} from "@/styles/base-fabricator/ui/event-calendar"

const initialEvents: CalendarEvent[] = [
  {
    id: "planning",
    title: "Sprint planning",
    start: "2026-11-16T10:00:00",
    end: "2026-11-16T11:30:00",
  },
]

/** What `<EventCalendar>` draws, piece by piece. */
export default function EventCalendarComposed() {
  const [events, setEvents] = React.useState(initialEvents)
  return (
    <EventCalendarRoot
      events={events}
      defaultDate={new Date(2026, 10, 16)}
      onEventChange={(change) => setEvents(change.apply)}
    >
      <EventCalendarHeader />
      <EventCalendarContent />
      <EventCalendarDetails />
      <EventCalendarQuickCreate />
      <EventCalendarFormDialog />
      <EventCalendarScopeDialog />
      <EventCalendarShortcuts />
      <EventCalendarMessages />
    </EventCalendarRoot>
  )
}
